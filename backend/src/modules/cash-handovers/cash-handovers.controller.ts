import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateCashHandoverDto } from './dto/create-cash-handover.dto';
import { VoidCashHandoverDto } from './dto/void-cash-handover.dto';
import { CashHandoversService } from './cash-handovers.service';

@Roles('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('cash-handovers')
export class CashHandoversController {
  constructor(private readonly cashHandoversService: CashHandoversService) {}

  @Get()
  list() {
    return this.cashHandoversService.list();
  }

  @Post()
  create(
    @Body() dto: CreateCashHandoverDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.cashHandoversService.create(dto, adminId);
  }

  @Patch(':id/void')
  void(
    @Param('id') id: string,
    @Body() dto: VoidCashHandoverDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.cashHandoversService.void(id, dto.reason, adminId);
  }
}
