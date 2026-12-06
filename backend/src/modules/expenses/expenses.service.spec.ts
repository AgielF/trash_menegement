import { BadRequestException } from '@nestjs/common';
import { validate } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateExpenseDto, ExpenseItemDto } from './dto/create-expense.dto';
import { ListExpensesDto } from './dto/list-expenses.dto';
import { ExpensesService } from './expenses.service';

describe('ExpensesService', () => {
  let service: ExpensesService;
  let prisma: {
    expense: {
      findMany: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
      findUnique: jest.Mock;
      findUniqueOrThrow: jest.Mock;
      updateMany: jest.Mock;
    };
    expenseCategory: { findUnique: jest.Mock };
    expenseItem: { findMany: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(() => {
    prisma = {
      expense: {
        findMany: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        updateMany: jest.fn(),
      },
      expenseCategory: { findUnique: jest.fn() },
      expenseItem: { findMany: jest.fn() },
      $transaction: jest.fn((callback: (tx: typeof prisma) => unknown) =>
        callback(prisma),
      ),
    };
    service = new ExpensesService(prisma as unknown as PrismaService);
  });

  it('accepts item details on operational categories and normalizes text', async () => {
    prisma.expenseCategory.findUnique.mockResolvedValue({
      id: 'category-1',
      kind: 'operasional',
      isActive: true,
    });
    prisma.expense.create.mockResolvedValue({ id: 'expense-1' });

    await service.createExpense(
      {
        categoryId: 'category-1',
        expenseDate: '2026-11-20',
        amount: 6000,
        description: ' Pembelian barang ',
        items: [
          {
            itemName: '  Kantong   Sampah ',
            quantity: 2,
            unit: '  pak  besar ',
            unitPrice: 3000,
          },
        ],
      },
      'admin-1',
    );

    expect(prisma.expense.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          amount: 6000,
          description: 'Pembelian barang',
          items: {
            create: [
              expect.objectContaining({
                itemName: 'Kantong Sampah',
                unit: 'pak besar',
                lineTotal: 6000,
              }),
            ],
          },
        }),
      }),
    );
  });

  it('soft-deletes an expense with the admin audit fields', async () => {
    const activeExpense = { id: 'expense-1', voidedAt: null };
    const voidedExpense = { ...activeExpense, voidedAt: new Date() };
    prisma.expense.findUnique.mockResolvedValue(activeExpense);
    prisma.expense.updateMany.mockResolvedValue({ count: 1 });
    prisma.expense.findUniqueOrThrow.mockResolvedValue(voidedExpense);

    await service.deleteExpense('expense-1', 'admin-1');

    expect(prisma.expense.updateMany).toHaveBeenCalledWith({
      where: { id: 'expense-1', voidedAt: null },
      data: expect.objectContaining({
        voidedBy: 'admin-1',
        voidReason: 'Dihapus oleh admin',
        voidedAt: expect.any(Date),
      }),
    });
    expect(prisma.expense.findUniqueOrThrow).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'expense-1' },
        include: { category: true, items: true, receipts: true },
      }),
    );
  });

  it('does not soft-delete an expense that is already void', async () => {
    prisma.expense.findUnique.mockResolvedValue({
      id: 'expense-1',
      voidedAt: new Date(),
    });

    await expect(service.deleteExpense('expense-1', 'admin-1')).rejects.toThrow(
      'Pengeluaran sudah dibatalkan',
    );
    expect(prisma.expense.updateMany).not.toHaveBeenCalled();
  });

  it('edits by voiding the old row and creating a replacement with new items', async () => {
    const activeExpense = { id: 'expense-1', voidedAt: null };
    prisma.expense.findUnique.mockResolvedValue(activeExpense);
    prisma.expenseCategory.findUnique.mockResolvedValue({
      id: 'category-1',
      kind: 'operasional',
      isActive: true,
    });
    prisma.expense.updateMany.mockResolvedValue({ count: 1 });
    prisma.expense.create.mockResolvedValue({ id: 'expense-2' });
    const dto: CreateExpenseDto = {
      categoryId: 'category-1',
      expenseDate: '2026-11-20',
      amount: 6000,
      description: 'Pengeluaran revisi',
      items: [
        { itemName: 'Kantong', quantity: 2, unit: 'pak', unitPrice: 3000 },
      ],
    };

    const result = await service.updateExpense('expense-1', dto, 'admin-1');

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.expense.updateMany).toHaveBeenCalledWith({
      where: { id: 'expense-1', voidedAt: null },
      data: expect.objectContaining({
        voidedBy: 'admin-1',
        voidReason: 'Dibatalkan karena diedit',
        voidedAt: expect.any(Date),
      }),
    });
    expect(prisma.expense.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          categoryId: 'category-1',
          recordedBy: 'admin-1',
          description: 'Pengeluaran revisi',
          items: {
            create: [
              expect.objectContaining({
                itemName: 'Kantong',
                quantity: 2,
                unitPrice: 3000,
                lineTotal: 6000,
              }),
            ],
          },
        }),
      }),
    );
    expect(result).toEqual({ id: 'expense-2' });
  });

  it('rejects editing an already void expense without creating a replacement', async () => {
    prisma.expense.findUnique.mockResolvedValue({
      id: 'expense-1',
      voidedAt: new Date(),
    });

    await expect(
      service.updateExpense(
        'expense-1',
        {
          categoryId: 'category-1',
          expenseDate: '2026-11-20',
          amount: 1000,
          description: 'Revisi',
        },
        'admin-1',
      ),
    ).rejects.toThrow('Pengeluaran sudah dibatalkan');
    expect(prisma.expense.create).not.toHaveBeenCalled();
  });

  it('accepts a manually entered amount without item details on non-barang categories', async () => {
    prisma.expenseCategory.findUnique.mockResolvedValue({
      id: 'category-1',
      kind: 'operasional',
      isActive: true,
    });
    prisma.expense.create.mockResolvedValue({ id: 'expense-1' });

    await service.createExpense(
      {
        categoryId: 'category-1',
        expenseDate: '2026-11-20',
        amount: 25_000,
        description: 'Biaya operasional',
      },
      'admin-1',
    );

    expect(prisma.expense.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ amount: 25_000, items: undefined }),
      }),
    );
  });

  it('rejects a total that differs from item line totals for any category', async () => {
    prisma.expenseCategory.findUnique.mockResolvedValue({
      id: 'category-1',
      kind: 'lainnya',
      isActive: true,
    });

    await expect(
      service.createExpense(
        {
          categoryId: 'category-1',
          expenseDate: '2026-11-20',
          amount: 5000,
          description: 'Pembelian barang',
          items: [
            { itemName: 'Kantong', quantity: 2, unit: 'pak', unitPrice: 3000 },
          ],
        },
        'admin-1',
      ),
    ).rejects.toThrow('Jumlah harus sama dengan total rincian item');
    expect(prisma.expense.create).not.toHaveBeenCalled();
  });

  it('still requires at least one item for barang categories', async () => {
    prisma.expenseCategory.findUnique.mockResolvedValue({
      id: 'category-1',
      kind: 'barang',
      isActive: true,
    });

    await expect(
      service.createExpense(
        {
          categoryId: 'category-1',
          expenseDate: '2026-11-20',
          amount: 5000,
          description: 'Pembelian barang',
        },
        'admin-1',
      ),
    ).rejects.toThrow('Kategori barang wajib memiliki rincian item');
  });

  it('validates amount, item count, quantity, and unit price upper bounds', async () => {
    const dto = Object.assign(new CreateExpenseDto(), {
      categoryId: 'category-1',
      expenseDate: '2026-11-20',
      amount: 2_147_483_648,
      description: 'Pembelian barang',
      items: Array.from({ length: 51 }, () =>
        Object.assign(new ExpenseItemDto(), {
          itemName: 'Barang',
          quantity: 1_000_001,
          unit: 'pcs',
          unitPrice: 2_147_483_648,
        }),
      ),
    });

    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['amount', 'items']),
    );
    const itemErrors =
      errors.find((error) => error.property === 'items')?.children ?? [];
    expect(itemErrors).toHaveLength(51);
    expect(itemErrors[0]?.children?.map((error) => error.property)).toEqual(
      expect.arrayContaining(['quantity', 'unitPrice']),
    );
  });

  it('filters and paginates expenses with stable query conditions', async () => {
    prisma.expense.findMany.mockResolvedValue([]);
    prisma.expense.count.mockResolvedValue(21);
    const query = Object.assign(new ListExpensesDto(), {
      q: 'karung',
      categoryId: 'category-1',
      status: 'aktif',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      page: 2,
      pageSize: 10,
    });

    const result = await service.listExpenses(query);

    expect(prisma.expense.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
        orderBy: [
          { expenseDate: 'desc' },
          { createdAt: 'desc' },
          { id: 'desc' },
        ],
        where: expect.objectContaining({
          categoryId: 'category-1',
          voidedAt: null,
          expenseDate: {
            gte: new Date('2026-11-01T00:00:00.000Z'),
            lte: new Date('2026-11-30T00:00:00.000Z'),
          },
          OR: expect.arrayContaining([
            { description: { contains: 'karung', mode: 'insensitive' } },
            { vendorName: { contains: 'karung', mode: 'insensitive' } },
            {
              items: {
                some: { itemName: { contains: 'karung', mode: 'insensitive' } },
              },
            },
          ]),
        }),
      }),
    );
    expect(result).toEqual({
      data: [],
      page: 2,
      pageSize: 10,
      total: 21,
      hasMore: true,
    });
  });

  it('rejects an invalid or reversed WIB date range', async () => {
    await expect(
      service.listExpenses(
        Object.assign(new ListExpensesDto(), {
          startDate: '2026-11-30',
          endDate: '2026-11-01',
        }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.listExpenses(
        Object.assign(new ListExpensesDto(), { startDate: '2026-02-30' }),
      ),
    ).rejects.toThrow('Tanggal pengeluaran tidak valid');
  });

  it('filters void expenses when the requested status is void', async () => {
    prisma.expense.findMany.mockResolvedValue([]);
    prisma.expense.count.mockResolvedValue(0);

    await service.listExpenses(
      Object.assign(new ListExpensesDto(), { status: 'void' }),
    );

    expect(prisma.expense.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { voidedAt: { not: null } } }),
    );
  });

  it('returns grouped suggestions from active expense items only', async () => {
    prisma.expenseItem.findMany.mockResolvedValue([
      {
        id: 'item-2',
        itemName: 'KARUNG',
        unit: 'pcs',
        quantity: 1,
        unitPrice: 1250,
        lineTotal: 1250,
        expenseId: 'expense-2',
        expense: { createdAt: new Date('2026-11-21T00:00:00.000Z') },
      },
      {
        id: 'item-1',
        itemName: 'Karung',
        unit: 'PCS',
        quantity: 2,
        unitPrice: 1000,
        lineTotal: 2000,
        expenseId: 'expense-1',
        expense: { createdAt: new Date('2026-11-20T00:00:00.000Z') },
      },
    ]);

    const result = await service.itemSuggestions();

    expect(prisma.expenseItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { expense: { voidedAt: null } },
        take: 500,
      }),
    );
    expect(result).toEqual({
      items: [
        { itemName: 'KARUNG', unit: 'pcs', lastUnitPrice: 1250, uses: 2 },
      ],
      units: ['pcs'],
    });
  });
});
