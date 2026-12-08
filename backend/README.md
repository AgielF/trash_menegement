# Backend Bersihku

NestJS 11 + TypeScript + Prisma + PostgreSQL 15. Modular monolith: satu modul per domain di `src/modules/` (auth, houses, pickups, payments, admin, sync, import, expenses, cash-handovers, reports, areas, schedules).

## Menjalankan

Prasyarat: PostgreSQL via Docker dari root repo (`docker compose up -d`, DB `bersihku_db` di port **5434**).

```bash
cp .env.example .env   # DATABASE_URL, JWT_SECRET, CSRF_SECRET, PORT, STORAGE_DIR, CORS_ORIGIN
npm install
npx prisma migrate deploy
npm run db:seed        # data awal (admin@bersihku.com)
npm run start:dev      # http://localhost:3000
```

## Verifikasi & test

```bash
npm run verify         # eslint + prettier --check + jest (runInBand) + nest build
npm run test           # Jest unit
npm run test:e2e       # Jest e2e backend (bukan Playwright)
npx tsc --noEmit
```

## Catatan penting

- **Auth:** JWT di cookie HttpOnly `access_token` (1 hari); semua mutasi dilindungi CSRF (`csrf-csrf`, `src/csrf.config.ts`, header `X-CSRF-Token`, endpoint `GET /auth/csrf`). Sesi: `GET /auth/me`, `POST /auth/logout`.
- **Foto:** `sharp` me-re-encode unggahan menjadi JPEG bersih; berkas disimpan `StorageService` (disk lokal `STORAGE_DIR`) dan DB hanya menyimpan `photoKey`.
- **Transparansi:** alur `PickupSubmission` membuat `bagsCount`/`feeAmount` tetap 0 sampai Admin menerima; jalur legacy `PATCH /pickups/:id/pickup` mengisi langsung.
- **Dokumentasi:** lihat `../README.md`, `../architecture.md`, `../erd-final.md`.
