import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { addDaysWib, getTodayWib } from '../../common/utils/wib-date.util';
import { RecordPickupDto } from './dto/record-pickup.dto';
import { SkipRecordDto } from './dto/skip-record.dto';

const FEE_PER_SACK = 5000;

@Injectable()
export class PickupsRecordService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * F11 — Catat pengambilan sampah.
   *
   * Record harus milik petugas, belum diambil, lalu ditandai
   * `sudah_diambil` dengan waktu ambil dan jumlah karung.
   * Rumah yang sebelumnya di-skip boleh langsung diambil lewat sini.
   */
  async recordPickup(
    recordId: string,
    collectorId: string,
    dto: RecordPickupDto,
  ) {
    const sacksCount =
      dto.sacksCount ?? dto.sacks_count ?? dto.jumlah_karung ?? dto.bagsCount;
    if (sacksCount === undefined) {
      throw new BadRequestException('Jumlah karung wajib diisi');
    }
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.pickupRecord.findUnique({
        where: { id: recordId },
      });
      if (!record) {
        throw new NotFoundException('Catatan pengambilan tidak ditemukan');
      }
      if (record.pickupStatus === 'sudah_diambil') {
        throw new BadRequestException('Pengambilan sudah dicatat sebelumnya');
      }

      const house = await tx.house.findUnique({
        where: { id: record.houseId },
        select: { id: true, collectorId: true, nextDueDate: true },
      });
      if (!house) {
        throw new NotFoundException(
          'Rumah untuk catatan pengambilan tidak ditemukan',
        );
      }
      if (
        (house.collectorId !== null && house.collectorId !== collectorId) ||
        (record.collectorId !== null && record.collectorId !== collectorId)
      ) {
        throw new ForbiddenException('Catatan ini bukan milik petugas Anda');
      }
      if (house.collectorId === null) {
        await tx.house.updateMany({
          where: { id: house.id, collectorId: null },
          data: { collectorId },
        });
      }
      const currentHouse = await tx.house.findUnique({
        where: { id: house.id },
        select: { collectorId: true },
      });
      if (currentHouse?.collectorId !== collectorId) {
        throw new ForbiddenException(
          'Rumah ini ditugaskan kepada petugas lain',
        );
      }

      const updatedRecord = await tx.pickupRecord.update({
        where: { id: record.id },
        data: {
          collectorId,
          pickupStatus: 'sudah_diambil',
          pickedAt: new Date(),
          bagsCount: sacksCount,
          feeAmount: sacksCount * FEE_PER_SACK,
          paymentStatus: sacksCount === 0 ? 'lunas' : 'belum_bayar',
        },
        include: {
          house: {
            select: {
              id: true,
              ownerName: true,
              rt: true,
              gang: true,
              addressNote: true,
            },
          },
        },
      });

      const baseNextDueDate = house.nextDueDate ?? record.dueDate;
      await tx.house.update({
        where: { id: house.id },
        data: { nextDueDate: addDaysWib(baseNextDueDate, 7) },
      });

      return updatedRecord;
    });
  }

  /**
   * F8 — Skip rumah dengan alasan (alasan wajib), berlaku untuk hari itu.
   *
   * Jika hari ini (WIB) sudah ada skip untuk record ini, alasannya
   * diperbarui; jika belum, dibuat baris baru. Esok hari rumah muncul
   * kembali sebagai terbawa — due_date tidak berubah.
   */
  async skipRecord(recordId: string, collectorId: string, dto: SkipRecordDto) {
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.pickupRecord.findUnique({
        where: { id: recordId },
      });
      if (!record) {
        throw new NotFoundException('Catatan pengambilan tidak ditemukan');
      }
      // Rumah tanpa petugas tidak menghalangi petugas yang memiliki record.
      const house = await tx.house.findUnique({
        where: { id: record.houseId },
        select: { id: true, collectorId: true },
      });
      const houseCollector = house?.collectorId ?? null;
      if (
        (houseCollector !== null && houseCollector !== collectorId) ||
        (record.collectorId !== null && record.collectorId !== collectorId)
      ) {
        throw new ForbiddenException('Catatan ini bukan milik petugas Anda');
      }
      if (record.pickupStatus === 'sudah_diambil') {
        throw new BadRequestException(
          'Rumah sudah diambil, tidak bisa di-skip',
        );
      }
      // Petugas otomatis menjadi collectorId bila rumah belum punya petugas.
      if (house !== null && houseCollector === null) {
        await tx.house.updateMany({
          where: { id: house.id, collectorId: null },
          data: { collectorId },
        });
      }

      const today = getTodayWib();
      return tx.pickupSkip.upsert({
        where: { recordId_skipDate: { recordId: record.id, skipDate: today } },
        update: { reason: dto.reason },
        create: {
          recordId: record.id,
          skipDate: today,
          reason: dto.reason,
        },
      });
    });
  }
}
