# 01 — Backend Kode (verbatim) — bagian b

   179	        where: { house: { areaId }, pickupStatus: 'belum_diambil' },
   180	        data: { collectorId: dto.collectorId },
   181	      });
   182	
   183	      return tx.area.findUniqueOrThrow({
   184	        where: { id: areaId },
   185	        include: areaInclude,
   186	      });
   187	    });
   188	  }
   189	
   190	  async removeCollector(areaId: string, collectorId: string) {
   191	    return this.prisma.$transaction(async (tx) => {
   192	      // Get remaining collectors in this area after removal
   193	      const area = await tx.area.findUnique({
   194	        where: { id: areaId },
   195	        include: { collectors: { include: { collector: true } } },
   196	      });
   197	      if (!area) {
   198	        throw new NotFoundException('Wilayah tidak ditemukan');
   199	      }
   200	
   201	      // Find another collector in the area to reassign houses to
   202	      const remainingCollectors = area.collectors
   203	        .filter((ac) => ac.collectorId !== collectorId)
   204	        .map((ac) => ac.collector);
   205	      const fallbackCollector =
   206	        remainingCollectors.length > 0 ? remainingCollectors[0] : null;
   207	
   208	      // Remove the collector from area
   209	      await tx.areaCollector.deleteMany({
   210	        where: { areaId, collectorId },
   211	      });
   212	
   213	      // Reassign houses that had this collector to the fallback collector (or null)
   214	      await tx.house.updateMany({
   215	        where: { areaId, collectorId, deletedAt: null },
   216	        data: { collectorId: fallbackCollector?.id ?? undefined },
   217	      });
   218	
   219	      // Update open pickup records for those houses
   220	      await tx.pickupRecord.updateMany({
   221	        where: {
   222	          house: { areaId, collectorId },
   223	          pickupStatus: 'belum_diambil',
   224	        },
   225	        data: { collectorId: fallbackCollector?.id ?? undefined },
   226	      });
   227	
   228	      return tx.area.findUniqueOrThrow({
   229	        where: { id: areaId },
   230	        include: areaInclude,
   231	      });
   232	    });
   233	  }
   234	
   235	  async saveRoute(areaId: string, dto: SaveRouteDto) {
   236	    const area = await this.prisma.area.findUnique({ where: { id: areaId } });
   237	    if (!area) {
   238	      throw new NotFoundException('Wilayah tidak ditemukan');
   239	    }
   240	
   241	    // Validate all houses belong to this area
   242	    const houseIds = dto.orderedHouseIds;
   243	    const houses = await this.prisma.house.findMany({
   244	      where: { id: { in: houseIds }, areaId, deletedAt: null },
   245	      select: { id: true },
   246	    });
   247	    if (houses.length !== houseIds.length) {
   248	      throw new BadRequestException('Beberapa rumah tidak milik wilayah ini');
   249	    }
   250	
   251	    // Validate unique route orders
   252	    const orders = houseIds.map((_, i) => i + 1);
   253	    if (new Set(orders).size !== orders.length) {
   254	      throw new BadRequestException('Urutan rute tidak boleh duplikat');
   255	    }
   256	
   257	    return this.prisma.$transaction(async (tx) => {
   258	      // Update route_order for each house
   259	      for (let i = 0; i < houseIds.length; i++) {
   260	        await tx.house.update({
   261	          where: { id: houseIds[i] },
   262	          data: { routeOrder: i + 1 },
   263	        });
   264	      }
   265	
   266	      // Update route_notes
   267	      await tx.area.update({
   268	        where: { id: areaId },
   269	        data: { routeNotes: dto.routeNotes },
   270	      });
   271	
   272	      return { success: true };
   273	    });
   274	  }
   275	
   276	  async getRoute(areaId: string) {
   277	    const area = await this.prisma.area.findUnique({
   278	      where: { id: areaId },
   279	      include: {
   280	        houses: {
   281	          where: { deletedAt: null, isActive: true },
   282	          select: {
   283	            id: true,
   284	            ownerName: true,
   285	            rt: true,
   286	            gang: true,
   287	            routeOrder: true,
   288	          },
   289	          orderBy: { routeOrder: 'asc' },
   290	        },
   291	      },
   292	    });
   293	    if (!area) {
   294	      throw new NotFoundException('Wilayah tidak ditemukan');
   295	    }
   296	    return area;
   297	  }
   298	
   299	  async getAreaAssignmentHistory(areaId: string) {
   300	    return this.prisma.areaAssignmentHistory.findMany({
   301	      where: { areaId },
   302	      include: {
   303	        collector: { select: { id: true, fullName: true } },
   304	        changedByUser: { select: { id: true, fullName: true } },
   305	      },
   306	      orderBy: { startedAt: 'desc' },
   307	    });
   308	  }
   309	}
