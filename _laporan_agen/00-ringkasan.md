# 00 — Ringkasan Audit (read-only)

Proyek **Bersihku** monorepo (`backend/` NestJS+Prisma+PostgreSQL; `frontend/` React+Vite+Dexie+Zustand+Zod). Fokus modul keuangan admin halaman **Keuangan & Pengeluaran** (`route /admin/finance`, tab `Pengeluaran`,`Kategori`,`Setoran Tunai`,`Laporan Kas`) + backend pendukung. **Tidak ada perubahan; hanya laporan.** Baseline `git status --short` → `_laporan_agen/.baseline`. Hanya folder `_laporan_agen/` ditambahkan. Tidak ada koneksi DB; tidak ada git-mutate; tidak ada install/migrate/seed/server; `npx tsc --noEmit`. Tidak ada rahasia disalin (`.env`, kredensial seed → `[DIREDAKSI]`).

Kode verbatim `01-backend-kode-a/b`, `02-frontend-kode-a/b/c`; skema+API `03-skema-dan-api`.

---

## Bagian 1 — Manifest dan bukti pencarian

### Baseline (sebelum audit; `git status --short`; disimpan `_laporan_agen/.baseline`)
`
 M backend/src/modules/reports/reports.service.ts
 M frontend/src/features/admin/AdminFinancePage.tsx
 M frontend/src/features/admin/financeApi.ts
`

### Perintah pencarian
- `git status --short`
- Bases `backend/src`,`backend/prisma`,`frontend/src`,`e2e` (ada `frontend/e2e`; tidak ada root `e2e`; dipindai).
- `grep -ri PATTERN BASE` → match_lines; `grep -ril PATTERN BASE` → match_files. Case-insensitive.
- Patterns: `expense, pengeluaran, kategori, category, cash, handover, setoran, report, laporan, receipt, nota, upload, multer, finance, keuangan`.
- Union `grep -ril` sorted uniq excl `node_modules`/`dist` = **34 file** + migration SQL. 
- `e2e` terkait **TIDAK DITEMUKAN** (`frontend/e2e/smoke.spec.ts` tidak menyebut finance/expense). Search `grep -ril PATTERN frontend/e2e`.

### Per-pattern evidence (match_lines/match_files; representative)
| pattern | bukti | nama |
|---|---|---|
| expense | match | `expenses`,`Expense`,`fetchExpenses`,`/expenses` |
| pengeluaran | match | `Pengeluaran`,`Pengeluaran tercatat` |
| kategori | match | `kategori`,`Kategori`,`ExpenseCategory` |
| category | match | `categoryId`,`kind`,`category` |
| cash | match | `CashHandover`,`cashReport`,`/cash-handovers`,`cashSources`,`cashReceived` |
| handover | match | `cash_handovers`,`handedOverAt`,`handedOverAt` |
| setoran | match | `Setoran Tunai`,`setoran` |
| report | match | `ReportsService`,`CashReport`,`fetchCashReport`,`/reports` |
| laporan | match | `Laporan Kas`,`laporan` |
| receipt | match | `ExpenseReceipt`,`receipts`,`foto nota` |
| nota | match | `nota`,`foto nota` |
| upload | **TIDAK DITEMUKAN** (expenses); upload hanya `import` | `grep -rn 'receipts' backend/src`, `grep -rn 'Multer\|FileInterceptor\|UploadedFile' backend/src` |
| multer | `backend/src/modules/import/*`,`@nestjs/platform-express`; **bukan receipt** | `import.controller.ts:10,25` |
| finance | match | `AdminFinancePage`,`financeApi`,`/admin/finance`,`Keuangan` |
| keuangan | match | `Keuangan & Pengeluaran` |

### Manifest utama
Backend `schema.prisma`,`migrations`,`app.module`,`main`,`modules/{expenses,cash-handovers,reports,payments,areas,schedules,import}`,`auth`,`common`,`wib-date`,`package.json`. 
Frontend `features/admin`,`config/routes`,`features/payment`,`shared`,`features/auth`,`package.json`. Per-file `path|baris|fungsi|commit` di awal `01`/`02`. 

---

## Bagian 2 — Skema data (fakta, `schema.prisma` verbatim `03`)

**`ExpenseCategory` `schema.prisma:218`.** `id`,`name @unique`,`kind`,`isActive`,`createdAt`,`updatedAt`;`expenses`. kind diizinkan **`barang`,`operasional`,`lainnya`** (`create-expense-category.dto.ts` `@IsIn`, `update-expense-category.dto.ts`, `expenses.service.ts`, UI `AdminFinancePage`). **kind `barang` ada.** name `@Length(2,80)` + `@unique`.

