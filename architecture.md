# Architecture Final v1.0 — Aplikasi Pemungutan Sampah (Kontz / Bersihku)

> **Status:** Aktual per 8 Desember 2026 (WIB) — §1 diperbarui Fase 3 dokumentasi; §2.1–2.3 dipertahankan dari working tree (sebelumnya belum ter-commit).
> **Pendekatan Arsitektur:** Local-First (Offline-Capable) + Modular Monolith.
> **Tech Stack:** React (TS) + PWA + Dexie.js | NestJS (TS) + Prisma | PostgreSQL.
> **Target Environment:** Web Browser (Mobile-first) & Local Development (Docker).

## 1. Diagram Arsitektur Makro

```mermaid
graph TD
    subgraph Client ["Frontend: React TS + PWA (Browser/HP Petugas & Admin)"]
        UI["UI Components<br>(Beranda, Daftar Rumah, Form, Admin Panel)"]
        SW["Service Worker<br>(Cache Aset & Background Sync)"]
        LDB[("Local Database<br>Dexie.js / IndexedDB")]
        
        UI <-->|"Baca/Tulis Instan"| LDB
        UI <-->|"Daftarkan Aset"| SW
    end

    subgraph Backend ["Backend: Node.js + NestJS (Modular Monolith)"]
        API["API Gateway / Controller Layer"]
        
        subgraph Modules ["Domain Modules (Terisolasi)"]
            M_Auth["Auth & Users Module"]
            M_House["Houses Module"]
            M_Pickup["Pickups & Sessions Module"]
            M_Pay["Payments Module"]
            M_Admin["Admin & Settings Module"]
            M_Sync["Sync & Conflict Resolver Module"]
            M_Import["Import Module"]
            M_Exp["Expenses Module"]
            M_Handover["Cash Handovers Module"]
            M_Report["Reports Module"]
            M_Areas["Areas Module<br>(wilayah, rute, multi-petugas)"]
            M_Sched["Schedules Module<br>(penundaan jadwal admin)"]
        end
        
        API --> M_Auth
        API --> M_House
        API --> M_Pickup
        API --> M_Pay
        API --> M_Admin
        API --> M_Sync
        API --> M_Import
        API --> M_Exp
        API --> M_Handover
        API --> M_Report
        API --> M_Areas
        API --> M_Sched

        subgraph Common ["Komponen Lintas Modul (backend/src)"]
            CSRF["CsrfConfig<br>(csrf-csrf, cookie csrf-token)"]
            STORAGE["StorageService<br>(disk lokal STORAGE_DIR)"]
            SHARP["sharp<br>(re-encode foto JPEG)"]
        end
        API --> CSRF
        M_Pickup --> SHARP
        SHARP --> STORAGE
    end

    subgraph DB ["Database Server"]
        PG[("PostgreSQL<br>via Docker Lokal")]
    end

    SW <-->|"Sinkronisasi Data<br>(REST / JSON)"| API
    M_Auth <-->|"Prisma ORM"| PG
    M_House <-->|"Prisma ORM"| PG
    M_Pickup <-->|"Prisma ORM"| PG
    M_Pay <-->|"Prisma ORM"| PG
    M_Admin <-->|"Prisma ORM"| PG
    M_Sync <-->|"Prisma ORM"| PG
    M_Import <-->|"Prisma ORM"| PG
    M_Exp <-->|"Prisma ORM"| PG
    M_Handover <-->|"Prisma ORM"| PG
    M_Report <-->|"Prisma ORM"| PG
    M_Areas <-->|"Prisma ORM"| PG
    M_Sched <-->|"Prisma ORM"| PG
```