```

-----

## backend/src/common/guards/roles.guard.ts
path=backend/src/common/guards/roles.guard.ts | baris=41 | fungsi=authz | commit_terakhir=9d12db7 chore: update standard monorepo gitignore

```typescript
     1	import {
     2	  CanActivate,
     3	  ExecutionContext,
     4	  ForbiddenException,
     5	  Injectable,
     6	} from '@nestjs/common';
     7	import { Reflector } from '@nestjs/core';
     8	import { ROLES_KEY } from '../decorators/roles.decorator';
     9	import { AuthenticatedUser } from '../../modules/auth/jwt.strategy';
    10	
    11	/**
    12	 * Guard role berbasis metadata `@Roles(...)`.
    13	 *
    14	 * Role dibaca dari payload JWT (`AuthenticatedUser.roles`), sehingga
    15	 * tidak perlu query ke database di tiap request. Endpoint tanpa `@Roles`
    16	 * diperbolehkan (hanya cukup `JwtAuthGuard`).
    17	 */
    18	@Injectable()
    19	export class RolesGuard implements CanActivate {
    20	  constructor(private readonly reflector: Reflector) {}
    21	
    22	  canActivate(context: ExecutionContext): boolean {
    23	    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
    24	      ROLES_KEY,
    25	      [context.getHandler(), context.getClass()],
    26	    );
    27	    if (!requiredRoles || requiredRoles.length === 0) {
    28	      return true;
    29	    }
    30	
    31	    const request = context
    32	      .switchToHttp()
    33	      .getRequest<{ user?: AuthenticatedUser }>();
    34	    const user = request.user;
    35	    const hasRole = user?.roles?.some((role) => requiredRoles.includes(role));
    36	    if (!hasRole) {
    37	      throw new ForbiddenException('Anda tidak punya akses ke menu ini');
    38	    }
    39	    return true;
    40	  }
    41	}
```

-----

## backend/src/common/decorators/roles.decorator.ts
path=backend/src/common/decorators/roles.decorator.ts | baris=10 | fungsi=authz | commit_terakhir=9d12db7 chore: update standard monorepo gitignore

```typescript
     1	import { SetMetadata } from '@nestjs/common';
     2	
     3	/** Metadata key untuk `RolesGuard`. */
     4	export const ROLES_KEY = 'roles';
     5	
     6	/**
     7	 * Batasi endpoint ke role tertentu (mis. `@Roles('admin')`).
     8	 * Daftar role dicek dari payload JWT (`user.roles`) oleh `RolesGuard`.
     9	 */
    10	export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
```

-----

## backend/src/common/decorators/current-user.decorator.ts
path=backend/src/common/decorators/current-user.decorator.ts | baris=15 | fungsi=authz | commit_terakhir=9d12db7 chore: update standard monorepo gitignore

```typescript
     1	import { createParamDecorator, ExecutionContext } from '@nestjs/common';
     2	import { AuthenticatedUser } from '../../modules/auth/jwt.strategy';
     3	
     4	export const CurrentUser = createParamDecorator(
     5	  (
     6	    data: keyof AuthenticatedUser | undefined,
     7	    ctx: ExecutionContext,
     8	  ): AuthenticatedUser | string | string[] | undefined => {
     9	    const request = ctx
    10	      .switchToHttp()
    11	      .getRequest<{ user?: AuthenticatedUser }>();
    12	    const user = request.user;
    13	    return data ? user?.[data] : user;
    14	  },
    15	);
```

-----

## backend/src/modules/auth/jwt-auth.guard.ts
path=backend/src/modules/auth/jwt-auth.guard.ts | baris=5 | fungsi=authz | commit_terakhir=9d12db7 chore: update standard monorepo gitignore

```typescript
     1	import { Injectable } from '@nestjs/common';
     2	import { AuthGuard } from '@nestjs/passport';
     3	
     4	@Injectable()
     5	export class JwtAuthGuard extends AuthGuard('jwt') {}
