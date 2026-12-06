import { Injectable } from '@nestjs/common';
import { createReadStream } from 'node:fs';
import { access, mkdir, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, normalize, sep } from 'node:path';
import type { Readable } from 'node:stream';
import type { StorageService } from './storage.service';

/** Menyimpan berkas ke disk lokal di folder `STORAGE_DIR` (fallback `./uploads`). */
@Injectable()
export class LocalDiskStorageService implements StorageService {
  private readonly root: string;

  constructor() {
    this.root = process.env.STORAGE_DIR ?? './uploads';
  }

  /** Resolve key aman di dalam root (cegah path traversal). */
  private resolveKey(key: string): string {
    const safe = normalize(key)
      .replace(/^([.][.][/\\])+/, '')
      .replace(/^[/\\]+/, '');
    const full = join(this.root, safe);
    if (
      !full.startsWith(normalize(this.root) + sep) &&
      full !== normalize(this.root)
    ) {
      throw new Error(`Invalid storage key: ${key}`);
    }
    return full;
  }

  async put(key: string, buffer: Buffer, _mime: string): Promise<void> {
    const path = this.resolveKey(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, buffer);
  }

  async getStream(key: string): Promise<Readable> {
    return createReadStream(this.resolveKey(key));
  }

  async exists(key: string): Promise<boolean> {
    try {
      await access(this.resolveKey(key));
      return true;
    } catch {
      return false;
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await unlink(this.resolveKey(key));
    } catch {
      // already gone
    }
  }
}
