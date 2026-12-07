import { createHash } from 'crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { PickupsService } from './pickups.service';
import { STORAGE_SERVICE } from '../../common/storage/storage.service';

describe('PickupsService', () => {
  let service: PickupsService;
  let prisma: {
    $transaction: jest.Mock;
    pickupRecord: { findUnique: jest.Mock; update: jest.Mock };
    pickupSubmission: { findUnique: jest.Mock; update: jest.Mock };
    house: { findUnique: jest.Mock; updateMany: jest.Mock; update: jest.Mock };
    pickupSkip: { upsert: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(),
      pickupRecord: { findUnique: jest.fn(), update: jest.fn() },
      pickupSubmission: { findUnique: jest.fn(), update: jest.fn() },
      house: {
        findUnique: jest.fn(),
        updateMany: jest.fn(),
        update: jest.fn(),
      },
      pickupSkip: { upsert: jest.fn() },
    };
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => Promise<unknown>) => callback(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PickupsService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: STORAGE_SERVICE,
          useValue: {
            put: jest.fn(),
            getStream: jest.fn(),
            exists: jest.fn(),
            delete: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<PickupsService>(PickupsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns success for an identical photo upload already awaiting validation', async () => {
    const buffer = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
    const photoSha256 = createHash('sha256').update(buffer).digest('hex');
    const submission = {
      id: 'submission-1',
      recordId: 'record-1',
      submittedBy: 'collector-1',
      status: 'menunggu_validasi',
      photoSha256,
    };
    prisma.pickupSubmission.findUnique.mockResolvedValue(submission);

    const result = await service.uploadSubmissionPhoto(
      'submission-1',
      { buffer } as Express.Multer.File,
      {
        id: 'collector-1',
        email: 'collector@example.test',
        roles: ['collector'],
      },
    );

    expect(result).toBe(submission);
    expect(prisma.pickupSubmission.update).not.toHaveBeenCalled();
  });

  it('auto-assigns the house and records a pickup in one transaction', async () => {
    const prevNextDueDate = new Date('2026-12-05T00:00:00.000Z');
    prisma.pickupRecord.findUnique.mockResolvedValue({
      id: 'record-1',
      houseId: 'house-1',
      dueDate: new Date('2026-12-07T00:00:00.000Z'),
      pickupStatus: 'belum_diambil',
      collectorId: 'collector-1',
    });
    prisma.house.findUnique
      .mockResolvedValueOnce({
        id: 'house-1',
        collectorId: null,
        nextDueDate: prevNextDueDate,
      })
      .mockResolvedValueOnce({ collectorId: 'collector-1' });

    await service.recordPickup('record-1', 'collector-1', { sacksCount: 2 });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.house.updateMany).toHaveBeenCalledWith({
      where: { id: 'house-1', collectorId: null },
      data: { collectorId: 'collector-1' },
    });
    expect(prisma.pickupRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'record-1' },
        data: expect.objectContaining({
          collectorId: 'collector-1',
          pickupStatus: 'sudah_diambil',
          bagsCount: 2,
          feeAmount: 10_000,
        }),
      }),
    );
    expect(prisma.house.update).toHaveBeenCalledWith({
      where: { id: 'house-1' },
      data: { nextDueDate: new Date('2026-12-12T00:00:00.000Z') },
    });
  });

  it('rejects a pickup record owned by another collector when the house is unassigned', async () => {
    prisma.pickupRecord.findUnique.mockResolvedValue({
      id: 'record-1',
      houseId: 'house-1',
      pickupStatus: 'belum_diambil',
      collectorId: 'collector-2',
    });
    prisma.house.findUnique.mockResolvedValue({
      id: 'house-1',
      collectorId: null,
      nextDueDate: null,
    });

    await expect(
      service.recordPickup('record-1', 'collector-1', { sacksCount: 2 }),
    ).rejects.toThrow('Catatan ini bukan milik petugas Anda');
    expect(prisma.house.updateMany).not.toHaveBeenCalled();
    expect(prisma.pickupRecord.update).not.toHaveBeenCalled();
  });

  it('auto-assigns the house and upserts a skip in one transaction', async () => {
    prisma.pickupRecord.findUnique.mockResolvedValue({
      id: 'record-1',
      houseId: 'house-1',
      pickupStatus: 'belum_diambil',
      collectorId: 'collector-1',
    });
    prisma.house.findUnique.mockResolvedValue({
      id: 'house-1',
      collectorId: null,
    });

    await service.skipRecord('record-1', 'collector-1', {
      reason: 'Jalan tertutup',
    });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.house.updateMany).toHaveBeenCalledWith({
      where: { id: 'house-1', collectorId: null },
      data: { collectorId: 'collector-1' },
    });
    expect(prisma.pickupSkip.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          recordId_skipDate: {
            recordId: 'record-1',
            skipDate: expect.any(Date),
          },
        },
        create: expect.objectContaining({
          recordId: 'record-1',
          reason: 'Jalan tertutup',
        }),
      }),
    );
  });

  it('rejects a skip for another collector record when the house is unassigned', async () => {
    prisma.pickupRecord.findUnique.mockResolvedValue({
      id: 'record-1',
      houseId: 'house-1',
      pickupStatus: 'belum_diambil',
      collectorId: 'collector-2',
    });
    prisma.house.findUnique.mockResolvedValue({
      id: 'house-1',
      collectorId: null,
    });

    await expect(
      service.skipRecord('record-1', 'collector-1', { reason: 'Jalan tertutup' }),
    ).rejects.toThrow('Catatan ini bukan milik petugas Anda');
    expect(prisma.house.updateMany).not.toHaveBeenCalled();
    expect(prisma.pickupSkip.upsert).not.toHaveBeenCalled();
  });
});