```

-----

## backend/src/modules/auth/jwt.strategy.ts
path=backend/src/modules/auth/jwt.strategy.ts | baris=44 | fungsi=authz | commit_terakhir=a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions

```typescript
     1	import { Injectable, UnauthorizedException } from '@nestjs/common';
     2	import { PassportStrategy } from '@nestjs/passport';
     3	import { ExtractJwt, Strategy } from 'passport-jwt';
     4	import { PrismaService } from '../../prisma/prisma.service';
     5	
     6	export interface JwtPayload {
     7	  sub: string;
     8	  email: string;
     9	  roles: string[];
    10	}
    11	
    12	export interface AuthenticatedUser {
    13	  id: string;
    14	  email: string;
    15	  roles: string[];
    16	}
    17	
    18	@Injectable()
    19	export class JwtStrategy extends PassportStrategy(Strategy) {
    20	  constructor(private readonly prisma: PrismaService) {
    21	    super({
    22	      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
    23	      ignoreExpiration: false,
    24	      secretOrKey: process.env.JWT_SECRET!,
    25	    });
    26	  }
    27	
    28	  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    29	    // Mencegah P2003/404-style masalah saat user dihapus/re-seed: ID dari payload
    30	    // harus masih ada di tabel users; sebaliknya 401 (bukan error DB).
    31	    const user = await this.prisma.user.findUnique({
    32	      where: { id: payload.sub },
    33	      include: { roles: { include: { role: true } } },
    34	    });
    35	    if (!user) {
    36	      throw new UnauthorizedException('Sesi tidak valid');
    37	    }
    38	    return {
    39	      id: user.id,
    40	      email: user.email,
    41	      roles: user.roles.map((ur) => ur.role.name),
    42	    };
    43	  }
    44	}
```

-----

## backend/src/main.ts
path=backend/src/main.ts | baris=28 | fungsi=main | commit_terakhir=9d12db7 chore: update standard monorepo gitignore

```typescript
     1	import { ValidationPipe } from '@nestjs/common';
     2	import { NestFactory } from '@nestjs/core';
     3	import helmet from 'helmet';
     4	import { AppModule } from './app.module';
     5	import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
     6	
     7	async function bootstrap() {
     8	  const app = await NestFactory.create(AppModule);
     9	
    10	  // Keamanan HTTP headers (XSS, clickjacking, dll).
    11	  app.use(helmet());
    12	
    13	  // CORS agar frontend React bisa mengakses API.
    14	  app.enableCors();
    15	
    16	  app.useGlobalPipes(
    17	    new ValidationPipe({
    18	      whitelist: true,
    19	      transform: true,
    20	    }),
    21	  );
    22	
    23	  // Tangkap error Prisma (duplikat/not found) dan ubah jadi HTTP error rapi.
    24	  app.useGlobalFilters(new PrismaExceptionFilter());
    25	
    26	  await app.listen(process.env.PORT ?? 3000);
    27	}
    28	void bootstrap();
```

-----

## backend/src/app.module.ts
path=backend/src/app.module.ts | baris=49 | fungsi=app-module | commit_terakhir=945e807 feat(seed): verifikasi sukses UI multi-collector dan penambahan rumah tanpa petugas

```typescript
     1	import { Module } from '@nestjs/common';
     2	import { ConfigModule } from '@nestjs/config';
     3	import { APP_GUARD } from '@nestjs/core';
     4	import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
     5	import { AppController } from './app.controller';
     6	import { AppService } from './app.service';
     7	import { PrismaModule } from './prisma/prisma.module';
     8	import { AuthModule } from './modules/auth/auth.module';
     9	import { HousesModule } from './modules/houses/houses.module';
    10	import { PickupsModule } from './modules/pickups/pickups.module';
    11	import { PaymentsModule } from './modules/payments/payments.module';
    12	import { AdminModule } from './modules/admin/admin.module';
    13	import { SyncModule } from './modules/sync/sync.module';
    14	import { ImportModule } from './modules/import/import.module';
    15	import { ExpensesModule } from './modules/expenses/expenses.module';
    16	import { CashHandoversModule } from './modules/cash-handovers/cash-handovers.module';
    17	import { ReportsModule } from './modules/reports/reports.module';
    18	import { AreasModule } from './modules/areas/areas.module';
    19	import { SchedulesModule } from './modules/schedules/schedules.module';
    20	
    21	@Module({
    22	  imports: [
    23	    ConfigModule.forRoot({ isGlobal: true }),
    24	    // Rate limit global (default: maks 10 request/menit per IP, anti brute-force).
    25	    // Bisa dinaikkan lewat THROTTLE_LIMIT untuk pengujian E2E.
    26	    ThrottlerModule.forRoot([
    27	      {
    28	        ttl: 60_000,
    29	        limit: Number(process.env.THROTTLE_LIMIT ?? 10),
    30	      },
    31	    ]),
    32	    PrismaModule,
    33	    AuthModule,
    34	    HousesModule,
    35	    PickupsModule,
    36	    PaymentsModule,
    37	    AdminModule,
    38	    SyncModule,
    39	    ImportModule,
    40	    ExpensesModule,
    41	    CashHandoversModule,
    42	    ReportsModule,
    43	    AreasModule,
    44	    SchedulesModule,
    45	  ],
    46	  controllers: [AppController],
    47	  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
    48	})
    49	export class AppModule {}
