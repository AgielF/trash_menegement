# 03 — Skema Prisma + Migrasi + Kontrak API

Read-only. Baseline `_laporan_agen/.baseline`.

## MIGRASI — daftar nama folder
- 20261105054456_init
- 20261124090000_fase2_expenses_and_per_sack
- 20261124115153_add_areas_schedule_adjustments
- 20261125035357_make_house_collector_optional
- 20261125090000_multi_collector_per_area

(lock: `backend/prisma/migrations/migration_lock.toml`.)

## schema.prisma (seluruh, verbatim, baris nl -ba)
```prisma
     1	generator client {
     2	  provider = "prisma-client-js"
     3	}
     4	
     5	datasource db {
     6	  provider = "postgresql"
     7	  url      = env("DATABASE_URL")
     8	}
     9	
    10	model Role {
    11	  id    String     @id @default(uuid())
    12	  name  String     @unique
    13	  users UserRole[]
    14	
    15	  @@map("roles")
    16	}
    17	
    18	model User {
    19	  id           String    @id @default(uuid())
    20	  fullName     String    @map("full_name")
    21	  email        String    @unique
    22	  passwordHash String    @map("password_hash")
    23	  status       String    @default("pending")
    24	  approvedById String?   @map("approved_by")
    25	  approvedAt   DateTime? @map("approved_at")
    26	  createdAt    DateTime  @default(now()) @map("created_at")
    27	  updatedAt    DateTime  @updatedAt @map("updated_at")
    28	
    29	  roles         UserRole[]
    30	  approvedBy    User?               @relation("UserApproval", fields: [approvedById], references: [id])
    31	  approvedUsers User[]              @relation("UserApproval")
    32	  houses        House[]             @relation("CollectorHouses")
    33	  pickups       PickupRecord[]
    34	  payments      Payment[]          @relation("PaymentReceiver")
    35	  sessions      CollectionSession[]
    36	  importBatches ImportBatch[]
    37	  feeHistories  HouseFeeHistory[]
    38	  settings      Setting[]
    39	  expensesRecorded Expense[]       @relation("ExpenseRecorder")
    40	  expensesVoided   Expense[]       @relation("ExpenseVoider")
    41	  cashHandoversReceived CashHandover[] @relation("HandoverReceiver")
    42	  cashHandoversMade     CashHandover[] @relation("HandoverCollector")
    43	  cashHandoversVoided   CashHandover[] @relation("HandoverVoider")
    44	  paymentsVerified      Payment[]       @relation("PaymentVerifier")
    45	  areas         AreaCollector[]   @relation("UserAreas")
    46	  areaAssignmentHistory AreaAssignmentHistory[] @relation("AreaCollectorHistory")
    47	  areaChangedByHistory AreaAssignmentHistory[] @relation("AreaChangedByHistory")
    48	  scheduleAdjustments ScheduleAdjustment[] @relation("ScheduleAdjustmentCreator")
    49	
    50	  @@map("users")
    51	}
    52	
    53	model UserRole {
    54	  userId String @map("user_id")
    55	  roleId String @map("role_id")
    56	  user   User   @relation(fields: [userId], references: [id], onDelete: Restrict)
    57	  role   Role   @relation(fields: [roleId], references: [id], onDelete: Restrict)
    58	
    59	  @@id([userId, roleId])
    60	  @@map("user_roles")
    61	}
    62	
    63	model House {
    64	  id            String    @id @default(uuid())
    65	  ownerName     String    @map("owner_name")
    66	  rt            String
    67	  gang          String
    68	  addressNote   String?   @map("address_note")
    69	  collectorId   String?   @map("collector_id")
    70	  areaId        String?   @map("area_id")
    71	  routeOrder    Int?      @map("route_order")
    72	  /// Deprecated: retained for legacy imports only. Pickup billing is per sack.
    73	  defaultFee    Int       @default(5000) @map("default_fee")
    74	  nextDueDate   DateTime? @map("next_due_date") @db.Date
    75	  intervalDays  Int       @default(7) @map("interval_days")
    76	  importBatchId String?   @map("import_batch_id")
    77	  isActive      Boolean   @default(true) @map("is_active")
    78	  createdAt     DateTime  @default(now()) @map("created_at")
    79	  updatedAt     DateTime  @updatedAt @map("updated_at")
    80	  deletedAt     DateTime? @map("deleted_at")
    81	
    82	  collector    User?             @relation("CollectorHouses", fields: [collectorId], references: [id], onDelete: Restrict)
    83	  area         Area?             @relation(fields: [areaId], references: [id], onDelete: SetNull)
    84	  importBatch  ImportBatch?      @relation(fields: [importBatchId], references: [id], onDelete: Restrict)
    85	  pickups      PickupRecord[]
    86	  feeHistories HouseFeeHistory[]
    87	
    88	  @@index([collectorId, isActive])
    89	  @@index([collectorId, nextDueDate])
    90	  @@index([areaId])
    91	  @@map("houses")
    92	}
    93	
    94	model CollectionSession {
    95	  id          String    @id @default(uuid())
    96	  collectorId String    @map("collector_id")
    97	  sessionDate DateTime  @map("session_date") @db.Date
    98	  status      String    @default("not_started")
    99	  startedAt   DateTime? @map("started_at")
   100	  finishedAt  DateTime? @map("finished_at")
   101	  updatedAt   DateTime  @updatedAt @map("updated_at")
   102	
   103	  collector User @relation(fields: [collectorId], references: [id], onDelete: Restrict)
   104	
   105	  @@unique([collectorId, sessionDate])
   106	  @@map("collection_sessions")
   107	}
   108	
   109	model PickupRecord {
   110	  id            String    @id @default(uuid())
   111	  houseId       String    @map("house_id")
   112	  collectorId   String    @map("collector_id")
   113	  dueDate       DateTime  @map("due_date") @db.Date
   114	  pickupStatus  String    @default("belum_diambil") @map("pickup_status")
   115	  pickedAt      DateTime? @map("picked_at")
   116	  bagsCount     Int?      @map("sacks_count")
   117	  feeAmount     Int       @default(0) @map("calculated_amount")
   118	  paymentStatus String    @default("belum_bayar") @map("payment_status")
   119	  createdAt     DateTime  @default(now()) @map("created_at")
   120	  updatedAt     DateTime  @updatedAt @map("updated_at")
   121	
   122	  house     House        @relation(fields: [houseId], references: [id], onDelete: Restrict)
   123	  collector User         @relation(fields: [collectorId], references: [id], onDelete: Restrict)
   124	  skips     PickupSkip[]
   125	  payments  Payment[]
   126	
   127	  @@unique([houseId, dueDate])
   128	  @@index([collectorId, pickupStatus, dueDate])
   129	  @@index([collectorId, pickedAt])
   130	  @@index([houseId, pickupStatus])
   131	  @@map("pickup_records")
   132	}
   133	
   134	model PickupSkip {
   135	  id             String   @id @default(uuid())
   136	  recordId       String   @map("record_id")
   137	  skipDate       DateTime @map("skip_date") @db.Date
   138	  reason         String
   139	  source         String   @default("petugas") @map("source") // petugas, admin_adjustment
   140	  adjustmentId   String?  @map("adjustment_id")
   141	  createdAt      DateTime @default(now()) @map("created_at")
   142	  updatedAt      DateTime @updatedAt @map("updated_at")
   143	
   144	  record      PickupRecord        @relation(fields: [recordId], references: [id], onDelete: Restrict)
   145	  adjustment  ScheduleAdjustment? @relation(fields: [adjustmentId], references: [id], onDelete: SetNull)
   146	
   147	  @@unique([recordId, skipDate])
   148	  @@map("pickup_skips")
   149	}
   150	
   151	model Payment {
   152	  id                 String    @id @default(uuid())
   153	  recordId           String    @map("record_id")
   154	  receivedBy         String    @map("received_by")
   155	  amount             Int
   156	  method             String    @default("tunai")
   157	  verificationStatus String    @default("terverifikasi") @map("verification_status")
   158	  verifiedBy         String?   @map("verified_by")
   159	  verifiedAt         DateTime? @map("verified_at")
   160	  paidAt             DateTime  @map("paid_at")
   161	  note               String?
   162	  voidedAt           DateTime? @map("voided_at")
   163	  updatedAt          DateTime  @updatedAt @map("updated_at")
   164	
   165	  record     PickupRecord @relation(fields: [recordId], references: [id], onDelete: Restrict)
   166	  receiver   User         @relation("PaymentReceiver", fields: [receivedBy], references: [id], onDelete: Restrict)
   167	  verifier   User?        @relation("PaymentVerifier", fields: [verifiedBy], references: [id], onDelete: Restrict)
   168	
   169	  @@index([recordId])
   170	  @@index([receivedBy, paidAt])
   171	  @@index([method, verificationStatus])
   172	  @@map("payments")
   173	}
   174	
   175	model HouseFeeHistory {
   176	  id        String   @id @default(uuid())
   177	  houseId   String   @map("house_id")
   178	  oldFee    Int      @map("old_fee")
   179	  newFee    Int      @map("new_fee")
   180	  changedBy String   @map("changed_by")
   181	  changedAt DateTime @map("changed_at")
   182	
   183	  house House @relation(fields: [houseId], references: [id], onDelete: Restrict)
   184	  user  User  @relation(fields: [changedBy], references: [id], onDelete: Restrict)
   185	
   186	  @@map("house_fee_history")
   187	}
   188	
   189	model Setting {
   190	  key       String   @id
   191	  value     String
   192	  updatedBy String   @map("updated_by")
   193	  updatedAt DateTime @updatedAt @map("updated_at")
   194	
   195	  user User @relation(fields: [updatedBy], references: [id], onDelete: Restrict)
   196	
   197	  @@map("settings")
   198	}
   199	
   200	model ImportBatch {
   201	  id          String   @id @default(uuid())
   202	  uploadedBy  String   @map("uploaded_by")
   203	  importType  String   @map("import_type")
   204	  fileName    String   @map("file_name")
   205	  fileType    String   @map("file_type")
   206	  status      String
   207	  totalRows   Int      @map("total_rows")
   208	  successRows Int      @map("success_rows")
   209	  failedRows  Int      @map("failed_rows")
   210	  createdAt   DateTime @default(now()) @map("created_at")
   211	
   212	  uploader User    @relation(fields: [uploadedBy], references: [id], onDelete: Restrict)
   213	  houses   House[]
   214	
   215	  @@map("import_batches")
   216	}
   217	
   218	model ExpenseCategory {
   219	  id        String   @id @default(uuid())
   220	  name      String   @unique
   221	  kind      String
   222	  isActive  Boolean  @default(true) @map("is_active")
   223	  createdAt DateTime @default(now()) @map("created_at")
   224	  updatedAt DateTime @updatedAt @map("updated_at")
   225	
   226	  expenses Expense[]
   227	
   228	  @@index([isActive, name])
   229	  @@map("expense_categories")
   230	}
   231	
   232	model Expense {
   233	  id          String    @id @default(uuid())
   234	  categoryId  String    @map("category_id")
   235	  expenseDate DateTime  @map("expense_date") @db.Date
   236	  amount      Int
   237	  description String
   238	  vendorName  String?   @map("vendor_name")
   239	  recordedBy  String    @map("recorded_by")
   240	  createdAt   DateTime  @default(now()) @map("created_at")
   241	  voidedAt    DateTime? @map("voided_at")
   242	  voidedBy    String?   @map("voided_by")
   243	  voidReason  String?   @map("void_reason")
   244	
   245	  category ExpenseCategory @relation(fields: [categoryId], references: [id], onDelete: Restrict)
   246	  recorder User            @relation("ExpenseRecorder", fields: [recordedBy], references: [id], onDelete: Restrict)
   247	  voider   User?           @relation("ExpenseVoider", fields: [voidedBy], references: [id], onDelete: Restrict)
   248	  items    ExpenseItem[]
   249	  receipts ExpenseReceipt[]
   250	
   251	  @@index([expenseDate, voidedAt])
   252	  @@index([categoryId, expenseDate])
   253	  @@map("expenses")
   254	}
   255	
   256	model ExpenseItem {
   257	  id        String @id @default(uuid())
   258	  expenseId String @map("expense_id")
   259	  itemName  String @map("item_name")
   260	  quantity  Int
   261	  unit      String
   262	  unitPrice Int    @map("unit_price")
   263	  lineTotal Int    @map("line_total")
   264	
   265	  expense Expense @relation(fields: [expenseId], references: [id], onDelete: Restrict)
   266	
   267	  @@index([expenseId])
   268	  @@map("expense_items")
   269	}
   270	
   271	model ExpenseReceipt {
   272	  id        String   @id @default(uuid())
   273	  expenseId String   @map("expense_id")
   274	  fileKey   String   @map("file_key")
   275	  mimeType  String   @map("mime_type")
   276	  sizeBytes Int      @map("size_bytes")
   277	  uploadedAt DateTime @default(now()) @map("uploaded_at")
   278	
   279	  expense Expense @relation(fields: [expenseId], references: [id], onDelete: Restrict)
   280	
   281	  @@index([expenseId])
   282	  @@map("expense_receipts")
   283	}
   284	
   285	model CashHandover {
   286	  id           String    @id @default(uuid())
   287	  collectorId  String    @map("collector_id")
   288	  amount       Int
   289	  handedOverAt DateTime  @default(now()) @map("handed_over_at")
   290	  receivedBy   String    @map("received_by")
   291	  note         String?
   292	  createdAt    DateTime  @default(now()) @map("created_at")
   293	  voidedAt     DateTime? @map("voided_at")
   294	  voidedBy     String?   @map("voided_by")
   295	  voidReason   String?   @map("void_reason")
   296	
   297	  collector User  @relation("HandoverCollector", fields: [collectorId], references: [id], onDelete: Restrict)
   298	  receiver  User  @relation("HandoverReceiver", fields: [receivedBy], references: [id], onDelete: Restrict)
   299	  voider    User? @relation("HandoverVoider", fields: [voidedBy], references: [id], onDelete: Restrict)
   300	
   301	  @@index([collectorId, handedOverAt])
   302	  @@index([voidedAt])
   303	  @@map("cash_handovers")
   304	}
   305	
   306	model AreaCollector {
   307	  id          String   @id @default(uuid())
   308	  areaId      String   @map("area_id")
   309	  collectorId String   @map("collector_id")
   310	  createdAt   DateTime @default(now()) @map("created_at")
   311	
   312	  area     Area @relation("UserAreas", fields: [areaId], references: [id], onDelete: Cascade)
   313	  collector User @relation("UserAreas", fields: [collectorId], references: [id], onDelete: Cascade)
   314	
   315	  @@unique([areaId, collectorId])
   316	  @@index([areaId])
   317	  @@index([collectorId])
   318	  @@map("area_collectors")
   319	}
   320	
   321	model Area {
   322	  id            String    @id @default(uuid())
   323	  name          String    @unique
   324	  routeNotes    String?   @map("route_notes")
   325	  isActive      Boolean   @default(true) @map("is_active")
   326	  createdAt     DateTime  @default(now()) @map("created_at")
   327	  updatedAt     DateTime  @updatedAt @map("updated_at")
   328	
   329	  collectors        AreaCollector[]   @relation("UserAreas")
   330	  houses            House[]
   331	  assignmentHistory AreaAssignmentHistory[]
   332	  adjustments       ScheduleAdjustment[]
   333	
   334	  @@map("areas")
   335	}
   336	
   337	model AreaAssignmentHistory {
   338	  id          String    @id @default(uuid())
   339	  areaId      String    @map("area_id")
   340	  collectorId String    @map("collector_id")
   341	  startedAt   DateTime  @map("started_at")
   342	  endedAt     DateTime? @map("ended_at")
   343	  changedBy   String    @map("changed_by")
   344	  createdAt   DateTime  @default(now()) @map("created_at")
   345	
   346	  area      Area  @relation(fields: [areaId], references: [id], onDelete: Restrict)
   347	  collector User  @relation("AreaCollectorHistory", fields: [collectorId], references: [id], onDelete: Restrict)
   348	  changedByUser User @relation("AreaChangedByHistory", fields: [changedBy], references: [id], onDelete: Restrict)
   349	
   350	  @@index([areaId, startedAt])
   351	  @@map("area_assignment_history")
   352	}
   353	
   354	model ScheduleAdjustment {
   355	  id               String    @id @default(uuid())
   356	  scope            String    // "all", "area"
   357	  areaId           String?   @map("area_id")
   358	  originalDate     DateTime  @map("original_date") @db.Date
   359	  newDate          DateTime  @map("new_date") @db.Date
   360	  reasonCategory   String    @map("reason_category") // cuaca, libur, lainnya
   361	  reasonText       String    @map("reason_text")
   362	  createdBy        String    @map("created_by")
   363	  createdAt        DateTime  @default(now()) @map("created_at")
   364	  cancelledAt      DateTime? @map("cancelled_at")
   365	
   366	  area             Area?               @relation(fields: [areaId], references: [id], onDelete: SetNull)
   367	  creator          User                @relation("ScheduleAdjustmentCreator", fields: [createdBy], references: [id], onDelete: Restrict)
   368	  skips            PickupSkip[]
   369	
   370	  @@index([originalDate, scope, areaId])
   371	  @@map("schedule_adjustments")
   372	}
```
## Migrasi relevan (expense/category/cash_handover/receipt/area/setting)
### 20261105054456_init

