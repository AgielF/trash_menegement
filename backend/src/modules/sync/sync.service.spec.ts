import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { SyncService } from './sync.service';

describe('SyncService', () => {
  let service: SyncService;
  let prisma: {
    $transaction: jest.Mock;
    house: { findUnique: jest.Mock; updateMany: jest.Mock };
    pickupRecord: {
      findUnique: jest.Mock;
      findUniqueOrThrow: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    payment: { findUnique: jest.Mock; create: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(),
      house: { findUnique: jest.fn(), updateMany: jest.fn() },
      pickupRecord: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      payment: { findUnique: jest.fn(), create: jest.fn() },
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

  it('creates a synced payment and updates pickup status inside one transaction', async () => {
    prisma.payment.findUnique.mockResolvedValue(null);
    prisma.pickupRecord.findUnique.mockResolvedValue({
      id: 'record-1',
      collectorId: 'collector-1',
      validationStatus: 'diterima',
    });
    prisma.pickupRecord.findUniqueOrThrow.mockResolvedValue({
      id: 'record-1',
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
        }),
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
    });
    prisma.pickupRecord.findUniqueOrThrow.mockResolvedValue({
      id: 'record-1',
      feeAmount: 5000,
      payments: [{ amount: 5000 }],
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
});