```

-----

## backend/src/common/utils/wib-date.util.ts
path=backend/src/common/utils/wib-date.util.ts | baris=38 | fungsi=wib-date | commit_terakhir=9d12db7 chore: update standard monorepo gitignore

```typescript
     1	/**
     2	 * Helper tanggal bisnis zona WIB (UTC+7).
     3	 *
     4	 * Konvensi (lihat erd-final.md bagian 8):
     5	 * - `datetime` disimpan dalam UTC.
     6	 * - `date` bisnis (due_date, skip_date, session_date) memakai zona waktu lokal petugas (WIB).
     7	 *
     8	 * Konvensi representasi: tanggal bisnis WIB disimpan sebagai Date pukul
     9	 * 00:00:00 UTC yang bertepatan dengan hari tersebut, sehingga aman dipakai
    10	 * pada kolom Prisma `@db.Date`.
    11	 */
    12	
    13	/** Offset WIB (UTC+7) dalam milidetik. */
    14	export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
    15	
    16	/** Jumlah milidetik dalam sehari. */
    17	export const DAY_MS = 24 * 60 * 60 * 1000;
    18	
    19	/** Ambil bagian `YYYY-MM-DD` dari sebuah instant, dalam zona WIB. */
    20	export function toWibDateString(date: Date): string {
    21	  return new Date(date.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
    22	}
    23	
    24	/** Tanggal bisnis hari ini (WIB), sebagai Date pukul 00:00 UTC hari tersebut. */
    25	export function getTodayWib(now: Date = new Date()): Date {
    26	  const iso = toWibDateString(now);
    27	  return new Date(`${iso}T00:00:00.000Z`);
    28	}
    29	
    30	/** Tambah `days` hari kalender pada tanggal bisnis WIB. */
    31	export function addDaysWib(date: Date, days: number): Date {
    32	  return new Date(date.getTime() + days * DAY_MS);
    33	}
    34	
    35	/** Cek apakah dua instant berada pada hari kalender yang sama di WIB. */
    36	export function isSameWibDate(a: Date, b: Date): boolean {
    37	  return toWibDateString(a) === toWibDateString(b);
    38	}
```

-----

## backend/src/modules/import/import.controller.ts
path=backend/src/modules/import/import.controller.ts | baris=41 | fungsi=import-multer | commit_terakhir=9d12db7 chore: update standard monorepo gitignore

```typescript
     1	import {
     2	  BadRequestException,
     3	  Body,
     4	  Controller,
     5	  Post,
     6	  UploadedFile,
     7	  UseGuards,
     8	  UseInterceptors,
     9	} from '@nestjs/common';
    10	import { FileInterceptor } from '@nestjs/platform-express';
    11	import { JwtAuthGuard } from '../auth/jwt-auth.guard';
    12	import { CurrentUser } from '../../common/decorators/current-user.decorator';
    13	import { ImportService } from './import.service';
    14	import { ConfirmImportDto } from './dto/confirm-import.dto';
    15	
    16	const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
    17	
    18	@UseGuards(JwtAuthGuard)
    19	@Controller('import')
    20	export class ImportController {
    21	  constructor(private readonly importService: ImportService) {}
    22	
    23	  @Post('preview')
    24	  @UseInterceptors(
    25	    FileInterceptor('file', { limits: { fileSize: MAX_FILE_SIZE } }),
    26	  )
    27	  preview(@UploadedFile() file?: Express.Multer.File) {
    28	    if (!file) {
    29	      throw new BadRequestException('File wajib diunggah (field "file")');
    30	    }
    31	    return this.importService.previewImport(file);
    32	  }
    33	
    34	  @Post('confirm')
    35	  confirm(
    36	    @Body() dto: ConfirmImportDto,
    37	    @CurrentUser('id') uploadedBy: string,
    38	  ) {
    39	    return this.importService.confirmImport(dto, uploadedBy);
    40	  }
    41	}
```

-----

