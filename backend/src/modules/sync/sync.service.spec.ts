import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { SyncService } from './sync.service';

describe('SyncService', () => {
  let service: SyncService;
  let prisma: {
    $transaction: jest.Mock;
    $queryRaw: jest.Mock;
    house: { findUnique: jest.Mock; updateMany: jest.Mock };
    pickupRecord: {
      findUnique: jest.Mock;
      findUniqueOrThrow: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    pickupSubmission: { upsert: jest.Mock };
    payment: { findUnique: jest.Mock; create: jest.Mock; aggregate: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(),
      $queryRaw: jest.fn().mockResolvedValue([]),
      house: { findUnique: jest.fn(), updateMany: jest.fn() },
      pickupRecord: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      pickupSubmission: { upsert: jest.fn() },
      payment: {
        findUnique: jest.fn(),
        create: jest.fn(),
        aggregate: jest.fn(),
      },
    };
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => Promise<unknown>) => callback(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [SyncService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<SyncService>(SyncService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('stores a submission pickup without assigning official bags or fees', async () => {
    prisma.pickupRecord.findUnique.mockResolvedValue({
      id: 'record-1',
      houseId: 'house-1',
      collectorId: 'collector-1',
      currentSubmissionId: null,
      validationStatus: null,
    });
    prisma.house.findUnique.mockResolvedValue({
      id: 'house-1',
      collectorId: 'collector-1',
    });
    prisma.payment.aggregate.mockResolvedValue({ _sum: { amount: null } });
    prisma.pickupSubmission.upsert.mockResolvedValue({ id: 'submission-1' });

    const result = await service.pushOfflineData(
      {
        pickups: [
          {
            id: 'record-1',
            houseId: 'house-1',
            dueDate: '2026-12-06T00:00:00.000Z',
            pickupStatus: 'sudah_diambil',
            pickedAt: '2026-12-06T01:00:00.000Z',
            bagsCount: 0,
            feeAmount: 0,
            paymentStatus: 'belum_bayar',
            submission: {
              id: 'submission-1',
              attemptNo: 1,
              declaredBags: 3,
              clientCapturedAt: '2026-12-06T01:00:00.000Z',
              photoSha256: 'a'.repeat(64),
            },
          },
        ],
      },
      'collector-1',
    );

    expect(result.pickupSynced).toBe(1);
    expect(prisma.pickupRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'record-1' },
        data: expect.objectContaining({
          pickupStatus: 'sudah_diambil',
          bagsCount: 0,
          feeAmount: 0,
          validationStatus: 'menunggu_foto',
        }) as unknown,
      }),
    );
    expect(prisma.pickupSubmission.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ declaredBags: 3 }) as unknown,
      }),
    );
  });

  it('creates a synced payment and updates pickup status inside one transaction', async () => {
    prisma.payment.findUnique.mockResolvedValue(null);
    prisma.pickupRecord.findUnique.mockResolvedValue({
      id: 'record-1',
      collectorId: 'collector-1',
      validationStatus: 'diterima',
      feeAmount: 5000,
      payments: [{ amount: 2000 }],
    });

    const result = await service.pushOfflineData(
      { payments: [{ id: 'payment-1', recordId: 'record-1', amount: 2000 }] },
      'collector-1',
    );

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.payment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          id: 'payment-1',
          recordId: 'record-1',
          receivedBy: 'collector-1',
          amount: 2000,
        }) as unknown,
      }),
    );
    expect(prisma.pickupRecord.update).toHaveBeenCalledWith({
      where: { id: 'record-1' },
      data: { paymentStatus: 'sebagian' },
    });
    expect(result.paymentSynced).toBe(1);
  });

  it('propagates pickup status update failures from the payment transaction', async () => {
    prisma.payment.findUnique.mockResolvedValue(null);
    prisma.pickupRecord.findUnique.mockResolvedValue({
      id: 'record-1',
      collectorId: 'collector-1',
      validationStatus: 'diterima',
      feeAmount: 5000,
      payments: [],
    });
    prisma.pickupRecord.update.mockRejectedValue(
      new Error('status update failed'),
    );

    await expect(
      service.pushOfflineData(
        { payments: [{ id: 'payment-1', recordId: 'record-1', amount: 5000 }] },
        'collector-1',
      ),
    ).rejects.toThrow('status update failed');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.payment.create).toHaveBeenCalledTimes(1);
  });

  it('rejects offline payments above the remaining balance', async () => {
    prisma.payment.findUnique.mockResolvedValue(null);
    prisma.pickupRecord.findUnique.mockResolvedValue({
      id: 'record-1',
      collectorId: 'collector-1',
      validationStatus: 'diterima',
      feeAmount: 5000,
      payments: [{ amount: 4000 }],
    });

    await expect(
      service.pushOfflineData(
        { payments: [{ id: 'payment-1', recordId: 'record-1', amount: 2000 }] },
        'collector-1',
      ),
    ).rejects.toThrow('Nominal pembayaran melebihi sisa tagihan');
    expect(prisma.payment.create).not.toHaveBeenCalled();
  });

  it('normalizes stale official bags and fees for a pending submission', async () => {
    prisma.pickupRecord.findUnique.mockResolvedValue({
      id: 'record-1',
      houseId: 'house-1',
      collectorId: 'collector-1',
      currentSubmissionId: 'submission-1',
      validationStatus: 'menunggu_foto',
    });
    prisma.house.findUnique.mockResolvedValue({
      id: 'house-1',
      collectorId: 'collector-1',
    });
    prisma.payment.aggregate.mockResolvedValue({ _sum: { amount: null } });
    prisma.pickupSubmission.upsert.mockResolvedValue({ id: 'submission-1' });

    await service.pushOfflineData(
      {
        pickups: [
          {
            id: 'record-1',
            houseId: 'house-1',
            dueDate: '2026-12-06T00:00:00.000Z',
            pickupStatus: 'sudah_diambil',
            pickedAt: '2026-12-06T01:00:00.000Z',
            bagsCount: 1,
            feeAmount: 5000,
            paymentStatus: 'belum_bayar',
            submission: {
              id: 'submission-1',
              attemptNo: 1,
              declaredBags: 1,
              clientCapturedAt: '2026-12-06T01:00:00.000Z',
              photoSha256: 'a'.repeat(64),
            },
          },
        ],
      },
      'collector-1',
    );

    expect(prisma.pickupRecord.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          pickupStatus: 'sudah_diambil',
          bagsCount: 0,
          feeAmount: 0,
          validationStatus: 'menunggu_foto',
        }) as unknown,
      }),
    );
  });
});