**Autentikasi (per 7–8 Des 2026):** JWT hanya di cookie **HttpOnly** `access_token` (1 hari, `sameSite=lax`, `secure` di production) — bukan `localStorage` dan bukan header Bearer. Semua mutasi (POST/PUT/PATCH/DELETE) wajib header `X-CSRF-Token` dari `GET /auth/csrf` (`csrf.config.ts`, `doubleCsrfProtection` global di `main.ts`); cookie CSRF `csrf-token` ber-flag HttpOnly dan token hanya di memori frontend. Endpoint sesi: `POST /auth/login`, `POST /auth/register`, `GET /auth/me`, `POST /auth/logout`, `GET /auth/csrf`.

**Foto:** hanya JPEG hasil re-encode `sharp` (q80) yang disimpan via `StorageService`; di DB hanya `photoKey`. Perincian transparansi ada di §2.1–2.3.

---

## 2. Alur Utama & Sequence Diagram

Bagian ini mendokumentasikan alur aktual pada kode sumber backend (`backend/src/`) dan frontend (`frontend/src/`) untuk tiga fitur inti.

### 2.1 Fitur Transparansi (Statistik Tervalidasi, Unggah & Penyajian Foto Bukti)

- **Aktor & Komponen UI:** Petugas ([BerandaPage.tsx](frontend/src/features/pickups/BerandaPage.tsx), [HouseCard.tsx](frontend/src/features/pickups/HouseCard.tsx)), Admin ([AdminDashboardPage.tsx](frontend/src/features/admin/AdminDashboardPage.tsx), [AdminValidationsPage.tsx](frontend/src/features/admin/AdminValidationsPage.tsx), [ValidationCard.tsx](frontend/src/features/admin/validations/ValidationCard.tsx)).
- **Endpoint & Service:**
  - `GET /pickups/stats?range=today|week|month` → `PickupsStatsService.getStats()` menghitung `totalBags` hanya dari `validationStatus IN ('diterima', 'legacy')`, `totalMoney` dari pembayaran pada record tervalidasi/legacy/null, serta mengembalikan penghitung terpisah `menungguValidasi` dan `ditolak`.
  - `POST /pickups/submissions/:id/photo` (Multer maks 2 MB) → `PickupsPhotoService.uploadSubmissionPhoto()` memvalidasi kepemilikan `submittedBy`, *magic bytes* JPEG/PNG, serta hash `photoSha256`, me-re-encode gambar menjadi JPEG bersih via `sharp`, menyimpannya melalui `StorageService` (`pickups/:recordId/:id/:sha256.jpg`), lalu memperbarui `PickupSubmission` (`photoKey`, `photoUploadedAt`, `status = 'menunggu_validasi'`) dan `PickupRecord` (`validationStatus = 'menunggu_validasi'`, `currentSubmissionId`).
  - `GET /admin/validations/summary`, `GET /admin/validations` → `AdminService` menyajikan antrean pengajuan (`status = 'menunggu_validasi'`).
  - `GET /pickups/submissions/:id/photo` → `PickupsPhotoService.getSubmissionPhoto()` membatasi akses hanya untuk `admin` atau petugas pemilik (`submittedBy`) dan mengalirkan berkas dengan header `X-Content-Type-Options: nosniff` dan `Cache-Control: private`.

