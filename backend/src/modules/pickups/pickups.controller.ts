import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PickupsService } from './pickups.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RecordPickupDto } from './dto/record-pickup.dto';
import { SkipRecordDto } from './dto/skip-record.dto';
import { StatsQueryDto } from './dto/stats-query.dto';
import { getTodayWib } from '../../common/utils/wib-date.util';

@UseGuards(JwtAuthGuard)
@Controller('pickups')
export class PickupsController {
  constructor(
    private readonly pickupsService: PickupsService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('start-day')
  startDay(@CurrentUser('id') collectorId: string) {
    return this.pickupsService.startDay(collectorId);
  }

  @Get('today')
  getTodayHouses(@CurrentUser('id') collectorId: string) {
    return this.pickupsService.getTodayHouses(collectorId);
  }

  @Get('today/admin-adjustments')
  getAdminAdjustments(@CurrentUser('id') collectorId: string) {
    const today = getTodayWib();
    return this.prisma.pickupRecord.findMany({
      where: {
        collectorId,
        house: { deletedAt: null },
        pickupStatus: 'belum_diambil',
        skips: { some: { skipDate: today, source: 'admin_adjustment' } },
      },
      include: {
        house: {
          select: {
            id: true,
            ownerName: true,
            rt: true,
            gang: true,
            routeOrder: true,
          },
        },
        skips: { where: { skipDate: today, source: 'admin_adjustment' } },
      },
      orderBy: [
        { house: { routeOrder: 'asc' } },
        { dueDate: 'asc' },
      ],
    });
  }

  @Get('stats')
  getStats(
    @Query() query: StatsQueryDto,
    @CurrentUser('id') collectorId: string,
  ) {
    // Nilai sudah divalidasi class-validator (`today|week|month`).
    const range = (query.range ?? 'today') as 'today' | 'week' | 'month';
    return this.pickupsService.getStats(collectorId, range);
  }

  @Patch(':id/pickup')
  recordPickup(
    @Param('id') recordId: string,
    @Body() dto: RecordPickupDto,
    @CurrentUser('id') collectorId: string,
  ) {
    return this.pickupsService.recordPickup(recordId, collectorId, dto);
  }

  @Post(':id/skip')
  skipRecord(
    @Param('id') recordId: string,
    @Body() dto: SkipRecordDto,
    @CurrentUser('id') collectorId: string,
  ) {
    return this.pickupsService.skipRecord(recordId, collectorId, dto);
  }
}
