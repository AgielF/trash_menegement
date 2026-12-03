# 01 — Backend Kode (verbatim)

Read-only. `nl -ba`. Baseline `_laporan_agen/.baseline`.

## MANIFEST

| path | baris | fungsi singkat | commit terakhir |
|---|---|---|---|| backend/src/modules/expenses/expenses.controller.ts | 65 | expenses | a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions |
| backend/src/modules/expenses/expenses.service.ts | 145 | expenses | a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions |
| backend/src/modules/expenses/expenses.module.ts | 6 | expenses | 34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran |
| backend/src/modules/expenses/dto/create-expense-category.dto.ts | 10 | expenses-dto | 34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran |
| backend/src/modules/expenses/dto/create-expense.dto.ts | 58 | expenses-dto | 34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran |
| backend/src/modules/expenses/dto/update-expense-category.dto.ts | 16 | expenses-dto | 34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran |
| backend/src/modules/expenses/dto/void-expense.dto.ts | 7 | expenses-dto | 34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran |
| backend/src/modules/cash-handovers/cash-handovers.controller.ts | 45 | cash-handovers | a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions |
| backend/src/modules/cash-handovers/cash-handovers.service.ts | 99 | cash-handovers | a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions |
| backend/src/modules/cash-handovers/cash-handovers.module.ts | 9 | cash-handovers | a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions |
| backend/src/modules/cash-handovers/dto/create-cash-handover.dto.ts | 26 | cash-handovers | a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions |
| backend/src/modules/cash-handovers/dto/void-cash-handover.dto.ts | 7 | cash-handovers | 34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran |
| backend/src/modules/reports/reports.controller.ts | 23 | reports | 34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran |
| backend/src/modules/reports/reports.service.ts | 308 | reports | a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions |
| backend/src/modules/reports/reports.module.ts | 6 | reports | 34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran |
| backend/src/modules/reports/dto/report-range.dto.ts | 11 | reports | 34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran |
| backend/src/modules/payments/payments.service.ts | 219 | payments | e9ce4cb fix(backend): saring rumah soft-delete dan ownerName kosong pada pull, hari ini, dan kasbon |
| backend/src/modules/areas/areas.service.ts | 309 | areas | a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions |
| backend/src/common/guards/roles.guard.ts | 41 | authz | 9d12db7 chore: update standard monorepo gitignore |
| backend/src/common/decorators/roles.decorator.ts | 10 | authz | 9d12db7 chore: update standard monorepo gitignore |
| backend/src/common/decorators/current-user.decorator.ts | 15 | authz | 9d12db7 chore: update standard monorepo gitignore |
| backend/src/modules/auth/jwt-auth.guard.ts | 5 | authz | 9d12db7 chore: update standard monorepo gitignore |
| backend/src/modules/auth/jwt.strategy.ts | 44 | authz | a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions |
| backend/src/main.ts | 28 | main | 9d12db7 chore: update standard monorepo gitignore |
| backend/src/app.module.ts | 49 | app-module | 945e807 feat(seed): verifikasi sukses UI multi-collector dan penambahan rumah tanpa petugas |
| backend/src/common/utils/wib-date.util.ts | 38 | wib-date | 9d12db7 chore: update standard monorepo gitignore |
| backend/src/modules/import/import.controller.ts | 41 | import-multer | 9d12db7 chore: update standard monorepo gitignore |
| backend/package.json | 97 | backend-package | 79e45d0 feat(admin): add interactive dashboard cards, header logo, and logout button |

-----

## backend/src/modules/expenses/expenses.controller.ts
path=backend/src/modules/expenses/expenses.controller.ts | baris=65 | fungsi=expenses | commit_terakhir=a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions

```typescript
     1	import {
     2	  Body,
     3	  Controller,
     4	  Get,
     5	  Param,
     6	  Patch,
     7	  Post,
     8	  UseGuards,
     9	} from '@nestjs/common';
    10	import { CurrentUser } from '../../common/decorators/current-user.decorator';
    11	import { Roles } from '../../common/decorators/roles.decorator';
    12	import { RolesGuard } from '../../common/guards/roles.guard';
    13	import { JwtAuthGuard } from '../auth/jwt-auth.guard';
    14	import { CreateExpenseCategoryDto } from './dto/create-expense-category.dto';
    15	import { UpdateExpenseCategoryDto } from './dto/update-expense-category.dto';
    16	import { CreateExpenseDto } from './dto/create-expense.dto';
    17	import { VoidExpenseDto } from './dto/void-expense.dto';
    18	import { ExpensesService } from './expenses.service';
    19	
    20	@Roles('admin')
    21	@UseGuards(JwtAuthGuard, RolesGuard)
    22	@Controller('expenses')
    23	export class ExpensesController {
    24	  constructor(private readonly expensesService: ExpensesService) {}
    25	
    26	  @Get('categories')
    27	  listCategories() {
    28	    return this.expensesService.listCategories();
    29	  }
    30	
    31	  @Post('categories')
    32	  createCategory(@Body() dto: CreateExpenseCategoryDto) {
    33	    return this.expensesService.createCategory(dto);
    34	  }
    35	
    36	  @Patch('categories/:id')
    37	  updateCategory(
    38	    @Param('id') id: string,
    39	    @Body() dto: UpdateExpenseCategoryDto,
    40	  ) {
    41	    return this.expensesService.updateCategory(id, dto);
    42	  }
    43	
    44	  @Get()
    45	  listExpenses() {
    46	    return this.expensesService.listExpenses();
    47	  }
    48	
    49	  @Post()
    50	  createExpense(
    51	    @Body() dto: CreateExpenseDto,
    52	    @CurrentUser('id') adminId: string,
    53	  ) {
    54	    return this.expensesService.createExpense(dto, adminId);
    55	  }
    56	
    57	  @Patch(':id/void')
    58	  voidExpense(
    59	    @Param('id') id: string,
    60	    @Body() dto: VoidExpenseDto,
    61	    @CurrentUser('id') adminId: string,
    62	  ) {
    63	    return this.expensesService.voidExpense(id, dto.reason, adminId);
    64	  }
    65	}
```

-----

## backend/src/modules/expenses/expenses.service.ts
path=backend/src/modules/expenses/expenses.service.ts | baris=145 | fungsi=expenses | commit_terakhir=a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions

```typescript
     1	import {
     2	  BadRequestException,
     3	  Injectable,
     4	  NotFoundException,
     5	} from '@nestjs/common';
     6	import { PrismaService } from '../../prisma/prisma.service';
     7	import { getTodayWib } from '../../common/utils/wib-date.util';
     8	import { CreateExpenseCategoryDto } from './dto/create-expense-category.dto';
     9	import { UpdateExpenseCategoryDto } from './dto/update-expense-category.dto';
    10	import { CreateExpenseDto } from './dto/create-expense.dto';
    11	
    12	@Injectable()
    13	export class ExpensesService {
    14	  constructor(private readonly prisma: PrismaService) {}
    15	
    16	  listCategories() {
    17	    return this.prisma.expenseCategory.findMany({
    18	      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    19	    });
    20	  }
    21	
    22	  createCategory(dto: CreateExpenseCategoryDto) {
    23	    return this.prisma.expenseCategory.create({
    24	      data: { name: dto.name.trim(), kind: dto.kind },
    25	    });
    26	  }
    27	
    28	  async updateCategory(id: string, dto: UpdateExpenseCategoryDto) {
    29	    const category = await this.prisma.expenseCategory.findUnique({
    30	      where: { id },
    31	    });
    32	    if (!category)
    33	      throw new NotFoundException('Kategori pengeluaran tidak ditemukan');
    34	    return this.prisma.expenseCategory.update({
    35	      where: { id },
    36	      data: {
    37	        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
    38	        ...(dto.kind !== undefined ? { kind: dto.kind } : {}),
    39	        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
    40	      },
    41	    });
    42	  }
    43	
    44	  listExpenses() {
    45	    return this.prisma.expense.findMany({
    46	      take: 100,
    47	      orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
    48	      include: { category: true, items: true, receipts: true },
    49	    });
    50	  }
    51	
    52	  async createExpense(dto: CreateExpenseDto, recordedBy: string) {
    53	    const date = this.parseBusinessDate(dto.expenseDate);
    54	    if (date > getTodayWib()) {
    55	      throw new BadRequestException(
    56	        'Tanggal pengeluaran tidak boleh di masa depan (WIB)',
    57	      );
    58	    }
    59	
    60	    const category = await this.prisma.expenseCategory.findUnique({
    61	      where: { id: dto.categoryId },
    62	    });
    63	    if (!category || !category.isActive) {
    64	      throw new BadRequestException('Pilih kategori pengeluaran yang aktif');
    65	    }
    66	
    67	    const items = dto.items ?? [];
    68	    if (category.kind === 'barang' && items.length === 0) {
    69	      throw new BadRequestException(
    70	        'Kategori barang wajib memiliki rincian item',
    71	      );
    72	    }
    73	    if (category.kind !== 'barang' && items.length > 0) {
    74	      throw new BadRequestException(
    75	        'Rincian item hanya berlaku untuk kategori barang',
    76	      );
    77	    }
    78	
    79	    const itemData = items.map((item) => {
    80	      const lineTotal = item.quantity * item.unitPrice;
    81	      if (!Number.isSafeInteger(lineTotal) || lineTotal > 2_147_483_647) {
    82	        throw new BadRequestException(
    83	          'Total rincian item berada di luar batas',
    84	        );
    85	      }
    86	      return {
    87	        ...item,
    88	        itemName: item.itemName.trim(),
    89	        unit: item.unit.trim(),
    90	        lineTotal,
    91	      };
    92	    });
    93	    const calculatedTotal = itemData.reduce(
    94	      (sum, item) => sum + item.lineTotal,
    95	      0,
    96	    );
    97	    if (category.kind === 'barang' && calculatedTotal !== dto.amount) {
    98	      throw new BadRequestException(
    99	        'Jumlah harus sama dengan total rincian barang',
   100	      );
   101	    }
   102	
   103	    return this.prisma.expense.create({
   104	      data: {
   105	        categoryId: category.id,
   106	        expenseDate: date,
   107	        amount: dto.amount,
   108	        description: dto.description.trim(),
   109	        vendorName: dto.vendorName?.trim() || null,
   110	        recordedBy,
   111	        items: itemData.length > 0 ? { create: itemData } : undefined,
   112	      },
   113	      include: { category: true, items: true, receipts: true },
   114	    });
   115	  }
   116	
   117	  async voidExpense(id: string, reason: string, voidedBy: string) {
   118	    const cleanReason = reason.trim();
   119	    if (!cleanReason)
   120	      throw new BadRequestException('Alasan pembatalan wajib diisi');
   121	    const expense = await this.prisma.expense.findUnique({ where: { id } });
   122	    if (!expense) throw new NotFoundException('Pengeluaran tidak ditemukan');
   123	    if (expense.voidedAt)
   124	      throw new BadRequestException('Pengeluaran sudah dibatalkan');
   125	    return this.prisma.expense.update({
   126	      where: { id },
   127	      data: { voidedAt: new Date(), voidedBy, voidReason: cleanReason },
   128	      include: { category: true, items: true, receipts: true },
   129	    });
   130	  }
   131	
   132	  private parseBusinessDate(value: string): Date {
   133	    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
   134	      throw new BadRequestException('Tanggal harus berformat YYYY-MM-DD (WIB)');
   135	    }
   136	    const date = new Date(`${value}T00:00:00.000Z`);
   137	    if (
   138	      Number.isNaN(date.getTime()) ||
   139	      date.toISOString().slice(0, 10) !== value
   140	    ) {
   141	      throw new BadRequestException('Tanggal pengeluaran tidak valid');
   142	    }
   143	    return date;
   144	  }
   145	}
```

-----

## backend/src/modules/expenses/expenses.module.ts
path=backend/src/modules/expenses/expenses.module.ts | baris=6 | fungsi=expenses | commit_terakhir=34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran

```typescript
     1	import { Module } from '@nestjs/common';
     2	import { ExpensesController } from './expenses.controller';
     3	import { ExpensesService } from './expenses.service';
     4	
     5	@Module({ controllers: [ExpensesController], providers: [ExpensesService] })
     6	export class ExpensesModule {}
```

-----

## backend/src/modules/expenses/dto/create-expense-category.dto.ts
path=backend/src/modules/expenses/dto/create-expense-category.dto.ts | baris=10 | fungsi=expenses-dto | commit_terakhir=34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran

```typescript
     1	import { IsIn, IsString, Length } from 'class-validator';
     2	
     3	export class CreateExpenseCategoryDto {
     4	  @IsString()
     5	  @Length(2, 80)
     6	  name: string;
     7	
     8	  @IsIn(['barang', 'operasional', 'lainnya'])
     9	  kind: string;
    10	}
```

-----

## backend/src/modules/expenses/dto/create-expense.dto.ts
path=backend/src/modules/expenses/dto/create-expense.dto.ts | baris=58 | fungsi=expenses-dto | commit_terakhir=34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran

```typescript
     1	import {
     2	  ArrayMinSize,
     3	  IsArray,
     4	  IsInt,
     5	  IsOptional,
     6	  IsString,
     7	  Length,
     8	  Min,
     9	  ValidateNested,
    10	} from 'class-validator';
    11	import { Type } from 'class-transformer';
    12	
    13	export class ExpenseItemDto {
    14	  @IsString()
    15	  @Length(1, 120)
    16	  itemName: string;
    17	
    18	  @IsInt()
    19	  @Min(1)
    20	  quantity: number;
    21	
    22	  @IsString()
    23	  @Length(1, 40)
    24	  unit: string;
    25	
    26	  @IsInt()
    27	  @Min(0)
    28	  unitPrice: number;
    29	}
    30	
    31	export class CreateExpenseDto {
    32	  @IsString()
    33	  categoryId: string;
    34	
    35	  @IsString()
    36	  @Length(10, 10)
    37	  expenseDate: string;
    38	
    39	  @IsInt()
    40	  @Min(1)
    41	  amount: number;
    42	
    43	  @IsString()
    44	  @Length(1, 500)
    45	  description: string;
    46	
    47	  @IsOptional()
    48	  @IsString()
    49	  @Length(1, 160)
    50	  vendorName?: string;
    51	
    52	  @IsOptional()
    53	  @IsArray()
    54	  @ArrayMinSize(1)
    55	  @ValidateNested({ each: true })
    56	  @Type(() => ExpenseItemDto)
    57	  items?: ExpenseItemDto[];
    58	}
```

-----

## backend/src/modules/expenses/dto/update-expense-category.dto.ts
path=backend/src/modules/expenses/dto/update-expense-category.dto.ts | baris=16 | fungsi=expenses-dto | commit_terakhir=34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran

```typescript
     1	import { IsBoolean, IsIn, IsOptional, IsString, Length } from 'class-validator';
     2	
     3	export class UpdateExpenseCategoryDto {
     4	  @IsOptional()
     5	  @IsString()
     6	  @Length(2, 80)
     7	  name?: string;
     8	
     9	  @IsOptional()
    10	  @IsIn(['barang', 'operasional', 'lainnya'])
    11	  kind?: string;
    12	
    13	  @IsOptional()
    14	  @IsBoolean()
    15	  isActive?: boolean;
    16	}
```

-----

## backend/src/modules/expenses/dto/void-expense.dto.ts
path=backend/src/modules/expenses/dto/void-expense.dto.ts | baris=7 | fungsi=expenses-dto | commit_terakhir=34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran

```typescript
     1	import { IsString, Length } from 'class-validator';
     2	
     3	export class VoidExpenseDto {
     4	  @IsString()
     5	  @Length(1, 500)
     6	  reason: string;
     7	}
```

-----

## backend/src/modules/cash-handovers/cash-handovers.controller.ts
path=backend/src/modules/cash-handovers/cash-handovers.controller.ts | baris=45 | fungsi=cash-handovers | commit_terakhir=a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions

```typescript
     1	import {
     2	  Body,
     3	  Controller,
     4	  Get,
     5	  Param,
     6	  Patch,
     7	  Post,
     8	  UseGuards,
     9	} from '@nestjs/common';
    10	import { CurrentUser } from '../../common/decorators/current-user.decorator';
    11	import { Roles } from '../../common/decorators/roles.decorator';
    12	import { RolesGuard } from '../../common/guards/roles.guard';
    13	import { JwtAuthGuard } from '../auth/jwt-auth.guard';
    14	import { CreateCashHandoverDto } from './dto/create-cash-handover.dto';
    15	import { VoidCashHandoverDto } from './dto/void-cash-handover.dto';
    16	import { CashHandoversService } from './cash-handovers.service';
    17	
    18	@Roles('admin')
    19	@UseGuards(JwtAuthGuard, RolesGuard)
    20	@Controller('cash-handovers')
    21	export class CashHandoversController {
    22	  constructor(private readonly cashHandoversService: CashHandoversService) {}
    23	
    24	  @Get()
    25	  list() {
    26	    return this.cashHandoversService.list();
    27	  }
    28	
    29	  @Post()
    30	  create(
    31	    @Body() dto: CreateCashHandoverDto,
    32	    @CurrentUser('id') adminId: string,
    33	  ) {
    34	    return this.cashHandoversService.create(dto, adminId);
    35	  }
    36	
    37	  @Patch(':id/void')
    38	  void(
    39	    @Param('id') id: string,
    40	    @Body() dto: VoidCashHandoverDto,
    41	    @CurrentUser('id') adminId: string,
    42	  ) {
    43	    return this.cashHandoversService.void(id, dto.reason, adminId);
    44	  }
    45	}
```

-----

## backend/src/modules/cash-handovers/cash-handovers.service.ts
path=backend/src/modules/cash-handovers/cash-handovers.service.ts | baris=99 | fungsi=cash-handovers | commit_terakhir=a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions

```typescript
     1	import {
     2	  BadRequestException,
     3	  Injectable,
     4	  NotFoundException,
     5	} from '@nestjs/common';
     6	import { PrismaService } from '../../prisma/prisma.service';
     7	import { WIB_OFFSET_MS } from '../../common/utils/wib-date.util';
     8	import { CreateCashHandoverDto } from './dto/create-cash-handover.dto';
     9	
    10	@Injectable()
    11	export class CashHandoversService {
    12	  constructor(private readonly prisma: PrismaService) {}
    13	
    14	  list() {
    15	    return this.prisma.cashHandover.findMany({
    16	      take: 100,
    17	      orderBy: { handedOverAt: 'desc' },
    18	      include: {
    19	        collector: { select: { id: true, fullName: true } },
    20	        receiver: { select: { id: true, fullName: true } },
    21	      },
    22	    });
    23	  }
    24	
    25	  async create(dto: CreateCashHandoverDto, receivedBy: string) {
    26	    const collector = await this.prisma.user.findFirst({
    27	      where: {
    28	        id: dto.collectorId,
    29	        status: 'approved',
    30	        roles: { some: { role: { name: 'collector' } } },
    31	      },
    32	      select: { id: true },
    33	    });
    34	    if (!collector)
    35	      throw new NotFoundException(
    36	        'Petugas tidak ditemukan atau belum disetujui',
    37	      );
    38	
    39	    const handedOverAt = this.parseWibInstant(dto.handedOverAt);
    40	    if (handedOverAt.getTime() > Date.now()) {
    41	      throw new BadRequestException('Waktu setoran tidak boleh di masa depan');
    42	    }
    43	
    44	    return this.prisma.cashHandover.create({
    45	      data: {
    46	        collectorId: collector.id,
    47	        amount: dto.amount,
    48	        handedOverAt,
    49	        receivedBy,
    50	        note: dto.note?.trim() || null,
    51	      },
    52	      include: {
    53	        collector: { select: { id: true, fullName: true } },
    54	        receiver: { select: { id: true, fullName: true } },
    55	      },
    56	    });
    57	  }
    58	
    59	  async void(id: string, reason: string, voidedBy: string) {
    60	    const cleanReason = reason.trim();
    61	    if (!cleanReason)
    62	      throw new BadRequestException('Alasan pembatalan wajib diisi');
    63	    const handover = await this.prisma.cashHandover.findUnique({
    64	      where: { id },
    65	    });
    66	    if (!handover) throw new NotFoundException('Setoran tunai tidak ditemukan');
    67	    if (handover.voidedAt)
    68	      throw new BadRequestException('Setoran sudah dibatalkan');
    69	    return this.prisma.cashHandover.update({
    70	      where: { id },
    71	      data: { voidedAt: new Date(), voidedBy, voidReason: cleanReason },
    72	      include: {
    73	        collector: { select: { id: true, fullName: true } },
    74	        receiver: { select: { id: true, fullName: true } },
    75	      },
    76	    });
    77	  }
    78	
    79	  private parseWibInstant(value?: string): Date {
    80	    if (!value) return new Date();
    81	    const parsed = new Date(value);
    82	    if (Number.isNaN(parsed.getTime())) {
    83	      throw new BadRequestException('Waktu setoran tidak valid');
    84	    }
    85	    // Date-only values represent midnight in WIB; datetime values retain their
    86	    // explicit timezone (the frontend sends ISO timestamps).
    87	    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    88	      const businessDate = new Date(`${value}T00:00:00.000Z`);
    89	      if (
    90	        Number.isNaN(businessDate.getTime()) ||
    91	        businessDate.toISOString().slice(0, 10) !== value
    92	      ) {
    93	        throw new BadRequestException('Tanggal setoran tidak valid');
    94	      }
    95	      return new Date(businessDate.getTime() - WIB_OFFSET_MS);
    96	    }
    97	    return parsed;
    98	  }
    99	}
```