-----

## backend/prisma/migrations/20261105054456_init/migration.sql
```sql
     1	-- CreateTable
     2	CREATE TABLE "roles" (
     3	    "id" TEXT NOT NULL,
     4	    "name" TEXT NOT NULL,
     5	
     6	    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
     7	);
     8	
     9	-- CreateTable
    10	CREATE TABLE "users" (
    11	    "id" TEXT NOT NULL,
    12	    "full_name" TEXT NOT NULL,
    13	    "email" TEXT NOT NULL,
    14	    "password_hash" TEXT NOT NULL,
    15	    "status" TEXT NOT NULL DEFAULT 'pending',
    16	    "approved_by" TEXT,
    17	    "approved_at" TIMESTAMP(3),
    18	    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    19	    "updated_at" TIMESTAMP(3) NOT NULL,
    20	
    21	    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
    22	);
    23	
    24	-- CreateTable
    25	CREATE TABLE "user_roles" (
    26	    "user_id" TEXT NOT NULL,
    27	    "role_id" TEXT NOT NULL,
    28	
    29	    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id","role_id")
    30	);
    31	
    32	-- CreateTable
    33	CREATE TABLE "houses" (
    34	    "id" TEXT NOT NULL,
    35	    "owner_name" TEXT NOT NULL,
    36	    "rt" TEXT NOT NULL,
    37	    "gang" TEXT NOT NULL,
    38	    "address_note" TEXT,
    39	    "collector_id" TEXT NOT NULL,
    40	    "default_fee" INTEGER NOT NULL DEFAULT 5000,
    41	    "next_due_date" DATE,
    42	    "interval_days" INTEGER NOT NULL DEFAULT 7,
    43	    "import_batch_id" TEXT,
    44	    "is_active" BOOLEAN NOT NULL DEFAULT true,
    45	    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    46	    "updated_at" TIMESTAMP(3) NOT NULL,
    47	    "deleted_at" TIMESTAMP(3),
    48	
    49	    CONSTRAINT "houses_pkey" PRIMARY KEY ("id")
    50	);
    51	
    52	-- CreateTable
    53	CREATE TABLE "collection_sessions" (
    54	    "id" TEXT NOT NULL,
    55	    "collector_id" TEXT NOT NULL,
    56	    "session_date" DATE NOT NULL,
    57	    "status" TEXT NOT NULL DEFAULT 'not_started',
    58	    "started_at" TIMESTAMP(3),
    59	    "finished_at" TIMESTAMP(3),
    60	    "updated_at" TIMESTAMP(3) NOT NULL,
    61	
    62	    CONSTRAINT "collection_sessions_pkey" PRIMARY KEY ("id")
    63	);
    64	
    65	-- CreateTable
    66	CREATE TABLE "pickup_records" (
    67	    "id" TEXT NOT NULL,
    68	    "house_id" TEXT NOT NULL,
    69	    "collector_id" TEXT NOT NULL,
    70	    "due_date" DATE NOT NULL,
    71	    "pickup_status" TEXT NOT NULL DEFAULT 'belum_diambil',
    72	    "picked_at" TIMESTAMP(3),
    73	    "bags_count" INTEGER,
    74	    "fee_amount" INTEGER NOT NULL,
    75	    "payment_status" TEXT NOT NULL DEFAULT 'belum_bayar',
    76	    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    77	    "updated_at" TIMESTAMP(3) NOT NULL,
    78	
    79	    CONSTRAINT "pickup_records_pkey" PRIMARY KEY ("id")
    80	);
    81	
    82	-- CreateTable
    83	CREATE TABLE "pickup_skips" (
    84	    "id" TEXT NOT NULL,
    85	    "record_id" TEXT NOT NULL,
    86	    "skip_date" DATE NOT NULL,
    87	    "reason" TEXT NOT NULL,
    88	    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    89	    "updated_at" TIMESTAMP(3) NOT NULL,
    90	
    91	    CONSTRAINT "pickup_skips_pkey" PRIMARY KEY ("id")
    92	);
    93	
    94	-- CreateTable
    95	CREATE TABLE "payments" (
    96	    "id" TEXT NOT NULL,
    97	    "record_id" TEXT NOT NULL,
    98	    "received_by" TEXT NOT NULL,
    99	    "amount" INTEGER NOT NULL,
   100	    "paid_at" TIMESTAMP(3) NOT NULL,
   101	    "note" TEXT,
   102	    "voided_at" TIMESTAMP(3),
   103	    "updated_at" TIMESTAMP(3) NOT NULL,
   104	
   105	    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
   106	);
   107	
   108	-- CreateTable
   109	CREATE TABLE "house_fee_history" (
   110	    "id" TEXT NOT NULL,
   111	    "house_id" TEXT NOT NULL,
   112	    "old_fee" INTEGER NOT NULL,
   113	    "new_fee" INTEGER NOT NULL,
   114	    "changed_by" TEXT NOT NULL,
   115	    "changed_at" TIMESTAMP(3) NOT NULL,
   116	
   117	    CONSTRAINT "house_fee_history_pkey" PRIMARY KEY ("id")
   118	);
   119	
   120	-- CreateTable
   121	CREATE TABLE "settings" (
   122	    "key" TEXT NOT NULL,
   123	    "value" TEXT NOT NULL,
   124	    "updated_by" TEXT NOT NULL,
   125	    "updated_at" TIMESTAMP(3) NOT NULL,
   126	
   127	    CONSTRAINT "settings_pkey" PRIMARY KEY ("key")
   128	);
   129	
   130	-- CreateTable
   131	CREATE TABLE "import_batches" (
   132	    "id" TEXT NOT NULL,
   133	    "uploaded_by" TEXT NOT NULL,
   134	    "import_type" TEXT NOT NULL,
   135	    "file_name" TEXT NOT NULL,
   136	    "file_type" TEXT NOT NULL,
   137	    "status" TEXT NOT NULL,
   138	    "total_rows" INTEGER NOT NULL,
   139	    "success_rows" INTEGER NOT NULL,
   140	    "failed_rows" INTEGER NOT NULL,
   141	    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
   142	
   143	    CONSTRAINT "import_batches_pkey" PRIMARY KEY ("id")
   144	);
   145	
   146	-- CreateIndex
   147	CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");
   148	
   149	-- CreateIndex
   150	CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
   151	
   152	-- CreateIndex
   153	CREATE INDEX "houses_collector_id_is_active_idx" ON "houses"("collector_id", "is_active");
   154	
   155	-- CreateIndex
   156	CREATE INDEX "houses_collector_id_next_due_date_idx" ON "houses"("collector_id", "next_due_date");
   157	
   158	-- CreateIndex
   159	CREATE UNIQUE INDEX "collection_sessions_collector_id_session_date_key" ON "collection_sessions"("collector_id", "session_date");
   160	
   161	-- CreateIndex
   162	CREATE INDEX "pickup_records_collector_id_pickup_status_due_date_idx" ON "pickup_records"("collector_id", "pickup_status", "due_date");
   163	
   164	-- CreateIndex
   165	CREATE INDEX "pickup_records_collector_id_picked_at_idx" ON "pickup_records"("collector_id", "picked_at");
   166	
   167	-- CreateIndex
   168	CREATE INDEX "pickup_records_house_id_pickup_status_idx" ON "pickup_records"("house_id", "pickup_status");
   169	
   170	-- CreateIndex
   171	CREATE UNIQUE INDEX "pickup_records_house_id_due_date_key" ON "pickup_records"("house_id", "due_date");
   172	
   173	-- CreateIndex
   174	CREATE UNIQUE INDEX "pickup_skips_record_id_skip_date_key" ON "pickup_skips"("record_id", "skip_date");
   175	
   176	-- CreateIndex
   177	CREATE INDEX "payments_record_id_idx" ON "payments"("record_id");
   178	
   179	-- CreateIndex
   180	CREATE INDEX "payments_received_by_paid_at_idx" ON "payments"("received_by", "paid_at");
   181	
   182	-- AddForeignKey
   183	ALTER TABLE "users" ADD CONSTRAINT "users_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
   184	
   185	-- AddForeignKey
   186	ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
   187	
   188	-- AddForeignKey
   189	ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
   190	
   191	-- AddForeignKey
   192	ALTER TABLE "houses" ADD CONSTRAINT "houses_collector_id_fkey" FOREIGN KEY ("collector_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
   193	
   194	-- AddForeignKey
   195	ALTER TABLE "houses" ADD CONSTRAINT "houses_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
   196	
   197	-- AddForeignKey
   198	ALTER TABLE "collection_sessions" ADD CONSTRAINT "collection_sessions_collector_id_fkey" FOREIGN KEY ("collector_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
   199	
   200	-- AddForeignKey
   201	ALTER TABLE "pickup_records" ADD CONSTRAINT "pickup_records_house_id_fkey" FOREIGN KEY ("house_id") REFERENCES "houses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
   202	
   203	-- AddForeignKey
   204	ALTER TABLE "pickup_records" ADD CONSTRAINT "pickup_records_collector_id_fkey" FOREIGN KEY ("collector_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
   205	
   206	-- AddForeignKey
   207	ALTER TABLE "pickup_skips" ADD CONSTRAINT "pickup_skips_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "pickup_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
   208	
   209	-- AddForeignKey
   210	ALTER TABLE "payments" ADD CONSTRAINT "payments_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "pickup_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
   211	
   212	-- AddForeignKey
   213	ALTER TABLE "payments" ADD CONSTRAINT "payments_received_by_fkey" FOREIGN KEY ("received_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
   214	
   215	-- AddForeignKey
   216	ALTER TABLE "house_fee_history" ADD CONSTRAINT "house_fee_history_house_id_fkey" FOREIGN KEY ("house_id") REFERENCES "houses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
   217	
   218	-- AddForeignKey
   219	ALTER TABLE "house_fee_history" ADD CONSTRAINT "house_fee_history_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
   220	
   221	-- AddForeignKey
   222	ALTER TABLE "settings" ADD CONSTRAINT "settings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
   223	
   224	-- AddForeignKey
   225	ALTER TABLE "import_batches" ADD CONSTRAINT "import_batches_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
```
### 20261124090000_fase2_expenses_and_per_sack

