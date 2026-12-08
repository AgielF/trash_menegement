# ERD Final v2.1 — Aplikasi Pemungutan Sampah (Bersihku)

> 📖 **DOKUMEN KANONIK** — File ini adalah sumber kebenaran tunggal untuk ERD (21 model, kamus data, rumus bisnis). Link ke file ini dari dokumen lain menggunakan path relatif.

> **Status:** Sinkron dengan `backend/prisma/schema.prisma` per 8 Desember 2026 (WIB), diverifikasi ulang terhadap kode.  
> **Cakupan:** Penagihan per karung, Pengeluaran & Rincian/Nota, Setoran Tunai, Transparansi Pengambilan (`PickupSubmission`), Wilayah & Multi-Petugas (`Area`, `AreaCollector`), serta Penundaan Jadwal (`ScheduleAdjustment`).  
> **DBMS Target:** PostgreSQL 15 (diakses via Prisma ORM). Tipe ID menggunakan UUID (disimpan sebagai `text` / string).

---

## 1. Diagram ERD Makro

```mermaid
erDiagram
    ROLES ||--o{ USER_ROLES : has
    USERS ||--o{ USER_ROLES : has
    USERS ||--o{ USERS : "menyetujui (approved_by)"
    USERS ||--o{ HOUSES : "memegang (collector_id)"
    USERS ||--o{ COLLECTION_SESSIONS : "memulai (collector_id)"
    USERS ||--o{ PICKUP_RECORDS : "petugas saat dicatat (collector_id)"
    USERS ||--o{ PAYMENTS : "menerima pembayaran (received_by)"
    USERS ||--o{ PAYMENTS : "memverifikasi (verified_by)"
    USERS ||--o{ IMPORT_BATCHES : "mengunggah (uploaded_by)"
    USERS ||--o{ HOUSE_FEE_HISTORY : "mengubah (changed_by)"
    USERS ||--o{ SETTINGS : "mengatur (updated_by)"
    USERS ||--o{ EXPENSES : "mencatat (recorded_by)"
    USERS ||--o{ EXPENSES : "membatalkan (voided_by)"
    USERS ||--o{ CASH_HANDOVERS : "menyetor (collector_id)"
    USERS ||--o{ CASH_HANDOVERS : "menerima setoran (received_by)"
    USERS ||--o{ CASH_HANDOVERS : "membatalkan (voided_by)"
    USERS ||--o{ PICKUP_SUBMISSIONS : "mengajukan (submitted_by)"
    USERS ||--o{ AREA_COLLECTORS : "petugas wilayah (collector_id)"
    USERS ||--o{ AREA_ASSIGNMENT_HISTORY : "petugas (collector_id)"
    USERS ||--o{ AREA_ASSIGNMENT_HISTORY : "mengubah (changed_by)"
    USERS ||--o{ SCHEDULE_ADJUSTMENTS : "membuat penundaan (created_by)"

    IMPORT_BATCHES ||--o{ HOUSES : "menghasilkan (import_batch_id)"
    AREAS ||--o{ HOUSES : "wilayah rumah (area_id)"
    AREAS ||--o{ AREA_COLLECTORS : "petugas wilayah (area_id)"
    AREAS ||--o{ AREA_ASSIGNMENT_HISTORY : "riwayat petugas (area_id)"
    AREAS ||--o{ SCHEDULE_ADJUSTMENTS : "penundaan wilayah (area_id)"
    HOUSES ||--o{ PICKUP_RECORDS : "jatuh tempo (house_id)"
    HOUSES ||--o{ HOUSE_FEE_HISTORY : "riwayat nominal (house_id)"
    PICKUP_RECORDS ||--o{ PICKUP_SKIPS : "riwayat skip (record_id)"
    PICKUP_RECORDS ||--o{ PAYMENTS : "dibayar lewat (record_id)"
    PICKUP_RECORDS ||--o{ PICKUP_SUBMISSIONS : "pengajuan foto (record_id)"
    PICKUP_SUBMISSIONS ||--o{ PICKUP_RECORDS : "submission aktif (current_submission_id)"
    SCHEDULE_ADJUSTMENTS ||--o{ PICKUP_SKIPS : "penyesuaian jadwal (adjustment_id)"

    EXPENSE_CATEGORIES ||--o{ EXPENSES : "kategori (category_id)"
    EXPENSES ||--o{ EXPENSE_ITEMS : "rincian barang (expense_id)"
    EXPENSES ||--o{ EXPENSE_RECEIPTS : "foto nota (expense_id)"

    ROLES {
        string id PK
        string name UK "collector, admin"
    }
    USERS {
        string id PK
        string full_name
        string email UK
        string password_hash
        string status "pending, approved, rejected"
        string approved_by FK "nullable, user admin"
        datetime approved_at "nullable"
        datetime created_at
        datetime updated_at
    }
    USER_ROLES {
        string user_id PK, FK
        string role_id PK, FK
    }
    HOUSES {
        string id PK
        string owner_name
        string rt
        string gang
        string address_note "opsional"
        string collector_id FK "nullable, 1 rumah = 1 petugas utama"
        string area_id FK "nullable, wilayah (RT)"
        int route_order "nullable, urutan rute di wilayah"
        int default_fee "deprecated: warisan impor lama"
        int pickup_day "0-6 (Minggu-Sabtu), default 6"
        date next_due_date "kursor jatuh tempo berikutnya, nullable"
        int interval_days "default 7"
        string import_batch_id FK "nullable"
        bool is_active "default true"
        datetime created_at
        datetime updated_at
        datetime deleted_at "nullable, soft delete"
    }
    COLLECTION_SESSIONS {
        string id PK
        string collector_id FK
        date session_date "unik bersama collector_id"
        string status "not_started, in_progress, finished"
        datetime started_at "nullable"
        datetime finished_at "nullable"
        datetime updated_at
    }
    PICKUP_RECORDS {
        string id PK
        string house_id FK
        string collector_id FK "petugas saat dicatat"
        date due_date "unik bersama house_id"
        string pickup_status "belum_diambil, sudah_diambil"
        datetime picked_at "nullable, terisi saat sudah diambil"
        int sacks_count "nullable, jumlah karung sampah diambil"
        int calculated_amount "rupiah, tagihan dihitung dari tarif x karung"
        string payment_status "turunan: belum_bayar, sebagian, lunas"
        string validation_status "nullable: menunggu_foto, menunggu_validasi, diterima, ditolak, legacy"
        string current_submission_id FK "UK, nullable, submission aktif"
        datetime created_at
        datetime updated_at
    }
    PICKUP_SUBMISSIONS {
        string id PK
        string record_id FK "cascade"
        int attempt_no "unik bersama record_id, default 1"
        int declared_bags "default 0"
        int rate_per_bag "default 5000"
        string submitted_by FK "petugas pengaju"
        datetime client_captured_at "nullable"
        string photo_key "nullable, path JPEG bersih (bukan URL publik)"
        string photo_mime "nullable"
        string photo_sha256 "nullable"
        datetime photo_uploaded_at "nullable"
        string status "menunggu_foto, menunggu_validasi, diterima, ditolak"
        string decided_by "nullable, admin pemutus"
        datetime decided_at "nullable"
        string reject_reason "nullable, wajib bila ditolak"
        datetime created_at
        datetime updated_at
    }
    PICKUP_SKIPS {
        string id PK
        string record_id FK
        date skip_date "unik bersama record_id"
        string reason "wajib diisi"
        string source "petugas, admin_adjustment"
        string adjustment_id FK "nullable, ke SCHEDULE_ADJUSTMENTS"
        datetime created_at
        datetime updated_at
    }
    PAYMENTS {
        string id PK
        string record_id FK
        string received_by FK "petugas penerima uang"
        int amount "rupiah, lebih dari 0"
        datetime paid_at
        string note "opsional"
        datetime voided_at "nullable, waktu pembatalan"
        datetime updated_at
        string method "tunai, qris, transfer"
        string verification_status "terverifikasi, belum_terverifikasi, ditolak"
        string verified_by FK "nullable, admin pemverifikasi"
        datetime verified_at "nullable"
    }
    HOUSE_FEE_HISTORY {
        string id PK
        string house_id FK
        int old_fee
        int new_fee
        string changed_by FK
        datetime changed_at
    }
    SETTINGS {
        string key PK "mis. kasbon_limit_amount, sack_fee_amount"
        string value
        string updated_by FK
        datetime updated_at
    }
    IMPORT_BATCHES {
        string id PK
        string uploaded_by FK
        string import_type "houses, schedule"
        string file_name
        string file_type "xlsx, pdf, docx"
        string status "previewed, confirmed, failed"
        int total_rows
        int success_rows
        int failed_rows
        datetime created_at
    }
    EXPENSE_CATEGORIES {
        string id PK
        string name UK "nama kategori unik"
        string kind "barang, operasional, lainnya"
        bool is_active "default true"
        datetime created_at
        datetime updated_at
    }
    EXPENSES {
        string id PK
        string category_id FK
        date expense_date "tanggal pengeluaran (WIB)"
        int amount "rupiah, total pengeluaran"
        string description "keterangan pengeluaran"
        string vendor_name "opsional, nama toko/rekanan"
        string recorded_by FK "admin pencatat"
        datetime created_at
        datetime voided_at "nullable, waktu pembatalan"
        string voided_by FK "nullable, admin pembatal"
        string void_reason "nullable, alasan pembatalan"
    }
    EXPENSE_ITEMS {
        string id PK
        string expense_id FK
        string item_name "nama barang belanjaan"
        int quantity "jumlah barang"
        string unit "satuan (pcs, pack, liter, dll)"
        int unit_price "harga satuan"
        int line_total "total harga baris (qty x unit_price)"
    }
    EXPENSE_RECEIPTS {
        string id PK
        string expense_id FK
        string file_key "kunci berkas / path nota"
        string mime_type "tipe mime berkas foto"
        int size_bytes "ukuran berkas dalam bytes"
        datetime uploaded_at
    }
    CASH_HANDOVERS {
        string id PK
        string collector_id FK "petugas yang menyerahkan setoran"
        int amount "rupiah, jumlah setoran tunai"
        datetime handed_over_at "waktu penyerahan uang"
        string received_by FK "admin penerima setoran"
        string note "opsional, catatan setoran"
        datetime created_at
        datetime voided_at "nullable, waktu pembatalan"
        string voided_by FK "nullable, admin pembatal"
        string void_reason "nullable, alasan pembatalan"
    }
    AREAS {
        string id PK
        string name UK "nama wilayah, unik"
        string route_notes "nullable"
        bool is_active "default true"
        datetime created_at
        datetime updated_at
    }
    AREA_COLLECTORS {
        string id PK
        string area_id FK "unik bersama collector_id, cascade"
        string collector_id FK "unik bersama area_id, cascade"
        datetime created_at
    }
    AREA_ASSIGNMENT_HISTORY {
        string id PK
        string area_id FK
        string collector_id FK "petugas pemegang wilayah"
        datetime started_at
        datetime ended_at "nullable"
        string changed_by FK "admin yang mengubah"
        datetime created_at
    }
    SCHEDULE_ADJUSTMENTS {
        string id PK
        string scope "all, area"
        string area_id FK "nullable bila scope=all"
        date original_date
        date new_date
        string reason_category "cuaca, libur, lainnya"
        string reason_text
        string created_by FK
        datetime created_at
        datetime cancelled_at "nullable"
    }
```

