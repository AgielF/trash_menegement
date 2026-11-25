import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  addDaysWib,
  getTodayWib,
  WIB_OFFSET_MS,
} from '../../common/utils/wib-date.util';
import { ReportRangeDto } from './dto/report-range.dto';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async cashReport(query: ReportRangeDto) {
    const { startDate, endExclusive, startInstant, endInstant } =
      this.resolveRange(query);
    const [payments, expenses] = await Promise.all([
      this.prisma.payment.findMany({
        where: {
          voidedAt: null,
          paidAt: { gte: startInstant, lt: endInstant },
          OR: [
            { method: 'tunai' },
            { method: { not: 'tunai' }, verificationStatus: 'terverifikasi' },
          ],
        },
        select: {
          amount: true,
          method: true,
          receivedBy: true,
          receiver: { select: { fullName: true } },
          record: {
            select: {
              collectorId: true,
              collector: { select: { fullName: true } },
            },
          },
        },
      }),
      this.prisma.expense.findMany({
        where: {
          voidedAt: null,
          expenseDate: { gte: startDate, lt: endExclusive },
        },
        include: { category: true },
        orderBy: { expenseDate: 'asc' },
      }),
    ]);

    const incomeByMethod = new Map<string, number>();
    const incomeByCollector = new Map<
      string,
      { collectorId: string; collectorName: string; amount: number }
    >();
    for (const payment of payments) {
      incomeByMethod.set(
        payment.method,
        (incomeByMethod.get(payment.method) ?? 0) + payment.amount,
      );
      const collectorId = payment.record.collectorId;
      const row = incomeByCollector.get(collectorId) ?? {
        collectorId,
        collectorName: payment.record.collector.fullName,
        amount: 0,
      };
      row.amount += payment.amount;
      incomeByCollector.set(collectorId, row);
    }

    const expensesByCategory = new Map<
      string,
      {
        categoryId: string;
        categoryName: string;
        amount: number;
        count: number;
      }
    >();
    for (const expense of expenses) {
      const row = expensesByCategory.get(expense.categoryId) ?? {
        categoryId: expense.categoryId,
        categoryName: expense.category.name,
        amount: 0,
        count: 0,
      };
      row.amount += expense.amount;
      row.count += 1;
      expensesByCategory.set(expense.categoryId, row);
    }

    const totalIncome = payments.reduce(
      (sum, payment) => sum + payment.amount,
      0,
    );
    const totalExpenses = expenses.reduce(
      (sum, expense) => sum + expense.amount,
      0,
    );
    return {
      startDate: startDate.toISOString().slice(0, 10),
      endDate: addDaysWib(endExclusive, -1).toISOString().slice(0, 10),
      totalIncome,
      totalExpenses,
      balance: totalIncome - totalExpenses,
      incomeByMethod: [...incomeByMethod.entries()].map(([method, amount]) => ({
        method,
        amount,
      })),
      incomeByCollector: [...incomeByCollector.values()].sort((a, b) =>
        a.collectorName.localeCompare(b.collectorName),
      ),
      expensesByCategory: [...expensesByCategory.values()].sort((a, b) =>
        a.categoryName.localeCompare(b.categoryName),
      ),
      expenses,
    };
  }

  async collectorBalances() {
    const [collectors, payments, handovers] = await Promise.all([
      this.prisma.user.findMany({
        where: {
          status: 'approved',
          roles: { some: { role: { name: 'collector' } } },
        },
        select: { id: true, fullName: true },
        orderBy: { fullName: 'asc' },
      }),
      this.prisma.payment.findMany({
        where: { method: 'tunai', voidedAt: null },
        select: { receivedBy: true, amount: true },
      }),
      this.prisma.cashHandover.findMany({
        where: { voidedAt: null },
        select: { collectorId: true, amount: true },
      }),
    ]);

    const collected = new Map<string, number>();
    const deposited = new Map<string, number>();
    for (const payment of payments) {
      collected.set(
        payment.receivedBy,
        (collected.get(payment.receivedBy) ?? 0) + payment.amount,
      );
    }
    for (const handover of handovers) {
      deposited.set(
        handover.collectorId,
        (deposited.get(handover.collectorId) ?? 0) + handover.amount,
      );
    }
    return collectors.map((collector) => {
      const cashReceived = collected.get(collector.id) ?? 0;
      const cashDeposited = deposited.get(collector.id) ?? 0;
      return {
        ...collector,
        cashReceived,
        cashDeposited,
        balance: cashReceived - cashDeposited,
      };
    });
  }

  private resolveRange(query: ReportRangeDto) {
    const today = getTodayWib();
    const startDate = query.startDate
      ? this.parseBusinessDate(query.startDate)
      : today;
    const endDate = query.endDate
      ? this.parseBusinessDate(query.endDate)
      : startDate;
    if (endDate < startDate) {
      throw new BadRequestException(
        'Tanggal akhir harus sama atau setelah tanggal awal',
      );
    }
    const endExclusive = addDaysWib(endDate, 1);
    return {
      startDate,
      endExclusive,
      startInstant: new Date(startDate.getTime() - WIB_OFFSET_MS),
      endInstant: new Date(endExclusive.getTime() - WIB_OFFSET_MS),
    };
  }

  private parseBusinessDate(value: string): Date {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new BadRequestException(
        'Tanggal laporan harus berformat YYYY-MM-DD (WIB)',
      );
    }
    const date = new Date(`${value}T00:00:00.000Z`);
    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value
    ) {
      throw new BadRequestException('Tanggal laporan tidak valid');
    }
    return date;
  }
}
