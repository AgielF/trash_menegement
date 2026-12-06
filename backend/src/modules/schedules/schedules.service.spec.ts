import { addDaysWib, getTodayWib } from '../../common/utils/wib-date.util';
import { PrismaService } from '../../prisma/prisma.service';
import { SchedulesService } from './schedules.service';

describe('SchedulesService', () => {
  const today = getTodayWib();
  const todayString = today.toISOString().slice(0, 10);
  const tomorrowString = addDaysWib(today, 1).toISOString().slice(0, 10);

  it('updates affected pickup timestamps when creating today adjustment skips', async () => {
    const tx = {
      scheduleAdjustment: {
        create: jest.fn().mockResolvedValue({ id: 'adjustment-1' }),
      },
      house: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'house-1',
            collectorId: 'collector-1',
            pickupDay: today.getUTCDay(),
            nextDueDate: today,
          },
        ]),
      },
      pickupRecord: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'record-1', houseId: 'house-1' }]),
        findUnique: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockResolvedValue({ id: 'record-1' }),
        upsert: jest.fn().mockResolvedValue({ id: 'record-1' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      pickupSkip: { upsert: jest.fn().mockResolvedValue({ id: 'skip-1' }) },
    };
    const prisma = {
      scheduleAdjustment: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(
        (callback: (transaction: typeof tx) => Promise<unknown>) =>
          callback(tx),
      ),
    } as unknown as PrismaService;
    const service = new SchedulesService(prisma);

    await service.createAdjustment(
      {
        scope: 'all',
        originalDate: todayString,
        newDate: tomorrowString,
        reasonCategory: 'cuaca',
        reasonText: 'Hujan deras',
      },
      'admin-1',
    );

    expect(tx.pickupSkip.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          recordId: 'record-1',
          source: 'admin_adjustment',
          adjustmentId: 'adjustment-1',
        }),
      }),
    );
    expect(tx.pickupRecord.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['record-1'] } },
      data: { updatedAt: expect.any(Date) },
    });
  });

  it('updates affected pickup timestamps when cancelling a delay', async () => {
    const tx = {
      scheduleAdjustment: { update: jest.fn().mockResolvedValue({}) },
      pickupSkip: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { recordId: 'record-1' },
            { recordId: 'record-2' },
            { recordId: 'record-1' },
          ]),
        deleteMany: jest.fn().mockResolvedValue({ count: 3 }),
      },
      pickupRecord: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
    };
    const prisma = {
      scheduleAdjustment: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'adjustment-1',
          originalDate: today,
          cancelledAt: null,
        }),
      },
      $transaction: jest.fn(
        (callback: (transaction: typeof tx) => Promise<unknown>) =>
          callback(tx),
      ),
    } as unknown as PrismaService;
    const service = new SchedulesService(prisma);

    await expect(service.cancelAdjustment('adjustment-1')).resolves.toEqual({
      success: true,
    });

    expect(tx.pickupSkip.deleteMany).toHaveBeenCalledWith({
      where: {
        adjustmentId: 'adjustment-1',
        record: { pickupStatus: 'belum_diambil' },
      },
    });
    expect(tx.pickupRecord.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['record-1', 'record-2'] } },
      data: { updatedAt: expect.any(Date) },
    });
  });
});