```mermaid
sequenceDiagram
    autonumber
    actor Petugas
    participant UI_Petugas as Frontend Petugas<br>(BerandaPage / HouseCard)
    participant API_Pickup as PickupsController<br>(Stats & Photo Service)
    participant Storage as StorageService<br>(Local File Storage)
    participant DB as PostgreSQL<br>(Prisma)
    actor Admin
    participant UI_Admin as Frontend Admin<br>(AdminValidationsPage / ValidationCard)
    participant API_Admin as AdminController<br>(AdminService)

    Petugas->>UI_Petugas: Buka Beranda / Daftar Rumah
    UI_Petugas->>API_Pickup: GET /pickups/stats?range=today
    API_Pickup->>DB: Hitung totalBags (diterima/legacy),<br>menungguValidasi, ditolak
    DB-->>API_Pickup: Agregasi statistik transparansi
    API_Pickup-->>UI_Petugas: { totalBags, totalMoney, menungguValidasi, ditolak }

    Petugas->>UI_Petugas: Pilih foto karung + jumlah karung
    UI_Petugas->>API_Pickup: POST /pickups/submissions/:id/photo (multipart/form-data)
    API_Pickup->>DB: Cek submission (ownership, status menunggu_foto, photoSha256)
    API_Pickup->>API_Pickup: Validasi magic bytes + re-encode JPEG via sharp
    API_Pickup->>Storage: put("pickups/:recordId/:id/:sha256.jpg")
    API_Pickup->>DB: Update PickupSubmission (photoKey, photoUploadedAt, status='menunggu_validasi')<br>& PickupRecord (validationStatus='menunggu_validasi', currentSubmissionId)
    DB-->>API_Pickup: Submission terbarui
    API_Pickup-->>UI_Petugas: 201 Created (submission)

    Admin->>UI_Admin: Buka Antrean Validasi
    UI_Admin->>API_Admin: GET /admin/validations/summary & GET /admin/validations?status=menunggu_validasi
    API_Admin->>DB: Query PickupSubmission + relasi PickupRecord & House
    DB-->>API_Admin: Daftar pengajuan menunggu validasi
    API_Admin-->>UI_Admin: { data, page, pageSize, total, hasMore }

    UI_Admin->>API_Pickup: GET /pickups/submissions/:id/photo
    API_Pickup->>DB: Verifikasi role admin atau submittedBy == user.id
    API_Pickup->>Storage: getStream(photoKey)
    Storage-->>API_Pickup: Stream gambar JPEG
    API_Pickup-->>UI_Admin: StreamableFile (Cache-Control: private, nosniff)
```

---

### 2.2 Alur Offline-First, Dexie & Sinkronisasi

- **Penyimpanan Lokal (Dexie):** `db.houses`, `db.pickups`, `db.submissions` (menyimpan `photoBuffer`, `photoSha256`, `metadataSynced`, `status = 'menunggu_unggah'`), `db.outbox` (`status: 'pending' | 'sending' | 'failed'`), `db.payments`, `db.sessions`, dan `db.meta` (`lastSyncedAt`).
- **Antrean & Penghitung (`refreshPendingCount`):** Menjumlahkan item `db.outbox` (`pending | sending | failed`) ditambah `db.submissions` (`status = 'menunggu_unggah'` dengan `metadataSynced === true`) untuk ditampilkan pada tombol sinkronisasi di Beranda (`useBeranda`).
- **Pemicu Sinkronisasi (`startSyncTriggers`):** Berjalan saat aplikasi dimulai, saat event `window` `'online'`, serta interval 60 detik dengan urutan `runPush()` → `runUploadWorker()` → `runPull()`, masing-masing dilindungi *in-flight guard*.
- **Rekonsiliasi & Anti-Overwrite:** `pullOnce()` melewati record yang masih memiliki antrean `pending` di `db.outbox` atau submission `menunggu_unggah` di `db.submissions`, sedangkan `cacheTodayRows()` pada [pickups/service.ts](frontend/src/features/pickups/service.ts) menghapus record lokal `belum_diambil` yang sudah tidak ada di respons `GET /pickups/today`.

