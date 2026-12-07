import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
import { doubleCsrfProtection } from './csrf.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Keamanan HTTP headers (XSS, clickjacking, dll).
  app.use(helmet());

  // CORS agar frontend React bisa mengakses API. Origin dibatasi (default localhost:5173).
  app.enableCors({
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
      : ['http://localhost:5173'],
    credentials: true,
  });

  app.use(cookieParser());
  app.use(doubleCsrfProtection);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  // Tangkap error Prisma (duplikat/not found) dan ubah jadi HTTP error rapi.
  app.useGlobalFilters(new PrismaExceptionFilter());

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
