import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateScheduleAdjustmentDto } from './dto/create-schedule-adjustment.dto';
import { getTodayWib, toWibDateString } from '../../common/utils/wib-date.util';

@Injectable()
export class SchedulesService {
  constructor(private readonly prisma: PrismaService) {}

  async createAdjustment(dto: CreateScheduleAdjustmentDto, adminId: string) {
    const today = getTodayWib();
    const originalDate = new Date(dto.originalDate);
    const newDate = new Date(dto.newDate);

    // Normalisasi tanggal bisnis WIB (`@db.Date`, 00:00 UTC) agar cocok dengan dueDate.
    const originalDateWib = new Date(
      `${toWibDateString(originalDate)}T00:00:00.000Z`,
    );
    const newDateWib = new Date(`${toWibDateString(newDate)}T00:00:00.000Z`);

    // Validate original date is today or future
    if (originalDateWib < today) {
      throw new BadRequestException('Tanggal asal tidak boleh di masa lalu');
    }

    // Validate new date is after original date
    if (newDateWib <= originalDateWib) {
      throw new BadRequestException('Tanggal baru harus setelah tanggal asal');
    }

    // Check for existing adjustment on same date/scope
    const existing = await this.prisma.scheduleAdjustment.findFirst({
      where: {
        originalDate: originalDateWib,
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
          originalDate: originalDateWib,
          newDate: newDateWib,
          reasonCategory: dto.reasonCategory,
          reasonText: dto.reasonText,
          createdBy: adminId,
        },
        include: {
          area: { select: { id: true, name: true } },
          creator: { select: { id: true, fullName: true } },
        },
      });

      // Terapkan penundaan ke PickupRecord & PickupSkip untuk tanggal asal -> tanggal baru
      await this.applyAdjustmentToRecords(
        tx,
        dto.scope,
        dto.areaId,
        adjustment.id,
        originalDateWib,
        newDateWib,
        dto.reasonCategory,
        dto.reasonText,
      );

      return adjustment;
    });
  }

  private async applyAdjustmentToRecords(
    tx: Prisma.TransactionClient,
    scope: string,
    areaId: string | undefined,
    adjustmentId: string,
    originalDateWib: Date,
    newDateWib: Date,
    reasonCategory: string,
    reasonText: string,
  ) {
    const houseWhere: Prisma.HouseWhereInput = {
      deletedAt: null,
      isActive: true,
    };
    if (scope === 'area' && areaId) {
      houseWhere.areaId = areaId;
    }

    const houses = await tx.house.findMany({
      where: houseWhere,
      select: {
        id: true,
        collectorId: true,
        pickupDay: true,
        nextDueDate: true,
      },
    });

    if (houses.length === 0) return;

    const houseIds = houses.map((h) => h.id);
    const reason = `Ditunda admin: ${reasonCategory} - ${reasonText}`;
    const updatedAt = new Date();

    // 1. Cari PickupRecord yang sudah ada pada tanggal asal (termasuk terbawa) dan belum diambil
    const openRecords = await tx.pickupRecord.findMany({
      where: {
        houseId: { in: houseIds },
        dueDate: { lte: originalDateWib },
        pickupStatus: 'belum_diambil',
      },
      select: { id: true, houseId: true },
    });

    const handledHouseIds = new Set<string>();
    const updatedRecordIds: string[] = [];

    for (const record of openRecords) {
      handledHouseIds.add(record.houseId);

      // Buat PickupSkip untuk tanggal asal (Sabtu)
      await tx.pickupSkip.upsert({
        where: {
          recordId_skipDate: { recordId: record.id, skipDate: originalDateWib },
        },
        update: {
          reason,
          source: 'admin_adjustment',
          adjustmentId,
        },
        create: {
          recordId: record.id,
          skipDate: originalDateWib,
          reason,
          source: 'admin_adjustment',
          adjustmentId,
        },
      });

      // Pindahkan PickupRecord ke tanggal baru jika belum ada record pada newDateWib
      const existingTarget = await tx.pickupRecord.findUnique({
        where: {
          houseId_dueDate: { houseId: record.houseId, dueDate: newDateWib },
        },
        select: { id: true },
      });
      if (!existingTarget) {
        await tx.pickupRecord.update({
          where: { id: record.id },
          data: { dueDate: newDateWib, updatedAt },
        });
      }
      updatedRecordIds.push(record.id);
    }

    // 2. Untuk rumah yang jadwalnya jatuh pada originalDateWib namun belum punya PickupRecord
    //    (mis. petugas belum klik Mulai atau penundaan dibuat sebelumnya), buat PickupRecord
    //    pada newDateWib beserta PickupSkip pada originalDateWib agar tetap muncul di hari baru.
    const originalDay = originalDateWib.getUTCDay();
    for (const house of houses) {
      if (handledHouseIds.has(house.id)) continue;
      if (house.collectorId === null) continue;
      if (house.pickupDay !== originalDay) continue;
      if (house.nextDueDate !== null && house.nextDueDate > originalDateWib) {
        continue;
      }

      const targetRecord = await tx.pickupRecord.upsert({
        where: {
          houseId_dueDate: { houseId: house.id, dueDate: newDateWib },
        },
        create: {
          houseId: house.id,
          collectorId: house.collectorId,
          dueDate: newDateWib,
          pickupStatus: 'belum_diambil',
          paymentStatus: 'belum_bayar',
          feeAmount: 0,
        },
        update: {},
      });

      await tx.pickupSkip.upsert({
        where: {
          recordId_skipDate: {
            recordId: targetRecord.id,
            skipDate: originalDateWib,
          },
        },
        update: {
          reason,
          source: 'admin_adjustment',
          adjustmentId,
        },
        create: {
          recordId: targetRecord.id,
          skipDate: originalDateWib,
          reason,
          source: 'admin_adjustment',
          adjustmentId,
        },
      });
      updatedRecordIds.push(targetRecord.id);
    }

    if (updatedRecordIds.length > 0) {
      await tx.pickupRecord.updateMany({
        where: { id: { in: updatedRecordIds } },
        data: { updatedAt },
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

      // Capture affected records before deleting skips so incremental pull sees the reversal.
      const affectedSkips = await tx.pickupSkip.findMany({
        where: {
          adjustmentId: id,
          record: { pickupStatus: 'belum_diambil' },
        },
        select: {
          recordId: true,
          record: { select: { id: true, houseId: true, dueDate: true } },
        },
      });

      // Delete related admin_adjustment skips for records that are still not picked up
      await tx.pickupSkip.deleteMany({
        where: {
          adjustmentId: id,
          record: { pickupStatus: 'belum_diambil' },
        },
      });

      // Kembalikan dueDate record yang sempat digeser ke newDate -> originalDate
      for (const skip of affectedSkips) {
        if (
          skip.record &&
          skip.record.dueDate &&
          skip.record.dueDate.getTime() === adjustment.newDate.getTime()
        ) {
          const existingOrig = await tx.pickupRecord.findUnique({
            where: {
              houseId_dueDate: {
                houseId: skip.record.houseId,
                dueDate: adjustment.originalDate,
              },
            },
            select: { id: true },
          });
          if (!existingOrig) {
            await tx.pickupRecord.update({
              where: { id: skip.record.id },
              data: { dueDate: adjustment.originalDate },
            });
          }
        }
      }

      const recordIds = [
        ...new Set(affectedSkips.map((skip) => skip.recordId)),
      ];
      if (recordIds.length > 0) {
        await tx.pickupRecord.updateMany({
          where: { id: { in: recordIds } },
          data: { updatedAt: new Date() },
        });
      }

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