---

## 2. Kamus Data Lengkap (Berdasarkan Skema PostgreSQL Aktual)

Setiap nilai `id` bertipe `text` (UUID string berformat v4) untuk mendukung pembuatan ID secara *Local-First* di sisi peramban/klien tanpa tabrakan.

### 2.1 ROLES
Tabel master hak akses pengguna.
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `name` | text | Ya | Unik. Nilai baku: `collector`, `admin`. |

### 2.2 USERS
Tabel akun pengguna (Petugas Lapangan dan Administrator).
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `full_name` | text | Ya | Nama lengkap pengguna. |
| `email` | text | Ya | Alamat surel unik untuk autentikasi login. |
| `password_hash` | text | Ya | Hash password menggunakan Bcrypt. |
| `status` | text | Ya | Status verifikasi: `pending` (default), `approved`, `rejected`. |
| `approved_by` | text | Tidak | FK → `users(id)` (Admin yang menyetujui). |
| `approved_at` | timestamp(3) | Tidak | Waktu persetujuan/penolakan akun. |
| `created_at` | timestamp(3) | Ya | Waktu pendaftaran akun (default `CURRENT_TIMESTAMP`). |
| `updated_at` | timestamp(3) | Ya | Waktu terakhir pembaruan data profil. |

### 2.3 USER_ROLES
Relasi *many-to-many* antara pengguna dan perannya.
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `user_id` | text | Ya | PK gabungan, FK → `users(id)` (RESTRICT). |
| `role_id` | text | Ya | PK gabungan, FK → `roles(id)` (RESTRICT). |

