import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import type { StorageService } from '../../common/storage/storage.service';
import type { AuthenticatedUser } from '../auth/jwt.strategy';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class PickupsPhotoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /** Unggah foto submission. Validasi ownership, status, magic bytes, SHA-256; output dibersihkan Sharp. */
  async uploadSubmissionPhoto(
    id: string,
    file: Express.Multer.File | undefined,
    user: AuthenticatedUser,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('File foto wajib diunggah');
    }
    const submission = await this.prisma.pickupSubmission.findUnique({
      where: { id },
    });
    if (!submission) throw new NotFoundException('Submission tidak ditemukan');
    // Cek submission milik petugas yang login.
    if (submission.submittedBy !== user.id) {
      throw new ForbiddenException('Submission ini bukan milik petugas Anda');
    }
    // Cek magic bytes: JPEG FF D8 FF atau PNG 89 50 4E 47.
    const buf = file.buffer;
    const isJpeg =
      buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng =
      buf.length >= 4 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47;
    if (!isJpeg && !isPng) {
      throw new BadRequestException(
        'Tipe file harus JPEG atau PNG (magic bytes)',
      );
    }
    // Hitung ulang SHA-256 asli dan cocokkan dengan photoSha256 metadata SEBELUM re-encoding.
    const sha256 = createHash('sha256').update(buf).digest('hex');
    // Respons sukses yang hilang tidak boleh membuat retry identik gagal.
    if (
      submission.status === 'menunggu_validasi' &&
      submission.photoSha256 === sha256
    ) {
      await this.prisma.pickupRecord.update({
        where: { id: submission.recordId },
        data: {
          validationStatus: 'menunggu_validasi',
          currentSubmissionId: submission.id,
        },
      });
      return submission;
    }
    // Cek status harus menunggu_foto untuk upload baru.
    if (submission.status !== 'menunggu_foto') {
      throw new BadRequestException('Status submission bukan menunggu_foto');
    }
    if (submission.photoSha256 !== null && submission.photoSha256 !== sha256) {
      throw new BadRequestException('Hash foto tidak cocok dengan photoSha256');
    }

    // RE-ENCODE: paksa JPEG bersih; Sharp menghapus metadata + payload tersembunyi.
    let processedBuffer: Buffer;
    try {
      processedBuffer = await sharp(buf)
        .jpeg({ quality: 80, mozjpeg: true })
        .toBuffer();
    } catch {
      throw new BadRequestException('File gambar tidak valid atau rusak');
    }

    // Simpan file via StorageService.
    const key = `pickups/${submission.recordId}/${id}/${sha256}.jpg`;
    await this.storage.put(key, processedBuffer, 'image/jpeg');
    const updated = await this.prisma.pickupSubmission.update({
      where: { id },
      data: {
        photoKey: key,
        photoMime: 'image/jpeg',
        photoSha256: sha256,
        photoUploadedAt: new Date(),
        status: 'menunggu_validasi',
      },
    });
    await this.prisma.pickupRecord.update({
      where: { id: submission.recordId },
      data: {
        validationStatus: 'menunggu_validasi',
        currentSubmissionId: submission.id,
      },
    });
    return updated;
  }

  /** Ambil foto submission. Admin semua; petugas hanya miliknya. */
  async getSubmissionPhoto(
    id: string,
    user: AuthenticatedUser,
  ): Promise<StreamableFile> {
    const submission = await this.prisma.pickupSubmission.findUnique({
      where: { id },
    });
    if (!submission) throw new NotFoundException('Submission tidak ditemukan');
    const isAdmin = user.roles.includes('admin');
    if (!isAdmin && submission.submittedBy !== user.id) {
      throw new ForbiddenException('Anda tidak punya akses ke foto ini');
    }
    if (submission.photoKey === null)
      throw new NotFoundException('Foto tidak ditemukan');
    const exists = await this.storage.exists(submission.photoKey);
    if (!exists)
      throw new NotFoundException('Foto tidak ditemukan di penyimpanan');
    const stream = await this.storage.getStream(submission.photoKey);
    return new StreamableFile(stream, {
      type: submission.photoMime ?? 'application/octet-stream',
    });
  }
}
