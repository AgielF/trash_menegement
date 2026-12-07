import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { PrismaService } from '../../prisma/prisma.service';
import type { StorageService } from '../../common/storage/storage.service';
import { PickupsPhotoService } from './pickups-photo.service';

describe('PickupsPhotoService.uploadSubmissionPhoto re-encoding', () => {
  it('removes hidden payloads and PNG metadata by storing clean JPEG', async () => {
    const png = await sharp({
      create: {
        width: 1,
        height: 1,
        channels: 4,
        background: { r: 255, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toBuffer();
    const maliciousPng = Buffer.concat([
      png,
      Buffer.from('<script>alert(1)</script>'),
    ]);
    const originalSha256 = createHash('sha256')
      .update(maliciousPng)
      .digest('hex');

    let storedBuffer: Buffer | undefined;
    let storedKey: string | undefined;
    let storedMime: string | undefined;
    let updateData: Record<string, unknown> | undefined;

    const prisma = {
      pickupSubmission: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'submission-1',
          recordId: 'record-1',
          submittedBy: 'collector-1',
          status: 'menunggu_foto',
          photoSha256: originalSha256,
          photoKey: null,
          photoMime: null,
        }),
        update: jest.fn((args: { data: Record<string, unknown> }) => {
          updateData = args.data;
          return Promise.resolve({ id: 'submission-1', ...args.data });
        }),
      },
      pickupRecord: { update: jest.fn().mockResolvedValue({}) },
    } as unknown as PrismaService;
    const storage = {
      put: jest.fn((key: string, buffer: Buffer, mime: string) => {
        storedKey = key;
        storedBuffer = buffer;
        storedMime = mime;
        return Promise.resolve();
      }),
    } as unknown as StorageService;
    const user = {
      id: 'collector-1',
      email: 'collector@example.test',
      roles: ['collector'],
    };

    const service = new PickupsPhotoService(prisma, storage);
    await service.uploadSubmissionPhoto(
      'submission-1',
      { buffer: maliciousPng } as Express.Multer.File,
      user,
    );

    expect(storedBuffer).toBeDefined();
    if (storedBuffer === undefined) throw new Error('Foto tidak disimpan');
    expect(storedBuffer.subarray(0, 3)).toEqual(
      Buffer.from([0xff, 0xd8, 0xff]),
    );
    expect(
      storedBuffer.includes(Buffer.from('<script>alert(1)</script>')),
    ).toBe(false);
    expect(storedBuffer.equals(maliciousPng)).toBe(false);
    expect(storedMime).toBe('image/jpeg');
    expect(storedKey).toMatch(/\.jpg$/);

    const outputMetadata = await sharp(storedBuffer).metadata();
    expect(outputMetadata.format).toBe('jpeg');
    expect(outputMetadata.exif).toBeUndefined();

    expect(updateData).toMatchObject({
      photoKey: storedKey,
      photoMime: 'image/jpeg',
      photoSha256: originalSha256,
      status: 'menunggu_validasi',
    });
  });
});
