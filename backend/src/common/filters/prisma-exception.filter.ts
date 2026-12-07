import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

interface PrismaErrorBody {
  statusCode: number;
  message: string;
  code: string;
  error: string;
  timestamp: string;
}

/**
 * Filter global untuk error Prisma Client agar respons HTTP rapi:
 *
 * - P2002 (unique constraint)  → 409 Conflict
 * - P2025 (record not found)   → 404 Not Found
 * - P2003 (foreign key)        → 400 Bad Request
 * - kode lain                  → 500 Internal Server Error
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const body = this.toErrorBody(exception);

    // Log detail asli di server; JANGAN kirim ke client.
    console.error(exception);
    response.status(body.statusCode).json(body);
  }

  private toErrorBody(
    exception: Prisma.PrismaClientKnownRequestError,
  ): PrismaErrorBody {
    // Mapping generik → pesan yang lebih deskriptif; kontekstual ditambah di service.
    switch (exception.code) {
      case 'P2002':
        return this.body(
          HttpStatus.CONFLICT,
          'Data dengan nilai tersebut sudah ada',
          exception,
        );
      case 'P2025':
        return this.body(
          HttpStatus.NOT_FOUND,
          'Data tidak ditemukan',
          exception,
        );
      case 'P2003':
        return this.body(
          HttpStatus.BAD_REQUEST,
          this.p2003Message(),
          exception,
        );
      default:
        return this.body(
          HttpStatus.INTERNAL_SERVER_ERROR,
          'Terjadi kesalahan pada server',
          exception,
        );
    }
  }

  /** P2003 — relasi dikirim tanpa induk yang ada; sebut tabel di message detailnya. */
  private p2003Message(): string {
    return 'Relasi data tidak valid: objek induk (foreign key) tidak ada atau sudah dihapus';
  }

  private body(
    statusCode: HttpStatus,
    message: string,
    exception: Prisma.PrismaClientKnownRequestError,
  ): PrismaErrorBody {
    const error =
      statusCode === HttpStatus.INTERNAL_SERVER_ERROR
        ? 'Internal Server Error'
        : message;
    return {
      statusCode,
      // Error 500: hanya pesan generik; detail asli tidak boleh masuk respons HTTP.
      message:
        statusCode === HttpStatus.INTERNAL_SERVER_ERROR
          ? 'Terjadi kesalahan pada server'
          : message,
      code: exception.code,
      error,
      timestamp: new Date().toISOString(),
    };
  }
}