-----

## backend/prisma/migrations/20261124090000_fase2_expenses_and_per_sack/migration.sql
```sql
     1	-- Per-sack billing: retain historical values while renaming the stored columns.
     2	ALTER TABLE "pickup_records" RENAME COLUMN "bags_count" TO "sacks_count";
     3	ALTER TABLE "pickup_records" RENAME COLUMN "fee_amount" TO "calculated_amount";
     4	ALTER TABLE "pickup_records" ALTER COLUMN "calculated_amount" SET DEFAULT 0;
     5	
     6	-- Payment method and verification fields support cash reporting and later non-cash flows.
     7	ALTER TABLE "payments"
     8	  ADD COLUMN "method" TEXT NOT NULL DEFAULT 'tunai',
     9	  ADD COLUMN "verification_status" TEXT NOT NULL DEFAULT 'terverifikasi',
    10	  ADD COLUMN "verified_by" TEXT,
    11	  ADD COLUMN "verified_at" TIMESTAMP(3);
    12	
    13	CREATE TABLE "expense_categories" (
    14	  "id" TEXT NOT NULL,
    15	  "name" TEXT NOT NULL,
    16	  "kind" TEXT NOT NULL,
    17	  "is_active" BOOLEAN NOT NULL DEFAULT true,
    18	  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    19	  "updated_at" TIMESTAMP(3) NOT NULL,
    20	  CONSTRAINT "expense_categories_pkey" PRIMARY KEY ("id")
    21	);
    22	
    23	CREATE TABLE "expenses" (
    24	  "id" TEXT NOT NULL,
    25	  "category_id" TEXT NOT NULL,
    26	  "expense_date" DATE NOT NULL,
    27	  "amount" INTEGER NOT NULL,
    28	  "description" TEXT NOT NULL,
    29	  "vendor_name" TEXT,
    30	  "recorded_by" TEXT NOT NULL,
    31	  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    32	  "voided_at" TIMESTAMP(3),
    33	  "voided_by" TEXT,
    34	  "void_reason" TEXT,
    35	  CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
    36	);
    37	
    38	CREATE TABLE "expense_items" (
    39	  "id" TEXT NOT NULL,
    40	  "expense_id" TEXT NOT NULL,
    41	  "item_name" TEXT NOT NULL,
    42	  "quantity" INTEGER NOT NULL,
    43	  "unit" TEXT NOT NULL,
    44	  "unit_price" INTEGER NOT NULL,
    45	  "line_total" INTEGER NOT NULL,
    46	  CONSTRAINT "expense_items_pkey" PRIMARY KEY ("id")
    47	);
    48	
    49	CREATE TABLE "expense_receipts" (
    50	  "id" TEXT NOT NULL,
    51	  "expense_id" TEXT NOT NULL,
    52	  "file_key" TEXT NOT NULL,
    53	  "mime_type" TEXT NOT NULL,
    54	  "size_bytes" INTEGER NOT NULL,
    55	  "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    56	  CONSTRAINT "expense_receipts_pkey" PRIMARY KEY ("id")
    57	);
    58	
    59	CREATE TABLE "cash_handovers" (
    60	  "id" TEXT NOT NULL,
    61	  "collector_id" TEXT NOT NULL,
    62	  "amount" INTEGER NOT NULL,
    63	  "handed_over_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    64	  "received_by" TEXT NOT NULL,
    65	  "note" TEXT,
    66	  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    67	  "voided_at" TIMESTAMP(3),
    68	  "voided_by" TEXT,
    69	  "void_reason" TEXT,
    70	  CONSTRAINT "cash_handovers_pkey" PRIMARY KEY ("id")
    71	);
    72	
    73	CREATE UNIQUE INDEX "expense_categories_name_key" ON "expense_categories"("name");
    74	CREATE INDEX "expense_categories_is_active_name_idx" ON "expense_categories"("is_active", "name");
    75	CREATE INDEX "expenses_expense_date_voided_at_idx" ON "expenses"("expense_date", "voided_at");
    76	CREATE INDEX "expenses_category_id_expense_date_idx" ON "expenses"("category_id", "expense_date");
    77	CREATE INDEX "expense_items_expense_id_idx" ON "expense_items"("expense_id");
    78	CREATE INDEX "expense_receipts_expense_id_idx" ON "expense_receipts"("expense_id");
    79	CREATE INDEX "cash_handovers_collector_id_handed_over_at_idx" ON "cash_handovers"("collector_id", "handed_over_at");
    80	CREATE INDEX "cash_handovers_voided_at_idx" ON "cash_handovers"("voided_at");
    81	ALTER TABLE "expenses" ADD CONSTRAINT "expenses_category_id_fkey"
    82	  FOREIGN KEY ("category_id") REFERENCES "expense_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    83	ALTER TABLE "expenses" ADD CONSTRAINT "expenses_recorded_by_fkey"
    84	  FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    85	ALTER TABLE "expenses" ADD CONSTRAINT "expenses_voided_by_fkey"
    86	  FOREIGN KEY ("voided_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    87	ALTER TABLE "expense_items" ADD CONSTRAINT "expense_items_expense_id_fkey"
    88	  FOREIGN KEY ("expense_id") REFERENCES "expenses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    89	ALTER TABLE "expense_receipts" ADD CONSTRAINT "expense_receipts_expense_id_fkey"
    90	  FOREIGN KEY ("expense_id") REFERENCES "expenses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    91	ALTER TABLE "cash_handovers" ADD CONSTRAINT "cash_handovers_collector_id_fkey"
    92	  FOREIGN KEY ("collector_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    93	ALTER TABLE "cash_handovers" ADD CONSTRAINT "cash_handovers_received_by_fkey"
    94	  FOREIGN KEY ("received_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    95	ALTER TABLE "cash_handovers" ADD CONSTRAINT "cash_handovers_voided_by_fkey"
    96	  FOREIGN KEY ("voided_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    97	ALTER TABLE "payments" ADD CONSTRAINT "payments_verified_by_fkey"
    98	  FOREIGN KEY ("verified_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    99	CREATE INDEX "payments_method_verification_status_idx" ON "payments"("method", "verification_status");
```
### 20261124115153_add_areas_schedule_adjustments

