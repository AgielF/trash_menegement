-- Tabel PickupSubmission (transparansi pengambilan).
CREATE TABLE "pickup_submissions" (
    "id" TEXT NOT NULL,
    "record_id" TEXT NOT NULL,
    "attempt_no" INTEGER NOT NULL DEFAULT 1,
    "declared_bags" INTEGER NOT NULL DEFAULT 0,
    "rate_per_bag" INTEGER NOT NULL DEFAULT 5000,
    "submitted_by" TEXT NOT NULL,
    "client_captured_at" TIMESTAMP(3),
    "photo_key" TEXT,
    "photo_mime" TEXT,
    "photo_sha256" TEXT,
    "status" TEXT NOT NULL DEFAULT 'menunggu_validasi',
    "decided_by" TEXT,
    "decided_at" TIMESTAMP(3),
    "reject_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "pickup_submissions_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "pickup_records" ADD COLUMN "validation_status" TEXT;
ALTER TABLE "pickup_records" ADD COLUMN "current_submission_id" TEXT;

CREATE UNIQUE INDEX "pickup_submissions_record_id_attempt_no_key" ON "pickup_submissions"("record_id", "attempt_no");
CREATE INDEX "pickup_submissions_record_id_idx" ON "pickup_submissions"("record_id");
CREATE INDEX "pickup_submissions_submitted_by_idx" ON "pickup_submissions"("submitted_by");
CREATE INDEX "pickup_submissions_status_idx" ON "pickup_submissions"("status");
CREATE UNIQUE INDEX "pickup_records_current_submission_id_key" ON "pickup_records"("current_submission_id");

ALTER TABLE "pickup_submissions" ADD CONSTRAINT "pickup_submissions_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "pickup_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "pickup_records" ADD CONSTRAINT "pickup_records_current_submission_id_fkey" FOREIGN KEY ("current_submission_id") REFERENCES "pickup_submissions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Legacy: rumah yang sudah diambil tapi tanpa data submission = 'legacy'. belum_diambil biarkan NULL.
UPDATE "pickup_records" SET "validation_status" = 'legacy'
WHERE "pickup_status" = 'sudah_diambil' AND "validation_status" IS NULL;