### 2.4 HOUSES
Data master rumah tangga warga binaan.
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `owner_name` | text | Ya | Nama kepala keluarga / pemilik rumah. |
| `rt` | text | Ya | Nomor Rukun Tetangga (mis. `01`, `02`). |
| `gang` | text | Ya | Nama jalan, gang, atau blok rumah. |
| `address_note` | text | Tidak | Catatan rute atau panduan penanda lokasi rumah. |
| `collector_id` | text | Tidak | FK → `users(id)` (SetNull bila petugas dihapus tidak terjadi; relasi RESTRICT). Petugas utama rumah ini. **1 rumah = 1 `collectorId`**, meskipun 1 wilayah bisa punya banyak petugas via `area_collectors`. Nullable untuk rumah yang belum ditugaskan. |
| `area_id` | text | Tidak | FK → `areas(id)` (SetNull). Wilayah/RT rumah. |
| `route_order` | integer | Tidak | Urutan rute rumah di dalam wilayahnya. |
| `default_fee` | integer | Ya | **Deprecated (Warisan v1)**: Nilai awal default `5000`. Penagihan operasional kini menggunakan sistem tarif per karung (`sacks_count` × tarif). Kolom dipertahankan untuk kompatibilitas data impor lama. |
| `pickup_day` | integer | Ya | Hari jadwal mingguan tetap, `0` (Minggu) – `6` (Sabtu), default `6`. Dipakai penundaan jadwal admin; `startDay` catch-up **tidak** memfilter `pickupDay == hari ini` agar tunggakan tetap tertangkap (lihat §4.7). |
| `next_due_date` | date | Tidak | Kursor tanggal penarikan berikutnya yang belum dibuatkan catatannya. |
| `interval_days` | integer | Ya | Interval frekuensi penarikan rutin (default `7` hari). |
| `import_batch_id` | text | Tidak | FK → `import_batches(id)` jika data dimasukkan via batch import. |
| `is_active` | boolean | Ya | `true` jika rumah masih aktif dilayani (default `true`). |
| `created_at` | timestamp(3) | Ya | Waktu pendaftaran rumah. |
| `updated_at` | timestamp(3) | Ya | Waktu terakhir perubahan master rumah. |
| `deleted_at` | timestamp(3) | Tidak | Timestamp penghapusan lunak (*soft delete*). |