-----

## backend/prisma/migrations/20261124115153_add_areas_schedule_adjustments/migration.sql
```sql
     1	-- AlterTable
     2	ALTER TABLE "houses" ADD COLUMN     "area_id" TEXT,
     3	ADD COLUMN     "route_order" INTEGER;
     4	
     5	-- AlterTable
     6	ALTER TABLE "pickup_skips" ADD COLUMN     "adjustment_id" TEXT,
     7	ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'petugas';
     8	
     9	-- CreateTable
    10	CREATE TABLE "areas" (
    11	    "id" TEXT NOT NULL,
    12	    "name" TEXT NOT NULL,
    13	    "collector_id" TEXT,
    14	    "route_notes" TEXT,
    15	    "is_active" BOOLEAN NOT NULL DEFAULT true,
    16	    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    17	    "updated_at" TIMESTAMP(3) NOT NULL,
    18	
    19	    CONSTRAINT "areas_pkey" PRIMARY KEY ("id")
    20	);
    21	
    22	-- CreateTable
    23	CREATE TABLE "area_assignment_history" (
    24	    "id" TEXT NOT NULL,
    25	    "area_id" TEXT NOT NULL,
    26	    "collector_id" TEXT NOT NULL,
    27	    "started_at" TIMESTAMP(3) NOT NULL,
    28	    "ended_at" TIMESTAMP(3),
    29	    "changed_by" TEXT NOT NULL,
    30	    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    31	
    32	    CONSTRAINT "area_assignment_history_pkey" PRIMARY KEY ("id")
    33	);
    34	
    35	-- CreateTable
    36	CREATE TABLE "schedule_adjustments" (
    37	    "id" TEXT NOT NULL,
    38	    "scope" TEXT NOT NULL,
    39	    "area_id" TEXT,
    40	    "original_date" DATE NOT NULL,
    41	    "new_date" DATE NOT NULL,
    42	    "reason_category" TEXT NOT NULL,
    43	    "reason_text" TEXT NOT NULL,
    44	    "created_by" TEXT NOT NULL,
    45	    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    46	    "cancelled_at" TIMESTAMP(3),
    47	
    48	    CONSTRAINT "schedule_adjustments_pkey" PRIMARY KEY ("id")
    49	);
    50	
    51	-- CreateIndex
    52	CREATE UNIQUE INDEX "areas_name_key" ON "areas"("name");
    53	
    54	-- CreateIndex
    55	CREATE UNIQUE INDEX "areas_collector_id_key" ON "areas"("collector_id");
    56	
    57	-- CreateIndex
    58	CREATE INDEX "area_assignment_history_area_id_started_at_idx" ON "area_assignment_history"("area_id", "started_at");
    59	
    60	-- CreateIndex
    61	CREATE INDEX "schedule_adjustments_original_date_scope_area_id_idx" ON "schedule_adjustments"("original_date", "scope", "area_id");
    62	
    63	-- CreateIndex
    64	CREATE INDEX "houses_area_id_idx" ON "houses"("area_id");
    65	
    66	-- AddForeignKey
    67	ALTER TABLE "houses" ADD CONSTRAINT "houses_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    68	
    69	-- AddForeignKey
    70	ALTER TABLE "pickup_skips" ADD CONSTRAINT "pickup_skips_adjustment_id_fkey" FOREIGN KEY ("adjustment_id") REFERENCES "schedule_adjustments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    71	
    72	-- AddForeignKey
    73	ALTER TABLE "areas" ADD CONSTRAINT "areas_collector_id_fkey" FOREIGN KEY ("collector_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    74	
    75	-- AddForeignKey
    76	ALTER TABLE "area_assignment_history" ADD CONSTRAINT "area_assignment_history_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    77	
    78	-- AddForeignKey
    79	ALTER TABLE "area_assignment_history" ADD CONSTRAINT "area_assignment_history_collector_id_fkey" FOREIGN KEY ("collector_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    80	
    81	-- AddForeignKey
    82	ALTER TABLE "area_assignment_history" ADD CONSTRAINT "area_assignment_history_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    83	
    84	-- AddForeignKey
    85	ALTER TABLE "schedule_adjustments" ADD CONSTRAINT "schedule_adjustments_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    86	
    87	-- AddForeignKey
    88	ALTER TABLE "schedule_adjustments" ADD CONSTRAINT "schedule_adjustments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
```
### 20261125090000_multi_collector_per_area

