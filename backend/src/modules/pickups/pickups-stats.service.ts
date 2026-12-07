import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  WIB_OFFSET_MS,
  addDaysWib,
  getTodayWib,
} from '../../common/utils/wib-date.util';
import { PickupsScheduleService } from './pickups-schedule.service';

@Injectable()
export class PickupsStatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly schedule: PickupsScheduleService,
  ) {}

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

    const postponedHouseIds =
      await this.schedule.getActivePostponedHouseIdsForDate(collectorId, today);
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
}