### 2.5 COLLECTION_SESSIONS
Sesi operasional harian petugas di lapangan.
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `collector_id` | text | Ya | FK → `users(id)`. |
| `session_date` | date | Ya | Tanggal operasional (unik per petugas per hari). |
| `status` | text | Ya | Status sesi: `not_started` (default), `in_progress`, `finished`. |
| `started_at` | timestamp(3) | Tidak | Waktu tombol "Mulai Ambil Sampah" ditekan. |
| `finished_at` | timestamp(3) | Tidak | Waktu petugas menyelesaikan sesi harian. |
| `updated_at` | timestamp(3) | Ya | Waktu pembaruan status sesi. |

### 2.6 PICKUP_RECORDS
Catatan satu kejadian jatuh tempo pengambilan sampah untuk satu rumah.
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `house_id` | text | Ya | FK → `houses(id)`. |
| `collector_id` | text | Ya | FK → `users(id)`. Petugas penanggung jawab pada saat pencatatan. |
| `due_date` | date | Ya | Tanggal jatuh tempo jadwal; unik per rumah (`house_id, due_date`). |
| `pickup_status` | text | Ya | `belum_diambil` (default), `sudah_diambil`. |
| `picked_at` | timestamp(3) | Tidak | Waktu riil pengambilan dilakukan oleh petugas. |
| `sacks_count` | integer | Tidak | **Jumlah karung sampah yang diambil** (Prisma: `bagsCount`). Terisi saat `sudah_diambil`. |
| `calculated_amount` | integer | Ya | **Total tagihan penarikan ini** (Prisma: `feeAmount`). Dihitung saat pengambilan berdasarkan `sacks_count` × tarif per karung (default `0` sebelum diambil). |
| `payment_status` | text | Ya | Cache status: `belum_bayar` (default), `sebagian`, `lunas`. |
| `validation_status` | text | Tidak | Status transparansi (alur submission): `menunggu_foto`, `menunggu_validasi`, `diterima`, `ditolak`; nilai `legacy` untuk data lama tanpa foto. Nullable pada record yang belum pernah diajukan. |
| `current_submission_id` | text | Tidak | FK unik → `pickup_submissions(id)` (SetNull). Submission aktif yang dirujuk record ini. |
| `created_at` | timestamp(3) | Ya | Waktu record di-generate. |
| `updated_at` | timestamp(3) | Ya | Waktu status pengambilan atau pembayaran terakhir diperbarui. |

### 2.7 PICKUP_SKIPS
Riwayat penandaan lewati (*skip*) rumah pada sesi penarikan harian.
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `record_id` | text | Ya | FK → `pickup_records(id)`. |
| `skip_date` | date | Ya | Tanggal pelewatan terjadi (unik per record per hari). |
| `reason` | text | Ya | Alasan wajib mengapa rumah dilewati (mis. gerbang terkunci, warga tidak di rumah). |
| `source` | text | Ya | Sumber skip: `petugas` (default) atau `admin_adjustment` (penundaan jadwal oleh admin). |
| `adjustment_id` | text | Tidak | FK → `schedule_adjustments(id)`. Terisi bila `source = 'admin_adjustment'`. |
| `created_at` | timestamp(3) | Ya | Waktu pencatatan skip. |
| `updated_at` | timestamp(3) | Ya | Waktu pengubahan alasan jika ada revisi. |

### 2.8 PAYMENTS
Pencatatan uang masuk pembayaran iuran sampah (*append-only*).
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `record_id` | text | Ya | FK → `pickup_records(id)`. Catatan penarikan yang dibayar. |
| `received_by` | text | Ya | FK → `users(id)`. Petugas yang menerima uang di lapangan. |
| `amount` | integer | Ya | Nominal pembayaran (Rupiah, > 0). |
| `paid_at` | timestamp(3) | Ya | Waktu penerimaan uang. |
| `note` | text | Tidak | Catatan tambahan transaksi. |
| `voided_at` | timestamp(3) | Tidak | Waktu pembatalan transaksi (jika transaksi dibatalkan/koreksi). |
| `updated_at` | timestamp(3) | Ya | Waktu pembaruan status transaksi. |
| `method` | text | Ya | Metode pembayaran: `tunai` (default), `qris`, `transfer`. |
| `verification_status` | text | Ya | Status verifikasi kas: `terverifikasi` (default tunai), `belum_terverifikasi`, `ditolak`. |
| `verified_by` | text | Tidak | FK → `users(id)`. Admin yang memverifikasi mutasi dana non-tunai. |
| `verified_at` | timestamp(3) | Tidak | Waktu verifikasi dana dilakukan oleh Admin. |

