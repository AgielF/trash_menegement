# Frontend Bersihku

React 19 + TypeScript + Vite, PWA offline-first (Dexie/IndexedDB), Zustand, Axios. Mobile-first untuk petugas dan admin dalam satu aplikasi.

## Menjalankan

```bash
cp .env.example .env   # VITE_API_URL=http://localhost:3000
npm install
npm run dev            # http://localhost:5173
```

## Verifikasi & test

```bash
npm run verify         # typecheck + lint + format:check + Vitest + build
npm run test           # Vitest (unit/component)
npm run test:e2e:setup # nyalakan DB test bersihku_test_db (port 5435)
npm run test:e2e       # Playwright: e2e/auth.spec.ts, admin-validation.spec.ts, smoke.spec.ts
```

E2E butuh env `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`, `E2E_COLLECTOR_EMAIL`, `E2E_COLLECTOR_PASSWORD`. **Jangan** menjalankan E2E melawan `bersihku_db` (port 5434); config Playwright selalu mengarah ke DB test.

## Catatan arsitektur terkini

- **Autentikasi:** JWT hanya di cookie HttpOnly `access_token`; frontend memakai `withCredentials: true` + header `X-CSRF-Token` dari `GET /auth/csrf` (`src/shared/api/http.ts`). Token tidak disimpan di localStorage (hanya flag `isAuthenticated`).
- **Code splitting:** 16 halaman dimuat `React.lazy` (`src/config/routes.ts`). Target bundle utama <500 kB (belum diverifikasi ulang pasca-refactoring).
- **Offline-first:** Dexie v4 (`src/shared/db/db.ts`) dengan isolasi `userId` pada `outbox` dan `submissions`; error retryable 401/403/429/5xx tidak menghapus antrean.
- **Dokumentasi:** lihat `../README.md`, `../architecture.md`, `../erd-final.md`, dan `AGENTS.md` (aturan kerja agen).
