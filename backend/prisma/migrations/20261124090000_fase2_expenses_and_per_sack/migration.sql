-- Per-sack billing: retain historical values while renaming the stored columns.
ALTER TABLE "pickup_records" RENAME COLUMN "bags_count" TO "sacks_count";
ALTER TABLE "pickup_records" RENAME COLUMN "fee_amount" TO "calculated_amount";
ALTER TABLE "pickup_records" ALTER COLUMN "calculated_amount" SET DEFAULT 0;

-- Payment method and verification fields support cash reporting and later non-cash flows.
ALTER TABLE "payments"
  ADD COLUMN "method" TEXT NOT NULL DEFAULT 'tunai',
  ADD COLUMN "verification_status" TEXT NOT NULL DEFAULT 'terverifikasi',
  ADD COLUMN "verified_by" TEXT,
  ADD COLUMN "verified_at" TIMESTAMP(3);

CREATE TABLE "expense_categories" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "expense_categories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "expenses" (
  "id" TEXT NOT NULL,
  "category_id" TEXT NOT NULL,
  "expense_date" DATE NOT NULL,
  "amount" INTEGER NOT NULL,
  "description" TEXT NOT NULL,
  "vendor_name" TEXT,
  "recorded_by" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "voided_at" TIMESTAMP(3),
  "voided_by" TEXT,
  "void_reason" TEXT,
  CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "expense_items" (
  "id" TEXT NOT NULL,
  "expense_id" TEXT NOT NULL,
  "item_name" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  "unit" TEXT NOT NULL,
  "unit_price" INTEGER NOT NULL,
  "line_total" INTEGER NOT NULL,
  CONSTRAINT "expense_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "expense_receipts" (
  "id" TEXT NOT NULL,
  "expense_id" TEXT NOT NULL,
  "file_key" TEXT NOT NULL,
  "mime_type" TEXT NOT NULL,
  "size_bytes" INTEGER NOT NULL,
  "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "expense_receipts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cash_handovers" (
  "id" TEXT NOT NULL,
  "collector_id" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "handed_over_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "received_by" TEXT NOT NULL,
  "note" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "voided_at" TIMESTAMP(3),
  "voided_by" TEXT,
  "void_reason" TEXT,
  CONSTRAINT "cash_handovers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "expense_categories_name_key" ON "expense_categories"("name");
CREATE INDEX "expense_categories_is_active_name_idx" ON "expense_categories"("is_active", "name");
CREATE INDEX "expenses_expense_date_voided_at_idx" ON "expenses"("expense_date", "voided_at");
CREATE INDEX "expenses_category_id_expense_date_idx" ON "expenses"("category_id", "expense_date");
CREATE INDEX "expense_items_expense_id_idx" ON "expense_items"("expense_id");
CREATE INDEX "expense_receipts_expense_id_idx" ON "expense_receipts"("expense_id");
CREATE INDEX "cash_handovers_collector_id_handed_over_at_idx" ON "cash_handovers"("collector_id", "handed_over_at");
CREATE INDEX "cash_handovers_voided_at_idx" ON "cash_handovers"("voided_at");
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_category_id_fkey"
  FOREIGN KEY ("category_id") REFERENCES "expense_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_recorded_by_fkey"
  FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_voided_by_fkey"
  FOREIGN KEY ("voided_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "expense_items" ADD CONSTRAINT "expense_items_expense_id_fkey"
  FOREIGN KEY ("expense_id") REFERENCES "expenses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "expense_receipts" ADD CONSTRAINT "expense_receipts_expense_id_fkey"
  FOREIGN KEY ("expense_id") REFERENCES "expenses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cash_handovers" ADD CONSTRAINT "cash_handovers_collector_id_fkey"
  FOREIGN KEY ("collector_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cash_handovers" ADD CONSTRAINT "cash_handovers_received_by_fkey"
  FOREIGN KEY ("received_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cash_handovers" ADD CONSTRAINT "cash_handovers_voided_by_fkey"
  FOREIGN KEY ("voided_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payments" ADD CONSTRAINT "payments_verified_by_fkey"
  FOREIGN KEY ("verified_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "payments_method_verification_status_idx" ON "payments"("method", "verification_status");