### 2.9 HOUSE_FEE_HISTORY
Audit trail perubahan tarif historis (legacy).
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `house_id` | text | Ya | FK → `houses(id)`. |
| `old_fee` | integer | Ya | Tarif lama dalam rupiah. |
| `new_fee` | integer | Ya | Tarif baru dalam rupiah. |
| `changed_by` | text | Ya | FK → `users(id)` yang melakukan perubahan. |
| `changed_at` | timestamp(3) | Ya | Waktu perubahan dilakukan. |

### 2.10 SETTINGS
Konfigurasi parameter global aplikasi.
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `key` | text | Ya | Primary Key. Contoh: `kasbon_limit_amount`, `sack_fee_amount`. |
| `value` | text | Ya | Nilai konfigurasi yang tersimpan dalam format teks / string JSON. |
| `updated_by` | text | Ya | FK → `users(id)`. Admin yang memperbarui setelan. |
| `updated_at` | timestamp(3) | Ya | Waktu terakhir setelan dimutakhirkan. |

### 2.11 IMPORT_BATCHES
Log batch impor berkas data rumah dan jadwal operasional.
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `uploaded_by` | text | Ya | FK → `users(id)`. Admin yang mengunggah berkas. |
| `import_type` | text | Ya | Jenis data yang diimpor: `houses` atau `schedule`. |
| `file_name` | text | Ya | Nama asli berkas yang diunggah. |
| `file_type` | text | Ya | Format berkas (`xlsx`, `csv`). |
| `status` | text | Ya | Status hasil impor: `previewed`, `confirmed`, `failed`. |
| `total_rows` | integer | Ya | Total baris dalam berkas. |
| `success_rows` | integer | Ya | Jumlah baris yang sukses diimpor. |
| `failed_rows` | integer | Ya | Jumlah baris yang gagal / ditolak. |
| `created_at` | timestamp(3) | Ya | Waktu unggah berkas. |

### 2.12 EXPENSE_CATEGORIES
Kategori pengeluaran kas operasional penanganan sampah.
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `name` | text | Ya | Nama kategori (unik), mis. "Bahan Habis Pakai", "BBM & Pelumas", "Perawatan Motor/Gerobak". |
| `kind` | text | Ya | Klasifikasi jenis belanja: `barang` (memerlukan rincian item), `operasional`, `lainnya`. |
| `is_active` | boolean | Ya | Status keaktifan kategori (default `true`). Kategori tidak dihapus agar integritas laporan kas masa lalu terjaga. |
| `created_at` | timestamp(3) | Ya | Waktu pembuatan kategori. |
| `updated_at` | timestamp(3) | Ya | Waktu terakhir pengeditan kategori. |

### 2.13 EXPENSES
Pencatatan pengeluaran kas operasional yang dikelola oleh Administrator.
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `category_id` | text | Ya | FK → `expense_categories(id)`. |
| `expense_date` | date | Ya | Tanggal transaksi pengeluaran (zona waktu lokal WIB). |
| `amount` | integer | Ya | Total nominal pengeluaran dalam rupiah (> 0). Untuk belanja jenis `barang`, divalidasi harus sama dengan jumlah `line_total` pada `expense_items`. |
| `description` | text | Ya | Keterangan detail keperluan pengeluaran. |
| `vendor_name` | text | Tidak | Nama toko, bengkel, atau pihak ketiga rekanan. |
| `recorded_by` | text | Ya | FK → `users(id)`. Admin yang mencatat pengeluaran. |
| `created_at` | timestamp(3) | Ya | Waktu data dicatat ke sistem. |
| `voided_at` | timestamp(3) | Tidak | Waktu pembatalan pengeluaran jika dilakukan koreksi/void. |
| `voided_by` | text | Tidak | FK → `users(id)`. Admin yang membatalkan pengeluaran. |
| `void_reason` | text | Tidak | Alasan wajib pembatalan transaksi pengeluaran. |

### 2.14 EXPENSE_ITEMS
Rincian item barang belanjaan untuk pengeluaran berjenis `barang`.
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `expense_id` | text | Ya | FK → `expenses(id)` (RESTRICT). |
| `item_name` | text | Ya | Nama barang (mis. "Karung Plastik 50kg", "Bambu Pengait", "Oli Mesin"). |
| `quantity` | integer | Ya | Kuantitas jumlah barang yang dibeli (> 0). |
| `unit` | text | Ya | Satuan unit barang (mis. `lembar`, `buah`, `liter`, `pack`). |
| `unit_price` | integer | Ya | Harga per satu satuan unit barang dalam rupiah. |
| `line_total` | integer | Ya | Subtotal harga baris (`quantity` × `unit_price`). |

