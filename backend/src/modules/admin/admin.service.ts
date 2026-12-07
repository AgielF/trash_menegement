import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { ListValidationsDto } from './dto/list-validations.dto';

export const KASBON_LIMIT_KEY = 'kasbon_limit_amount';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  /** Cari satu user ber-role admin (fallback untuk identifikasi admin tanpa JWT). */
  private async findFirstAdminId(): Promise<string | null> {
    const admin = await this.prisma.user.findFirst({
      where: { roles: { some: { role: { name: 'admin' } } } },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });
    return admin?.id ?? null;
  }

  async getPendingUsers() {
    return this.prisma.user.findMany({
      where: { status: 'pending' },
      select: {
        id: true,
        fullName: true,
        email: true,
        createdAt: true,
        roles: { select: { role: { select: { name: true } } } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async getHouses() {
    return this.prisma.house.findMany({
      where: { deletedAt: null },
      include: {
        collector: { select: { id: true, fullName: true, email: true } },
        area: {
          include: {
            collectors: {
              include: {
                collector: { select: { id: true, fullName: true, email: true } },
              },
            },
          },
        },
      },
      orderBy: [{ rt: 'asc' }, { gang: 'asc' }, { ownerName: 'asc' }],
    });
  }

  async getCollectors() {
    return this.prisma.user.findMany({
      where: {
        status: 'approved',
        roles: { some: { role: { name: 'collector' } } },
      },
      select: { id: true, fullName: true, email: true },
      orderBy: [{ fullName: 'asc' }, { email: 'asc' }],
    });
  }

  async getStats() {
    const [totalHouses, totalCollectors, pendingUsers] = await Promise.all([
      this.prisma.house.count({ where: { deletedAt: null, isActive: true } }),
      this.prisma.user.count({
        where: {
          status: 'approved',
          roles: { some: { role: { name: 'collector' } } },
        },
      }),
      this.prisma.user.count({ where: { status: 'pending' } }),
    ]);

    return { totalHouses, totalCollectors, pendingUsers };
  }

  async approveUser(userId: string, adminId?: string) {
    return this.decideUser(userId, 'approved', adminId);
  }

  async rejectUser(userId: string, adminId?: string) {
    return this.decideUser(userId, 'rejected', adminId);
  }

  private async decideUser(
    userId: string,
    status: 'approved' | 'rejected',
    adminId?: string,
  ) {
    const target = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!target) {
      throw new NotFoundException('User tidak ditemukan');
    }
    if (target.status !== 'pending') {
      throw new BadRequestException(`User sudah berstatus ${target.status}`);
    }

    const approverId = adminId ?? (await this.findFirstAdminId());
    if (!approverId) {
      throw new NotFoundException('Belum ada user ber-role admin');
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        status,
        approvedById: approverId,
        approvedAt: new Date(),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        status: true,
        approvedById: true,
        approvedAt: true,
      },
    });
  }

  /**
   * F15 — Pindahkan rumah ke petugas lain.
   *
   * Rumah ganti pemilik, dan semua catatan yang masih terbuka
   * (`belum_diambil`) ikut pindah ke petugas tujuan. Catatan yang sudah
   * diambil tetap atas nama petugas saat itu.
   */
  async reassignHouse(houseId: string, newCollectorId: string) {
    const house = await this.prisma.house.findFirst({
      where: { id: houseId, deletedAt: null },
    });
    if (!house) {
      throw new NotFoundException('Rumah tidak ditemukan');
    }
    if (house.collectorId === newCollectorId) {
      throw new BadRequestException('Rumah sudah milik petugas tersebut');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: newCollectorId },
      include: { roles: { include: { role: true } } },
    });
    if (!target || target.status !== 'approved') {
      throw new BadRequestException('Petugas tujuan belum disetujui admin');
    }
    if (!target.roles.some((userRole) => userRole.role.name === 'collector')) {
      throw new BadRequestException('User tujuan bukan ber-role collector');
    }

    return this.prisma.$transaction(async (tx) => {
      const reassigned = await tx.house.update({
        where: { id: house.id },
        data: { collectorId: newCollectorId },
        include: {
          collector: {
            select: { id: true, fullName: true, email: true },
          },
        },
      });

      await tx.pickupRecord.updateMany({
        where: { houseId: house.id, pickupStatus: 'belum_diambil' },
        data: { collectorId: newCollectorId },
      });

      return reassigned;
    });
  }

  /**
   * F16 — Baca pengaturan global.
   */
  async getSettings() {
    const settings = await this.prisma.setting.findMany({
      orderBy: { key: 'asc' },
    });
    const kasbonLimit = settings.find((s) => s.key === KASBON_LIMIT_KEY);

    return {
      kasbonLimit: kasbonLimit ? Number(kasbonLimit.value) : null,
      items: settings,
    };
  }

  /**
   * F16 — Ubah batas kasbon global (nominal rupiah, berlaku semua rumah).
   */
  async setKasbonLimit(value: number, adminId: string) {
    return this.prisma.setting.upsert({
      where: { key: KASBON_LIMIT_KEY },
      create: {
        key: KASBON_LIMIT_KEY,
        value: String(value),
        updatedBy: adminId,
      },
      update: { value: String(value), updatedBy: adminId },
    });
  }

  // ---- Transparansi pengambilan: validasi admin ----

  async listValidations(query: ListValidationsDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const search = (query.search ?? query.q ?? '').trim();
    const where = {
      ...(query.status !== undefined ? { status: query.status } : {}),
      // Cari nama rumah / nama petugas (case-insensitive contains).
      ...(search !== ''
        ? {
            OR: [
              { record: { house: { ownerName: { contains: search, mode: 'insensitive' as const } } } },
              // nama petugas di-cari via relasi `record.collector`
              { record: { collector: { fullName: { contains: search, mode: 'insensitive' as const } } } },
            ],
          }
        : {}),
      ...(query.collectorId !== undefined ? { submittedBy: query.collectorId } : {}),
      ...(query.startDate !== undefined ? { createdAt: { gte: new Date(query.startDate) } } : {}),
      ...(query.endDate !== undefined ? { createdAt: { lte: new Date(query.endDate) } } : {}),
      ...(query.areaId !== undefined
        ? { record: { house: { areaId: query.areaId } } }
        : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.pickupSubmission.findMany({
        where,
        include: { record: { include: { house: true } } },
        orderBy: { createdAt: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.pickupSubmission.count({ where }),
    ]);
    return { data, page, pageSize, total, hasMore: page * pageSize < total };
  }

  async validationsSummary() {
    const pending = await this.prisma.pickupSubmission.findMany({
      where: { status: 'menunggu_validasi' },
      orderBy: { createdAt: 'asc' },
      select: { submittedBy: true, createdAt: true },
    });
    const perCollector = new Map<string, number>();
    for (const p of pending) perCollector.set(p.submittedBy, (perCollector.get(p.submittedBy) ?? 0) + 1);
    const oldest = pending[0]?.createdAt ?? null;
    return {
      menungguValidasi: pending.length,
      perCollector: [...perCollector.entries()].map(([collectorId, count]) => ({ collectorId, count })),
      oldestPendingAt: oldest,
      oldestPendingAgeMs: oldest !== null ? Date.now() - oldest.getTime() : null,
    };
  }

  async validationDetail(id: string) {
    const submission = await this.prisma.pickupSubmission.findUnique({
      where: { id },
      include: { record: { include: { house: true } } },
    });
    if (!submission) throw new NotFoundException('Submission tidak ditemukan');
    return submission;
  }

  async acceptValidation(id: string, adminId: string) {
    return this.prisma.$transaction(async (tx) => {
      const submission = await tx.pickupSubmission.findUnique({ where: { id } });
      if (!submission) throw new NotFoundException('Submission tidak ditemukan');
      const now = new Date();
      const updated = await tx.pickupSubmission.update({
        where: { id },
        data: { status: 'diterima', decidedBy: adminId, decidedAt: now },
      });
      const feeAmount = submission.declaredBags * submission.ratePerBag;
      await tx.pickupRecord.update({
        where: { id: submission.recordId },
        data: {
          validationStatus: 'diterima',
          bagsCount: submission.declaredBags,
          feeAmount,
        },
      });
      return updated;
    });
  }

  async rejectValidation(id: string, reason: string, adminId: string) {
    const clean = reason.trim();
    if (clean === '') throw new BadRequestException('Alasan penolakan wajib diisi');
    if (clean.length > 500) throw new BadRequestException('Alasan penolakan maksimal 500 karakter');
    return this.prisma.$transaction(async (tx) => {
      const submission = await tx.pickupSubmission.findUnique({ where: { id } });
      if (!submission) throw new NotFoundException('Submission tidak ditemukan');
      const updated = await tx.pickupSubmission.update({
        where: { id },
        data: { status: 'ditolak', decidedBy: adminId, decidedAt: new Date(), rejectReason: clean },
      });
      await tx.pickupRecord.update({
        where: { id: submission.recordId },
        data: { validationStatus: 'ditolak' },
      });
      return updated;
    });
  }
}
