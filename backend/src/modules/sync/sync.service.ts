import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { PushSyncPayloadDto, SyncItem } from './dto/push-sync.dto';

/** Jenis entitas dari perangkat offline: houses, pickups, payments. */
type PushPayload = PushSyncPayloadDto;

interface CollectionSync {
  synced: string[];
  conflicts: string[];
}

const FEE_PER_SACK = 5000;

/** Konversi aman ke number (nilai lokal bisa datang sebagai string). */
function asNumber(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Konversi aman ke string; undefined bila tipe tak dikenali. */
function asText(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return undefined;
}

/** Konversi aman ke Date; null bila tidak valid. */
function asDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const d = new Date(value as string);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Kasus khusus: nomor serial tanggal Excel/lokal? Tidak dipakai di sini. */
function hasSubmission(item: SyncItem): boolean {
  return item.submission !== undefined && item.submission !== null;
}

function asInt(value: unknown): number | null {
  const n = asNumber(value);
  return n === null ? null : Math.trunc(n);
}

@Injectable()
export class SyncService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * F12 — Terima antrean sinkronisasi dari perangkat offline.
   *
   * - `payments` append-only: langsung ditambahkan (idempoten by id).
   * - `houses`/`pickups`: dibandingkan lewat `updatedAt`;
   *   bila data server lebih baru (mis. rumah dipindahkan admin),
   *   perubahan perangkat ditandai sebagai konflik.
   */
  async pushOfflineData(payload: PushPayload, collectorId: string) {
    const houses = await this.syncHouses(collectorId, payload.houses ?? []);
    const pickups = await this.syncPickups(collectorId, payload.pickups ?? []);
    const payments = await this.syncPayments(
      collectorId,
      payload.payments ?? [],
    );

    return {
      syncedAt: new Date(),
      houseSynced: houses.synced.length,
      houseConflicts: houses.conflicts,
      pickupSynced: pickups.synced.length,
      pickupConflicts: pickups.conflicts,
      paymentSynced: payments.synced.length,
      paymentConflicts: payments.conflicts,
    };
  }

  /**
   * F12 lanjutan — Tarik perubahan terbaru dari server ke perangkat offline.
   *
   * Mengembalikan `houses` dan `pickups` milik petugas tersebut (plus skip
   * per record) serta seluruh `settings` global yang `updatedAt` lebih baru
   * dari `lastSyncedAt`. Bila `lastSyncedAt` kosong, semua data dikirim.
   */
  async pullOfflineData(collectorId: string, lastSyncedAt?: string) {
    let since: Date | null = null;
    if (lastSyncedAt) {
      const parsed = new Date(lastSyncedAt);
      if (Number.isNaN(parsed.getTime())) {
        throw new BadRequestException(
          'Format lastSyncedAt tidak valid (ISO 8601)',
        );
      }
      since = parsed;
    }
    const updatedSince = since ? { gt: since } : undefined;

    const houses = await this.prisma.house.findMany({
      where: {
        collectorId,
        // Soft delete: rumah yang sudah dihapus tidak dikirim ke perangkat.
        deletedAt: null,
        ...(updatedSince ? { updatedAt: updatedSince } : {}),
      },
      orderBy: { updatedAt: 'asc' },
    });

    const pickups = (
      await this.prisma.pickupRecord.findMany({
        where: {
          collectorId,
          // Jangan kirim pickup untuk rumah ter-soft-delete / tanpa nama pemilik valid.
          house: { deletedAt: null, ownerName: { not: '' } },
          ...(updatedSince ? { updatedAt: updatedSince } : {}),
        },
        select: {
          id: true,
          houseId: true,
          collectorId: true,
          dueDate: true,
          pickupStatus: true,
          pickedAt: true,
          bagsCount: true,
          feeAmount: true,
          paymentStatus: true,
          validationStatus: true,
          currentSubmissionId: true,
          updatedAt: true,
          skips: true,
          currentSubmission: true,
        },
        orderBy: { updatedAt: 'asc' },
      })
    ).map((record) => ({
      id: record.id,
      houseId: record.houseId,
      collectorId: record.collectorId,
      dueDate: record.dueDate,
      pickupStatus: record.pickupStatus,
      pickedAt: record.pickedAt,
      bagsCount: record.bagsCount,
      feeAmount: record.feeAmount,
      paymentStatus: record.paymentStatus,
      validationStatus: record.validationStatus,
      currentSubmissionId: record.currentSubmissionId,
      currentSubmission: record.currentSubmission,
      updatedAt: record.updatedAt,
      skips: record.skips,
    }));

    // Pengaturan (mis. batas kasbon) bersifat global, dibaca semua petugas.
    const settings = await this.prisma.setting.findMany({
      where: updatedSince ? { updatedAt: updatedSince } : undefined,
      orderBy: { key: 'asc' },
    });

    return {
      since: since ? since.toISOString() : null,
      serverTime: new Date(),
      houses,
      pickups,
      settings,
    };
  }

  private async syncHouses(
    collectorId: string,
    items: SyncItem[],
  ): Promise<CollectionSync> {
    const synced: string[] = [];
    const conflicts: string[] = [];

    for (const [index, item] of items.entries()) {
      const id = String(item.id ?? `index-${index}`);
      try {
        const server = await this.prisma.house.findUnique({ where: { id } });

        // IDOR guard: rumah milik petugas lain tidak boleh diubah/overridden.
        if (server && server.collectorId !== collectorId) {
          conflicts.push(id);
          continue;
        }

        // ownerName tidak boleh kosong atau di-overwrite jadi string kosong.
        const ownerName = asText(item.ownerName);
        if (ownerName === undefined || ownerName.trim() === '') {
          conflicts.push(id);
          continue;
        }
        const data = {
          ownerName,
          rt: asText(item.rt),
          gang: asText(item.gang),
          addressNote: asText(item.addressNote),
          defaultFee: asInt(item.defaultFee) ?? undefined,
          intervalDays: asInt(item.intervalDays) ?? undefined,
          nextDueDate: asDate(item.nextDueDate) ?? undefined,
          isActive:
            typeof item.isActive === 'boolean' ? item.isActive : undefined,
        };

        if (!server) {
          await this.prisma.house.create({
            data: {
              id,
              collectorId,
              ...data,
            } as Prisma.HouseUncheckedCreateInput,
          });
        } else {
          await this.prisma.house.update({ where: { id }, data });
        }
        synced.push(id);
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2002') {
            conflicts.push(id); // duplikat: konflik, item dipertahankan
            continue;
          }
          // ID basi / relasi tidak ditemukan: BUKAN konflik update → 404.
          if (error.code === 'P2003' || error.code === 'P2025') {
            throw new NotFoundException(
              `Data terkait tidak ditemukan (ID basi): ${id}`,
            );
          }
        }
        throw error;
      }
    }

    return { synced, conflicts };
  }

  private async syncPickups(
    collectorId: string,
    items: SyncItem[],
  ): Promise<CollectionSync> {
    const synced: string[] = [];
    const conflicts: string[] = [];

    for (const [index, item] of items.entries()) {
      const id = String(item.id ?? `index-${index}`);
      try {
        const server = await this.prisma.pickupRecord.findUnique({
          where: { id },
        });
        // Submission menjadi bukti deklarasi; jumlah resmi tetap nol sampai admin menerima.
        // Pickup lama tanpa submission tetap divalidasi dari bagsCount.
        const sacksCount = asInt(item.bagsCount);
        const hasValidBags = sacksCount !== null && sacksCount > 0;
        const includesSubmission = hasSubmission(item);
        // Jika payload `sudah_diambil`, bagsCount TIDAK BOLEH 0/null; bagsCount 0/null
        // selalu dipaksa `belum_diambil`. Simpan `pickupStatus` yang sudah divalidasi ini.
        const isPickedUp = includesSubmission || hasValidBags;

        // IDOR guard: record milik petugas lain tidak boleh diubah.
        if (server && server.collectorId !== collectorId) {
          const house = isPickedUp
            ? await this.prisma.house.findUnique({
                where: { id: server.houseId },
                select: { collectorId: true },
              })
            : null;
          if (house?.collectorId !== null) {
            conflicts.push(id);
            continue;
          }
        }

        // Request metadata yang diulang setelah server menerima submission tidak
        // boleh mengembalikan status validasi atau nilai resmi ke status pending.
        // Retry submission hanya boleh dihentikan setelah Admin menerima/record legacy.
        // Untuk status pending atau ditolak, sinkronisasi tetap berjalan agar nilai
        // resmi lama yang keliru dinormalisasi menjadi 0.
        if (
          includesSubmission &&
          server !== null &&
          server.currentSubmissionId === item.submission?.id &&
          (server.validationStatus === 'diterima' ||
            server.validationStatus === 'legacy')
        ) {
          synced.push(id);
          continue;
        }

        const dueDate = asDate(item.dueDate);
        if (server || dueDate) {
          const calculatedAmount =
            isPickedUp && !includesSubmission && sacksCount !== null
              ? sacksCount * FEE_PER_SACK
              : 0;
          const data = {
            pickupStatus: 'sudah_diambil',
            pickedAt: asDate(item.pickedAt) ?? undefined,
            bagsCount: includesSubmission ? 0 : (sacksCount ?? 0),
            feeAmount: includesSubmission ? 0 : calculatedAmount,
            paymentStatus: includesSubmission
              ? 'belum_bayar'
              : isPickedUp
                ? 'belum_bayar'
                : asText(item.paymentStatus),
            ...(includesSubmission
              ? { validationStatus: 'menunggu_foto' }
              : {}),
          };

          if (!server) {
            if (!dueDate) {
              conflicts.push(id);
              continue;
            }
            // IDOR guard: record baru hanya boleh jatuh pada rumah milik
            // petugas yang melakukan push (offline craft rumah orang = konflik).
            const created = await this.prisma.$transaction(async (tx) => {
              const house = await tx.house.findUnique({
                where: { id: asText(item.houseId) ?? '' },
              });
              // houseId basi (rumah tidak ada): BUKAN konflik update → 404.
              if (!house) {
                throw new NotFoundException(
                  `Rumah tidak ditemukan (houseId basi): ${String(item.houseId)}`,
                );
              }
              // Pickup dapat mengklaim rumah yang belum ditugaskan; rumah milik
              // petugas lain tetap konflik. Non-pickup tidak boleh meng-assign.
              if (house.collectorId === null && isPickedUp) {
                await tx.house.updateMany({
                  where: { id: house.id, collectorId: null },
                  data: { collectorId },
                });
              }
              const currentHouse = await tx.house.findUnique({
                where: { id: house.id },
                select: { collectorId: true },
              });
              // house.collectorId === null (rumah tanpa petugas) tidak menghalangi;
              // PickupRecord.collectorId diisi petugas. Rumah milik petugas lain → konflik.
              if (
                currentHouse !== null &&
                currentHouse.collectorId !== null &&
                currentHouse.collectorId !== collectorId
              ) {
                return false;
              }
              await tx.pickupRecord.create({
                data: {
                  id,
                  houseId: String(item.houseId),
                  collectorId,
                  dueDate,
                  ...data,
                },
              });
              return true;
            });
            if (!created) {
              conflicts.push(id);
              continue;
            }
          } else {
            if (isPickedUp) {
              const updated = await this.prisma.$transaction(async (tx) => {
                const house = await tx.house.findUnique({
                  where: { id: server.houseId },
                  select: { id: true, collectorId: true },
                });
                if (!house) {
                  throw new NotFoundException(
                    `Rumah untuk catatan pengambilan tidak ditemukan: ${id}`,
                  );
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
                // house.collectorId === null (rumah tanpa petugas) tidak menghalangi;
                // PickupRecord.collectorId diisi petugas. Rumah milik petugas lain → konflik.
                if (
                  currentHouse !== null &&
                  currentHouse.collectorId !== null &&
                  currentHouse.collectorId !== collectorId
                ) {
                  return false;
                }
                const paidAggregate = await tx.payment.aggregate({
                  where: { recordId: server.id, voidedAt: null },
                  _sum: { amount: true },
                });
                const activePaid = paidAggregate._sum.amount ?? 0;
                const transactionalData = {
                  ...data,
                  paymentStatus: includesSubmission
                    ? 'belum_bayar'
                    : calculatedAmount === 0 || activePaid >= calculatedAmount
                      ? 'lunas'
                      : activePaid > 0
                        ? 'sebagian'
                        : 'belum_bayar',
                };
                await tx.pickupRecord.update({
                  where: { id },
                  data: { ...transactionalData, collectorId },
                });
                return true;
              });
              if (!updated) {
                conflicts.push(id);
                continue;
              }
            } else {
              await this.prisma.$transaction(async (tx) => {
                await tx.pickupRecord.update({
                  where: { id },
                  data: { ...data, collectorId },
                });
              });
            }
          }
          // Transparansi pengambilan: submission offline -> PickupSubmission 'menunggu_foto'.
          // JANGAN isi bagsCount/feeAmount resmi; menunggu validasi admin.
          if (isPickedUp && hasSubmission(item)) {
            await this.applySubmission(id, collectorId, item, server?.id ?? id);
          }
          synced.push(id);
        } else {
          conflicts.push(id); // record baru tanpa due_date tidak bisa dibuat
        }
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2002') {
            conflicts.push(id);
            continue;
          }
          // houseId/userId basi / record hilang: BUKAN konflik update → 404.
          if (error.code === 'P2003' || error.code === 'P2025') {
            throw new NotFoundException(
              `Data terkait tidak ditemukan (ID basi): ${id}`,
            );
          }
        }
        throw error;
      }
    }

    return { synced, conflicts };
  }

  private async syncPayments(
    collectorId: string,
    items: SyncItem[],
  ): Promise<CollectionSync> {
    const synced: string[] = [];
    const conflicts: string[] = [];

    for (const [index, item] of items.entries()) {
      const id = String(item.id ?? `index-${index}`);
      try {
        const amount = asInt(item.amount);
        if (amount === null) {
          conflicts.push(id);
          continue;
        }

        const result = await this.prisma.$transaction(async (tx) => {
          const serverPayment = await tx.payment.findUnique({ where: { id } });
          if (serverPayment) {
            // append-only: pembayaran yang sudah ada tidak diubah (idempoten).
            return 'synced' as const;
          }

          const recordId = asText(item.recordId) ?? '';
          await tx.$queryRaw`SELECT id FROM "pickup_records" WHERE id = ${recordId} FOR UPDATE`;
          const record = await tx.pickupRecord.findUnique({
            where: { id: recordId },
            include: {
              payments: { where: { voidedAt: null }, select: { amount: true } },
            },
          });
          if (!record || record.collectorId !== collectorId) {
            // Catatan tidak ada atau bukan milik petugas ini.
            return 'conflict' as const;
          }
          // Penjaga pembayaran: hanya validationStatus 'diterima' atau 'legacy'.
          if (
            record.validationStatus !== 'diterima' &&
            record.validationStatus !== 'legacy'
          ) {
            return 'conflict' as const;
          }

          if (amount <= 0) {
            throw new BadRequestException(
              'Nominal pembayaran harus lebih dari nol',
            );
          }
          const activePaid = record.payments.reduce(
            (sum, payment) => sum + payment.amount,
            0,
          );
          if (amount > record.feeAmount - activePaid) {
            throw new BadRequestException(
              'Nominal pembayaran melebihi sisa tagihan',
            );
          }

          await tx.payment.create({
            data: {
              id,
              recordId: record.id,
              receivedBy: collectorId,
              amount,
              paidAt: asDate(item.paidAt) ?? new Date(),
              note: asText(item.note),
            },
          });

          // Pembayaran dan status pickup harus commit/rollback bersama.
          const totalPaid = activePaid + amount;
          const paymentStatus =
            totalPaid <= 0
              ? 'belum_bayar'
              : totalPaid >= record.feeAmount
                ? 'lunas'
                : 'sebagian';
          await tx.pickupRecord.update({
            where: { id: record.id },
            data: { paymentStatus },
          });
          return 'synced' as const;
        });
        if (result === 'conflict') conflicts.push(id);
        else synced.push(id);
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2002') {
            conflicts.push(id);
            continue;
          }
          // recordId/userId basi / record hilang: BUKAN konflik update → 404.
          if (error.code === 'P2003' || error.code === 'P2025') {
            throw new NotFoundException(
              `Data terkait tidak ditemukan (ID basi): ${id}`,
            );
          }
        }
        throw error;
      }
    }

    return { synced, conflicts };
  }

  /** Submission offline -> PickupSubmission 'menunggu_foto'; validationStatus menunggu_foto. */
  private async applySubmission(
    recordIdParam: string,
    collectorId: string,
    item: SyncItem,
    recordId: string,
  ): Promise<void> {
    const submission = item.submission;
    const subId = submission?.id ?? randomUUID();
    const attemptNo = submission?.attemptNo ?? 1;
    const declaredBags = submission?.declaredBags ?? asInt(item.bagsCount) ?? 0;
    const clientCapturedAt = asDate(submission?.clientCapturedAt) ?? undefined;
    const photoSha256 = submission?.photoSha256;

    await this.prisma.$transaction(async (tx) => {
      const submissionRecord = await tx.pickupSubmission.upsert({
        where: { recordId_attemptNo: { recordId, attemptNo } },
        update: {
          declaredBags,
          clientCapturedAt,
          photoSha256,
          status: 'menunggu_foto',
        },
        create: {
          id: subId,
          recordId,
          attemptNo,
          declaredBags,
          ratePerBag: FEE_PER_SACK,
          submittedBy: collectorId,
          clientCapturedAt,
          photoSha256,
          status: 'menunggu_foto',
        },
        select: { id: true },
      });
      await tx.pickupRecord.update({
        where: { id: recordId },
        data: {
          validationStatus: 'menunggu_foto',
          currentSubmissionId: submissionRecord.id,
        },
      });
    });
  }
}
