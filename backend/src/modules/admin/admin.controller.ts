import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AdminService } from './admin.service';
import { SetKasbonLimitDto } from './dto/set-kasbon-limit.dto';
import { ReassignHouseDto } from './dto/reassign-house.dto';
import { ListValidationsDto } from './dto/list-validations.dto';
import { RejectValidationDto } from './dto/reject-validation.dto';

@Roles('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('pending')
  getPendingUsers() {
    return this.adminService.getPendingUsers();
  }

  @Get('houses')
  getHouses() {
    return this.adminService.getHouses();
  }

  @Get('collectors')
  getCollectors() {
    return this.adminService.getCollectors();
  }

  @Get('stats')
  getStats() {
    return this.adminService.getStats();
  }

  @Patch('approve/:userId')
  approveUser(
    @Param('userId') userId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.approveUser(userId, adminId);
  }

  @Patch('reject/:userId')
  rejectUser(
    @Param('userId') userId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.rejectUser(userId, adminId);
  }

  @Patch('houses/:id/reassign')
  reassignHouse(@Param('id') houseId: string, @Body() dto: ReassignHouseDto) {
    return this.adminService.reassignHouse(houseId, dto.newCollectorId);
  }

  @Get('settings')
  getSettings() {
    return this.adminService.getSettings();
  }

  @Patch('settings/kasbon-limit')
  setKasbonLimit(
    @Body() dto: SetKasbonLimitDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.setKasbonLimit(dto.value, adminId);
  }

  @Get('validations')
  listValidations(@Query() query: ListValidationsDto) {
    return this.adminService.listValidations(query);
  }

  @Get('validations/summary')
  validationsSummary() {
    return this.adminService.validationsSummary();
  }

  @Get('validations/:id')
  validationDetail(@Param('id') id: string) {
    return this.adminService.validationDetail(id);
  }

  @Post('validations/:id/accept')
  acceptValidation(@Param('id') id: string, @CurrentUser('id') adminId: string) {
    return this.adminService.acceptValidation(id, adminId);
  }

  @Post('validations/:id/reject')
  rejectValidation(
    @Param('id') id: string,
    @Body() dto: RejectValidationDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.rejectValidation(id, dto.reason, adminId);
  }
}
