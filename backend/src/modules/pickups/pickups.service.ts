import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RecordPickupDto } from './dto/record-pickup.dto';
import { SkipRecordDto } from './dto/skip-record.dto';
import {
  STORAGE_SERVICE,
  type StorageService,
} from '../../common/storage/storage.service';
import type { AuthenticatedUser } from '../auth/jwt.strategy';
import { PickupsPhotoService } from './pickups-photo.service';
import { PickupsRecordService } from './pickups-record.service';
import { PickupsScheduleService } from './pickups-schedule.service';
import { PickupsStatsService } from './pickups-stats.service';

/** Orkestrator utama pickup; logika spesifik dipindahkan ke service terpisah. */
@Injectable()
export class PickupsService {
  private readonly records: PickupsRecordService;
  private readonly schedule: PickupsScheduleService;
  private readonly stats: PickupsStatsService;
  private readonly photos: PickupsPhotoService;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
  ) {
    this.records = new PickupsRecordService(prisma);
    this.schedule = new PickupsScheduleService(prisma);
    this.stats = new PickupsStatsService(prisma, this.schedule);
    this.photos = new PickupsPhotoService(prisma, storage);
  }

  async startDay(collectorId: string) {
    return this.schedule.startDay(collectorId);
  }

  async recordPickup(
    recordId: string,
    collectorId: string,
    dto: RecordPickupDto,
  ) {
    return this.records.recordPickup(recordId, collectorId, dto);
  }

  async skipRecord(recordId: string, collectorId: string, dto: SkipRecordDto) {
    return this.records.skipRecord(recordId, collectorId, dto);
  }

  async getStats(collectorId: string, range: 'today' | 'week' | 'month') {
    return this.stats.getStats(collectorId, range);
  }

  async getTodayHouses(collectorId: string) {
    return this.schedule.getTodayHouses(collectorId);
  }

  async getMySchedule(collectorId: string) {
    return this.schedule.getMySchedule(collectorId);
  }

  async uploadSubmissionPhoto(
    id: string,
    file: Express.Multer.File | undefined,
    user: AuthenticatedUser,
  ) {
    return this.photos.uploadSubmissionPhoto(id, file, user);
  }

  async getSubmissionPhoto(id: string, user: AuthenticatedUser) {
    return this.photos.getSubmissionPhoto(id, user);
  }
}
