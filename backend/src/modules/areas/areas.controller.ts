import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Param,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AreasService } from './areas.service';
import { CreateAreaDto } from './dto/create-area.dto';
import { UpdateAreaDto } from './dto/update-area.dto';
import { AssignCollectorDto } from './dto/assign-collector.dto';
import { SaveRouteDto } from './dto/save-route.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@Controller('admin/areas')
export class AreasController {
  constructor(private readonly areasService: AreasService) {}

  @Get()
  listAreas() {
    return this.areasService.listAreas();
  }

  @Post()
  createArea(@Body() dto: CreateAreaDto) {
    return this.areasService.createArea(dto);
  }

  @Patch(':id')
  updateArea(@Param('id') id: string, @Body() dto: UpdateAreaDto) {
    return this.areasService.updateArea(id, dto);
  }

  @Delete(':id')
  async removeArea(@Param('id') id: string) {
    await this.areasService.removeArea(id);
    return { success: true, message: 'Wilayah berhasil dihapus' };
  }

  @Post(':id/assign-collector')
  assignCollector(
    @Param('id') areaId: string,
    @Body() dto: AssignCollectorDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.areasService.assignCollector(areaId, dto, adminId);
  }

  @Delete(':id/collectors/:collectorId')
  removeCollector(
    @Param('id') areaId: string,
    @Param('collectorId') collectorId: string,
  ) {
    return this.areasService.removeCollector(areaId, collectorId);
  }

  @Get(':id/route')
  getRoute(@Param('id') areaId: string) {
    return this.areasService.getRoute(areaId);
  }

  @Post(':id/route')
  saveRoute(@Param('id') areaId: string, @Body() dto: SaveRouteDto) {
    return this.areasService.saveRoute(areaId, dto);
  }

  @Get(':id/history')
  getAssignmentHistory(@Param('id') areaId: string) {
    return this.areasService.getAreaAssignmentHistory(areaId);
  }
}