### 2.15 EXPENSE_RECEIPTS
Berkas lampiran foto bukti nota / kuitansi pengeluaran kas.
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `expense_id` | text | Ya | FK → `expenses(id)` (RESTRICT). |
| `file_key` | text | Ya | Kunci lokasi atau nama berkas pada sistem penyimpanan lokal/cloud. |
| `mime_type` | text | Ya | Tipe format berkas (mis. `image/jpeg`, `image/png`, `application/pdf`). |
| `size_bytes` | integer | Ya | Ukuran berkas bukti dalam satuan byte. |
| `uploaded_at` | timestamp(3) | Ya | Waktu unggah berkas nota. |

### 2.16 CASH_HANDOVERS
Pencatatan penyerahan setoran uang tunai dari Petugas Lapangan kepada Administrator.
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `collector_id` | text | Ya | FK → `users(id)`. Petugas yang menyerahkan uang fisik. |
| `amount` | integer | Ya | Jumlah nominal uang tunai yang disetorkan (Rupiah, > 0). |
| `handed_over_at` | timestamp(3) | Ya | Waktu riil serah terima uang fisik terjadi (default `CURRENT_TIMESTAMP`). |
| `received_by` | text | Ya | FK → `users(id)`. Admin bendahara yang menerima uang setoran. |
| `note` | text | Tidak | Catatan tambahan perihal setoran (mis. "Setoran penarikan pagi RT 01"). |
| `created_at` | timestamp(3) | Ya | Waktu pencatatan data ke sistem. |
| `voided_at` | timestamp(3) | Tidak | Waktu pembatalan setoran bila terjadi salah input kas. |
| `voided_by` | text | Tidak | FK → `users(id)`. Admin yang membatalkan setoran. |
| `void_reason` | text | Tidak | Alasan wajib pembatalan transaksi setoran. |

### 2.17 PICKUP_SUBMISSIONS
Satu percobaan pengajuan pengambilan dengan foto bukti karung (transparansi). Riwayat percobaan tidak dihapus; penolakan membuat percobaan baru (`attempt_no` berikutnya).
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `record_id` | text | Ya | FK → `pickup_records(id)` (Cascade). |
| `attempt_no` | integer | Ya | Nomor percobaan per record (default `1`, unik bersama `record_id`). |
| `declared_bags` | integer | Ya | Jumlah karung yang diajukan petugas (default `0`). Admin tidak mengubah nilai ini — hanya menerima/menolak. |
| `rate_per_bag` | integer | Ya | Tarif per karung yang dikunci saat pengajuan (default `5000`). |
| `submitted_by` | text | Ya | FK → `users(id)`. Petugas pengaju. |
| `client_captured_at` | timestamp(3) | Tidak | Waktu foto diambil menurut perangkat (informasi saja; acuan resmi waktu server). |
| `photo_key` | text | Tidak | Kunci berkas JPEG hasil re-encode `sharp` di penyimpanan lokal (`StorageService`, `STORAGE_DIR`), mis. `pickups/<recordId>/<id>/<sha256>.jpg`. **Bukan URL publik**; hanya `photo_key` yang disimpan di DB. |
| `photo_mime` | text | Tidak | Selalu `image/jpeg` setelah re-encode. |
| `photo_sha256` | text | Tidak | Hash SHA-256 foto **asli** sebelum re-encode; dipakai verifikasi & idempotensi unggah ulang. |
| `photo_uploaded_at` | timestamp(3) | Tidak | Waktu server menerima foto. |
| `status` | text | Ya | `menunggu_foto` (default `menunggu_validasi` di skema untuk baris langsung), `menunggu_validasi`, `diterima`, `ditolak`. |
| `decided_by` | text | Tidak | FK → `users(id)`. Admin pemutus. |
| `decided_at` | timestamp(3) | Tidak | Waktu keputusan admin. |
| `reject_reason` | text | Tidak | Alasan penolakan (wajib bila `ditolak`, maks 500 karakter). |
| `created_at` / `updated_at` | timestamp(3) | Ya | Waktu pembuatan/pembaruan. |

### 2.18 AREAS
Wilayah/RT. Satu wilayah dapat dipegang **banyak** petugas (`area_collectors`); rumah di dalamnya tetap menunjuk satu petugas utama via `houses.collector_id`.
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `name` | text | Ya | Nama wilayah, unik. |
| `route_notes` | text | Tidak | Catatan rute wilayah. |
| `is_active` | boolean | Ya | Default `true`. |
| `created_at` / `updated_at` | timestamp(3) | Ya | Waktu pembuatan/pembaruan. |

### 2.19 AREA_COLLECTORS
Pemetaan wilayah ↔ petugas (multi-collector per RT).
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `area_id` | text | Ya | FK → `areas(id)` (Cascade). Unik bersama `collector_id`. |
| `collector_id` | text | Ya | FK → `users(id)` (Cascade). Unik bersama `area_id`. |
| `created_at` | timestamp(3) | Ya | Waktu penugasan. |