-----

## backend/src/modules/cash-handovers/cash-handovers.module.ts
path=backend/src/modules/cash-handovers/cash-handovers.module.ts | baris=9 | fungsi=cash-handovers | commit_terakhir=a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions

```typescript
     1	import { Module } from '@nestjs/common';
     2	import { CashHandoversController } from './cash-handovers.controller';
     3	import { CashHandoversService } from './cash-handovers.service';
     4	
     5	@Module({
     6	  controllers: [CashHandoversController],
     7	  providers: [CashHandoversService],
     8	})
     9	export class CashHandoversModule {}
```

-----

## backend/src/modules/cash-handovers/dto/create-cash-handover.dto.ts
path=backend/src/modules/cash-handovers/dto/create-cash-handover.dto.ts | baris=26 | fungsi=cash-handovers | commit_terakhir=a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions

```typescript
     1	import {
     2	  IsDateString,
     3	  IsInt,
     4	  IsOptional,
     5	  IsString,
     6	  Length,
     7	  Min,
     8	} from 'class-validator';
     9	
    10	export class CreateCashHandoverDto {
    11	  @IsString()
    12	  collectorId: string;
    13	
    14	  @IsInt()
    15	  @Min(1)
    16	  amount: number;
    17	
    18	  @IsOptional()
    19	  @IsDateString()
    20	  handedOverAt?: string;
    21	
    22	  @IsOptional()
    23	  @IsString()
    24	  @Length(1, 500)
    25	  note?: string;
    26	}
```

-----

## backend/src/modules/cash-handovers/dto/void-cash-handover.dto.ts
path=backend/src/modules/cash-handovers/dto/void-cash-handover.dto.ts | baris=7 | fungsi=cash-handovers | commit_terakhir=34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran

```typescript
     1	import { IsString, Length } from 'class-validator';
     2	
     3	export class VoidCashHandoverDto {
     4	  @IsString()
     5	  @Length(1, 500)
     6	  reason: string;
     7	}
```

-----

## backend/src/modules/reports/reports.controller.ts
path=backend/src/modules/reports/reports.controller.ts | baris=23 | fungsi=reports | commit_terakhir=34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran

```typescript
     1	import { Controller, Get, Query, UseGuards } from '@nestjs/common';
     2	import { Roles } from '../../common/decorators/roles.decorator';
     3	import { RolesGuard } from '../../common/guards/roles.guard';
     4	import { JwtAuthGuard } from '../auth/jwt-auth.guard';
     5	import { ReportRangeDto } from './dto/report-range.dto';
     6	import { ReportsService } from './reports.service';
     7	
     8	@Roles('admin')
     9	@UseGuards(JwtAuthGuard, RolesGuard)
    10	@Controller('reports')
    11	export class ReportsController {
    12	  constructor(private readonly reportsService: ReportsService) {}
    13	
    14	  @Get('cash')
    15	  cashReport(@Query() query: ReportRangeDto) {
    16	    return this.reportsService.cashReport(query);
    17	  }
    18	
    19	  @Get('collector-balances')
    20	  collectorBalances() {
    21	    return this.reportsService.collectorBalances();
    22	  }
    23	}
```

-----

## backend/src/modules/reports/reports.service.ts
path=backend/src/modules/reports/reports.service.ts | baris=308 | fungsi=reports | commit_terakhir=a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions

```typescript
     1	import { BadRequestException, Injectable } from '@nestjs/common';
     2	import { PrismaService } from '../../prisma/prisma.service';
     3	import {
     4	  addDaysWib,
     5	  getTodayWib,
     6	  WIB_OFFSET_MS,
     7	} from '../../common/utils/wib-date.util';
     8	import { ReportRangeDto } from './dto/report-range.dto';
     9	
    10	/** Rincian satu sumber dana kas per petugas (Payment + PickupRecord + House). */
    11	export interface CollectorCashSource {
    12	  paymentId: string;
    13	  recordId: string;
    14	  amount: number;
    15	  method: string;
    16	  verificationStatus: string;
    17	  paidAt: string;
    18	  note: string | null;
    19	  pickupStatus: string;
    20	  paymentStatus: string;
    21	  pickedAt: string | null;
    22	  dueDate: string;
    23	  bagsCount: number | null;
    24	  feeAmount: number;
    25	  house: {
    26	    id: string;
    27	    ownerName: string;
    28	    rt: string;
    29	    gang: string;
    30	    addressNote: string | null;
    31	    routeOrder: number | null;
    32	  };
    33	}
    34	
    35	function mapCashSource(payment: {
    36	  id: string;
    37	  recordId: string;
    38	  amount: number;
    39	  method: string;
    40	  verificationStatus: string;
    41	  paidAt: Date;
    42	  note: string | null;
    43	  record: {
    44	    pickupStatus: string;
    45	    paymentStatus: string;
    46	    pickedAt: Date | null;
    47	    dueDate: Date;
    48	    bagsCount: number | null;
    49	    feeAmount: number;
    50	    house: {
    51	      id: string;
    52	      ownerName: string;
    53	      rt: string;
    54	      gang: string;
    55	      addressNote: string | null;
    56	      routeOrder: number | null;
    57	      deletedAt: Date | null;
    58	    };
    59	  };
    60	}): CollectorCashSource {
    61	  const record = payment.record;
    62	  const house = record.house;
    63	  return {
    64	    paymentId: payment.id,
    65	    recordId: payment.recordId,
    66	    amount: payment.amount,
    67	    method: payment.method,
    68	    verificationStatus: payment.verificationStatus,
    69	    paidAt: payment.paidAt.toISOString(),
    70	    note: payment.note,
    71	    pickupStatus: record.pickupStatus,
    72	    paymentStatus: record.paymentStatus,
    73	    pickedAt: record.pickedAt ? record.pickedAt.toISOString() : null,
    74	    dueDate: record.dueDate.toISOString(),
    75	    bagsCount: record.bagsCount,
    76	    feeAmount: record.feeAmount,
    77	    house: {
    78	      id: house.id,
    79	      ownerName: house.ownerName,
    80	      rt: house.rt,
    81	      gang: house.gang,
    82	      addressNote: house.addressNote,
    83	      routeOrder: house.routeOrder,
    84	    },
    85	  };
    86	}
    87	
    88	@Injectable()
    89	export class ReportsService {
    90	  constructor(private readonly prisma: PrismaService) {}
    91	
    92	  async cashReport(query: ReportRangeDto) {
    93	    const { startDate, endExclusive, startInstant, endInstant } =
    94	      this.resolveRange(query);
    95	    const [payments, expenses] = await Promise.all([
    96	      this.prisma.payment.findMany({
    97	        where: {
    98	          voidedAt: null,
    99	          paidAt: { gte: startInstant, lt: endInstant },
   100	          OR: [
   101	            { method: 'tunai' },
   102	            { method: { not: 'tunai' }, verificationStatus: 'terverifikasi' },
   103	          ],
   104	        },
   105	        select: {
   106	          amount: true,
   107	          method: true,
   108	          receivedBy: true,
   109	          receiver: { select: { fullName: true } },
   110	          record: {
   111	            select: {
   112	              collectorId: true,
   113	              collector: { select: { fullName: true } },
   114	            },
   115	          },
   116	        },
   117	      }),
   118	      this.prisma.expense.findMany({
   119	        where: {
   120	          voidedAt: null,
   121	          expenseDate: { gte: startDate, lt: endExclusive },
   122	        },
   123	        include: { category: true, items: true },
   124	        orderBy: { expenseDate: 'asc' },
   125	      }),
   126	    ]);
   127	
   128	    const incomeByMethod = new Map<string, number>();
   129	    const incomeByCollector = new Map<
   130	      string,
   131	      { collectorId: string; collectorName: string; amount: number }
   132	    >();
   133	    for (const payment of payments) {
   134	      incomeByMethod.set(
   135	        payment.method,
   136	        (incomeByMethod.get(payment.method) ?? 0) + payment.amount,
   137	      );
   138	      const collectorId = payment.record.collectorId;
   139	      const row = incomeByCollector.get(collectorId) ?? {
   140	        collectorId,
   141	        collectorName: payment.record.collector.fullName,
   142	        amount: 0,
   143	      };
   144	      row.amount += payment.amount;
   145	      incomeByCollector.set(collectorId, row);
   146	    }
   147	
   148	    const expensesByCategory = new Map<
   149	      string,
   150	      {
   151	        categoryId: string;
   152	        categoryName: string;
   153	        amount: number;
   154	        count: number;
   155	      }
   156	    >();
   157	    for (const expense of expenses) {
   158	      const row = expensesByCategory.get(expense.categoryId) ?? {
   159	        categoryId: expense.categoryId,
   160	        categoryName: expense.category.name,
   161	        amount: 0,
   162	        count: 0,
   163	      };
   164	      row.amount += expense.amount;
   165	      row.count += 1;
   166	      expensesByCategory.set(expense.categoryId, row);
   167	    }
   168	
   169	    const totalIncome = payments.reduce(
   170	      (sum, payment) => sum + payment.amount,
   171	      0,
   172	    );
   173	    const totalExpenses = expenses.reduce(
   174	      (sum, expense) => sum + expense.amount,
   175	      0,
   176	    );
   177	    return {
   178	      startDate: startDate.toISOString().slice(0, 10),
   179	      endDate: addDaysWib(endExclusive, -1).toISOString().slice(0, 10),
   180	      totalIncome,
   181	      totalExpenses,
   182	      balance: totalIncome - totalExpenses,
   183	      incomeByMethod: [...incomeByMethod.entries()].map(([method, amount]) => ({
   184	        method,
   185	        amount,
   186	      })),
   187	      incomeByCollector: [...incomeByCollector.values()].sort((a, b) =>
   188	        a.collectorName.localeCompare(b.collectorName),
   189	      ),
   190	      expensesByCategory: [...expensesByCategory.values()].sort((a, b) =>
   191	        a.categoryName.localeCompare(b.categoryName),
   192	      ),
   193	      expenses,
   194	    };
   195	  }
   196	
   197	  async collectorBalances() {
   198	    const [collectors, payments, handovers] = await Promise.all([
   199	      this.prisma.user.findMany({
   200	        where: {
   201	          status: 'approved',
   202	          roles: { some: { role: { name: 'collector' } } },
   203	        },
   204	        select: { id: true, fullName: true },
   205	        orderBy: { fullName: 'asc' },
   206	      }),
   207	      this.prisma.payment.findMany({
   208	        where: {
   209	          method: 'tunai',
   210	          voidedAt: null,
   211	          // Rincian asal dana; exclude rumah yang di-soft-delete.
   212	          record: { house: { deletedAt: null } },
   213	        },
   214	        include: {
   215	          record: {
   216	            include: {
   217	              house: {
   218	                select: {
   219	                  id: true,
   220	                  ownerName: true,
   221	                  rt: true,
   222	                  gang: true,
   223	                  addressNote: true,
   224	                  routeOrder: true,
   225	                  deletedAt: true,
   226	                },
   227	              },
   228	            },
   229	          },
   230	        },
   231	        orderBy: { paidAt: 'desc' },
   232	      }),
   233	      this.prisma.cashHandover.findMany({
   234	        where: { voidedAt: null },
   235	        select: { collectorId: true, amount: true },
   236	      }),
   237	    ]);
   238	
   239	    const collected = new Map<string, number>();
   240	    const deposited = new Map<string, number>();
   241	    const sourcesByCollector = new Map<string, CollectorCashSource[]>();
   242	    for (const payment of payments) {
   243	      collected.set(
   244	        payment.receivedBy,
   245	        (collected.get(payment.receivedBy) ?? 0) + payment.amount,
   246	      );
   247	      const list = sourcesByCollector.get(payment.receivedBy) ?? [];
   248	      list.push(mapCashSource(payment));
   249	      sourcesByCollector.set(payment.receivedBy, list);
   250	    }
   251	    for (const handover of handovers) {
   252	      deposited.set(
   253	        handover.collectorId,
   254	        (deposited.get(handover.collectorId) ?? 0) + handover.amount,
   255	      );
   256	    }
   257	    return collectors.map((collector) => {
   258	      const cashReceived = collected.get(collector.id) ?? 0;
   259	      const cashDeposited = deposited.get(collector.id) ?? 0;
   260	      return {
   261	        ...collector,
   262	        cashReceived,
   263	        cashDeposited,
   264	        balance: cashReceived - cashDeposited,
   265	        // Rincian asal dana (Payment + PickupRecord + House) — hanya sumber `cashReceived`.
   266	        cashSources: sourcesByCollector.get(collector.id) ?? [],
   267	      };
   268	    });
   269	  }
   270	
   271	  private resolveRange(query: ReportRangeDto) {
   272	    const today = getTodayWib();
   273	    const startDate = query.startDate
   274	      ? this.parseBusinessDate(query.startDate)
   275	      : today;
   276	    const endDate = query.endDate
   277	      ? this.parseBusinessDate(query.endDate)
   278	      : startDate;
   279	    if (endDate < startDate) {
   280	      throw new BadRequestException(
   281	        'Tanggal akhir harus sama atau setelah tanggal awal',
   282	      );
   283	    }
   284	    const endExclusive = addDaysWib(endDate, 1);
   285	    return {
   286	      startDate,
   287	      endExclusive,
   288	      startInstant: new Date(startDate.getTime() - WIB_OFFSET_MS),
   289	      endInstant: new Date(endExclusive.getTime() - WIB_OFFSET_MS),
   290	    };
   291	  }
   292	
   293	  private parseBusinessDate(value: string): Date {
   294	    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
   295	      throw new BadRequestException(
   296	        'Tanggal laporan harus berformat YYYY-MM-DD (WIB)',
   297	      );
   298	    }
   299	    const date = new Date(`${value}T00:00:00.000Z`);
   300	    if (
   301	      Number.isNaN(date.getTime()) ||
   302	      date.toISOString().slice(0, 10) !== value
   303	    ) {
   304	      throw new BadRequestException('Tanggal laporan tidak valid');
   305	    }
   306	    return date;
   307	  }
   308	}
```