-----

## backend/prisma/migrations/20261125090000_multi_collector_per_area/migration.sql
```sql
     1	-- Multi-Collector per RT: buat pivot AreaCollector, backfill dari Area.collector_id, lalu drop kolom lama.
     2	-- Prisma menggunakan tabel "area_collectors" (model AreaCollector, @@map).
     3	
     4	CREATE TABLE "area_collectors" (
     5	    "id" TEXT NOT NULL,
     6	    "area_id" TEXT NOT NULL,
     7	    "collector_id" TEXT NOT NULL,
     8	    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
     9	
    10	    CONSTRAINT "area_collectors_pkey" PRIMARY KEY ("id")
    11	);
    12	
    13	CREATE INDEX "area_collectors_area_id_idx" ON "area_collectors"("area_id");
    14	CREATE INDEX "area_collectors_collector_id_idx" ON "area_collectors"("collector_id");
    15	CREATE UNIQUE INDEX "area_collectors_area_id_collector_id_key" ON "area_collectors"("area_id", "collector_id");
    16	
    17	ALTER TABLE "area_collectors" ADD CONSTRAINT "area_collectors_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    18	ALTER TABLE "area_collectors" ADD CONSTRAINT "area_collectors_collector_id_fkey" FOREIGN KEY ("collector_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    19	
    20	-- Backfill: pindahkan data Area.collector_id yang sudah ada ke area_collectors (idempotent)
    21	INSERT INTO "area_collectors" ("area_id", "collector_id", "created_at")
    22	SELECT "id", "collector_id", NOW() FROM "areas"
    23	WHERE "collector_id" IS NOT NULL
    24	ON CONFLICT ("area_id", "collector_id") DO NOTHING;
    25	
    26	-- Drop kolom lama (unique index dari areas.collector_id ikut menghilang bersama kolom)
    27	ALTER TABLE "areas" DROP COLUMN "collector_id";
```

