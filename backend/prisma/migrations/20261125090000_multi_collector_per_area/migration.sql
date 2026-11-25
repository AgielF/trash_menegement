-- Multi-Collector per RT: buat pivot AreaCollector, backfill dari Area.collector_id, lalu drop kolom lama.
-- Prisma menggunakan tabel "area_collectors" (model AreaCollector, @@map).

CREATE TABLE "area_collectors" (
    "id" TEXT NOT NULL,
    "area_id" TEXT NOT NULL,
    "collector_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "area_collectors_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "area_collectors_area_id_idx" ON "area_collectors"("area_id");
CREATE INDEX "area_collectors_collector_id_idx" ON "area_collectors"("collector_id");
CREATE UNIQUE INDEX "area_collectors_area_id_collector_id_key" ON "area_collectors"("area_id", "collector_id");

ALTER TABLE "area_collectors" ADD CONSTRAINT "area_collectors_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "area_collectors" ADD CONSTRAINT "area_collectors_collector_id_fkey" FOREIGN KEY ("collector_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: pindahkan data Area.collector_id yang sudah ada ke area_collectors (idempotent)
INSERT INTO "area_collectors" ("area_id", "collector_id", "created_at")
SELECT "id", "collector_id", NOW() FROM "areas"
WHERE "collector_id" IS NOT NULL
ON CONFLICT ("area_id", "collector_id") DO NOTHING;

-- Drop kolom lama (unique index dari areas.collector_id ikut menghilang bersama kolom)
ALTER TABLE "areas" DROP COLUMN "collector_id";
