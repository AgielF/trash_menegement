# Sequence Diagrams — Bersihku (Kanonik)

> 📖 **DOKUMEN KANONIK** — File ini adalah sumber kebenaran tunggal untuk sequence diagram alur kunci. Diagram di `planning-*.md` dan `*-spec.md` adalah arsip historis.
> Diperbarui 8 Desember 2026 (WIB) dari kode aktual: `backend/src/modules/**`, `frontend/src/features/sync/**`, `frontend/src/shared/api/http.ts`, `backend/src/csrf.config.ts`.

## 1. Login + CSRF

Sumber: `auth.controller.ts` (cookie `access_token` HttpOnly, `GET /auth/csrf`, `GET /auth/me`, `POST /auth/logout`), `csrf.config.ts` (`csrf-csrf`, cookie `csrf-token`, header `X-CSRF-Token`), `jwt.strategy.ts` (ekstraktor cookie saja), `frontend/src/shared/api/http.ts` (`withCredentials`, interceptor CSRF), `features/auth/store.ts` (hanya flag `isAuthenticated` di localStorage).

```mermaid
sequenceDiagram
    autonumber
    actor Petugas
    participant FE as Frontend<br>(http.ts / auth store)
    participant API as AuthController
    participant CSRF as CsrfConfig<br>(doubleCsrfProtection)
    participant DB as PostgreSQL

    Petugas->>FE: Submit login
    FE->>API: GET /auth/csrf
    API->>CSRF: generateCsrfToken(req, res)
    CSRF-->>FE: { csrfToken } + cookie csrf-token (HttpOnly)
    FE->>API: POST /auth/login + header X-CSRF-Token<br>(cookie ikut via withCredentials)
    API->>DB: Cari user + bcrypt.compare
    DB-->>API: user approved + roles
    API-->>FE: Set-Cookie access_token (HttpOnly, 1 hari)<br>+ body { user }
    FE->>FE: setSession(user), flag isAuthenticated=true
    Note over FE,API: Start berikut / reload: GET /auth/me<br>dengan cookie access_token tervalidasi JwtStrategy
    Petugas->>FE: Logout
    FE->>API: POST /auth/logout + X-CSRF-Token
    API-->>FE: clearCookie access_token
```

## 2. Pickup Offline + Foto

Sumber: Dexie `db.pickups`/`db.submissions`/`db.outbox` (`shared/db/db.ts` v4), `features/sync/{service,pull,upload-worker}.ts`, `POST /sync/push`, `POST /pickups/submissions/:id/photo`. Aturan `bagsCount`/`feeAmount` = 0 berlaku **hanya alur submission ini**; jalur legacy `PATCH /pickups/:id/pickup` mengisi langsung.

```mermaid
sequenceDiagram
    autonumber
    actor Petugas
    participant UI as Frontend<br>(HouseCard / BerandaPage)
    participant Dexie as Dexie<br>(pickups, submissions, outbox)
    participant Sync as Sync<br>(runPush, runUploadWorker, runPull)

    Petugas->>UI: Catat pengambilan (jumlah karung + foto karung) / Skip
    UI->>Dexie: Tulis pickup (validationStatus=menunggu_foto)<br>+ submission (menunggu_unggah, photoBuffer)<br>+ outbox metadata ber-userId
    Dexie-->>UI: Badge pending tampil
    Petugas->>UI: Kembali online / tekan Sinkronkan
    UI->>Sync: startSyncTriggers: runPush -> runUploadWorker -> runPull
    Sync->>Dexie: Item outbox pending milik user aktif
    Sync-->>UI: Metadata terkirim, foto dijadwalkan antre
```

## 3. Sinkronisasi Outbox

Sumber: `features/sync/push.ts` (retensi error), `service.ts` (`startSyncTriggers`, in-flight guard), `pull.ts` (anti-overwrite), backend `SyncService.pushOfflineData/pullOfflineData`.

```mermaid
sequenceDiagram
    autonumber
    actor Petugas
    participant Sync as Sync Frontend<br>(pushOnce / uploadPendingSubmissions / pullOnce)
    participant Dexie as Dexie<br>(outbox, submissions, pickups)
    participant API as SyncController / PickupsController
    participant DB as PostgreSQL

    Note over Petugas,DB: Push antrean REST
    Sync->>Dexie: Ambil item pending userId aktif
    Sync->>API: Kirim mutasi satu per satu
    alt 200 sukses
        API-->>Sync: OK
        Sync->>Dexie: Hapus item outbox
    else 401 / 403 / 429 / 5xx
        API-->>Sync: Error retryable
        Sync->>Dexie: TAHAN item (jangan hapus), set lastError
    else 400 / 404
        API-->>Sync: Data cacat / ID basi
        Sync->>Dexie: Hapus item outbox
    end

    Note over Petugas,DB: Unggah foto (jeda min. 7,5 detik antar foto)
    Sync->>API: POST /sync/push metadata submission
    API->>DB: Upsert PickupSubmission status=menunggu_foto
    Sync->>API: POST /pickups/submissions/:id/photo
    API-->>Sync: 201, status=menunggu_validasi

    Note over Petugas,DB: Pull bila lastError kosong
    Sync->>API: GET /sync/pull?lastSyncedAt=
    API-->>Sync: Snapshot inkremental + serverTime
    Sync->>Dexie: Upsert yang tidak sedang pending lokal<br>+ simpan lastSyncedAt
```

