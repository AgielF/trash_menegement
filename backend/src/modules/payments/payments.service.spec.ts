import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { PaymentsService } from './payments.service';

describe('PaymentsService', () => {
  let service: PaymentsService;
  let prisma: {
    house: { findFirst: jest.Mock };
    pickupRecord: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      house: { findFirst: jest.fn() },
      pickupRecord: { findMany: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [PaymentsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('only queries and returns accepted or legacy pickup records as outstanding', async () => {
    prisma.house.findFirst.mockResolvedValue({ id: 'house-1', collectorId: 'collector-1' });
    prisma.pickupRecord.findMany.mockResolvedValue([
      {
        id: 'record-1',
        houseId: 'house-1',
        collectorId: 'collector-1',
        dueDate: new Date('2026-12-06T00:00:00.000Z'),
        pickedAt: new Date('2026-12-06T01:00:00.000Z'),
        bagsCount: 2,
        feeAmount: 10_000,
        paymentStatus: 'belum_bayar',
        validationStatus: 'legacy',
        payments: [],
      },
    ]);

    const result = await service.getOutstanding('house-1', {
      id: 'collector-1',
      email: 'collector@example.test',
      roles: ['collector'],
    });

    expect(prisma.pickupRecord.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          validationStatus: { in: ['diterima', 'legacy'] },
        }),
      }),
    );
    expect(result).toHaveLength(1);
    expect(result[0]?.validationStatus).toBe('legacy');
  });
});
