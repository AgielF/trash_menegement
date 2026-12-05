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
   * 2. Ambil semua rumah aktif petugas dengan `nextDueDate <= hari ini`
   *    dan `pickupDay == hari ini`, lalu buat `PickupRecord` untuk hari ini.
   *    (`nextDueDate` dimajukan 7 hari saat pengambilan dicatat di `recordPickup`).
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
          deletedAt: null,
          // Tidak ada syarat `pickupDay == hari ini`: tunggakan yang terlewat
          // (nextDueDate < hari ini) DAN jadwal normal hari ini (nextDueDate == hari ini).
          nextDueDate: { lte: today },
        },
      });

      for (const house of houses) {
        // Jadwal asli rumah; fallback `today` bila nextDueDate null.
        const scheduledDueDate = house.nextDueDate ?? today;
        // Bersihkan data hantu: PickupRecord `belum_diambil` lama dengan
        // dueDate < today tidak valid lagi. (relasi Payment/PickupSkip onDelete Cascade.)
        await tx.pickupRecord.deleteMany({
          where: {
            houseId: house.id,
            pickupStatus: 'belum_diambil',
            dueDate: { lt: today },
          },
        });
        await tx.pickupRecord.upsert({
          where: { houseId_dueDate: { houseId: house.id, dueDate: scheduledDueDate } },
          create: {
            houseId: house.id,
            collectorId,
            dueDate: scheduledDueDate,
            pickupStatus: 'belum_diambil',
            paymentStatus: 'belum_bayar',
            // Tagihan baru dihitung saat petugas mencatat jumlah karung.
            feeAmount: 0,
          },
          update: {},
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
        select: { id: true, collectorId: true, nextDueDate: true },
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

      const updatedRecord = await tx.pickupRecord.update({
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

      const baseNextDueDate = house.nextDueDate ?? record.dueDate;
      await tx.house.update({
        where: { id: house.id },
        data: { nextDueDate: addDaysWib(baseNextDueDate, 7) },
      });

      return updatedRecord;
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

    const postponedHouseIds = await this.getActivePostponedHouseIdsForDate(
      collectorId,
      today,
    );
    const postponedFilter =
      postponedHouseIds.size > 0
        ? { houseId: { notIn: [...postponedHouseIds] } }
        : {};

    const [collectedToday, pending, bags, money, paymentRows] = await Promise.all([
      this.prisma.pickupRecord.count({
        where: {
          collectorId,
          pickupStatus: 'sudah_diambil',
          pickedAt: { gte: start, lt: end },
        },
      }),
      // Exclude records that have admin_adjustment skip or active ScheduleAdjustment for today
      this.prisma.pickupRecord.count({
        where: {
          collectorId,
          pickupStatus: 'belum_diambil',
          ...postponedFilter,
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
   * Cari ID rumah milik petugas yang sedang ditunda oleh ScheduleAdjustment
   * aktif pada tanggal bisnis `date`.
   */
  private async getActivePostponedHouseIdsForDate(
    collectorId: string,
    date: Date,
  ): Promise<Set<string>> {
    const adjustments = await this.prisma.scheduleAdjustment.findMany({
      where: {
        cancelledAt: null,
        originalDate: date,
        OR: [{ scope: 'all' }, { scope: 'area' }],
      },
      select: { scope: true, areaId: true },
    });
    if (adjustments.length === 0) return new Set();

    const hasAllScope = adjustments.some((adj) => adj.scope === 'all');
    const areaIds = adjustments
      .filter((adj) => adj.scope === 'area' && adj.areaId !== null)
      .map((adj) => adj.areaId as string);

    if (!hasAllScope && areaIds.length === 0) return new Set();

    const houses = await this.prisma.house.findMany({
      where: {
        collectorId,
        deletedAt: null,
        isActive: true,
        ...(hasAllScope ? {} : { areaId: { in: areaIds } }),
      },
      select: { id: true },
    });
    return new Set(houses.map((h) => h.id));
  }

  /**
   * F6 — Daftar rumah hari ini.
   *
   * Record terbuka (belum diambil, termasuk yang terbawa) ATAU record yang
   * diambil hari ini (WIB).
   * Rumah yang ditunda admin (source=admin_adjustment atau ScheduleAdjustment aktif
   * untuk hari ini) dikecualikan dari daftar aktif.
   * Diurutkan berdasarkan route_order, rumah tanpa urutan di akhir.
   */
  async getTodayHouses(collectorId: string) {
    const today = getTodayWib();
    const startOfTodayWib = new Date(today.getTime() - WIB_OFFSET_MS); // 00:00 WIB dalam UTC
    const endOfTodayWib = new Date(startOfTodayWib.getTime() + DAY_MS); // 00:00 besok WIB
    const postponedHouseIds = await this.getActivePostponedHouseIdsForDate(
      collectorId,
      today,
    );
    const postponedIdList = [...postponedHouseIds];

    const records = await this.prisma.pickupRecord.findMany({
      where: {
        collectorId,
        house: { deletedAt: null },
        OR: [
          {
            pickupStatus: 'belum_diambil',
            ...(postponedIdList.length > 0
              ? { houseId: { notIn: postponedIdList } }
              : {}),
            // Hanya tunggakan/jadwal hari ini; record hantu di masa depan tidak tampil.
            dueDate: { lte: endOfTodayWib },
          },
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
        OR: [
          { skips: { some: { skipDate: today, source: 'admin_adjustment' } } },
          ...(postponedIdList.length > 0
            ? [{ houseId: { in: postponedIdList } }]
            : []),
        ],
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
   * "Jadwal Saya" — 4 minggu ke depan (28 hari) berdasarkan `pickupDay` rumah
   * milik petugas. Jika ada `ScheduleAdjustment` aktif, tanggal default
   * diganti dengan `newDate` penundaan tersebut.
   */
  async getMySchedule(collectorId: string): Promise<
    Array<{
      date: string;
      originalDate: string | null;
      totalHouses: number;
      isPostponed: boolean;
      reason: string | null;
      houses: Array<{ id: string; ownerName: string; rt: string; gang: string }>;
    }>
  > {
    const today = getTodayWib();
    const rangeEnd = addDaysWib(today, 28);

    const [houses, adjustments] = await Promise.all([
      this.prisma.house.findMany({
        where: { collectorId, deletedAt: null, isActive: true },
        select: { id: true, areaId: true, pickupDay: true, ownerName: true, rt: true, gang: true },
      }),
      this.prisma.scheduleAdjustment.findMany({
        where: {
          cancelledAt: null,
          originalDate: { gte: today, lt: rangeEnd },
          OR: [{ scope: 'all' }, { scope: 'area' }],
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    if (houses.length === 0) return [];

    const grouped = new Map<
      string,
      {
        date: string;
        originalDate: string | null;
        totalHouses: number;
        isPostponed: boolean;
        reason: string | null;
        houses: Array<{ id: string; ownerName: string; rt: string; gang: string }>;
      }
    >();

    for (let i = 0; i < 28; i++) {
      const current = addDaysWib(today, i);
      const dayOfWeek = current.getUTCDay();
      const dayStr = toWibDateString(current);

      const housesOnDay = houses.filter((h) => h.pickupDay === dayOfWeek);
      for (const house of housesOnDay) {
        const adjustment = adjustments.find((adj) => {
          const origStr = toWibDateString(adj.originalDate);
          const scopeOk =
            adj.scope === 'all' ||
            (adj.scope === 'area' &&
              adj.areaId !== null &&
              adj.areaId === house.areaId);
          return origStr === dayStr && scopeOk;
        });

        const effectiveDate = adjustment
          ? toWibDateString(adjustment.newDate)
          : dayStr;
        const originalDate = adjustment ? dayStr : null;
        const isPostponed = adjustment !== undefined;
        const reason = adjustment
          ? `${adjustment.reasonCategory} - ${adjustment.reasonText}`
          : null;

        const key = `${effectiveDate}|${originalDate ?? ''}`;
        const houseInfo = { id: house.id, ownerName: house.ownerName, rt: house.rt, gang: house.gang };
        const existing = grouped.get(key);
        if (existing) {
          existing.totalHouses += 1;
          existing.houses.push(houseInfo);
        } else {
          grouped.set(key, {
            date: effectiveDate,
            originalDate,
            totalHouses: 1,
            isPostponed,
            reason,
            houses: [houseInfo],
          });
        }
      }
    }

    return [...grouped.values()].sort((a, b) => a.date.localeCompare(b.date));
  }
}
