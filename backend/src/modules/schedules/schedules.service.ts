import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateScheduleAdjustmentDto } from './dto/create-schedule-adjustment.dto';
import { getTodayWib, addDaysWib } from '../../common/utils/wib-date.util';

@Injectable()
export class SchedulesService {
  constructor(private readonly prisma: PrismaService) {}

  async createAdjustment(dto: CreateScheduleAdjustmentDto, adminId: string) {
    const today = getTodayWib();
    const originalDate = new Date(dto.originalDate);
    const newDate = new Date(dto.newDate);

    // Validate original date is today or future
    if (originalDate < today) {
      throw new BadRequestException('Tanggal asal tidak boleh di masa lalu');
    }

    // Validate new date is after original date
    if (newDate <= originalDate) {
      throw new BadRequestException('Tanggal baru harus setelah tanggal asal');
    }

    // Check for existing adjustment on same date/scope
    const existing = await this.prisma.scheduleAdjustment.findFirst({
      where: {
        originalDate,
        scope: dto.scope,
        areaId: dto.areaId ?? null,
        cancelledAt: null,
      },
    });
    if (existing) {
      throw new BadRequestException(
        'Sudah ada penundaan untuk cakupan dan tanggal yang sama',
      );
    }

    // Validate area if scope is area
    if (dto.scope === 'area') {
      if (!dto.areaId) {
        throw new BadRequestException('Area ID wajib diisi untuk cakupan area');
      }
      const area = await this.prisma.area.findUnique({
        where: { id: dto.areaId },
      });
      if (!area) {
        throw new NotFoundException('Wilayah tidak ditemukan');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const adjustment = await tx.scheduleAdjustment.create({
        data: {
          scope: dto.scope,
          areaId: dto.areaId,
          originalDate,
          newDate,
          reasonCategory: dto.reasonCategory,
          reasonText: dto.reasonText,
          createdBy: adminId,
        },
        include: {
          area: { select: { id: true, name: true } },
          creator: { select: { id: true, fullName: true } },
        },
      });

      // If original date is today, create PickupSkip for affected houses
      if (originalDate.getTime() === today.getTime()) {
        await this.createAdminSkipsForToday(
          tx,
          dto.scope,
          dto.areaId,
          adjustment.id,
          dto.reasonCategory,
          dto.reasonText,
        );
      }

      return adjustment;
    });
  }

  private async createAdminSkipsForToday(
    tx: any,
    scope: string,
    areaId: string | undefined,
    adjustmentId: string,
    reasonCategory: string,
    reasonText: string,
  ) {
    // Find houses affected by the adjustment
    const houseWhere: any = { deletedAt: null, isActive: true };
    if (scope === 'area' && areaId) {
      houseWhere.areaId = areaId;
    }

    const houses = await tx.house.findMany({
      where: houseWhere,
      select: { id: true },
    });

    if (houses.length === 0) return;

    const houseIds = houses.map((h: any) => h.id);
    const today = getTodayWib();

    // Get open pickup records for these houses for today
    const records = await tx.pickupRecord.findMany({
      where: {
        houseId: { in: houseIds },
        dueDate: today,
        pickupStatus: 'belum_diambil',
      },
      select: { id: true },
    });

    // Create PickupSkip with source = admin_adjustment
    for (const record of records) {
      await tx.pickupSkip.upsert({
        where: { recordId_skipDate: { recordId: record.id, skipDate: today } },
        update: {
          reason: `Ditunda admin: ${reasonCategory} - ${reasonText}`,
          source: 'admin_adjustment',
          adjustmentId,
        },
        create: {
          recordId: record.id,
          skipDate: today,
          reason: `Ditunda admin: ${reasonCategory} - ${reasonText}`,
          source: 'admin_adjustment',
          adjustmentId,
        },
      });
    }
  }

  async cancelAdjustment(id: string) {
    const adjustment = await this.prisma.scheduleAdjustment.findUnique({
      where: { id },
    });
    if (!adjustment) {
      throw new NotFoundException('Penundaan tidak ditemukan');
    }
    if (adjustment.cancelledAt) {
      throw new BadRequestException('Penundaan sudah dibatalkan');
    }

    const today = getTodayWib();
    if (adjustment.originalDate < today) {
      throw new ForbiddenException(
        'Tidak bisa membatalkan penundaan untuk tanggal yang sudah lewat',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // Cancel the adjustment
      await tx.scheduleAdjustment.update({
        where: { id },
        data: { cancelledAt: new Date() },
      });

      // Delete related admin_adjustment skips for records that are still not picked up
      await tx.pickupSkip.deleteMany({
        where: {
          adjustmentId: id,
          record: { pickupStatus: 'belum_diambil' },
        },
      });

      return { success: true };
    });
  }

  async listAdjustments() {
    return this.prisma.scheduleAdjustment.findMany({
      include: {
        area: { select: { id: true, name: true } },
        creator: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getAdjustment(id: string) {
    const adjustment = await this.prisma.scheduleAdjustment.findUnique({
      where: { id },
      include: {
        area: { select: { id: true, name: true } },
        creator: { select: { id: true, fullName: true } },
        skips: {
          include: {
            record: {
              include: {
                house: {
                  select: { id: true, ownerName: true, rt: true, gang: true },
                },
              },
            },
          },
        },
      },
    });
    if (!adjustment) {
      throw new NotFoundException('Penundaan tidak ditemukan');
    }
    return adjustment;
  }
}
