import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ReportRangeDto } from './dto/report-range.dto';
import { ReportsService } from './reports.service';

@Roles('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('cash')
  cashReport(@Query() query: ReportRangeDto) {
    return this.reportsService.cashReport(query);
  }

  @Get('collector-balances')
  collectorBalances() {
    return this.reportsService.collectorBalances();
  }
}
