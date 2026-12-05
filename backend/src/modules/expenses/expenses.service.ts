import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { getTodayWib } from '../../common/utils/wib-date.util';
import { CreateExpenseCategoryDto } from './dto/create-expense-category.dto';
import { UpdateExpenseCategoryDto } from './dto/update-expense-category.dto';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { ListExpensesDto } from './dto/list-expenses.dto';
import {
  aggregateExpenseItems,
  normalizeExpenseItemText,
} from './expense-items.util';

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  listCategories() {
    return this.prisma.expenseCategory.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
  }

  createCategory(dto: CreateExpenseCategoryDto) {
    return this.prisma.expenseCategory.create({
      data: { name: dto.name.trim(), kind: dto.kind },
    });
  }

  async updateCategory(id: string, dto: UpdateExpenseCategoryDto) {
    const category = await this.prisma.expenseCategory.findUnique({
      where: { id },
    });
    if (!category)
      throw new NotFoundException('Kategori pengeluaran tidak ditemukan');
    return this.prisma.expenseCategory.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.kind !== undefined ? { kind: dto.kind } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async listExpenses(query: ListExpensesDto) {
    const { page = 1, pageSize = 20 } = query;
    const where: Record<string, unknown> = {};
    const q = query.q?.trim();
    const startDate = query.startDate
      ? this.parseBusinessDate(query.startDate)
      : undefined;
    const endDate = query.endDate
      ? this.parseBusinessDate(query.endDate)
      : undefined;

    if (startDate && endDate && endDate < startDate) {
      throw new BadRequestException(
        'Tanggal akhir harus sama atau setelah tanggal awal',
      );
    }
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.status === 'aktif') where.voidedAt = null;
    if (query.status === 'void') where.voidedAt = { not: null };
    if (startDate || endDate) {
      where.expenseDate = {
        ...(startDate ? { gte: startDate } : {}),
        ...(endDate ? { lte: endDate } : {}),
      };
    }
    if (q) {
      where.OR = [
        { description: { contains: q, mode: 'insensitive' } },
        { vendorName: { contains: q, mode: 'insensitive' } },
        { items: { some: { itemName: { contains: q, mode: 'insensitive' } } } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [
          { expenseDate: 'desc' },
          { createdAt: 'desc' },
          { id: 'desc' },
        ],
        include: { category: true, items: true, receipts: true },
      }),
      this.prisma.expense.count({ where }),
    ]);

    return { data, page, pageSize, total, hasMore: page * pageSize < total };
  }

  async itemSuggestions() {
    const recentItems = await this.prisma.expenseItem.findMany({
      where: { expense: { voidedAt: null } },
      take: 500,
      orderBy: [{ expense: { createdAt: 'desc' } }, { id: 'desc' }],
      select: {
        id: true,
        itemName: true,
        unit: true,
        unitPrice: true,
        lineTotal: true,
        quantity: true,
        expenseId: true,
        expense: { select: { createdAt: true } },
      },
    });
    const aggregated = aggregateExpenseItems(
      recentItems.map((item) => ({
        ...item,
        createdAt: item.expense.createdAt,
      })),
    );
    return { items: aggregated.suggestions, units: aggregated.units };
  }

  async createExpense(dto: CreateExpenseDto, recordedBy: string) {
    const data = await this.buildExpenseData(dto, recordedBy, this.prisma);
    return this.prisma.expense.create({
      data,
      include: { category: true, items: true, receipts: true },
    });
  }

  async updateExpense(id: string, dto: CreateExpenseDto, editedBy: string) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.expense.findUnique({ where: { id } });
      if (!current) throw new NotFoundException('Pengeluaran tidak ditemukan');
      if (current.voidedAt)
        throw new BadRequestException('Pengeluaran sudah dibatalkan');

      const data = await this.buildExpenseData(dto, editedBy, tx);
      const voided = await tx.expense.updateMany({
        where: { id, voidedAt: null },
        data: {
          voidedAt: new Date(),
          voidedBy: editedBy,
          voidReason: 'Dibatalkan karena diedit',
        },
      });
      if (voided.count !== 1) {
        throw new BadRequestException('Pengeluaran sudah dibatalkan');
      }

      return tx.expense.create({
        data,
        include: { category: true, items: true, receipts: true },
      });
    });
  }

  async deleteExpense(id: string, voidedBy: string) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.expense.findUnique({ where: { id } });
      if (!current) throw new NotFoundException('Pengeluaran tidak ditemukan');
      if (current.voidedAt)
        throw new BadRequestException('Pengeluaran sudah dibatalkan');

      const result = await tx.expense.updateMany({
        where: { id, voidedAt: null },
        data: {
          voidedAt: new Date(),
          voidedBy,
          voidReason: 'Dihapus oleh admin',
        },
      });
      if (result.count !== 1) {
        throw new BadRequestException('Pengeluaran sudah dibatalkan');
      }

      return tx.expense.findUniqueOrThrow({
        where: { id },
        include: { category: true, items: true, receipts: true },
      });
    });
  }

  private async buildExpenseData(
    dto: CreateExpenseDto,
    recordedBy: string,
    client: Pick<Prisma.TransactionClient, 'expenseCategory'>,
  ) {
    const date = this.parseBusinessDate(dto.expenseDate);
    if (date > getTodayWib()) {
      throw new BadRequestException(
        'Tanggal pengeluaran tidak boleh di masa depan (WIB)',
      );
    }

    const category = await client.expenseCategory.findUnique({
      where: { id: dto.categoryId },
    });
    if (!category || !category.isActive) {
      throw new BadRequestException('Pilih kategori pengeluaran yang aktif');
    }

    const items = dto.items ?? [];
    if (category.kind === 'barang' && items.length === 0) {
      throw new BadRequestException(
        'Kategori barang wajib memiliki rincian item',
      );
    }
    const itemData = items.map((item) => {
      const lineTotal = item.quantity * item.unitPrice;
      if (!Number.isSafeInteger(lineTotal) || lineTotal > 2_147_483_647) {
        throw new BadRequestException(
          'Total rincian item berada di luar batas',
        );
      }
      return {
        ...item,
        itemName: normalizeExpenseItemText(item.itemName),
        unit: normalizeExpenseItemText(item.unit),
        lineTotal,
      };
    });
    const calculatedTotal = itemData.reduce(
      (sum, item) => sum + item.lineTotal,
      0,
    );
    if (itemData.some((item) => !item.itemName || !item.unit)) {
      throw new BadRequestException('Nama item dan satuan wajib diisi');
    }
    if (itemData.length > 0 && calculatedTotal !== dto.amount) {
      throw new BadRequestException(
        'Jumlah harus sama dengan total rincian item',
      );
    }

    return {
      categoryId: category.id,
      expenseDate: date,
      amount: dto.amount,
      description: dto.description.trim(),
      vendorName: dto.vendorName?.trim() || null,
      recordedBy,
      items: itemData.length > 0 ? { create: itemData } : undefined,
    };
  }

  async voidExpense(id: string, reason: string, voidedBy: string) {
    const cleanReason = reason.trim();
    if (!cleanReason)
      throw new BadRequestException('Alasan pembatalan wajib diisi');
    const expense = await this.prisma.expense.findUnique({ where: { id } });
    if (!expense) throw new NotFoundException('Pengeluaran tidak ditemukan');
    if (expense.voidedAt)
      throw new BadRequestException('Pengeluaran sudah dibatalkan');
    return this.prisma.expense.update({
      where: { id },
      data: { voidedAt: new Date(), voidedBy, voidReason: cleanReason },
      include: { category: true, items: true, receipts: true },
    });
  }

  private parseBusinessDate(value: string): Date {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new BadRequestException('Tanggal harus berformat YYYY-MM-DD (WIB)');
    }
    const date = new Date(`${value}T00:00:00.000Z`);
    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value
    ) {
      throw new BadRequestException('Tanggal pengeluaran tidak valid');
    }
    return date;
  }
}
