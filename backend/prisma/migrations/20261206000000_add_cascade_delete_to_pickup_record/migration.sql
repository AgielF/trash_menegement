-- Cascade delete Payment & PickupSkip ketika PickupRecord dihapus.
ALTER TABLE "payments" DROP CONSTRAINT "payments_record_id_fkey";
ALTER TABLE "payments" ADD CONSTRAINT "payments_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "pickup_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "pickup_skips" DROP CONSTRAINT "pickup_skips_record_id_fkey";
ALTER TABLE "pickup_skips" ADD CONSTRAINT "pickup_skips_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "pickup_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;