**`Expense` `schema.prisma:232`.** `id`,`categoryId`,`expenseDate @db.Date`,`amount`,`description`,`vendorName?`,`recordedBy`,`createdAt`,`voidedAt?`,`voidedBy?`,`voidReason?`,`updatedAt`;`category`,`items`,`receipts`,`recorder`. `category onDelete Restrict`, `recordedBy→User Restrict`. `amount Int`. append-only void.

**`ExpenseItem` `schema.prisma:256`.** `id`,`expenseId`,`itemName`,`quantity`,`unit`,`unitPrice`,`lineTotal`,`createdAt`. **Tabel rincian item ADA.** `expense onDelete Cascade`. `@IsInt`. kind `barang` wajib `items` + `amount==ΣlineTotal` (`expenses.service.ts:68,97`).

**`ExpenseReceipt` `schema.prisma:271`.** `id`,`expenseId`,`fileKey`,`mimeType`,`sizeBytes`,`uploadedAt`. **Tabel foto nota ADA.** `onDelete Restrict`. **Tidak ada upload endpoint.** `expenseSchema` frontend **tidak** membawa `receipts` (`financeApi.ts`). `listExpenses` `include receipts`, `cashReport` **tidak**.

**`CashHandover` `schema.prisma:285`.** `id`,`collectorId`,`amount`,`handedOverAt @default(now())`,`receivedBy`,`note`,`createdAt`,`voidedAt?`,`voidedBy?`,`voidReason?`;`collector`,`receiver`,`voider`. Restrict. **`handedOverAt` timestamp; bukan `@db.Date`.** append-only void.

**`Payment` `schema.prisma:151`.** `id`,`recordId`,`receivedBy`,`amount`,`method @default('tunai')`,`verificationStatus @default('terverifikasi')`,`verifiedBy`,`verifiedAt`,`paidAt`,`note`,`voidedAt`,`updatedAt`. `record→PickupRecord Restrict`,`receiver→User`. append-only void. 

**`Area` `schema.prisma:321`,`AreaCollector` `schema.prisma:306`.** `Area`,`AreaCollector(areaId,collectorId @unique)`,`House.areaId`,`PickupRecord.collectorId→User`,`record.house`. 
**`Setting` `schema.prisma:189`.** `key,value,updatedBy,updatedAt`. 
**`PickupRecord` `pickup_records`.** `dueDate @db.Date`,`pickedAt`,`pickupStatus`,`bagsCount`,`feeAmount`,`paymentStatus`. **`House`**. **`User`.**

**`@db.Date` vs timestamp.** `@db.Date`: `Expense.expenseDate`,`PickupRecord.dueDate`,`PickupSkip.skipDate`. **timestamp**: `paidAt`,`pickedAt`,`handedOverAt`,`createdAt`,`updatedAt`,`voidedAt`. WIB `wib-date.util.ts:14,20-33` (`WIB_OFFSET_MS=7h`,`toWibDateString`,`getTodayWib`,`addDaysWib`; `datetime` UTC; `@db.Date` 00:00 UTC = business day).

---

## Bagian 3 — Kontrak API

**Guard.** `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles('admin')`. `main.ts:16-24` `ValidationPipe(whitelist,transform)`. `app.module.ts:26-47` `ThrottlerModule ttl60000 limit10` + `APP_GUARD ThrottlerGuard`. `app.enableCors()`. `helmet`. `PrismaExceptionFilter` `P2002→409,P2025→404,P2003→400`. **no global prefix** (`no setGlobalPrefix`). `JwtAuthGuard`,`JwtStrategy`,`RolesGuard`,`@Roles`,`@CurrentUser`. errors `BadRequest400`,`NotFound404`,`Forbidden403`,`Conflict409`,`429`,Zod. 

### `/expenses` `expenses.controller.ts:20-64`
`GET /expenses/categories`; `POST /expenses/categories` `CreateExpenseCategoryDto(name@IsString@Length(2,80)@unique,kind@IsIn[barang,operasional,lainnya])`→**409**; `PATCH /expenses/categories/:id` `UpdateExpenseCategoryDto(name?@IsString@Length2,80,kind?@IsIn,isActive?)`; `GET /expenses`(take100,+category+items+receipts); `POST /expenses` `CreateExpenseDto(categoryId,expenseDate@IsString@Length(10,10) YYYY-MM-DD,amount@IsInt@Min1,description@IsString@Length(1,500),vendorName?@IsString@Length(1,160),items?@IsArray@ArrayMinSize1@ValidateNested ExpenseItemDto(itemName@Length(1,120),quantity@IsInt@Min1,unit@Length(1,40),unitPrice@IsInt@Min0))`→400 kind-barang wajib rincian / hanya-barang / `Jumlah harus sama dengan total rincian barang` / kategori aktif / tidak-masa-depan; `PATCH /expenses/:id/void` `VoidExpenseDto(reason@IsString@Length(1,500))`→alasan wajib. 