-----

## Kontrak API (endpoint terkait)

Semua endpoint expenses/cash-handovers/reports: `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles('admin')`. Auth: `JwtAuthGuard` + `JwtStrategy`. Error: `BadRequestException` 400, `NotFoundException` 404, `ForbiddenException` 403, Prisma P2002→409 (filter), throttler 429, Zod/frontend.

### Expenses (`backend/src/modules/expenses/expenses.controller.ts`, prefix /expenses)
| metode | path | DTO masukan | respons |
|---|---|---|---|
| GET | /expenses/categories | - | ExpenseCategory[] |
| POST | /expenses/categories | CreateExpenseCategoryDto(name @IsString @Length(2,80) unique, kind @IsIn barang/operasional/lainnya) | ExpenseCategory |
| PATCH | /expenses/categories/:id | UpdateExpenseCategoryDto(name?,kind?,isActive?) | ExpenseCategory |
| GET | /expenses | - | Expense[] (+category+items+receipts, take100) |
| POST | /expenses | CreateExpenseDto(categoryId,expenseDate @Length(10,10) YYYY-MM-DD,amount @IsInt@Min1,description @Length(1,500),vendorName?@Length(1,160),items? ExpenseItemDto(itemName@Length(1,120),quantity@IsInt@Min1,unit@Length(1,40),unitPrice@IsInt@Min0) @ArrayMinSize1) | Expense (+category+items+receipts) |
| PATCH | /expenses/:id/void | VoidExpenseDto(reason @IsString@Length(1,500)) | Expense |