-----

## backend/src/modules/reports/reports.module.ts
path=backend/src/modules/reports/reports.module.ts | baris=6 | fungsi=reports | commit_terakhir=34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran

```typescript
     1	import { Module } from '@nestjs/common';
     2	import { ReportsController } from './reports.controller';
     3	import { ReportsService } from './reports.service';
     4	
     5	@Module({ controllers: [ReportsController], providers: [ReportsService] })
     6	export class ReportsModule {}
```

-----

## backend/src/modules/reports/dto/report-range.dto.ts
path=backend/src/modules/reports/dto/report-range.dto.ts | baris=11 | fungsi=reports | commit_terakhir=34706c3 feat(fase2): iterasi 1 - tarif per karung, pengeluaran, dan setoran

```typescript
     1	import { IsDateString, IsOptional } from 'class-validator';
     2	
     3	export class ReportRangeDto {
     4	  @IsOptional()
     5	  @IsDateString()
     6	  startDate?: string;
     7	
     8	  @IsOptional()
     9	  @IsDateString()
    10	  endDate?: string;
    11	}
```

-----

## backend/src/modules/payments/payments.service.ts
path=backend/src/modules/payments/payments.service.ts | baris=219 | fungsi=payments | commit_terakhir=e9ce4cb fix(backend): saring rumah soft-delete dan ownerName kosong pada pull, hari ini, dan kasbon