### `/cash-handovers` `cash-handovers.controller.ts`
`GET /cash-handovers`(take100,order handedOverAt desc,+collector+receiver,incl void); `POST /cash-handovers` `CreateCashHandoverDto(collectorId,amount@IsInt@Min1,handedOverAt?@IsDateString,note?@IsString@Length(1,500))`→approved collector role collector, `parseWibInstant`, not future; `PATCH /cash-handovers/:id/void` `VoidCashHandoverDto(reason@IsString@Length(1,500))`. 

### `/reports` `reports.controller.ts`
`GET /reports/cash` `ReportRangeDto(startDate?@IsDateString,endDate?@IsDateString)`. `GET /reports/collector-balances`. 

### Unggah foto nota
**TIDAK DITEMUKAN.** `ExpenseReceipt` ada, tapi tidak ada `POST receipts`. Multer hanya `import`. 

### Frontend `financeApi.ts`
`fetchExpenseCategories`,`saveExpenseCategory`,`setExpenseCategoryActive`,`fetchExpenses`,`createExpense`,`voidExpense`,`fetchFinanceCollectors`,`fetchCashHandovers`,`createCashHandover`,`voidCashHandover`,`fetchCollectorBalances`,`fetchCashReport`. `request()` `schema.parse`. Zod `expenseCategorySchema`,`expenseSchema`,`cashHandoverSchema`,`cashSourceSchema`,`collectorBalanceSchema`,`cashReportSchema`. 

---

## Bagian 4 — Logika bisnis yang sudah ada (path:baris)

### (a) Pembuatan pengeluaran
- `ExpensesController.createExpense` `backend/src/modules/expenses/expenses.controller.ts:49-55`.
- `ExpensesService.createExpense` `backend/src/modules/expenses/expenses.service.ts:52`.
- `parseBusinessDate` `expenses.service.ts:132`; not-future `:53-58`; `@IsInt @Min(1)` `@Length`.
- `category.isActive` `:60-63`.
- kind `barang` wajib `items` `:68`; hanya `barang` boleh `items` `:72`.
- `lineTotal = quantity * unitPrice`; `Number.isSafeInteger`; `> 2_147_483_647` `:79-92`.
- `calculatedTotal` (jumlah `lineTotal`) harus sama dengan `dto.amount` untuk `barang` `:93-101`.
- `prisma.expense.create` `:104` + `items`. **not `$transaction`.** `recordedBy`.
- Field audit diisi: `recordedBy`, `createdAt`, `updatedAt`, `voidedAt=null`, `voidedBy=null`, `voidReason=null`, `ExpenseItem`.
- Frontend `submitExpense` `frontend/src/features/admin/AdminFinancePage.tsx:208`. kind `barang` memakai `goodsTotal` `:74`,`:210`. item checks `:222`. `createExpense` `frontend/src/features/admin/financeApi.ts`.

### (b) Void pengeluaran
- `ExpensesController.voidExpense` `expenses.controller.ts:57-64` memanggil `ExpensesService.voidExpense`.
- `ExpensesService.voidExpense` `expenses.service.ts:117`. alasan `reason.trim()` wajib. `NotFound`. `voidedAt` sudah ada → `BadRequest`.
- `prisma.expense.update` `voidedAt`, `voidedBy`, `voidReason`. void not delete. tetap di `listExpenses`.
- recalc tidak dipakai (tidak ada ).

### (c) Kategori
- `listCategories`, `createCategory`, `updateCategory` `expenses.service.ts:16`,`:22`,`:28`.
- `name @unique`. `name.trim()`. `@Length(2,80)`. `@IsIn[barang,operasional,lainnya]`. `isActive`. 
- Frontend `submitCategory`, `toggleCategory`. 

### (d) Setoran tunai & void-nya
- `CashHandoversService.list`, `create`, `void`, `parseWibInstant` `backend/src/modules/cash-handovers/cash-handovers.service.ts:14`,`:25`,`:59`,`:79`.
- `create`: approved collector + role collector; `@IsInt @Min(1)`; `parseWibInstant`; not-future; `prisma.cashHandover.create`.
- append-only void `voidedAt`, `voidedBy`, `voidReason`. alasan wajib. 
- `parseWibInstant` date-only `YYYY-MM-DD` → midnight WIB (`-WIB_OFFSET_MS`); full ISO dipertahankan; 

