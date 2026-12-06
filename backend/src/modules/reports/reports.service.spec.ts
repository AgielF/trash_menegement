import { PrismaService } from '../../prisma/prisma.service';
import { ReportsService } from './reports.service';

describe('ReportsService', () => {
  let service: ReportsService;
  let paymentFindMany: jest.Mock;
  let expenseFindMany: jest.Mock;

  beforeEach(() => {
    paymentFindMany = jest.fn();
    expenseFindMany = jest.fn();
    service = new ReportsService({
      payment: { findMany: paymentFindMany },
      expense: { findMany: expenseFindMany },
    } as unknown as PrismaService);
  });

  it('attributes income to the receiver and aggregates active itemized purchases', async () => {
    paymentFindMany.mockResolvedValue([
      {
        amount: 250_000,
        method: 'tunai',
        receivedBy: 'receiver-1',
        receiver: { fullName: 'Petugas Penerima' },
        record: { collectorId: 'record-owner-2' },
      },
    ]);
    expenseFindMany.mockResolvedValue([
      {
        id: 'expense-1',
        createdAt: new Date('2026-11-20T03:00:00.000Z'),
        categoryId: 'category-1',
        amount: 200_000,
        description: 'Pembelian karung',
        expenseDate: new Date('2026-11-20T00:00:00.000Z'),
        category: { id: 'category-1', name: 'Operasional' },
        items: [
          {
            itemName: ' Karung Besar ',
            unit: 'Pcs',
            quantity: 2,
            unitPrice: 50_000,
            lineTotal: 100_000,
          },
        ],
      },
      {
        id: 'expense-2',
        createdAt: new Date('2026-11-21T03:00:00.000Z'),
        categoryId: 'category-1',
        amount: 200_000,
        description: 'Pembelian karung',
        expenseDate: new Date('2026-11-21T00:00:00.000Z'),
        category: { id: 'category-1', name: 'Operasional' },
        items: [
          {
            itemName: 'KARUNG BESAR',
            unit: 'pcs',
            quantity: 2,
            unitPrice: 50_000,
            lineTotal: 100_000,
          },
        ],
      },
    ]);

    const result = await service.cashReport({
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    });

    expect(paymentFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ voidedAt: null }),
        select: {
          amount: true,
          method: true,
          receivedBy: true,
          receiver: { select: { fullName: true } },
        },
      }),
    );
    expect(result.incomeByCollector).toEqual([
      {
        collectorId: 'receiver-1',
        collectorName: 'Petugas Penerima',
        amount: 250_000,
      },
    ]);
    expect(result.purchasesByItem).toEqual([
      {
        itemName: 'KARUNG BESAR',
        unit: 'pcs',
        quantity: 4,
        amount: 200_000,
        expenseCount: 2,
        avgUnitPrice: 50_000,
      },
    ]);
    expect(result.itemizedAmount).toBe(200_000);
    expect(expenseFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ voidedAt: null }),
      }),
    );
  });
});
