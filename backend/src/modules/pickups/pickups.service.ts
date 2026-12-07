import {
  Injectable,
  Inject,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  StreamableFile,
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
import { createHash } from 'node:crypto';
import {
  STORAGE_SERVICE,
  type StorageService,
} from '../../common/storage/storage.service';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

const FEE_PER_SACK = 5000;

@Injectable()
export class PickupsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
  ) {}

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
          where: {
            houseId_dueDate: { houseId: house.id, dueDate: scheduledDueDate },
          },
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
        (house.collectorId !== null && house.collectorId !== collectorId) ||
        (record.collectorId !== null && record.collectorId !== collectorId)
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
        throw new ForbiddenException(
          'Rumah ini ditugaskan kepada petugas lain',
        );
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
      if (
        (houseCollector !== null && houseCollector !== collectorId) ||
        (record.collectorId !== null && record.collectorId !== collectorId)
      ) {
        throw new ForbiddenException('Catatan ini bukan milik petugas Anda');
      }
      if (record.pickupStatus === 'sudah_diambil') {
        throw new BadRequestException(
          'Rumah sudah diambil, tidak bisa di-skip',
        );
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

    const validatedBagWhere = {
      OR: [{ validationStatus: 'diterima' }, { validationStatus: 'legacy' }],
    };
    const [
      collectedToday,
      pending,
      bags,
      money,
      paymentRows,
      menungguValidasi,
      ditolak,
    ] = await Promise.all([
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
          // Hanya karung yang sudah divalidasi admin / legacy.
          ...validatedBagWhere,
        },
      }),
      this.prisma.payment.aggregate({
        _sum: { amount: true },
        where: {
          ...activePaymentWhere,
          record: {
            OR: [
              { validationStatus: 'diterima' },
              { validationStatus: 'legacy' },
              { validationStatus: null },
            ],
          },
        },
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
      // Tambahan stats.
      this.prisma.pickupRecord.count({
        where: { collectorId, validationStatus: 'menunggu_validasi' },
      }),
      this.prisma.pickupRecord.count({
        where: { collectorId, validationStatus: 'ditolak' },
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
      // Tambahan stats transparansi pengambilan.
      menungguValidasi,
      ditolak,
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
      houses: Array<{
        id: string;
        ownerName: string;
        rt: string;
        gang: string;
      }>;
    }>
  > {
    const today = getTodayWib();
    const rangeEnd = addDaysWib(today, 28);

    const [houses, adjustments] = await Promise.all([
      this.prisma.house.findMany({
        where: { collectorId, deletedAt: null, isActive: true },
        select: {
          id: true,
          areaId: true,
          pickupDay: true,
          ownerName: true,
          rt: true,
          gang: true,
        },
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
        houses: Array<{
          id: string;
          ownerName: string;
          rt: string;
          gang: string;
        }>;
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
        const houseInfo = {
          id: house.id,
          ownerName: house.ownerName,
          rt: house.rt,
          gang: house.gang,
        };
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

  /** Unggah foto submission. Validasi ownership, status, magic bytes, SHA-256. */
  async uploadSubmissionPhoto(
    id: string,
    file: Express.Multer.File | undefined,
    user: AuthenticatedUser,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('File foto wajib diunggah');
    }
    const submission = await this.prisma.pickupSubmission.findUnique({
      where: { id },
    });
    if (!submission) throw new NotFoundException('Submission tidak ditemukan');
    // Cek submission milik petugas yang login.
    if (submission.submittedBy !== user.id) {
      throw new ForbiddenException('Submission ini bukan milik petugas Anda');
    }
    // Cek magic bytes: JPEG FF D8 FF atau PNG 89 50 4E 47.
    const buf = file.buffer;
    const isJpeg =
      buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng =
      buf.length >= 4 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47;
    if (!isJpeg && !isPng) {
      throw new BadRequestException(
        'Tipe file harus JPEG atau PNG (magic bytes)',
      );
    }
    const mime = isJpeg ? 'image/jpeg' : 'image/png';
    // Hitung ulang SHA-256 dan cocokkan dengan photoSha256 metadata.
    const sha256 = createHash('sha256').update(buf).digest('hex');
    // Respons sukses yang hilang tidak boleh membuat retry identik gagal.
    if (
      submission.status === 'menunggu_validasi' &&
      submission.photoSha256 === sha256
    ) {
      await this.prisma.pickupRecord.update({
        where: { id: submission.recordId },
        data: {
          validationStatus: 'menunggu_validasi',
          currentSubmissionId: submission.id,
        },
      });
      return submission;
    }
    // Cek status harus menunggu_foto untuk upload baru.
    if (submission.status !== 'menunggu_foto') {
      throw new BadRequestException('Status submission bukan menunggu_foto');
    }
    if (submission.photoSha256 !== null && submission.photoSha256 !== sha256) {
      throw new BadRequestException('Hash foto tidak cocok dengan photoSha256');
    }
    // Simpan file via StorageService.
    const key = `pickups/${submission.recordId}/${id}/${sha256}.${isJpeg ? 'jpg' : 'png'}`;
    await this.storage.put(key, buf, mime);
    const updated = await this.prisma.pickupSubmission.update({
      where: { id },
      data: {
        photoKey: key,
        photoMime: mime,
        photoSha256: sha256,
        photoUploadedAt: new Date(),
        status: 'menunggu_validasi',
      },
    });
    await this.prisma.pickupRecord.update({
      where: { id: submission.recordId },
      data: {
        validationStatus: 'menunggu_validasi',
        currentSubmissionId: submission.id,
      },
    });
    return updated;
  }

  /** Ambil foto submission. Admin semua; petugas hanya miliknya. */
  async getSubmissionPhoto(
    id: string,
    user: AuthenticatedUser,
  ): Promise<StreamableFile> {
    const submission = await this.prisma.pickupSubmission.findUnique({
      where: { id },
    });
    if (!submission) throw new NotFoundException('Submission tidak ditemukan');
    const isAdmin = user.roles.includes('admin');
    if (!isAdmin && submission.submittedBy !== user.id) {
      throw new ForbiddenException('Anda tidak punya akses ke foto ini');
    }
    if (submission.photoKey === null)
      throw new NotFoundException('Foto tidak ditemukan');
    const exists = await this.storage.exists(submission.photoKey);
    if (!exists)
      throw new NotFoundException('Foto tidak ditemukan di penyimpanan');
    const stream = await this.storage.getStream(submission.photoKey);
    return new StreamableFile(stream, {
      type: submission.photoMime ?? 'application/octet-stream',
    });
  }
}
