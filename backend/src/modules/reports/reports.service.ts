import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  addDaysWib,
  getTodayWib,
  WIB_OFFSET_MS,
} from '../../common/utils/wib-date.util';
import { ReportRangeDto } from './dto/report-range.dto';
import { aggregateExpenseItems } from '../expenses/expense-items.util';

/** Rincian satu sumber dana kas per petugas (Payment + PickupRecord + House). */
export interface CollectorCashSource {
  paymentId: string;
  recordId: string;
  amount: number;
  method: string;
  verificationStatus: string;
  paidAt: string;
  note: string | null;
  pickupStatus: string;
  paymentStatus: string;
  pickedAt: string | null;
  dueDate: string;
  bagsCount: number | null;
  feeAmount: number;
  house: {
    id: string;
    ownerName: string;
    rt: string;
    gang: string;
    addressNote: string | null;
    routeOrder: number | null;
  };
}

function mapCashSource(payment: {
  id: string;
  recordId: string;
  amount: number;
  method: string;
  verificationStatus: string;
  paidAt: Date;
  note: string | null;
  record: {
    pickupStatus: string;
    paymentStatus: string;
    pickedAt: Date | null;
    dueDate: Date;
    bagsCount: number | null;
    feeAmount: number;
    house: {
      id: string;
      ownerName: string;
      rt: string;
      gang: string;
      addressNote: string | null;
      routeOrder: number | null;
      deletedAt: Date | null;
    };
  };
}): CollectorCashSource {
  const record = payment.record;
  const house = record.house;
  return {
    paymentId: payment.id,
    recordId: payment.recordId,
    amount: payment.amount,
    method: payment.method,
    verificationStatus: payment.verificationStatus,
    paidAt: payment.paidAt.toISOString(),
    note: payment.note,
    pickupStatus: record.pickupStatus,
    paymentStatus: record.paymentStatus,
    pickedAt: record.pickedAt ? record.pickedAt.toISOString() : null,
    dueDate: record.dueDate.toISOString(),
    bagsCount: record.bagsCount,
    feeAmount: record.feeAmount,
    house: {
      id: house.id,
      ownerName: house.ownerName,
      rt: house.rt,
      gang: house.gang,
      addressNote: house.addressNote,
      routeOrder: house.routeOrder,
    },
  };
}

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
          // Hanya record yang sudah divalidasi admin / legacy.
          record: {
            OR: [{ validationStatus: 'diterima' }, { validationStatus: 'legacy' }],
          },
        },
        select: {
          amount: true,
          method: true,
          receivedBy: true,
          receiver: { select: { fullName: true } },
        },
      }),
      this.prisma.expense.findMany({
        where: {
          voidedAt: null,
          expenseDate: { gte: startDate, lt: endExclusive },
        },
        include: { category: true, items: true },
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
      // A1: pemasukan per petugas menurut PENERIMA UANG (receivedBy).
      const collectorId = payment.receivedBy;
      const row = incomeByCollector.get(collectorId) ?? {
        collectorId,
        collectorName: payment.receiver.fullName,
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
    const itemAggregation = aggregateExpenseItems(
      expenses.flatMap((expense) =>
        expense.items.map((item) => ({
          ...item,
          expenseId: expense.id,
          createdAt: expense.createdAt,
        })),
      ),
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
      purchasesByItem: itemAggregation.purchasesByItem,
      itemizedAmount: itemAggregation.itemizedAmount,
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
        where: {
          method: 'tunai',
          voidedAt: null,
          // Hanya validated/legacy + exclude rumah di-soft-delete.
          record: {
            OR: [{ validationStatus: 'diterima' }, { validationStatus: 'legacy' }],
            house: { deletedAt: null },
          },
        },
        include: {
          record: {
            include: {
              house: {
                select: {
                  id: true,
                  ownerName: true,
                  rt: true,
                  gang: true,
                  addressNote: true,
                  routeOrder: true,
                  deletedAt: true,
                },
              },
            },
          },
        },
        orderBy: { paidAt: 'desc' },
      }),
      this.prisma.cashHandover.findMany({
        where: { voidedAt: null },
        select: { collectorId: true, amount: true },
      }),
    ]);

    const collected = new Map<string, number>();
    const deposited = new Map<string, number>();
    const sourcesByCollector = new Map<string, CollectorCashSource[]>();
    for (const payment of payments) {
      collected.set(
        payment.receivedBy,
        (collected.get(payment.receivedBy) ?? 0) + payment.amount,
      );
      const list = sourcesByCollector.get(payment.receivedBy) ?? [];
      list.push(mapCashSource(payment));
      sourcesByCollector.set(payment.receivedBy, list);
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
        // Rincian asal dana (Payment + PickupRecord + House) — hanya sumber `cashReceived`.
        cashSources: sourcesByCollector.get(collector.id) ?? [],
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