```mermaid
sequenceDiagram
    autonumber
    actor Petugas
    participant UI as Frontend UI<br>(HouseListPage / BerandaPage)
    participant Dexie as IndexedDB / Dexie<br>(pickups, submissions, outbox, meta)
    participant Worker as Sync Triggers & Workers<br>(push, upload-worker, pull)
    participant API_Sync as SyncController<br>(SyncService)
    participant API_Photo as PickupsController<br>(PickupsPhotoService)
    participant DB as PostgreSQL<br>(Prisma)

    Note over Petugas,Dexie: Kondisi Offline — Aksi Dicatat Lokal
    Petugas->>UI: Simpan pengambilan (jumlah karung + foto) / Skip
    UI->>Dexie: Transaksi rw: simpan db.pickups (validationStatus='menunggu_foto'),<br>db.submissions (status='menunggu_unggah', photoBuffer),<br>& db.outbox (POST /sync/push, status='pending')
    UI->>Dexie: refreshPendingCount() (outbox + submission menunggu foto)
    Dexie-->>UI: Tampilkan badge pendingSync & jumlah data tertunda

    Note over UI,DB: Kondisi Online — startSyncTriggers / Tombol Sinkronkan
    UI->>Worker: runPush() → pushOnce()
    Worker->>Dexie: Ambil item db.outbox non-/sync/push
    Worker->>API_Sync: Kirim mutasi REST (skip, payment, dll.)
    API_Sync-->>Worker: 200 OK (atau 400/404 hapus; 401/403/429/5xx tahan & set lastError)
    Worker->>Dexie: Hapus item outbox yang berhasil

    UI->>Worker: runUploadWorker() → uploadPendingSubmissions()
    Worker->>Dexie: Ambil db.submissions (status='menunggu_unggah')
    alt metadataSynced !== true
        Worker->>API_Sync: POST /sync/push (metadata pickup + submission)
        API_Sync->>DB: Upsert PickupRecord & PickupSubmission (status='menunggu_foto')
        DB-->>API_Sync: { pickupConflicts: [] }
        API_Sync-->>Worker: 200 OK
        Worker->>Dexie: Update metadataSynced=true & hapus outbox metadata
    end
    Worker->>API_Photo: POST /pickups/submissions/:id/photo (jeda min 7.5s antar upload)
    API_Photo->>DB: Simpan foto & ubah status='menunggu_validasi'
    API_Photo-->>Worker: 201 Created
    Worker->>Dexie: Hapus photoBuffer, set status='menunggu_validasi'

    UI->>Worker: runPull() → pullOnce() (jika lastError === null)
    Worker->>API_Sync: GET /sync/pull?lastSyncedAt=...
    API_Sync->>DB: Ambil houses, pickups (include currentSubmission, skips), payments
    DB-->>API_Sync: Snapshot / perubahan inkremental + serverTime
    API_Sync-->>Worker: PullResponse
    Worker->>Dexie: Upsert houses, pickups, submissions (skip record pending lokal)<br>+ rekonsiliasi record terhapus + simpan lastSyncedAt
    Worker->>UI: invalidateCache('/pickups/') → useLiveQuery perbarui UI
```

---

### 2.3 Validasi Admin (Terima / Tolak dengan `rejectReason`) & Sinkronisasi Status

- **Status Sebelum Validasi:** Setelah foto terunggah, `PickupSubmission.status` dan `PickupRecord.validationStatus` bernilai `'menunggu_validasi'`, sedangkan `bagsCount` dan `feeAmount` pada `PickupRecord` masih `0` sehingga belum muncul di halaman `/#/kasbon`.
- **Keputusan Admin ([admin.service.ts](backend/src/modules/admin/admin.service.ts), [AdminValidationsPage.tsx](frontend/src/features/admin/AdminValidationsPage.tsx)):**
  - **Terima (`POST /admin/validations/:id/accept`):** Mengubah `PickupSubmission.status = 'diterima'` (`decidedBy`, `decidedAt`) serta menetapkan `PickupRecord.validationStatus = 'diterima'`, `bagsCount = declaredBags`, dan `feeAmount = declaredBags * ratePerBag`.
  - **Tolak (`POST /admin/validations/:id/reject` dengan `{ reason }`):** Wajib menyertakan alasan (maks 500 karakter) via `VoidReasonDialog`. Mengubah `PickupSubmission.status = 'ditolak'` + `rejectReason` dan `PickupRecord.validationStatus = 'ditolak'`, sementara `bagsCount` dan `feeAmount` tetap `0`.