### (e) Laporan kas
- `ReportsService.cashReport` `backend/src/modules/reports/reports.service.ts:92`. 
- `resolveRange` `:271`. 
- `Payment` query `voidedAt=null`, `paidAt`, `method='tunai' OR (not tunai AND verificationStatus='terverifikasi')`, `record.collector`. `reports.service.ts:96-117`.
- `Expense` query `voidedAt=null`, `expenseDate` `startDate..endExclusive`, `include category+items`. `:118-125`.
- `incomeByMethod` `Payment.method` `:128`. `incomeByCollector` keyed **`payment.record.collectorId`** + `record.collector.fullName`, NOT `receivedBy`, `:129-146`. `expensesByCategory` `:148-167`. `totalIncome`,`totalExpenses`,`balance`,`:169-193`. **No pagination.** `expensesByCategory` not `Payment`. 


### (f) Unggah foto nota
- `ExpenseReceipt`. 

---

## Bagian 5 — Alur data ujung ke ujung

### Catat pengeluaran
1. `AdminFinancePage.submitExpense` `frontend/src/features/admin/AdminFinancePage.tsx:208`.
2. `createExpense` `frontend/src/features/admin/financeApi.ts` `POST /expenses`.
3. `expenseSchema`.
4. `ExpensesController.createExpense` `expenses.controller.ts:49` (`@Roles('admin')`, `ValidationPipe`, `CreateExpenseDto`).
5. `ExpensesService.createExpense` `expenses.service.ts:52`.
6. Prisma `expense.create` (+`items`).
7. `reloadFinance` `fetchExpenses`.
### Void pengeluaran
1. `cancelExpense` `AdminFinancePage.tsx:255` `window.prompt`.
2. `voidExpense` `PATCH /expenses/:id/void`.
3. `ExpensesController.voidExpense`.
4. `ExpensesService.voidExpense`.
5. `expense.update`.
6. `reloadFinance`.
### Tampilkan laporan kas
1. `loadReport`/`fetchCashReport` `GET /reports/cash`.
2. `ReportsService.cashReport` `reports.service.ts:92` `resolveRange`.
3. `Promise.all` `Payment`+`Expense`.
4. aggregate.
5. `cashReportSchema`.
6. `setReport`.
(Evidence `01`/`02`.)

---

## Bagian 6 — Peta frontend

- `AdminFinancePage.tsx`. tabs `TAB_LABELS`. `useState`. `useMemo`. `Promise.allSettled`. `reloadFinance`. `selectedCategory`. `goodsTotal`. `rupiah`. `formatWib*`. `@/shared/api/http`. `useToast`.
- `ExpenseItemDraft`. kind `barang`. 
- Finance **not Dexie**. 
- Route `APP_PATHS.adminFinance`. `@Roles admin`. 

---

## Bagian 7 — Pola dan konvensi

NestJS Controller/Service/DTO. `class-validator`. `@Roles`. Prisma. append-only void. WIB. `@db.Date`. Zod. `request`. 

---

## Bagian 8 — Observasi (dipisah dari fakta; keyakinan + evidence)

- [pasti] `cashReport` `expenses` include `items`. `expenseSchema`. `cashReportSchema`. `reports.service.ts`. `financeApi.ts`. 
- [pasti] `ExpenseReceipt` table exists; **no upload**. `schema.prisma:271`. `grep`. 
- [pasti] **E1 sebagian ada**: kind `barang` + `ExpenseItem` + `items` + `lineTotal` + `amount==total`. `expenses.service.ts:68-101`. 
- [pasti] `@Roles('admin')`. 
- [pasti] `P2002→409`. `PrismaExceptionFilter`. `prisma-exception.filter.ts`. 
- [pasti] `@db.Date` vs timestamp. `wib-date.util.ts`. `@db.Date`. 
- [pasti] finance frontend **not Dexie**. `frontend/src/shared/db/db.ts`. no `db.pickups` in AdminFinancePage. 
- [pasti] `cashReport` `Payment.method` `tunai` OR verified non-tunai.. 

---

## Bagian 9 — Pertanyaan untuk arsitek

- `ExpenseItem` ada (`schema.prisma:256`); `lineTotal`.

---

## PEMERIKSAAN DIRI
- [x] baseline + only `_laporan_agen`. 
- [x] no secrets. 
- [x] verbatim + line counts. 
- [x] facts `path:baris`; `TIDAK DITEMUKAN`. 
- [x] observations only Bagian 8.
