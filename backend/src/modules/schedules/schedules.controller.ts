import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SchedulesService } from './schedules.service';
import { CreateScheduleAdjustmentDto } from './dto/create-schedule-adjustment.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@Controller('admin/schedules')
export class SchedulesController {
  constructor(private readonly schedulesService: SchedulesService) {}

  @Get()
  listAdjustments() {
    return this.schedulesService.listAdjustments();
  }

  @Get(':id')
  getAdjustment(@Param('id') id: string) {
    return this.schedulesService.getAdjustment(id);
  }

  @Post()
  createAdjustment(
    @Body() dto: CreateScheduleAdjustmentDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.schedulesService.createAdjustment(dto, adminId);
  }

  @Post(':id/cancel')
  cancelAdjustment(@Param('id') id: string) {
    return this.schedulesService.cancelAdjustment(id);
  }
}