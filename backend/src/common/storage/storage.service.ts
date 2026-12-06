import type { Readable } from 'node:stream';

/** Penyimpanan berkas (foto nota/submission). Implementasi dipisah. */
export interface StorageService {
  put(key: string, buffer: Buffer, mime: string): Promise<void>;
  getStream(key: string): Promise<Readable>;
  exists(key: string): Promise<boolean>;
  delete(key: string): Promise<void>;
}

export const STORAGE_SERVICE = Symbol('STORAGE_SERVICE');