### 2.20 AREA_ASSIGNMENT_HISTORY
Riwayat pemegang wilayah (audit penugasan petugas per wilayah).
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `area_id` | text | Ya | FK → `areas(id)`. |
| `collector_id` | text | Ya | FK → `users(id)`. Petugas yang memegang wilayah pada periode ini. |
| `started_at` / `ended_at` | timestamp(3) | Ya/Tidak | Awal/akhir periode penugasan. |
| `changed_by` | text | Ya | FK → `users(id)`. Admin yang mengubah. |
| `created_at` | timestamp(3) | Ya | Waktu baris dibuat. |

### 2.21 SCHEDULE_ADJUSTMENTS
Penundaan jadwal pengambilan oleh admin (mis. cuaca); berlaku umum (`scope='all'`) atau per wilayah (`scope='area'`).
| Kolom | Tipe SQL | Wajib | Keterangan |
|---|---|---|---|
| `id` | text | Ya | Primary Key (UUID). |
| `scope` | text | Ya | `all` atau `area`. |
| `area_id` | text | Tidak | FK → `areas(id)` (SetNull); wajib terisi bila `scope='area'`. |
| `original_date` / `new_date` | date | Ya | Tanggal semula dan tanggal baru (WIB). Penundaan boleh ke hari apa saja. |
| `reason_category` | text | Ya | `cuaca`, `libur`, atau `lainnya`. |
| `reason_text` | text | Ya | Penjelasan penundaan. |
| `created_by` | text | Ya | FK → `users(id)`. Admin pembuat. |
| `created_at` | timestamp(3) | Ya | Waktu dibuat. |
| `cancelled_at` | timestamp(3) | Tidak | Waktu penundaan dibatalkan. |

---

## 3. Constraint dan Indeks Database

### 3.1 Indeks Keunikan (Unique Constraints)
| Tabel | Kolom Unik | Tujuan Integritas |
|---|---|---|
| `users` | `email` | Mencegah pendaftaran ganda pada alamat email yang sama. |
| `roles` | `name` | Menjamin keunikan nama peran (`collector`, `admin`). |
| `user_roles` | `(user_id, role_id)` | Mencegah duplikasi pemberian peran ke pengguna yang sama. |
| `collection_sessions` | `(collector_id, session_date)` | Satu petugas hanya memiliki tepat satu sesi penarikan per tanggal kalender. |
| `pickup_records` | `(house_id, due_date)` | Mencegah duplikasi jadwal penarikan rumah pada tanggal jatuh tempo yang sama. |
| `pickup_skips` | `(record_id, skip_date)` | Hanya satu catatan skip per record pengambilan dalam satu hari. |
| `expense_categories` | `name` | Mencegah penamaan kategori pengeluaran ganda. |
| `pickup_records` | `current_submission_id` | Satu submission aktif per record. |
| `pickup_submissions` | `(record_id, attempt_no)` | Satu percobaan per nomor urut pengajuan. |
| `areas` | `name` | Mencegah nama wilayah ganda. |
| `area_collectors` | `(area_id, collector_id)` | Satu petugas hanya satu kali tertugaskan per wilayah. |

### 3.2 Indeks Performa (B-Tree Indexes)
| Tabel | Kolom Terindeks | Kasus Penggunaan Kueri |
|---|---|---|
| `houses` | `(collector_id, is_active)` | Filter daftar rumah aktif yang menjadi tanggung jawab petugas. |
| `houses` | `(collector_id, next_due_date)` | Pembuatan otomatis *pickup records* saat sesi harian dimulai. |
| `pickup_records` | `(collector_id, pickup_status, due_date)` | Layar Beranda, filter rumah belum diambil, dan perhitungan rumah terbawa. |
| `pickup_records` | `(collector_id, picked_at)` | Rekap kartu Karung pada dashboard petugas harian/mingguan/bulanan. |
| `pickup_records` | `(house_id, pickup_status)` | Agregasi riwayat kasbon/tunggakan per rumah. |
| `payments` | `(record_id)` | Kalkulasi akumulasi pembayaran pada satu transaksi penarikan. |
| `payments` | `(received_by, paid_at)` | Rekap kartu penerimaan kas petugas berdasarkan rentang tanggal. |
| `payments` | `(method, verification_status)` | Filter antrean verifikasi pembayaran QRIS/Transfer oleh Admin. |
| `expenses` | `(category_id, expense_date)` | Laporan rincian pengeluaran per kategori belanja. |
| `expenses` | `(expense_date, voided_at)` | Laporan arus kas keluar bersih (mengabaikan transaksi void). |
| `expense_items` | `(expense_id)` | Pengambilan daftar item belanjaan pada rincian voucher pengeluaran. |
| `expense_receipts` | `(expense_id)` | Pemuatan galeri bukti foto nota pengeluaran. |
| `cash_handovers` | `(collector_id, handed_over_at)` | Perhitungan saldo kas tunai yang masih dipegang oleh petugas. |
| `cash_handovers` | `(voided_at)` | Audit dan rekapitulasi setoran kas aktif. |
| `expense_categories` | `(is_active, name)` | Dropdown pemilihan kategori aktif pada form belanja barang/operasional. |
| `houses` | `(area_id)` | Daftar rumah per wilayah/rute. |
| `pickup_submissions` | `(record_id)`, `(submitted_by)`, `(status)` | Riwayat pengajuan, antrean validasi admin. |
| `area_collectors` | `(area_id)`, `(collector_id)` | Petugas per wilayah dan sebaliknya. |
| `area_assignment_history` | `(area_id, started_at)` | Riwayat pemegang wilayah. |
| `schedule_adjustments` | `(original_date, scope, area_id)` | Penundaan aktif pada tanggal tertentu. |