## 4. Validasi Admin

Sumber: `admin.service.ts` (`listValidations`, `acceptValidation`, `rejectValidation`), `AdminValidationsPage`. Saat diterima: `feeAmount = declaredBags * ratePerBag`.

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant UI as AdminValidationsPage
    participant API as AdminController
    participant DB as PostgreSQL
    actor Petugas

    Admin->>UI: Buka antrean validasi
    UI->>API: GET /admin/validations?status=menunggu_validasi
    API->>DB: Query PickupSubmission + record + house
    DB-->>API: Pengajuan menunggu_foto/validasi
    API-->>UI: { data, page, pageSize, total, hasMore }
    Admin->>API: GET /pickups/submissions/:id/photo (admin)
    API-->>UI: Aliran JPEG (Cache-Control: private, nosniff)

    alt Admin menerima
        Admin->>UI: Klik Terima
        UI->>API: POST /admin/validations/:id/accept
        API->>DB: Transaksi: submission=diterima<br>record: validationStatus=diterima,<br>bagsCount=declaredBags, feeAmount=declaredBags*ratePerBag
    else Admin menolak
        Admin->>UI: Klik Tolak + alasan (maks 500 karakter)
        UI->>API: POST /admin/validations/:id/reject { reason }
        API->>DB: Transaksi: submission=ditolak + rejectReason<br>record: validationStatus=ditolak (bags/fee tetap 0)
    end
    Petugas->>UI: Sinkron (runPull)
    Note over Petugas,DB: UI menampilkan Diterima (masuk Kasbon)<br>atau Ditolak + alasan, bisa ajukan ulang attemptNo+1
```

## 5. Upload Foto (Sharp Re-encoding)

Sumber: `pickups-photo.service.ts` (`uploadSubmissionPhoto`, `getSubmissionPhoto`), `common/storage/local-disk-storage.service.ts` (`StorageService`, `STORAGE_DIR`). File asli tidak disimpan; yang disimpan hanya JPEG hasil `sharp(buf).jpeg({quality:80, mozjpeg:true})` dengan kunci `pickups/<recordId>/<id>/<sha256>.jpg`; DB hanya menyimpan `photoKey`.

```mermaid
sequenceDiagram
    autonumber
    actor Petugas
    participant API as PickupsPhotoService
    participant Sharp as sharp
    participant Storage as StorageService<br>(disk lokal)
    participant DB as PostgreSQL

    Petugas->>API: POST /pickups/submissions/:id/photo (multipart, maks 2 MB)
    API->>DB: Cek submission ada + submittedBy == user
    API->>API: Validasi magic bytes JPEG/PNG<br>+ hitung SHA-256 asli
    alt status=menunggu_validasi dan SHA sama
        API-->>Petugas: Sukses idempoten (unggah ulang aman)
    else status bukan menunggu_foto / SHA beda
        API-->>Petugas: 400 Bad Request
    else valid
        API->>Sharp: Re-encode JPEG q80 mozjpeg<br>(metadata + payload tersembunyi hilang)
        Sharp-->>API: Buffer JPEG bersih
        API->>Storage: put(pickups/:recordId/:id/:sha256.jpg)
        API->>DB: photoKey/photoMime/photoSha256 terisi<br>status=menunggu_validasi<br>record.currentSubmissionId terpasang
        API-->>Petugas: 201 submission terbarui
    end
    Note over Petugas,DB: Baca foto: admin semua, petugas hanya miliknya<br>GET /pickups/submissions/:id/photo -> StreamableFile
```

## 6. Pembayaran Kasbon

Sumber: `payments.service.ts` (`addPayment` penjaga `validationStatus` diterima/legacy baris 37–39, clamp sisa, append-only, `voidPayment`), halaman Kasbon frontend.

```mermaid
sequenceDiagram
    autonumber
    actor Petugas
    participant UI as Halaman Kasbon<br>(/#/kasbon)
    participant API as PaymentsController
    participant SVC as PaymentsService
    participant DB as PostgreSQL

    Petugas->>UI: Buka Kasbon
    UI->>API: GET /payments/outstanding/:houseId<br>(+ sinkron lokal Dexie)
    API-->>UI: Tagihan diterima/legacy dengan sisa > 0
    Petugas->>UI: Pilih catatan + isi nominal diterima
    UI->>API: POST /payments { recordId, amount, note? }
    API->>SVC: addPayment(dto, receivedBy=user)
    SVC->>DB: Cek record.validationStatus
    alt belum diterima dan bukan legacy
        SVC-->>UI: 400 belum bisa dibayar
    else diterima / legacy
        SVC->>DB: Transaksi: clamp ke sisa tagihan,<br>simpan Payment append-only (voidedAt=null),<br>recalc paymentStatus
        SVC-->>UI: { payment, remaining, kasbonLimit }
    end
```
