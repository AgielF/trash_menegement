import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { getTodayWib } from '../../common/utils/wib-date.util';
import { CreateExpenseCategoryDto } from './dto/create-expense-category.dto';
import { UpdateExpenseCategoryDto } from './dto/update-expense-category.dto';
import { CreateExpenseDto } from './dto/create-expense.dto';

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

  listExpenses() {
    return this.prisma.expense.findMany({
      take: 100,
      orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
      include: { category: true, items: true, receipts: true },
    });
  }

  async createExpense(dto: CreateExpenseDto, recordedBy: string) {
    const date = this.parseBusinessDate(dto.expenseDate);
    if (date > getTodayWib()) {
      throw new BadRequestException(
        'Tanggal pengeluaran tidak boleh di masa depan (WIB)',
      );
    }

    const category = await this.prisma.expenseCategory.findUnique({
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
    if (category.kind !== 'barang' && items.length > 0) {
      throw new BadRequestException(
        'Rincian item hanya berlaku untuk kategori barang',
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
        itemName: item.itemName.trim(),
        unit: item.unit.trim(),
        lineTotal,
      };
    });
    const calculatedTotal = itemData.reduce(
      (sum, item) => sum + item.lineTotal,
      0,
    );
    if (category.kind === 'barang' && calculatedTotal !== dto.amount) {
      throw new BadRequestException(
        'Jumlah harus sama dengan total rincian barang',
      );
    }

    return this.prisma.expense.create({
      data: {
        categoryId: category.id,
        expenseDate: date,
        amount: dto.amount,
        description: dto.description.trim(),
        vendorName: dto.vendorName?.trim() || null,
        recordedBy,
        items: itemData.length > 0 ? { create: itemData } : undefined,
      },
      include: { category: true, items: true, receipts: true },
    });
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