### Cash handovers (`backend/src/modules/cash-handovers/cash-handovers.controller.ts`, prefix /cash-handovers)
| metode | path | DTO masukan | respons |
|---|---|---|---|
| GET | /cash-handovers | - | CashHandover[] (+collector+receiver, take100, order handedOverAt desc, incl void) |
| POST | /cash-handovers | CreateCashHandoverDto(collectorId,amount @IsInt@Min1,handedOverAt?@IsDateString,note?@Length(1,500)) | CashHandover |
| PATCH | /cash-handovers/:id/void | VoidCashHandoverDto(reason @IsString@Length(1,500)) | CashHandover |

### Reports (`backend/src/modules/reports/reports.controller.ts`, prefix /reports)
| metode | path | DTO masukan | respons |
|---|---|---|---|
| GET | /reports/cash | ReportRangeDto(startDate?@IsDateString,endDate?@IsDateString) | startDate,endDate,totalIncome,totalExpenses,balance,incomeByMethod[],incomeByCollector[],expensesByCategory[],expenses[] (+category+items) |
| GET | /reports/collector-balances | - | id,fullName,cashReceived,cashDeposited,balance,cashSources[] |

### Unggah foto nota (receipt)
TIDAK DITEMUKAN endpoint upload. Multer (@nestjs/platform-express FileInterceptor) hanya dipakai modul import (backend/src/modules/import/import.controller.ts:25, @Post preview). Tabel ExpenseReceipt ada & di-include tapi tidak ada POST receipt.
Search: `grep -rn 'receipts' backend/src`, `grep -rn 'Multer\|FileInterceptor\|UploadedFile' backend/src`.