---

## 4. Rumus Bisnis & Aturan Kalkulasi

1. **Tagihan Pengambilan (Pay-per-Sack):**
   $$\text{calculated\_amount} = \text{sacks\_count} \times \text{sack\_fee\_amount}$$
   *Tagihan dihitung secara dinamis saat status pengambilan diubah menjadi `sudah_diambil`. Sebelum diambil, `calculated_amount` bernilai 0.*

2. **Total Pembayaran per Catatan:**
   $$\text{Total Terbayar} = \sum \text{payments.amount} \quad (\text{hanya pembayaran aktif: } \text{voided\_at IS NULL} \land \text{verification\_status} \neq \text{'ditolak'})$$

3. **Sisa Tagihan (Kasbon Catatan):**
   $$\text{Sisa Catatan} = \max(0, \, \text{calculated\_amount} - \text{Total Terbayar})$$

4. **Cache Status Pembayaran (`payment_status`):**
   - $\text{Total Terbayar} = 0 \longrightarrow \text{"belum\_bayar"}$
   - $0 < \text{Total Terbayar} < \text{calculated\_amount} \longrightarrow \text{"sebagian"}$
   - $\text{Total Terbayar} \ge \text{calculated\_amount} \longrightarrow \text{"lunas"}$

5. **Saldo Kas Tunai Petugas (Cash in Hand):**
   $$\text{Saldo Tunai Petugas} = \sum \text{payments.amount (metode tunai, aktif)} - \sum \text{cash\_handovers.amount (aktif)}$$
   *Uang pembayaran non-tunai (QRIS/Transfer) tidak masuk ke saldo fisik petugas.*

6. **Laporan Kas Bersih (Net Cash Flow):**
   $$\text{Arus Kas Masuk} = \sum \text{payments.amount (tunai aktif)} + \sum \text{payments.amount (non-tunai terverifikasi)}$$
   $$\text{Arus Kas Keluar} = \sum \text{expenses.amount (aktif)}$$
   $$\text{Surplus/Defisit Kas} = \text{Arus Kas Masuk} - \text{Arus Kas Keluar}$$

7. **Transparansi Pengambilan (alur `PickupSubmission`) — cakupan aturan `0`:**
   Pada alur submission (unggah foto karung), `sacks_count` dan `calculated_amount` pada `pickup_records` tetap `0` sampai Admin menerima; saat diterima nilainya ditetapkan dari `declared_bags × rate_per_bag` (`admin.service.ts`). **Aturan ini hanya berlaku untuk alur submission.** Jalur legacy `PATCH /pickups/:id/pickup` masih mengisi `bagsCount`/`feeAmount` secara langsung saat pencatatan. Untuk transparansi penuh, gunakan alur submission.

8. **Jadwal Mingguan Tetap:**
   `pickup_day` (0–6) adalah hari jadwal rumah. `startDay` catch-up **sengaja tanpa** filter `pickupDay == hari ini` — semua rumah aktif dengan `nextDueDate <= hari ini` (WIB) dibuatkan record agar tunggakan tertangkap; `pickupDay` dipakai penundaan admin (`ScheduleAdjustment`). Setelah pengambilan dicatat, `nextDueDate` maju **hardcode +7 hari** dari `nextDueDate`/`dueDate` sebelumnya — bukan dari `interval_days`.

---

## 5. Sinkronisasi Offline & Integritas Data

- **Integritas Foreign Key:** Aturan FK **campuran** di `schema.prisma` — tabel finansial inti (`payments`, `expenses`, `cash_handovers`, `houses`) memakai **RESTRICT** untuk menjaga audit trail, sedangkan `pickup_submissions.record_id`, `pickup_skips.record_id`, dan `area_collectors` memakai **Cascade**, serta `houses.area_id`/`pickup_records.current_submission_id` memakai **SetNull**. Dokumen ini tidak lagi mengklaim semua relasi RESTRICT.
- **Append-Only Accounting:** Pembayaran, pengeluaran, dan setoran tunai bersifat *append-only*. Koreksi kesalahan tidak pernah menghapus baris data secara fisik, melainkan melalui pengisian atribut `voided_at`, `voided_by`, dan `void_reason`.
- **Idempotensi Sinkronisasi:** Kombinasi kunci alami seperti `(house_id, due_date)` pada jadwal penarikan menjamin perangkat offline yang mengirim ulang antrean outbox tidak akan menghasilkan catatan penarikan ganda di server.