```typescript
     1	import {
     2	  BadRequestException,
     3	  ForbiddenException,
     4	  Injectable,
     5	  NotFoundException,
     6	} from '@nestjs/common';
     7	import { Prisma } from '@prisma/client';
     8	import { PrismaService } from '../../prisma/prisma.service';
     9	import { AuthenticatedUser } from '../auth/jwt.strategy';
    10	import { CreatePaymentDto } from './dto/create-payment.dto';
    11	
    12	const KASBON_LIMIT_KEY = 'kasbon_limit_amount';
    13	
    14	@Injectable()
    15	export class PaymentsService {
    16	  constructor(private readonly prisma: PrismaService) {}
    17	
    18	  /**
    19	   * F7/F13 — Catat pembayaran (penuh / sebagian / pelunasan kasbon).
    20	   * Pembayaran bersifat append-only; uang yang masuk dibatasi sebesar sisa catatan.
    21	   */
    22	  async addPayment(dto: CreatePaymentDto, receivedBy: string) {
    23	    const record = await this.prisma.pickupRecord.findUnique({
    24	      where: { id: dto.recordId },
    25	    });
    26	    if (!record) {
    27	      throw new NotFoundException('Catatan pengambilan tidak ditemukan');
    28	    }
    29	    if (record.collectorId !== receivedBy) {
    30	      throw new ForbiddenException('Catatan ini bukan milik petugas Anda');
    31	    }
    32	    if (record.pickupStatus !== 'sudah_diambil') {
    33	      throw new BadRequestException(
    34	        'Pengambilan belum dicatat, tidak bisa menerima pembayaran',
    35	      );
    36	    }
    37	
    38	    // Race condition guard: kunci baris record (SELECT ... FOR UPDATE) lalu
    39	    // hitung ulang sisa DI DALAM transaksi, sehingga dua pembayaran paralel
    40	    // tidak bisa sama-sama melewati sisa tagihan (overpayment).
    41	    const payment = await this.prisma.$transaction(async (tx) => {
    42	      await tx.$queryRaw`SELECT id FROM "pickup_records" WHERE id = ${record.id} FOR UPDATE`;
    43	
    44	      const fresh = await tx.pickupRecord.findUniqueOrThrow({
    45	        where: { id: record.id },
    46	      });
    47	      const paidAgg = await tx.payment.aggregate({
    48	        where: { recordId: fresh.id, voidedAt: null },
    49	        _sum: { amount: true },
    50	      });
    51	      const remaining = fresh.feeAmount - (paidAgg._sum.amount ?? 0);
    52	      if (remaining <= 0) {
    53	        throw new BadRequestException('Catatan ini sudah lunas');
    54	      }
    55	
    56	      // Uang yang diterima dibatasi sebesar sisa catatan.
    57	      const amount = Math.min(dto.amount, remaining);
    58	
    59	      const created = await tx.payment.create({
    60	        data: {
    61	          recordId: fresh.id,
    62	          receivedBy,
    63	          amount,
    64	          paidAt: new Date(),
    65	          note: dto.note,
    66	        },
    67	      });
    68	      const updated = await this.recalcPaymentStatus(fresh.id, tx);
    69	
    70	      return { created, clamped: dto.amount > remaining, record: updated };
    71	    });
    72	
    73	    return {
    74	      payment: {
    75	        ...payment.created,
    76	        requestedAmount: dto.amount,
    77	        clamped: payment.clamped,
    78	      },
    79	      record: payment.record,
    80	      remaining: await this.remainingOf(
    81	        payment.created.recordId,
    82	        payment.record.feeAmount,
    83	      ),
    84	      kasbonLimit: await this.getKasbonLimitValue(),
    85	    };
    86	  }
    87	
    88	  /**
    89	   * Batalkan pembayaran (append-only design: pembayaran di-void, bukan dihapus).
    90	   */
    91	  async voidPayment(paymentId: string, receivedBy: string) {
    92	    const payment = await this.prisma.payment.findUnique({
    93	      where: { id: paymentId },
    94	      include: { record: true },
    95	    });
    96	    if (!payment) {
    97	      throw new NotFoundException('Pembayaran tidak ditemukan');
    98	    }
    99	    if (payment.receivedBy !== receivedBy) {
   100	      throw new ForbiddenException('Pembayaran ini bukan diterima oleh Anda');
   101	    }
   102	    if (payment.voidedAt) {
   103	      throw new BadRequestException('Pembayaran sudah dibatalkan');
   104	    }
   105	
   106	    const voided = await this.prisma.$transaction(async (tx) => {
   107	      // Race condition: kunci baris record agar void berbarengan addPayment
   108	      // tetap menghasilkan payment_status yang benar (recalc berurutan).
   109	      await tx.$queryRaw`SELECT id FROM "pickup_records" WHERE id = ${payment.recordId} FOR UPDATE`;
   110	      const updated = await tx.payment.update({
   111	        where: { id: payment.id },
   112	        data: { voidedAt: new Date() },
   113	      });
   114	      await this.recalcPaymentStatus(payment.recordId, tx);
   115	      return updated;
   116	    });
   117	
   118	    const updatedRecord = await this.prisma.pickupRecord.findUnique({
   119	      where: { id: payment.recordId },
   120	    });
   121	
   122	    return { payment: voided, record: updatedRecord };
   123	  }
   124	
   125	  /**
   126	   * F13 — Rincian kasbon rumah: catatan yang sudah diambil dengan sisa > 0.
   127	   * Hanya petugas pemilik rumah atau admin yang boleh melihatnya (anti-IDOR).
   128	   */
   129	  async getOutstanding(houseId: string, user: AuthenticatedUser) {
   130	    const house = await this.prisma.house.findFirst({
   131	      where: { id: houseId, deletedAt: null },
   132	    });
   133	    if (!house) {
   134	      throw new NotFoundException('Rumah tidak ditemukan');
   135	    }
   136	
   137	    const isOwner = house.collectorId === user.id;
   138	    const isAdmin = user.roles.includes('admin');
   139	    if (!isOwner && !isAdmin) {
   140	      throw new ForbiddenException(
   141	        'Anda tidak berhak melihat kasbon rumah milik petugas lain',
   142	      );
   143	    }
   144	
   145	    const records = await this.prisma.pickupRecord.findMany({
   146	      where: {
   147	        houseId,
   148	        pickupStatus: 'sudah_diambil',
   149	        // Hanya kasbon pada rumah valid (tidak ter-soft-delete, ownerName terisi).
   150	        house: { deletedAt: null, ownerName: { not: '' } },
   151	      },
   152	      include: {
   153	        payments: { where: { voidedAt: null }, select: { amount: true } },
   154	      },
   155	      orderBy: { dueDate: 'asc' },
   156	    });
   157	
   158	    return records
   159	      .map((record) => {
   160	        const paid = record.payments.reduce((sum, p) => sum + p.amount, 0);
   161	        return {
   162	          id: record.id,
   163	          houseId: record.houseId,
   164	          collectorId: record.collectorId,
   165	          dueDate: record.dueDate,
   166	          pickedAt: record.pickedAt,
   167	          bagsCount: record.bagsCount,
   168	          feeAmount: record.feeAmount,
   169	          paid,
   170	          sisa: record.feeAmount - paid,
   171	          paymentStatus: record.paymentStatus,
   172	        };
   173	      })
   174	      .filter((record) => record.sisa > 0);
   175	  }
   176	
   177	  private async recalcPaymentStatus(
   178	    recordId: string,
   179	    tx: Prisma.TransactionClient,
   180	  ) {
   181	    const record = await tx.pickupRecord.findUniqueOrThrow({
   182	      where: { id: recordId },
   183	      include: {
   184	        payments: { where: { voidedAt: null }, select: { amount: true } },
   185	      },
   186	    });
   187	    const activePaid = record.payments.reduce((sum, p) => sum + p.amount, 0);
   188	    const paymentStatus = this.computePaymentStatus(
   189	      record.feeAmount,
   190	      activePaid,
   191	    );
   192	    return tx.pickupRecord.update({
   193	      where: { id: recordId },
   194	      data: { paymentStatus },
   195	    });
   196	  }
   197	
   198	  private computePaymentStatus(feeAmount: number, activePaid: number): string {
   199	    if (activePaid <= 0) return 'belum_bayar';
   200	    if (activePaid >= feeAmount) return 'lunas';
   201	    return 'sebagian';
   202	  }
   203	
   204	  private remainingOf(recordId: string, feeAmount: number) {
   205	    return this.prisma.payment
   206	      .aggregate({
   207	        where: { recordId, voidedAt: null },
   208	        _sum: { amount: true },
   209	      })
   210	      .then((paid) => Math.max(0, feeAmount - (paid._sum.amount ?? 0)));
   211	  }
   212	
   213	  private async getKasbonLimitValue(): Promise<number | null> {
   214	    const setting = await this.prisma.setting.findUnique({
   215	      where: { key: KASBON_LIMIT_KEY },
   216	    });
   217	    return setting ? Number(setting.value) : null;
   218	  }
   219	}
```

-----

## backend/src/modules/areas/areas.service.ts
path=backend/src/modules/areas/areas.service.ts | baris=309 | fungsi=areas | commit_terakhir=a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions

```typescript
     1	import {
     2	  Injectable,
     3	  NotFoundException,
     4	  BadRequestException,
     5	} from '@nestjs/common';
     6	import { Prisma } from '@prisma/client';
     7	import { PrismaService } from '../../prisma/prisma.service';
     8	import { CreateAreaDto } from './dto/create-area.dto';
     9	import { UpdateAreaDto } from './dto/update-area.dto';
    10	import { AssignCollectorDto } from './dto/assign-collector.dto';
    11	import { SaveRouteDto } from './dto/save-route.dto';
    12	
    13	const areaInclude: Prisma.AreaInclude = {
    14	  collectors: {
    15	    include: {
    16	      collector: { select: { id: true, fullName: true, email: true } },
    17	    },
    18	  },
    19	  houses: {
    20	    where: { deletedAt: null, isActive: true },
    21	    select: { id: true, ownerName: true, routeOrder: true },
    22	    orderBy: { routeOrder: 'asc' },
    23	  },
    24	};
    25	
    26	@Injectable()
    27	export class AreasService {
    28	  constructor(private readonly prisma: PrismaService) {}
    29	
    30	  async listAreas() {
    31	    return this.prisma.area.findMany({
    32	      where: { isActive: true },
    33	      include: areaInclude,
    34	      orderBy: { name: 'asc' },
    35	    });
    36	  }
    37	
    38	  async createArea(dto: CreateAreaDto) {
    39	    const existing = await this.prisma.area.findUnique({
    40	      where: { name: dto.name },
    41	    });
    42	    if (existing) {
    43	      throw new BadRequestException('Nama wilayah sudah digunakan');
    44	    }
    45	    return this.prisma.area.create({
    46	      data: { name: dto.name },
    47	      include: areaInclude,
    48	    });
    49	  }
    50	
    51	  async updateArea(id: string, dto: UpdateAreaDto) {
    52	    const area = await this.prisma.area.findUnique({ where: { id } });
    53	    if (!area) {
    54	      throw new NotFoundException('Wilayah tidak ditemukan');
    55	    }
    56	    if (dto.name && dto.name !== area.name) {
    57	      const existing = await this.prisma.area.findUnique({
    58	        where: { name: dto.name },
    59	      });
    60	      if (existing) {
    61	        throw new BadRequestException('Nama wilayah sudah digunakan');
    62	      }
    63	    }
    64	    return this.prisma.area.update({
    65	      where: { id },
    66	      data: {
    67	        name: dto.name,
    68	        routeNotes: dto.routeNotes,
    69	        isActive: dto.isActive,
    70	      },
    71	      include: areaInclude,
    72	    });
    73	  }
    74	
    75	  async removeArea(id: string) {
    76	    return this.prisma.$transaction(async (tx) => {
    77	      const housesCount = await tx.house.count({
    78	        where: { areaId: id, deletedAt: null },
    79	      });
    80	      if (housesCount > 0) {
    81	        throw new BadRequestException(
    82	          'Wilayah tidak bisa dihapus karena masih memiliki rumah',
    83	        );
    84	      }
    85	
    86	      // Rumah terhapus tetap menyimpan riwayat pickup/pembayaran, jadi hanya
    87	      // lepaskan relasi wilayahnya sebelum menghapus wilayah.
    88	      await tx.house.updateMany({
    89	        where: { areaId: id, deletedAt: { not: null } },
    90	        data: { areaId: null },
    91	      });
    92	      // AreaAssignmentHistory.area adalah onDelete: Restrict.
    93	      await tx.areaAssignmentHistory.deleteMany({ where: { areaId: id } });
    94	      await tx.areaCollector.deleteMany({ where: { areaId: id } });
    95	      return tx.area.delete({ where: { id } });
    96	    });
    97	  }
    98	
    99	  async assignCollector(
   100	    areaId: string,
   101	    dto: AssignCollectorDto,
   102	    adminId: string,
   103	  ) {
   104	    const area = await this.prisma.area.findUnique({
   105	      where: { id: areaId },
   106	      include: { collectors: true },
   107	    });
   108	    if (!area) {
   109	      throw new NotFoundException('Wilayah tidak ditemukan');
   110	    }
   111	
   112	    const collector = await this.prisma.user.findUnique({
   113	      where: { id: dto.collectorId },
   114	      include: { roles: { include: { role: true } } },
   115	    });
   116	    if (!collector || collector.status !== 'approved') {
   117	      throw new BadRequestException(
   118	        'Petugas tidak ditemukan atau belum disetujui',
   119	      );
   120	    }
   121	    if (!collector.roles.some((ur) => ur.role.name === 'collector')) {
   122	      throw new BadRequestException('User tersebut bukan petugas (collector)');
   123	    }
   124	
   125	    // Validasi data hubungan sebelum upsert (mencegah P2003 dengan pesan rinci)
   126	    const areaExists = await this.prisma.area.findUnique({
   127	      where: { id: areaId },
   128	    });
   129	    const collectorExists = await this.prisma.user.findUnique({
   130	      where: { id: dto.collectorId },
   131	    });
   132	    if (!areaExists) {
   133	      throw new BadRequestException(
   134	        'Wilayah tidak ditemukan (tidak dapat di-assign petugas)',
   135	      );
   136	    }
   137	    if (!collectorExists) {
   138	      throw new BadRequestException(
   139	        'Petugas tidak ditemukan (tidak dapat di-assign)',
   140	      );
   141	    }
   142	
   143	    // Multi-Collector: 1 RT dapat ditugaskan ke banyak petugas.
   144	
   145	    return this.prisma.$transaction(async (tx) => {
   146	      // Close previous assignment history if any (area memiliki petugas sebelumnya)
   147	      if (area.collectors.length > 0) {
   148	        await tx.areaAssignmentHistory.updateMany({
   149	          where: { areaId, endedAt: null },
   150	          data: { endedAt: new Date() },
   151	        });
   152	      }
   153	
   154	      // Create new assignment history
   155	      await tx.areaAssignmentHistory.create({
   156	        data: {
   157	          areaId,
   158	          collectorId: dto.collectorId,
   159	          startedAt: new Date(),
   160	          changedBy: adminId,
   161	        },
   162	      });
   163	
   164	      // Upsert relasi petugas ke wilayah (bisa banyak petugas per wilayah)
   165	      await tx.areaCollector.upsert({
   166	        where: { areaId_collectorId: { areaId, collectorId: dto.collectorId } },
   167	        create: { areaId, collectorId: dto.collectorId },
   168	        update: {},
   169	      });
   170	
   171	      // Update all houses in this area to new collector (House.collectorId tetap dipakai)
   172	      await tx.house.updateMany({
   173	        where: { areaId, deletedAt: null },
   174	        data: { collectorId: dto.collectorId },
   175	      });
   176	
   177	      // Update open pickup records to new collector
   178	      await tx.pickupRecord.updateMany({
