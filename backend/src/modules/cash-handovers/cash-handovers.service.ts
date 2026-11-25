import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WIB_OFFSET_MS } from '../../common/utils/wib-date.util';
import { CreateCashHandoverDto } from './dto/create-cash-handover.dto';

@Injectable()
export class CashHandoversService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.cashHandover.findMany({
      take: 100,
      orderBy: { handedOverAt: 'desc' },
      include: {
        collector: { select: { id: true, fullName: true } },
        receiver: { select: { id: true, fullName: true } },
      },
    });
  }

  async create(dto: CreateCashHandoverDto, receivedBy: string) {
    const collector = await this.prisma.user.findFirst({
      where: {
        id: dto.collectorId,
        status: 'approved',
        roles: { some: { role: { name: 'collector' } } },
      },
      select: { id: true },
    });
    if (!collector)
      throw new NotFoundException(
        'Petugas tidak ditemukan atau belum disetujui',
      );

    const handedOverAt = this.parseWibInstant(dto.handedOverAt);
    if (handedOverAt.getTime() > Date.now()) {
      throw new BadRequestException('Waktu setoran tidak boleh di masa depan');
    }

    return this.prisma.cashHandover.create({
      data: {
        collectorId: collector.id,
        amount: dto.amount,
        handedOverAt,
        receivedBy,
        note: dto.note?.trim() || null,
      },
      include: {
        collector: { select: { id: true, fullName: true } },
        receiver: { select: { id: true, fullName: true } },
      },
    });
  }

  async void(id: string, reason: string, voidedBy: string) {
    const cleanReason = reason.trim();
    if (!cleanReason)
      throw new BadRequestException('Alasan pembatalan wajib diisi');
    const handover = await this.prisma.cashHandover.findUnique({
      where: { id },
    });
    if (!handover) throw new NotFoundException('Setoran tunai tidak ditemukan');
    if (handover.voidedAt)
      throw new BadRequestException('Setoran sudah dibatalkan');
    return this.prisma.cashHandover.update({
      where: { id },
      data: { voidedAt: new Date(), voidedBy, voidReason: cleanReason },
      include: {
        collector: { select: { id: true, fullName: true } },
        receiver: { select: { id: true, fullName: true } },
      },
    });
  }

  private parseWibInstant(value?: string): Date {
    if (!value) return new Date();
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException('Waktu setoran tidak valid');
    }
    // Date-only values represent midnight in WIB; datetime values retain their
    // explicit timezone (the frontend sends ISO timestamps).
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const businessDate = new Date(`${value}T00:00:00.000Z`);
      if (
        Number.isNaN(businessDate.getTime()) ||
        businessDate.toISOString().slice(0, 10) !== value
      ) {
        throw new BadRequestException('Tanggal setoran tidak valid');
      }
      return new Date(businessDate.getTime() - WIB_OFFSET_MS);
    }
    return parsed;
  }
}
