import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  getActivePostponedHouseIdsForDate as findActivePostponedHouseIdsForDate,
  getMySchedule as findMySchedule,
} from './pickups-my-schedule';
import {
  DAY_MS,
  WIB_OFFSET_MS,
  getTodayWib,
} from '../../common/utils/wib-date.util';

export type { MyScheduleDay } from './pickups-my-schedule';

@Injectable()
export class PickupsScheduleService {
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

      if (houses.length > 0) {
        const houseIds = houses.map((house) => house.id);
        await tx.pickupRecord.deleteMany({
          where: {
            houseId: { in: houseIds },
            pickupStatus: 'belum_diambil',
            dueDate: { lt: today },
          },
        });
        await tx.pickupRecord.createMany({
          data: houses.map((house) => ({
            houseId: house.id,
            collectorId,
            // Fallback `today` bila nextDueDate null; jadwal asli rumah dipakai jika ada.
            dueDate: house.nextDueDate ?? today,
            pickupStatus: 'belum_diambil',
            paymentStatus: 'belum_bayar',
            // Tagihan baru dihitung saat petugas mencatat jumlah karung.
            feeAmount: 0,
          })),
          skipDuplicates: true,
        });
      }

      return currentSession;
    });

    const housesToday = await this.getTodayHouses(collectorId);

    return { session, ...housesToday };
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
        currentSubmission: {
          select: {
            id: true,
            attemptNo: true,
            declaredBags: true,
            status: true,
            rejectReason: true,
            photoSha256: true,
            clientCapturedAt: true,
          },
        },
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

  async getMySchedule(collectorId: string) {
    return findMySchedule(this.prisma, collectorId);
  }

  /**
   * Cari ID rumah milik petugas yang sedang ditunda oleh ScheduleAdjustment
   * aktif pada tanggal bisnis `date`.
   */
  async getActivePostponedHouseIdsForDate(
    collectorId: string,
    date: Date,
  ): Promise<Set<string>> {
    return findActivePostponedHouseIdsForDate(this.prisma, collectorId, date);
  }
}
