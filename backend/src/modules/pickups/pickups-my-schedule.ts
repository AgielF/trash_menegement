import { PrismaService } from '../../prisma/prisma.service';
import {
  addDaysWib,
  getTodayWib,
  toWibDateString,
} from '../../common/utils/wib-date.util';

export interface MyScheduleDay {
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

/**
 * "Jadwal Saya" — 4 minggu ke depan (28 hari) berdasarkan `pickupDay` rumah
 * milik petugas. Jika ada `ScheduleAdjustment` aktif, tanggal default
 * diganti dengan `newDate` penundaan tersebut.
 */
export async function getMySchedule(
  prisma: PrismaService,
  collectorId: string,
): Promise<MyScheduleDay[]> {
  const today = getTodayWib();
  const rangeEnd = addDaysWib(today, 28);

  const [houses, adjustments] = await Promise.all([
    prisma.house.findMany({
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
    prisma.scheduleAdjustment.findMany({
      where: {
        cancelledAt: null,
        originalDate: { gte: today, lt: rangeEnd },
        OR: [{ scope: 'all' }, { scope: 'area' }],
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  if (houses.length === 0) return [];

  const grouped = new Map<string, MyScheduleDay>();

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

/**
 * Cari ID rumah milik petugas yang sedang ditunda oleh ScheduleAdjustment
 * aktif pada tanggal bisnis `date`.
 */
export async function getActivePostponedHouseIdsForDate(
  prisma: PrismaService,
  collectorId: string,
  date: Date,
): Promise<Set<string>> {
  const adjustments = await prisma.scheduleAdjustment.findMany({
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

  const houses = await prisma.house.findMany({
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