## package.json
```json
     1	{
     2	  "name": "backend",
     3	  "version": "0.0.1",
     4	  "description": "",
     5	  "author": "",
     6	  "private": true,
     7	  "license": "UNLICENSED",
     8	  "scripts": {
     9	    "build": "nest build",
    10	    "db:seed": "ts-node prisma/seed.ts",
    11	    "db:reset": "prisma migrate reset --force",
    12	    "format": "prettier --write \"src/**/*.ts\" \"test/**/*.ts\"",
    13	    "start": "nest start",
    14	    "start:dev": "nest start --watch",
    15	    "start:debug": "nest start --debug --watch",
    16	    "start:prod": "node dist/main",
    17	    "lint": "eslint \"{src,apps,libs,test}/**/*.ts\" --fix",
    18	    "test": "jest",
    19	    "test:watch": "jest --watch",
    20	    "test:cov": "jest --coverage",
    21	    "test:debug": "node --inspect-brk -r tsconfig-paths/register -r ts-node/register node_modules/.bin/jest --runInBand",
    22	    "test:e2e": "jest --config ./test/jest-e2e.json",
    23	    "verify": "eslint \"{src,apps,libs,test}/**/*.ts\" && prettier --check \"src/**/*.ts\" \"test/**/*.ts\" && npm test -- --runInBand && npm run build"
    24	  },
    25	  "dependencies": {
    26	    "@nestjs/common": "^11.0.1",
    27	    "@nestjs/config": "^12.1.0",
    28	    "@nestjs/core": "^11.0.1",
    29	    "@nestjs/jwt": "^12.0.3",
    30	    "@nestjs/passport": "^12.0.0",
    31	    "@nestjs/platform-express": "^11.0.1",
    32	    "@nestjs/throttler": "^6.7.1",
    33	    "@prisma/client": "^5.14.0",
    34	    "bcrypt": "^6.0.0",
    35	    "class-transformer": "^0.5.1",
    36	    "class-validator": "^0.15.1",
    37	    "helmet": "^8.3.0",
    38	    "multer": "^2.5.0",
    39	    "passport": "^0.7.0",
    40	    "passport-jwt": "^4.0.1",
    41	    "reflect-metadata": "^0.2.2",
    42	    "rxjs": "^7.8.1",
    43	    "xlsx": "^0.18.5"
    44	  },
    45	  "devDependencies": {
    46	    "@eslint/eslintrc": "^3.2.0",
    47	    "@eslint/js": "^9.18.0",
    48	    "@nestjs/cli": "^11.0.0",
    49	    "@nestjs/schematics": "^11.0.0",
    50	    "@nestjs/testing": "^11.0.1",
    51	    "@types/bcrypt": "^6.0.0",
    52	    "@types/express": "^5.0.0",
    53	    "@types/jest": "^30.0.0",
    54	    "@types/multer": "^2.3.0",
    55	    "@types/node": "^24.0.0",
    56	    "@types/passport-jwt": "^4.0.1",
    57	    "@types/supertest": "^7.0.0",
    58	    "eslint": "^9.18.0",
    59	    "eslint-config-prettier": "^10.0.1",
    60	    "eslint-plugin-prettier": "^5.2.2",
    61	    "globals": "^17.0.0",
    62	    "jest": "^30.0.0",
    63	    "prettier": "^3.4.2",
    64	    "prisma": "^5.14.0",
    65	    "source-map-support": "^0.5.21",
    66	    "supertest": "^7.0.0",
    67	    "ts-jest": "^29.2.5",
    68	    "ts-loader": "^9.5.2",
    69	    "ts-node": "^10.9.2",
    70	    "tsconfig-paths": "^4.2.0",
    71	    "typescript": "^5.7.3",
    72	    "typescript-eslint": "^8.20.0"
    73	  },
    74	  "prisma": {
    75	    "seed": "ts-node prisma/seed.ts"
    76	  },
    77	  "jest": {
    78	    "moduleFileExtensions": [
    79	      "js",
    80	      "json",
    81	      "ts"
    82	    ],
    83	    "rootDir": "src",
    84	    "testRegex": ".*\\.spec\\.ts$",
    85	    "transform": {
    86	      "^.+\\.(t|j)s$": "ts-jest"
    87	    },
    88	    "collectCoverageFrom": [
    89	      "**/*.(t|j)s"
    90	    ],
    91	    "coverageDirectory": "../coverage",
    92	    "testEnvironment": "node",
    93	    "transformIgnorePatterns": [
    94	      "node_modules/(?!@nestjs/passport|@nestjs/jwt)"
    95	    ]
    96	  }
    97	}
```
