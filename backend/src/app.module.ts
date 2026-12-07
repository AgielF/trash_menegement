import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { StorageModule } from './common/storage/storage.module';
import { AuthModule } from './modules/auth/auth.module';
import { HousesModule } from './modules/houses/houses.module';
import { PickupsModule } from './modules/pickups/pickups.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { AdminModule } from './modules/admin/admin.module';
import { SyncModule } from './modules/sync/sync.module';
import { ImportModule } from './modules/import/import.module';
import { ExpensesModule } from './modules/expenses/expenses.module';
import { CashHandoversModule } from './modules/cash-handovers/cash-handovers.module';
import { ReportsModule } from './modules/reports/reports.module';
import { AreasModule } from './modules/areas/areas.module';
import { SchedulesModule } from './modules/schedules/schedules.module';

const isTestEnv = process.env.NODE_ENV === 'test';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Rate limit global (default: maks 10 request/menit per IP, anti brute-force).
    // Bisa dinaikkan lewat THROTTLE_LIMIT untuk pengujian E2E.
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: isTestEnv ? 1000 : Number(process.env.THROTTLE_LIMIT ?? 10),
      },
    ]),
    PrismaModule,
    StorageModule,
    AuthModule,
    HousesModule,
    PickupsModule,
    PaymentsModule,
    AdminModule,
    SyncModule,
    ImportModule,
    ExpensesModule,
    CashHandoversModule,
    ReportsModule,
    AreasModule,
    SchedulesModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
