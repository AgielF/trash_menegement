import { PickupsScheduleService } from './pickups-schedule.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('PickupsScheduleService.startDay', () => {
  it('bulk-writes scheduled records instead of querying per house', async () => {
    const nextDueDate = new Date('2026-12-05T00:00:00.000Z');
    const pickupRecord = {
      createMany: jest.fn().mockResolvedValue({ count: 2 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      findMany: jest.fn().mockResolvedValue([]),
      upsert: jest.fn(),
    };
    const tx = {
      collectionSession: { upsert: jest.fn().mockResolvedValue({}) },
      house: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'house-1', nextDueDate },
          { id: 'house-2', nextDueDate: null },
        ]),
      },
      pickupRecord,
    };
    const prisma = {
      $transaction: jest.fn(
        async (callback: (client: typeof tx) => Promise<unknown>) =>
          callback(tx),
      ),
    };
    const service = new PickupsScheduleService(
      prisma as unknown as PrismaService,
    );
    jest.spyOn(service, 'getTodayHouses').mockResolvedValue({
      records: [],
      adminAdjustmentRecords: [],
    });

    await service.startDay('collector-1');

    expect(pickupRecord.deleteMany).toHaveBeenCalledTimes(1);
    expect(pickupRecord.createMany).toHaveBeenCalledTimes(1);
    expect(pickupRecord.upsert).not.toHaveBeenCalled();
    expect(pickupRecord.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skipDuplicates: true,
        data: expect.arrayContaining([
          expect.objectContaining({
            houseId: 'house-1',
            collectorId: 'collector-1',
            dueDate: nextDueDate,
          }),
          expect.objectContaining({ houseId: 'house-2' }),
        ]) as unknown,
      }),
    );
  });
});