- **Propagasi ke UI Petugas ([pickups-schedule.service.ts](backend/src/modules/pickups/pickups-schedule.service.ts), [pull.ts](frontend/src/features/sync/pull.ts), [HouseListContent.tsx](frontend/src/features/pickups/components/HouseListContent.tsx)):**
  - `GET /sync/pull` dan `GET /pickups/today` menyertakan objek `currentSubmission` (`id`, `attemptNo`, `declaredBags`, `status`, `rejectReason`, `photoSha256`, `clientCapturedAt`).
  - UI petugas menampilkan `"Sudah diambil · Belum bayar"` + tagihan Kasbon saat `diterima`, atau `"❌ Ditolak: <rejectReason>"` serta opsi hitung ulang & foto ulang (`attemptNo + 1`) saat `ditolak`.

```mermaid
sequenceDiagram
    autonumber
    actor Petugas
    participant UI_Petugas as UI Petugas<br>(HouseCard / KasbonPage)
    participant Dexie as Dexie<br>(db.pickups / db.submissions)
    actor Admin
    participant UI_Admin as UI Admin<br>(AdminValidationsPage / VoidReasonDialog)
    participant API_Admin as AdminController<br>(AdminService)
    participant API_Sync as SyncController / PickupsController<br>(SyncService / PickupsScheduleService)
    participant DB as PostgreSQL<br>(Prisma)

    Note over Petugas,DB: Pengajuan menunggu_validasi (bagsCount=0, feeAmount=0, belum masuk Kasbon)
    Admin->>UI_Admin: Tinjau foto & declaredBags pada ValidationCard

    alt Admin Menerima Pengajuan
        Admin->>UI_Admin: Klik "Terima"
        UI_Admin->>API_Admin: POST /admin/validations/:id/accept
        API_Admin->>DB: Transaksi: update PickupSubmission (status='diterima', decidedBy, decidedAt)<br>& PickupRecord (validationStatus='diterima', bagsCount=declaredBags, feeAmount=declaredBags*ratePerBag)
        DB-->>API_Admin: Submission diterima
        API_Admin-->>UI_Admin: 201/200 OK
    else Admin Menolak Pengajuan
        Admin->>UI_Admin: Klik "Tolak" → isi alasan (<= 500 karakter) → "Konfirmasi void"
        UI_Admin->>API_Admin: POST /admin/validations/:id/reject { reason }
        API_Admin->>DB: Transaksi: update PickupSubmission (status='ditolak', rejectReason, decidedBy, decidedAt)<br>& PickupRecord (validationStatus='ditolak'; bagsCount & feeAmount tetap 0)
        DB-->>API_Admin: Submission ditolak
        API_Admin-->>UI_Admin: 201/200 OK
    end

    Note over Petugas,DB: Sinkronisasi Status ke Perangkat Petugas
    Petugas->>UI_Petugas: Sinkronkan (runPull) atau buka /#/rumah
    UI_Petugas->>API_Sync: GET /sync/pull & GET /pickups/today
    API_Sync->>DB: Query PickupRecord + currentSubmission (status, rejectReason, declaredBags, attemptNo)
    DB-->>API_Sync: Data terbaru beserta currentSubmission
    API_Sync-->>UI_Petugas: Respons dengan validationStatus & currentSubmission.rejectReason
    UI_Petugas->>Dexie: Simpan pembaruan ke db.submissions & db.pickups

    alt validationStatus === 'diterima'
        Dexie-->>UI_Petugas: HouseCard tampilkan "Sudah diambil · Belum bayar"<br>& tagihan resmi muncul di /#/kasbon
    else validationStatus === 'ditolak'
        Dexie-->>UI_Petugas: HouseCard tampilkan "❌ Ditolak: <rejectReason>"<br>& /#/kasbon tetap 0 (petugas bisa ajukan ulang attemptNo + 1)
    end
```
