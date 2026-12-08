# Bersihku — Sistem Informasi & Operasional Pemungutan Sampah

> **Status:** MVP Selesai (Fase Pengembangan Lanjutan)  
> **Pendekatan Arsitektur:** Local-First PWA (Offline-Capable) & Modular Monolith

**Bersihku** adalah aplikasi web progresif (*Progressive Web App* / PWA) terintegrasi yang dirancang untuk mendigitalkan, mempermudah, dan mencatat operasional harian pemungutan sampah serta penarikan iuran warga. 

Aplikasi ini mengusung pendekatan **Local-First**, memungkinkan petugas di lapangan tetap bekerja lancar mencatat penarikan karung dan pembayaran iuran tanpa hambatan meski berada di lokasi dengan sinyal internet lemah atau tanpa koneksi sama sekali (*zero-signal*). Data tersimpan aman di perangkat lokal dan secara otomatis disinkronisasikan ke peladen pusat saat kembali terhubung secara online.

---

## Daftar Isi

1. [Fitur Utama (F1 – F16)](#1-fitur-utama-f1--f16)
2. [Tech Stack](#2-tech-stack)
3. [Arsitektur Sistem](#3-arsitektur-sistem)
4. [Prasyarat Sistem](#4-prasyarat-sistem)
5. [Instalasi & Menjalankan Aplikasi](#5-instalasi--menjalankan-aplikasi)
   - [Opsi A: Menjalankan Otomatis (Rekomendasi)](#opsi-a-menjalankan-secara-otomatis-rekomendasi)
   - [Opsi B: Menjalankan Manual per Service](#opsi-b-menjalankan-secara-manual)
   - [Cara Mematikan Service](#cara-mematikan-service)
6. [Database Setup & Kolaborasi Tim](#6-database-setup--kolaborasi-tim)
7. [Akun Default untuk Pengujian](#7-akun-default-untuk-pengujian)
8. [Dokumentasi Teknis Pendukung](#8-dokumentasi-teknis-pendukung)
9. [Status & Lisensi](#9-status--lisensi)

---

## 1. Fitur Utama (F1 – F16)

Aplikasi Bersihku dirancang berdasarkan analisis proses bisnis komprehensif yang mencakup 16 modul fitur inti:

| Kode | Nama Fitur | Kategori | Deskripsi Ringkas |
| :--- | :--- | :--- | :--- |
| **F1** | Registrasi Akun | Autentikasi | Pendaftaran akun petugas baru dengan status verifikasi `pending`. |
| **F2** | Login & Sesi | Autentikasi | JWT di cookie **HttpOnly** (`access_token`, 1 hari) + proteksi **CSRF** (`csrf-csrf`, header `X-CSRF-Token`); otorisasi berbasis peran (*RBAC*). Endpoint: `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`, `GET /auth/csrf`. |
| **F19+** | Transparansi Pengambilan | Operasional | Foto karung wajib lewat alur `PickupSubmission`; `bagsCount`/`feeAmount` **0 sampai Admin validasi** — hanya untuk alur submission (jalur legacy `PATCH /pickups/:id/pickup` mengisi langsung). Foto di-re-encode `sharp` menjadi JPEG bersih, DB hanya menyimpan `photoKey`. |
| **F3** | Lupa Password | Autentikasi | Mekanisme pemulihan akses akun *(direncanakan untuk fase berikutnya)*. |
| **F4** | Beranda & Ringkasan | Operasional | Dashboard ringkasan progres rumah, total karung, dan rekap penerimaan uang harian. |
| **F5** | Mulai Ambil Sampah | Operasional | Inisiasi sesi harian yang otomatis menghitung jadwal jatuh tempo dan akumulasi hari sebelumnya. |
| **F6** | Daftar Rumah & Pencarian | Operasional | Pencarian cepat, filter rute, dan katalog rumah binaan per wilayah tugas. |
| **F7** | Catat Pengambilan & Bayar | Finansial | Pencatatan status ambil/karung serta opsi bayar penuh, sebagian, atau kasbon. |
| **F8** | Lewati Rumah (Skip) | Operasional | Pencatatan alasan lewati pengambilan secara wajib (mis. rumah kosong/gerbang digembok). |
| **F9** | Manajemen Data Rumah | Master Data | Penambahan, pembaruan identitas warga, nomor rumah, RT/RW, dan nominal default. |
| **F10** | Import Data Rumah & Jadwal | Administrasi | Unggah massal data rumah warga dan jadwal penarikan via lembar kerja Excel (.xlsx). |
| **F11** | Persetujuan Admin (Approval)| Administrasi | Panel persetujuan (*approve*) atau penolakan (*reject*) pendaftaran akun petugas baru. |
| **F12** | Sinkronisasi Offline | Local-First | Penyimpanan offline via Dexie.js (IndexedDB) dan sinkronisasi otomatis via background sync. |
| **F13** | Pelunasan Kasbon | Finansial | Pelunasan fleksibel atau cicilan sisa kasbon tunggakan rumah tangga. |
| **F14** | Rekap Uang & Kas | Finansial | Rekapitulasi perputaran kas, setoran penarikan, dan pencocokan nominal harian. |
| **F15** | Pemindahan Rumah | Administrasi | Realokasi penugasan rumah tangga binaan antar petugas pengambil sampah. |
| **F16** | Pengaturan Batas Kasbon | Administrasi | Konfigurasi batas toleransi plafon kasbon/tunggakan per rumah tangga oleh Admin. |

---

## 2. Tech Stack

Proyek ini dibangun menggunakan teknologi modern dengan penekanan pada stabilitas, performa, dan interoperabilitas offline:

### Frontend
- **Framework & Core:** React 19, TypeScript, Vite
- **PWA & Local Storage:** Service Worker, Workbox, Dexie.js (IndexedDB wrapper)
- **State Management & Routing:** Zustand, React Router DOM v7
- **Styling & Komponen:** Tailwind CSS v4, Lucide React Icons
- **Validasi & HTTP Client:** Zod, Axios

### Backend
- **Framework:** NestJS (Node.js)
- **Database ORM:** Prisma ORM
- **Database Server:** PostgreSQL 15
- **Keamanan & Validasi:** Passport.js, JWT, Bcrypt, Helmet, NestJS Throttler, Class-Validator
- **Pengolah Berkas:** Multer, XLSX (Excel Parser)

### DevOps & Pengujian
- **Containerization:** Docker & Docker Compose
- **Testing:** Vitest, Playwright (E2E), Jest, Testing Library
- **Quality Assurance:** ESLint, Prettier, Husky, Commitlint

---

## 3. Arsitektur Sistem

Sistem Bersihku menerapkan perpaduan pola arsitektur **Local-First** pada sisi antarmuka dan **Modular Monolith** pada sisi server:

1. **Client Layer (Feature-First Architecture):**  
   Struktur kode frontend diorganisir berdasarkan domain fitur (`features/pickups`, `features/payment`, `features/admin`, `features/auth`). Komponen membaca dan menulis status terlebih dahulu ke IndexedDB lokal melalui Dexie.js, sehingga UI bersifat instan (*zero-latency*).
2. **Server Layer (Modular Monolith):**  
   Backend terisolasi ke dalam modul domain mandiri (`AuthModule`, `HousesModule`, `PickupsModule`, `PaymentsModule`, `AdminModule`, `SyncModule`, `ImportModule`, `ExpensesModule`, `CashHandoversModule`, `ReportsModule`, `AreasModule`, `SchedulesModule`) yang berkomunikasi melalui *service interface* terstandarisasi. Komponen lintas-modul: `CsrfConfig` (`backend/src/csrf.config.ts`) dan `StorageService` (`backend/src/common/storage/`, disk lokal via `STORAGE_DIR`).
3. **Data Integrity & Conflict Resolution:**  
   Pencatatan pembayaran bersifat *append-only* dengan penandaan audit. Transaksi offline dilengkapi *idempotency key* berbasis UUIDv4 untuk mencegah duplikasi data saat proses sinkronisasi ganda.

> 📖 **Pelajari Lebih Lanjut:** Baca spesifikasi lengkap dan diagram makro arsitektur pada berkas [architecture.md](architecture.md).

---

## 4. Prasyarat Sistem

Sebelum memulai instalasi, pastikan perangkat pengembangan Anda telah terpasang perangkat lunak berikut:

- **Node.js:** Versi `>= 20.19.0` (disarankan versi LTS)
- **NPM:** Versi `>= 10.x`
- **Docker Engine & Docker Compose:** Versi terbaru untuk menjalankan PostgreSQL lokal
- **Git:** Versi terbaru

---

## 5. Instalasi & Menjalankan Aplikasi

### Langkah Awal: Clone Repository & Dependensi

1. Clone repositori ke mesin lokal Anda:
   ```bash
   git clone <URL_REPOSITORY_BERSIHKU>
   cd bersihku-app
   ```

2. Pasang dependensi pada backend dan frontend:
   ```bash
   # Pasang dependensi Backend
   cd backend
   npm install

   # Pasang dependensi Frontend
   cd ../frontend
   npm install

   # Kembali ke root folder
   cd ..
   ```

3. Konfigurasi Environment Variable:
   - **Backend:** Pastikan berkas `backend/.env` tersedia dan terisi:
     ```env
     DATABASE_URL="postgresql://postgres:postgres@localhost:5434/bersihku_db?schema=public"
     JWT_SECRET="super-secret-key-bersihku-2026"
     CSRF_SECRET="secret-csrf-bersihku"
     PORT=3000
     STORAGE_DIR=./uploads
     CORS_ORIGIN=http://localhost:5173
     ```
     > Port `5434` mengikuti `docker-compose.yml` (bukan 5432). Lihat juga `backend/.env.example`.
   - **Frontend:** Salin contoh template environment di folder `frontend`:
     ```bash
     cp frontend/.env.example frontend/.env
     ```

---

### Opsi A: Menjalankan Secara Otomatis (Rekomendasi)

Proyek ini telah menyediakan shell script terpadu untuk menyalakan database, backend, dan frontend sekaligus:

```bash
# Pastikan skrip memiliki izin eksekusi (jika di Linux/macOS)
chmod +x start-all.sh stop-all.sh

# Jalankan seluruh service
./start-all.sh
```

Skrip ini akan:
1. Menyalakan container PostgreSQL via Docker Compose.
2. Menjalankan NestJS di latar belakang (Port `3000`).
3. Menjalankan Vite Dev Server di latar belakang (Port `5173`).

Akses aplikasi melalui peramban:
- **Frontend App:** [http://localhost:5173](http://localhost:5173)
- **Backend API:** [http://localhost:3000](http://localhost:3000)
- **Log Service:** Output tercatat di `backend.log` dan `frontend.log`.

---

### Opsi B: Menjalankan Secara Manual

Bila Anda ingin memantau log terminal secara langsung pada jendela terpisah:

1. **Jalankan Database Docker:**
   ```bash
   docker compose up -d
   ```

2. **Jalankan Backend (Terminal 1):**
   ```bash
   cd backend
   npm run start:dev
   ```

3. **Jalankan Frontend (Terminal 2):**
   ```bash
   cd frontend
   npm run dev
   ```

---

### Cara Mematikan Service

Untuk menghentikan seluruh layanan (backend, frontend, dan database Docker) secara bersih, jalankan:

```bash
./stop-all.sh
```

### Pengujian E2E (Playwright)

Suite Playwright ada di `frontend/e2e/` (`auth.spec.ts`, `admin-validation.spec.ts`, `smoke.spec.ts`, `helpers.ts`). Konfigurasinya (`frontend/playwright.config.ts`) menyalakan backend + frontend otomatis melawan **DB test** `bersihku_test_db` di port `5435` — **jangan pernah menjalankan E2E melawan `bersihku_db` production/dev** (`docker-compose.yml`, port 5434).

```bash
cd frontend
npm run test:e2e:setup   # docker compose -f ../docker-compose.test.yml up -d --wait
# env wajib (tanpa ini test yang butuh kredensial di-skip/gagal di helpers): E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD, E2E_COLLECTOR_EMAIL, E2E_COLLECTOR_PASSWORD
npm run test:e2e
npm run test:e2e:teardown # opsional: turunkan DB test
```

---

## 6. Database Setup & Kolaborasi Tim

Gunakan perintah-perintah berikut di dalam direktori `backend` untuk mengelola skema basis data dan pengisian data contoh:

### 1. Migrasi Skema Basis Data
Menerapkan skema Prisma ke database PostgreSQL:
```bash
cd backend
npx prisma migrate dev
```

### 2. Mengisi Data Dummy (Seeder)
Mengisi database dengan akun admin, petugas, puluhan rumah warga, jadwal, serta riwayat tagihan:
```bash
cd backend
npm run db:seed
```
> [!NOTE]
> Perintah seeder bersifat *idempotent* dan aman dijalankan berulang kali tanpa memicu duplikasi data identik.

### 3. Reset Database (⚠️ Perhatian)
Jika Anda ingin mengembalikan kondisi database ke posisi awal yang bersih:
```bash
cd backend
npm run db:reset
```
> [!CAUTION]
> Perintah ini akan menghapus seluruh data transaksi yang telah dibuat di database lokal dan mengisinya kembali dengan data standar seeder.

---

## 7. Akun Default untuk Pengujian

Gunakan kredensial berikut untuk melakukan pengujian alur kerja aplikasi di lingkungan lokal:

| Peran (Role) | Email | Password | Akses & Wewenang |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@bersihku.com` | `admin123` | Akses panel `/admin`, persetujuan petugas, manajemen rumah, impor Excel, pengaturan plafon kasbon. |
| **Petugas Lapangan** | `agiel@example.com` | `password123` | Akses beranda penarikan sampah, pencatatan karung, pembayaran iuran, pelunasan kasbon, mode offline. |

---

## 8. Dokumentasi Teknis Pendukung

Proyek ini dilengkapi dokumentasi arsitektural dan laporan audit teknis yang komprehensif:

- 📐 [architecture.md](architecture.md) — Dokumen arsitektur makro, pembagian layer, dan alur sinkronisasi data.
- 🗄️ [erd-final.md](erd-final.md) — Rancangan *Entity Relationship Diagram* (ERD) dan struktur tabel basis data lengkap.
- 📋 [planning-aplikasi-sampah.md](planning-aplikasi-sampah.md) — Dokumen spesifikasi bisnis proses, wireflow, dan aturan domain (F1–F16).
- 🧪 [laporan-testing-e2e.md](laporan-testing-e2e.md) — Laporan pengujian integrasi End-to-End API backend (31/31 skenario lulus).
- 🛡️ [laporan-audit-keamanan.md](laporan-audit-keamanan.md) — Hasil audit pengerasan keamanan (Role-Based Access Control, Sanitasi Input, dan Throttling).

---

## 9. Status & Lisensi

- **Status Pengembangan:** `MVP Selesai (Fase Pengembangan Lanjutan)`
- **Hak Cipta:** Tim PKM Bersihku. Seluruh hak cipta dilindungi undang-undang.


---

## 10. Laporan Fitur Selesai (verifikasi membaca seluruh kode)

Bagian ini ditambahkan sebagai laporan fitur yang **sudah selesai diimplementasikan**, diverifikasi dengan membaca seluruh kode frontend (`frontend/src`, feature-first) + backend (`backend/src/modules`, modular monolith), `README.md`, `planning-aplikasi-sampah.md`, `planning-aplikasi-sampah-fase2.md`, skema Prisma, dan menjalankan `npm run verify` + `npx tsc --noEmit`. Tidak ada perubahan kode; tidak `git add`/`git commit`. Status berdasarkan bukti kode, bukan klaim semata.

### Fase 1 (F1–F16)
| Kode | Fitur | Bukti implementasi | Status |
| :--- | :--- | :--- | :--- |
| **F1** | Registrasi Akun | `AuthModule`, `RegisterPage`, `POST /auth/register`, status `pending`. | ✅ Selesai |
| **F2** | Login & Sesi | `AuthModule`, JWT cookie HttpOnly + CSRF, `GET /auth/me` & `POST /auth/logout`, `Passport` cookie extractor, `RolesGuard`, role `collector`/`admin`, `LoginPage`, `useAuthStore`. | ✅ Selesai |
| **F3** | Lupa Password | Tidak ada route `forgot-password`/`reset-password` di `AuthController`; dokumen sendiri menandai *direncanakan fase berikutnya*. | ⚠️ Belum diimplementasikan |
| **F4** | Beranda & Ringkasan | `BerandaPage` + `useBeranda`, `gatherBeranda`, `fetchStats`, **reaktif `useLiveQuery`**, kartu Karung/Uang, progres, `Mulai Ambil Sampah`, tombol Sinkronkan. | ✅ Selesai |
| **F5** | Mulai Ambil Sampah | `startDay`/`startDayOnline`, `POST /pickups/start-day`, sesi harian WIB, akumulasi terbawa. | ✅ Selesai |
| **F6** | Daftar Rumah & Pencarian | `HouseListPage` + `useHouseList`, `listTodayFromDb`, `fetchToday`, `SearchField`, urutan `routeOrder`. | ✅ Selesai |
| **F7** | Catat Pengambilan & Bayar | `HouseCard` **inline stepper** `-`/`+`, `recordPickup`, `PATCH /pickups/:id/pickup`, `feeAmount=bagsCount*5000`, `PaymentForm`/`savePayment`, `POST /payments`, kasbon. | ✅ Selesai |
| **F8** | Lewati Rumah (Skip) | `SkipModal`, `skipPickup`, `POST /pickups/:id/skip`, `PickupSkip` upsert `(recordId,skipDate)`, alasan wajib. | ✅ Selesai |
| **F9** | Manajemen Data Rumah | `CreateHousePage`/`HouseFormFields`/`useCreateHouse`, `HousesModule`, `ownerName` **`@IsNotEmpty`**, `AdminHousesPage`. | ✅ Selesai |
| **F10** | Import Data Rumah & Jadwal | `ImportModule`, `ImportPage`, `POST /import`, Multer + XLSX. | ✅ Selesai |
| **F11** | Persetujuan Admin (Approval) | `AdminPendingPage`, `PATCH /admin/approve/:id`, `/admin/reject/:id`, pending→aktif. | ✅ Selesai |
| **F12** | Sinkronisasi Offline | `SyncModule`, `runPush`/`runPull`, outbox Dexie, `POST /sync/push`, `GET /sync/pull`, `pushLocalSnapshot`, `cachedGet`, `startSyncTriggers`. | ✅ Selesai |
| **F13** | Pelunasan Kasbon | `KasbonPage` + `KasbonDetailPage`, `useKasbonList`/`useKasbon`, `GET /payments/outstanding/:houseId`, pembayaran append-only + void. | ✅ Selesai |
| **F14** | Rekap Uang & Kas | `UangPage`, `CashHandoversModule`, `ReportsModule`, setoran/void, kas harian. | ✅ Selesai |
| **F15** | Pemindahan Rumah | `PATCH /houses/:id`, `collectorId`, `AdminHousesPage`. | ✅ Selesai |
| **F16** | Pengaturan Batas Kasbon | `PATCH /admin/settings/kasbon-limit`, `kasbon_limit_amount`, `AdminSettingsPage`. | ✅ Selesai |

### Fase 2 (F17–F32 — Admin & Operasional; F33–F37 belum)
| Kode | Fitur | Bukti implementasi | Status |
| :--- | :--- | :--- | :--- |
| **F17** | Kelola kategori pengeluaran | `ExpensesModule`. | ✅ Selesai |
| **F18** | Catat pengeluaran | `POST /expenses`. | ✅ Selesai |
| **F19** | Unggah foto nota (opsional) | Tabel `ExpenseReceipt` tersedia, tetapi endpoint dan UI unggah belum diimplementasikan. | ⚠️ Belum diimplementasikan |
| **F20** | Batalkan (void) pengeluaran | `voidedAt`. | ✅ Selesai |
| **F21** | Catat setoran tunai petugas | `CashHandoversModule`. | ✅ Selesai |
| **F22** | Batalkan (void) setoran | void. | ✅ Selesai |
| **F23** | Laporan kas | `ReportsModule`, `GET /reports`. | ✅ Selesai |
| **F24** | Saldo tunai per petugas | kas per petugas. | ✅ Selesai |
| **F25** | Kelola wilayah & pemegang wilayah | `AreasModule`, `AdminAreasPage`, `AreaCollector`. | ✅ Selesai |
| **F26** | Migrasi rumah lama ke wilayah | `areaId`. | ✅ Selesai |
| **F27** | Atur rute per wilayah | `routeOrder`, `AdminAreaRoutePage`, `AdminSchedulesPage`. | ✅ Selesai |
| **F28** | Daftar Rumah terurut rute (petugas) | `listTodayFromDb` `routeOrder`. | ✅ Selesai |
| **F29** | Laporan per wilayah | `GET /reports`. | ✅ Selesai |
| **F30** | Tunda pengambilan | `ScheduleAdjustment`, `/admin/schedules`. | ✅ Selesai |
| **F31** | Batalkan penundaan | `cancelledAt`. | ✅ Selesai |
| **F32** | Dampak penundaan pada Beranda/Daftar Rumah | `admin_adjustment`, banner penundaan. | ✅ Selesai |
| **F33–F34** | QRIS (pembayaran non tunai) | Tidak ditemukan di kode. | ⚠️ Belum diimplementasikan (Blok B) |
| **F35–F37** | Pengumuman WhatsApp | Tidak ditemukan di kode. | ⚠️ Belum diimplementasikan (Blok B) |

### Peningkatan arsitektur terkini (hasil perbaikan)
- **Local-First / Source of Truth:** `recordPickup` tulis `db.pickups` + outbox; `paymentStatus='belum_bayar'`; `feeAmount=bagsCount*5000`.
- **`useLiveQuery` reaktif:** `useKasbonList`, `useKasbon`, `useBeranda`, `useHouseList` membaca `db.pickups`/`db.payments`/`db.outbox`.
- **`syncPickups` kanonisasi:** `bagsCount>0→sudah_diambil`, `0/null→belum_diambil + feeAmount=0`, `PickupRecord.collectorId=collectorId`.
- **IDOR `house.collectorId===null` bypass + auto-assign collectorId.**
- **Zod + Prisma konsisten:** `syncHouseSchema`/`syncPickupSchema.collectorId` `.nullable().optional()`, `ownerName` valid.
- **Integritas data `ownerName`:** Prisma `ownerName` `NOT NULL`, `@IsNotEmpty`, frontend validasi, `(Tanpa Nama)`, `pullOfflineData`/`getTodayHouses`/`getOutstanding` filter `house.deletedAt`/`ownerName`, `cleanup-anomalous-houses.ts`.
- **Anti-overwrite & outbox bersih:** `runPull` tidak menimpa `pending`, `cleanupInvalidLocalPickups`, `flushOne`, `hasPendingLocalChange`, tidak menyangkut `outbox`.
- **HttpOnly Cookie + CSRF (7 Des 2026):** JWT hanya di cookie `access_token` HttpOnly; mutasi wajib `X-CSRF-Token` (`GET /auth/csrf`). Frontend tetap menyimpan flag `isAuthenticated` di localStorage — **bukan token**.
- **Code splitting:** rute frontend memakai `React.lazy` (16 halaman, `frontend/src/config/routes.ts`). Target bundle utama <500 kB (**belum diverifikasi ulang pasca-refactoring** — jangan dikutip sebagai angka terukur).
- **Jadwal mingguan:** `pickupDay` (0–6) dipakai penundaan admin dan jadwal mingguan, tetapi `startDay` catch-up sengaja **tanpa** filter `pickupDay == hari ini` untuk menangkap tunggakan; `nextDueDate` maju **hardcode +7 hari**, bukan `intervalDays`.
- **Refactoring ukuran file:** `backend/src/modules/pickups/pickups.service.ts` 72 baris (facade ke 4 service), frontend `sync/service.ts` 164 baris vs backend `sync/sync.service.ts` 610 baris, `HouseListPage.tsx` 199 baris; `schedules.service.ts` tanpa tipe `any`.

### Verifikasi
- `npm run verify` (frontend): **hijau** (typecheck + ESLint + Prettier + Vitest 32/32 + `vite build`).
- `npx tsc --noEmit` + `nest build` (backend): **hijau**; backend `npx jest` 14/15 dengan **1 pra-eksisting `pickups.controller.spec`** (`PrismaService` tidak di-mock di test, tidak terkait perubahan).
- `npx prisma generate` + `npx prisma migrate dev` + `npx ts-node prisma/cleanup-anomalous-houses.ts`.
