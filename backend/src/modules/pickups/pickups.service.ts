import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  DAY_MS,
  WIB_OFFSET_MS,
  addDaysWib,
  getTodayWib,
  toWibDateString,
} from '../../common/utils/wib-date.util';
import { RecordPickupDto } from './dto/record-pickup.dto';
import { SkipRecordDto } from './dto/skip-record.dto';

const FEE_PER_SACK = 5000;

@Injectable()
export class PickupsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * F5 — Mulai ambil sampah.
   *
   * 1. Buat/lanjut sesi hari ini (status `in_progress`).
   * 2. Ambil semua rumah aktif petugas dengan `nextDueDate <= hari ini`,
   *    lalu buat `PickupRecord` per tanggal jatuh tempo yang terlewat
   *    (termasuk yang terbawa), sambil menggeser `nextDueDate`
   *    sebanyak `intervalDays` sampai melewati hari ini.
   */
  async startDay(collectorId: string) {
    const today = getTodayWib();

    const session = await this.prisma.$transaction(async (tx) => {
      const currentSession = await tx.collectionSession.upsert({
        where: {
          collectorId_sessionDate: { collectorId, sessionDate: today },
        },
        create: {
          collectorId,
          sessionDate: today,
          status: 'in_progress',
          startedAt: new Date(),
        },
        update: { status: 'in_progress' },
      });

      const houses = await tx.house.findMany({
        where: {
          collectorId,
          isActive: true,
          nextDueDate: { lte: today },
        },
      });

      for (const house of houses) {
        let dueDate = house.nextDueDate as Date;

        // Buat record untuk setiap tanggal jatuh tempo yang terlewat,
        // sampai nextDueDate melewati hari ini.
        while (dueDate <= today) {
          // Atomic upsert (INSERT ... ON CONFLICT): double-click/double
          // request paralel tidak menghasilkan duplikat maupun error P2002;
          // record yang sudah ada (mis. sudah_diambil) tidak ditimpa.
          await tx.pickupRecord.upsert({
            where: { houseId_dueDate: { houseId: house.id, dueDate } },
            create: {
              houseId: house.id,
              collectorId,
              dueDate,
              pickupStatus: 'belum_diambil',
              paymentStatus: 'belum_bayar',
              // Tagihan baru dihitung saat petugas mencatat jumlah karung.
              feeAmount: 0,
            },
            update: {},
          });

          dueDate = addDaysWib(dueDate, house.intervalDays);
        }

        await tx.house.update({
          where: { id: house.id },
          data: { nextDueDate: dueDate },
        });
      }

      return currentSession;
    });

    const housesToday = await this.getTodayHouses(collectorId);

    return { session, ...housesToday };
  }

  /**
   * F11 — Catat pengambilan sampah.
   *
   * Record harus milik petugas, belum diambil, lalu ditandai
   * `sudah_diambil` dengan waktu ambil dan jumlah karung.
   * Rumah yang sebelumnya di-skip boleh langsung diambil lewat sini.
   */
  async recordPickup(
    recordId: string,
    collectorId: string,
    dto: RecordPickupDto,
  ) {
    const sacksCount =
      dto.sacksCount ?? dto.sacks_count ?? dto.jumlah_karung ?? dto.bagsCount;
    if (sacksCount === undefined) {
      throw new BadRequestException('Jumlah karung wajib diisi');
    }
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.pickupRecord.findUnique({
        where: { id: recordId },
      });
      if (!record) {
        throw new NotFoundException('Catatan pengambilan tidak ditemukan');
      }
      if (record.pickupStatus === 'sudah_diambil') {
        throw new BadRequestException('Pengambilan sudah dicatat sebelumnya');
      }

      const house = await tx.house.findUnique({
        where: { id: record.houseId },
        select: { id: true, collectorId: true },
      });
      if (!house) {
        throw new NotFoundException(
          'Rumah untuk catatan pengambilan tidak ditemukan',
        );
      }
      if (
        house.collectorId !== null &&
        (house.collectorId !== collectorId || record.collectorId !== collectorId)
      ) {
        throw new ForbiddenException('Catatan ini bukan milik petugas Anda');
      }
      if (house.collectorId === null) {
        await tx.house.updateMany({
          where: { id: house.id, collectorId: null },
          data: { collectorId },
        });
      }
      const currentHouse = await tx.house.findUnique({
        where: { id: house.id },
        select: { collectorId: true },
      });
      if (currentHouse?.collectorId !== collectorId) {
        throw new ForbiddenException('Rumah ini ditugaskan kepada petugas lain');
      }

      return tx.pickupRecord.update({
        where: { id: record.id },
        data: {
          collectorId,
          pickupStatus: 'sudah_diambil',
          pickedAt: new Date(),
          bagsCount: sacksCount,
          feeAmount: sacksCount * FEE_PER_SACK,
          paymentStatus: sacksCount === 0 ? 'lunas' : 'belum_bayar',
        },
        include: {
          house: {
            select: {
              id: true,
              ownerName: true,
              rt: true,
              gang: true,
              addressNote: true,
            },
          },
        },
      });
    });
  }

  /**
   * F8 — Skip rumah dengan alasan (alasan wajib), berlaku untuk hari itu.
   *
   * Jika hari ini (WIB) sudah ada skip untuk record ini, alasannya
   * diperbarui; jika belum, dibuat baris baru. Esok hari rumah muncul
   * kembali sebagai terbawa — due_date tidak berubah.
   */
  async skipRecord(recordId: string, collectorId: string, dto: SkipRecordDto) {
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.pickupRecord.findUnique({
        where: { id: recordId },
      });
      if (!record) {
        throw new NotFoundException('Catatan pengambilan tidak ditemukan');
      }
      // Rumah tanpa petugas tidak menghalangi petugas yang memiliki record.
      const house = await tx.house.findUnique({
        where: { id: record.houseId },
        select: { id: true, collectorId: true },
      });
      const houseCollector = house?.collectorId ?? null;
      if (record.collectorId !== collectorId && houseCollector !== null) {
        throw new ForbiddenException('Catatan ini bukan milik petugas Anda');
      }
      if (record.pickupStatus === 'sudah_diambil') {
        throw new BadRequestException('Rumah sudah diambil, tidak bisa di-skip');
      }
      // Petugas otomatis menjadi collectorId bila rumah belum punya petugas.
      if (house !== null && houseCollector === null) {
        await tx.house.updateMany({
          where: { id: house.id, collectorId: null },
          data: { collectorId },
        });
      }

      const today = getTodayWib();
      return tx.pickupSkip.upsert({
        where: { recordId_skipDate: { recordId: record.id, skipDate: today } },
        update: { reason: dto.reason },
        create: {
          recordId: record.id,
          skipDate: today,
          reason: dto.reason,
        },
      });
    });
  }

  /**
   * F16 lanjutan / Beranda — Ringkasan progres, karung, dan uang.
   *
   * - Progres hari ini: record `sudah_diambil` hari ini ÷
   *   (sudah_diambil hari ini + belum_diambil milik petugas), tanpa memandang rentang
   *   `range` (selalu milik hari WIB).
   * - Total karung: `SUM(bags_count)` pada rentang (picked_at).
   * - Total uang: `SUM(amount)` pembayaran aktif pada rentang (paid_at).
   * - Rentang `week` = Senin–Minggu berjalan, `month` = bulan kalender
   *   berjalan, keduanya dihitung pada zona WIB.
   */
  async getStats(collectorId: string, range: 'today' | 'week' | 'month') {
    const today = getTodayWib();

    let rangeStartWib: Date;
    let rangeEndWib: Date;
    if (range === 'week') {
      const daysSinceMonday = (today.getUTCDay() + 6) % 7;
      const monday = addDaysWib(today, -daysSinceMonday);
      rangeStartWib = monday;
      rangeEndWib = addDaysWib(monday, 7);
    } else if (range === 'month') {
      const year = today.getUTCFullYear();
      const month = today.getUTCMonth();
      rangeStartWib = new Date(Date.UTC(year, month, 1));
      rangeEndWib = new Date(Date.UTC(year, month + 1, 1));
    } else {
      rangeStartWib = today;
      rangeEndWib = addDaysWib(today, 1);
    }

    // Rentang instant UTC: 00:00 WIB rangeStart → 00:00 WIB rangeEnd.
    const start = new Date(rangeStartWib.getTime() - WIB_OFFSET_MS);
    const end = new Date(rangeEndWib.getTime() - WIB_OFFSET_MS);
    const activePaymentWhere = {
      receivedBy: collectorId,
      voidedAt: null,
      paidAt: { gte: start, lt: end },
    };

    const [collectedToday, pending, bags, money, paymentRows] = await Promise.all([
      this.prisma.pickupRecord.count({
        where: {
          collectorId,
          pickupStatus: 'sudah_diambil',
          pickedAt: { gte: start, lt: end },
        },
      }),
      // Exclude records that have admin_adjustment skip for today from pending count
      this.prisma.pickupRecord.count({
        where: {
          collectorId,
          pickupStatus: 'belum_diambil',
          skips: { none: { skipDate: today, source: 'admin_adjustment' } },
        },
      }),
      this.prisma.pickupRecord.aggregate({
        _sum: { bagsCount: true },
        where: {
          collectorId,
          pickupStatus: 'sudah_diambil',
          pickedAt: { gte: start, lt: end },
        },
      }),
      this.prisma.payment.aggregate({
        _sum: { amount: true },
        where: activePaymentWhere,
      }),
      this.prisma.payment.findMany({
        where: activePaymentWhere,
        orderBy: { paidAt: 'desc' },
        select: {
          id: true,
          amount: true,
          method: true,
          paidAt: true,
          receiver: { select: { id: true, fullName: true } },
          record: {
            select: {
              house: { select: { id: true, ownerName: true } },
            },
          },
        },
      }),
    ]);

    const totalCollected = collectedToday;
    const denominator = totalCollected + pending;
    const percentage =
      denominator === 0 ? 0 : (totalCollected / denominator) * 100;

    return {
      range,
      totalCollected,
      pending,
      progress: Math.round(percentage * 10) / 10,
      totalBags: bags._sum.bagsCount ?? 0,
      totalMoney: money._sum.amount ?? 0,
      paymentDetails: paymentRows.map(({ record, ...payment }) => ({
        ...payment,
        house: record.house,
      })),
    };
  }

  /**
   * F6 — Daftar rumah hari ini.
   *
   * Record terbuka (belum diambil, termasuk yang terbawa) ATAU record yang
   * diambil hari ini (WIB).
   * Rumah yang ditunda admin (source=admin_adjustment) dikecualikan dari daftar aktif.
   * Diurutkan berdasarkan route_order, rumah tanpa urutan di akhir.
   */
  async getTodayHouses(collectorId: string) {
    const today = getTodayWib();
    const startOfTodayWib = new Date(today.getTime() - WIB_OFFSET_MS); // 00:00 WIB dalam UTC
    const endOfTodayWib = new Date(startOfTodayWib.getTime() + DAY_MS); // 00:00 besok WIB

    const records = await this.prisma.pickupRecord.findMany({
      where: {
        collectorId,
        house: { deletedAt: null },
        OR: [
          { pickupStatus: 'belum_diambil' },
          {
            pickupStatus: 'sudah_diambil',
            pickedAt: { gte: startOfTodayWib, lt: endOfTodayWib },
          },
        ],
        // Exclude records that have admin_adjustment skip for today
        skips: { none: { skipDate: today, source: 'admin_adjustment' } },
      },
      include: {
        house: {
          select: {
            id: true,
            ownerName: true,
            rt: true,
            gang: true,
            addressNote: true,
            routeOrder: true,
          },
        },
        skips: {
          where: { skipDate: today },
          select: {
            id: true,
            recordId: true,
            skipDate: true,
            reason: true,
            source: true,
            adjustmentId: true,
            createdAt: true,
          },
        },
      },
      orderBy: [{ house: { routeOrder: 'asc' } }, { dueDate: 'asc' }],
    });

    // Also fetch admin adjustment info for banner display
    const adminAdjustmentRecords = await this.prisma.pickupRecord.findMany({
      where: {
        collectorId,
        house: { deletedAt: null },
        pickupStatus: 'belum_diambil',
        skips: { some: { skipDate: today, source: 'admin_adjustment' } },
      },
      include: {
        house: {
          select: {
            id: true,
            ownerName: true,
            rt: true,
            gang: true,
            routeOrder: true,
          },
        },
        skips: { where: { skipDate: today, source: 'admin_adjustment' } },
      },
      orderBy: [{ house: { routeOrder: 'asc' } }, { dueDate: 'asc' }],
    });

    return { records, adminAdjustmentRecords };
  }

  /**
   * "Jadwal Saya" — 7 hari ke depan (termasuk hari ini) untuk rumah yang
   * dipegang petugas (PickupRecord collectorId + house.areaId).
   * `isPostponed` dari `ScheduleAdjustment` aktif + `PickupSkip admin_adjustment`.
   */
  async getMySchedule(collectorId: string): Promise<
    Array<{ date: string; totalHouses: number; isPostponed: boolean; reason: string | null }>
  > {
    const today = getTodayWib();
    const days: Array<{ date: string; start: Date; end: Date }> = [];
    for (let i = 0; i < 7; i++) {
      const start = addDaysWib(today, i);
      days.push({ date: toWibDateString(start), start, end: addDaysWib(start, 1) });
    }
    const rangeStart = days[0].start;
    const rangeEnd = days[days.length - 1].end;

    // Ambil sekali di luar loop (anti N+1), lalu hitung in-memory.
    const [houses, areasOfCollector, records, adjustments, skips] = await Promise.all([
      this.prisma.house.findMany({
        where: { collectorId, deletedAt: null, isActive: true },
        select: { id: true, areaId: true },
      }),
      this.prisma.areaCollector.findMany({ where: { collectorId }, select: { areaId: true } }),
      this.prisma.pickupRecord.findMany({
        where: {
          collectorId,
          house: { deletedAt: null, isActive: true },
          dueDate: { gte: rangeStart, lt: rangeEnd },
        },
        select: { dueDate: true },
      }),
      this.prisma.scheduleAdjustment.findMany({
        where: {
          cancelledAt: null,
          originalDate: { gte: rangeStart, lt: rangeEnd },
          OR: [{ scope: 'all' }, { scope: 'area' }],
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.pickupSkip.findMany({
        where: {
          skipDate: { gte: rangeStart, lt: rangeEnd },
          source: 'admin_adjustment',
          record: { collectorId, house: { deletedAt: null } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const houseCount = houses.length;
    const areaIds = [...new Set(houses.map((h) => h.areaId).filter((a): a is string => a !== null))];
    for (const a of areasOfCollector) if (!areaIds.includes(a.areaId)) areaIds.push(a.areaId);

    // `@db.Date` → 'YYYY-MM-DD' untuk pengelompokan harian.
    const wibDay = (d: Date): string => toWibDateString(d);

    // Jumlah PickupRecord per hari bisnis.
    const recordsByDay = new Map<string, number>();
    for (const r of records) {
      const key = wibDay(r.dueDate);
      recordsByDay.set(key, (recordsByDay.get(key) ?? 0) + 1);
    }

    // PickupSkip admin_adjustment per hari (sudah urut createdAt desc; first = terbaru).
    const skipByDay = new Map<string, string>();
    for (const skip of skips) {
      const key = skip.skipDate.toISOString().slice(0, 10);
      if (!skipByDay.has(key)) skipByDay.set(key, skip.reason);
    }

    const areaSet = new Set(areaIds);
    const result: Array<{ date: string; totalHouses: number; isPostponed: boolean; reason: string | null }> = [];

    for (const day of days) {
      const recordCount = recordsByDay.get(day.date) ?? 0;
      const totalHouses = recordCount > 0 ? recordCount : houseCount;

      // Adjustment aktif yang `originalDate`==day & `newDate`>=end & (scope all OR area in areaIds).
      const adjustment = adjustments.find((adj) => {
        const orig = wibDay(adj.originalDate);
        const newD = wibDay(adj.newDate);
        const scopeOk = adj.scope === 'all' || (adj.scope === 'area' && adj.areaId !== null && areaSet.has(adj.areaId));
        return orig === day.date && newD >= day.date && scopeOk;
      });

      const skipReason = skipByDay.get(day.date);
      const isPostponed = adjustment !== undefined || skipReason !== undefined;
      const reason =
        adjustment !== undefined
          ? `${adjustment.reasonCategory} - ${adjustment.reasonText}`
          : (skipReason ?? null);

      result.push({ date: day.date, totalHouses, isPostponed, reason });
    }

    return result;
  }
}
