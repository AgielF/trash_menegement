import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateAreaDto } from './dto/create-area.dto';
import { UpdateAreaDto } from './dto/update-area.dto';
import { AssignCollectorDto } from './dto/assign-collector.dto';
import { SaveRouteDto } from './dto/save-route.dto';

const areaInclude: Prisma.AreaInclude = {
  collectors: {
    include: {
      collector: { select: { id: true, fullName: true, email: true } },
    },
  },
  houses: {
    where: { deletedAt: null, isActive: true },
    select: { id: true, ownerName: true, routeOrder: true },
    orderBy: { routeOrder: 'asc' },
  },
};

@Injectable()
export class AreasService {
  constructor(private readonly prisma: PrismaService) {}

  async listAreas() {
    return this.prisma.area.findMany({
      where: { isActive: true },
      include: areaInclude,
      orderBy: { name: 'asc' },
    });
  }

  async createArea(dto: CreateAreaDto) {
    const existing = await this.prisma.area.findUnique({ where: { name: dto.name } });
    if (existing) {
      throw new BadRequestException('Nama wilayah sudah digunakan');
    }
    return this.prisma.area.create({
      data: { name: dto.name },
      include: areaInclude,
    });
  }

  async updateArea(id: string, dto: UpdateAreaDto) {
    const area = await this.prisma.area.findUnique({ where: { id } });
    if (!area) {
      throw new NotFoundException('Wilayah tidak ditemukan');
    }
    if (dto.name && dto.name !== area.name) {
      const existing = await this.prisma.area.findUnique({ where: { name: dto.name } });
      if (existing) {
        throw new BadRequestException('Nama wilayah sudah digunakan');
      }
    }
    return this.prisma.area.update({
      where: { id },
      data: {
        name: dto.name,
        routeNotes: dto.routeNotes,
        isActive: dto.isActive,
      },
      include: areaInclude,
    });
  }

  async removeArea(id: string) {
    const housesCount = await this.prisma.house.count({ where: { areaId: id } });
    if (housesCount > 0) {
      throw new BadRequestException('Wilayah tidak bisa dihapus karena masih memiliki rumah');
    }
    await this.prisma.areaCollector.deleteMany({ where: { areaId: id } });
    return this.prisma.area.delete({ where: { id } });
  }

  async assignCollector(areaId: string, dto: AssignCollectorDto, adminId: string) {
    const area = await this.prisma.area.findUnique({
      where: { id: areaId },
      include: { collectors: true },
    });
    if (!area) {
      throw new NotFoundException('Wilayah tidak ditemukan');
    }

    const collector = await this.prisma.user.findUnique({
      where: { id: dto.collectorId },
      include: { roles: { include: { role: true } } },
    });
    if (!collector || collector.status !== 'approved') {
      throw new BadRequestException('Petugas tidak ditemukan atau belum disetujui');
    }
    if (!collector.roles.some((ur) => ur.role.name === 'collector')) {
      throw new BadRequestException('User tersebut bukan petugas (collector)');
    }

    // Multi-Collector: 1 RT dapat ditugaskan ke banyak petugas, jadi tidak ada
    // batasan kolektor lain sebelumnya (check "sudah memegang wilayah" dihapus).

    return this.prisma.$transaction(async (tx) => {
      // Close previous assignment history if any (area memiliki petugas sebelumnya)
      if (area.collectors.length > 0) {
        await tx.areaAssignmentHistory.updateMany({
          where: { areaId, endedAt: null },
          data: { endedAt: new Date() },
        });
      }

      // Create new assignment history
      await tx.areaAssignmentHistory.create({
        data: {
          areaId,
          collectorId: dto.collectorId,
          startedAt: new Date(),
          changedBy: adminId,
        },
      });

      // Upsert relasi petugas ke wilayah (bisa banyak petugas per wilayah)
      await tx.areaCollector.upsert({
        where: { areaId_collectorId: { areaId, collectorId: dto.collectorId } },
        create: { areaId, collectorId: dto.collectorId },
        update: {},
      });

      // Update all houses in this area to new collector (House.collectorId tetap dipakai)
      await tx.house.updateMany({
        where: { areaId, deletedAt: null },
        data: { collectorId: dto.collectorId },
      });

      // Update open pickup records to new collector
      await tx.pickupRecord.updateMany({
        where: { house: { areaId }, pickupStatus: 'belum_diambil' },
        data: { collectorId: dto.collectorId },
      });

      return tx.area.findUniqueOrThrow({
        where: { id: areaId },
        include: areaInclude,
      });
    });
  }

  async removeCollector(areaId: string, collectorId: string) {
    await this.prisma.areaCollector.deleteMany({ where: { areaId, collectorId } });
    return this.prisma.area.findUniqueOrThrow({
      where: { id: areaId },
      include: areaInclude,
    });
  }

  async saveRoute(areaId: string, dto: SaveRouteDto) {
    const area = await this.prisma.area.findUnique({ where: { id: areaId } });
    if (!area) {
      throw new NotFoundException('Wilayah tidak ditemukan');
    }

    // Validate all houses belong to this area
    const houseIds = dto.orderedHouseIds;
    const houses = await this.prisma.house.findMany({
      where: { id: { in: houseIds }, areaId, deletedAt: null },
      select: { id: true },
    });
    if (houses.length !== houseIds.length) {
      throw new BadRequestException('Beberapa rumah tidak milik wilayah ini');
    }

    // Validate unique route orders
    const orders = houseIds.map((_, i) => i + 1);
    if (new Set(orders).size !== orders.length) {
      throw new BadRequestException('Urutan rute tidak boleh duplikat');
    }

    return this.prisma.$transaction(async (tx) => {
      // Update route_order for each house
      for (let i = 0; i < houseIds.length; i++) {
        await tx.house.update({
          where: { id: houseIds[i] },
          data: { routeOrder: i + 1 },
        });
      }

      // Update route_notes
      await tx.area.update({
        where: { id: areaId },
        data: { routeNotes: dto.routeNotes },
      });

      return { success: true };
    });
  }

  async getRoute(areaId: string) {
    const area = await this.prisma.area.findUnique({
      where: { id: areaId },
      include: {
        houses: {
          where: { deletedAt: null, isActive: true },
          select: { id: true, ownerName: true, rt: true, gang: true, routeOrder: true },
          orderBy: { routeOrder: 'asc' },
        },
      },
    });
    if (!area) {
      throw new NotFoundException('Wilayah tidak ditemukan');
    }
    return area;
  }

  async getAreaAssignmentHistory(areaId: string) {
    return this.prisma.areaAssignmentHistory.findMany({
      where: { areaId },
      include: {
        collector: { select: { id: true, fullName: true } },
        changedByUser: { select: { id: true, fullName: true } },
      },
      orderBy: { startedAt: 'desc' },
    });
  }
}