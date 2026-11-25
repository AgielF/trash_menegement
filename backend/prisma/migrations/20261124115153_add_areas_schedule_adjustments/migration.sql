-- AlterTable
ALTER TABLE "houses" ADD COLUMN     "area_id" TEXT,
ADD COLUMN     "route_order" INTEGER;

-- AlterTable
ALTER TABLE "pickup_skips" ADD COLUMN     "adjustment_id" TEXT,
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'petugas';

-- CreateTable
CREATE TABLE "areas" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "collector_id" TEXT,
    "route_notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "area_assignment_history" (
    "id" TEXT NOT NULL,
    "area_id" TEXT NOT NULL,
    "collector_id" TEXT NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL,
    "ended_at" TIMESTAMP(3),
    "changed_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "area_assignment_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schedule_adjustments" (
    "id" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "area_id" TEXT,
    "original_date" DATE NOT NULL,
    "new_date" DATE NOT NULL,
    "reason_category" TEXT NOT NULL,
    "reason_text" TEXT NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelled_at" TIMESTAMP(3),

    CONSTRAINT "schedule_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "areas_name_key" ON "areas"("name");

-- CreateIndex
CREATE UNIQUE INDEX "areas_collector_id_key" ON "areas"("collector_id");

-- CreateIndex
CREATE INDEX "area_assignment_history_area_id_started_at_idx" ON "area_assignment_history"("area_id", "started_at");

-- CreateIndex
CREATE INDEX "schedule_adjustments_original_date_scope_area_id_idx" ON "schedule_adjustments"("original_date", "scope", "area_id");

-- CreateIndex
CREATE INDEX "houses_area_id_idx" ON "houses"("area_id");

-- AddForeignKey
ALTER TABLE "houses" ADD CONSTRAINT "houses_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickup_skips" ADD CONSTRAINT "pickup_skips_adjustment_id_fkey" FOREIGN KEY ("adjustment_id") REFERENCES "schedule_adjustments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "areas" ADD CONSTRAINT "areas_collector_id_fkey" FOREIGN KEY ("collector_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "area_assignment_history" ADD CONSTRAINT "area_assignment_history_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "area_assignment_history" ADD CONSTRAINT "area_assignment_history_collector_id_fkey" FOREIGN KEY ("collector_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "area_assignment_history" ADD CONSTRAINT "area_assignment_history_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_adjustments" ADD CONSTRAINT "schedule_adjustments_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_adjustments" ADD CONSTRAINT "schedule_adjustments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
