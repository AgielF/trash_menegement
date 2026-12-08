> ⚠️ **PERHATIAN**: Dokumen ini berisi diagram historis. Untuk diagram terkini yang terpelihara, lihat:
> - ERD: [erd-final.md](./erd-final.md)
> - Arsitektur: [architecture.md](./architecture.md)
> - Sequence Diagram: [sequence-diagrams.md](./sequence-diagrams.md)
> - Class Diagram: [class-diagram.md](./class-diagram.md)

# Spesifikasi Transparansi Pengambilan: Foto Bukti dan Validasi Admin

> ✅ **SELESAI DIIMPLEMENTASIKAN (8 Desember 2026, WIB)** — fitur ini sudah live di kode per commit 6 Desember 2026 (`feat(pickup)`/`feat(backend)` validasi foto). Acuan kini: `erd-final.md` v2.1 (`PickupSubmission`), `architecture.md` §2.1–2.3.
> Koreksi terhadap draf di bawah: (1) re-encode `sharp` yang semula "ditunda" (§6) **sudah aktif**; (2) aturan `bagsCount`/`feeAmount` = 0 sampai validasi **hanya** untuk alur submission — jalur legacy `PATCH /pickups/:id/pickup` tetap mengisi langsung; (3) §2 "Kondisi Saat Ini" adalah potret 5 Desember 2026, bukan keadaan sekarang.
>
> **Status asli draf:** DRAFT v1.1 — berdasarkan masukan pembimbing dan jawaban pemilik proyek (5 Desember 2026). Revisi: foto memperlihatkan **karung** (bukan rumah atau warga).
> Fitur ini **memerlukan migrasi database**, berbeda dari peningkatan keuangan sebelumnya.
> ⚠️ = belum pasti / agen wajib memverifikasi. 💡 = usulan atau tafsiran saya, bukan keputusan.

## 0. Ringkasan Keputusan

| # | Keputusan |
|---|---|
| 1 | Tujuan: jumlah karung yang dicatat harus sesuai kenyataan (tidak lebih, tidak kurang), dan bisa diperiksa |
| 2 | **1 rumah = 1 foto** per pengambilan (satu foto wajib untuk satu pengambilan). **Foto memperlihatkan karung**, bukan rumah atau warga, untuk membuktikan jumlah karung |
| 3 | Admin **wajib memvalidasi** setiap pengambilan dari semua petugas |
| 4 | Bila admin **menolak**: ada status khusus, petugas **hitung ulang dan foto ulang**, terintegrasi dengan mekanisme kasbon |
| 5 | **Karung dihitung setelah divalidasi admin** |
| 6 | **Pembayaran tetap dicatat di halaman Kasbon** |
| 7 | Bukti foto untuk **skip** ditunda |
| 8 | Peran pengawas / audit aksi admin ditunda |
| 9 | Beban kerja admin: validasi satu per satu dulu, tanpa jalan pintas massal |
| 10 | Aturan lama tetap: WIB, uang append-only, tarif per karung, 1 rumah dipegang 1 petugas, offline-first |

## 1. Ruang Lingkup

**Termasuk:** foto bukti per pengambilan, status validasi, antrean validasi admin, penolakan dan revisi, penyimpanan dan penyajian foto, sinkronisasi foto offline, integrasi dengan Kasbon, Beranda, dan laporan.

**Tidak termasuk (ditunda):** foto bukti skip, peran pengawas dan log audit aksi admin, aksi validasi massal, hitung otomatis karung dari foto (AI), GPS atau geofence, pembatalan validasi yang sudah diterima.

## 2. Kondisi Saat Ini

| Hal | Fakta | Sumber |
|---|---|---|
| Kartu pengambilan petugas | Berisi tarif per karung, total, stepper jumlah karung, tombol Simpan Pengambilan dan Skip. **Tidak ada kolom pembayaran** | Tangkapan layar halaman Rumah |
| Pembayaran | Dicatat di halaman **Kasbon** (daftar rumah dengan tagihan belum lunas, berlabel "estimasi data lokal") | Tangkapan layar Kasbon |
| Upload berkas | Multer hanya dipakai modul import. Tabel `ExpenseReceipt` ada tetapi belum dipakai | Audit |
| Rate limit | Throttler 6.7.1, 10 permintaan per menit per handler per IP | Verifikasi agen |
| Offline | Dexie sebagai antrean outbox, `/sync/push` dan `/sync/pull`, `runPull` tidak menimpa data yang masih di outbox | Handoff |
| Tarif | Tagihan = jumlah karung x tarif (Rp5.000 default) | Handoff |

## 3. Status dan Alur

### 3.1 Status validasi pada catatan pengambilan (`validation_status`)

| Status | Arti | Bisa dibayar? |
|---|---|---|
| (kosong) | Belum diambil | Tidak |
| `menunggu_foto` | Pengajuan tercatat, foto belum terunggah (mis. offline) | Tidak |
| `menunggu_validasi` | Foto sudah ada, menunggu admin | Tidak |
| `diterima` | Admin menerima. Karung dihitung resmi | **Ya** |
| `ditolak` | Admin menolak. Wajib hitung ulang dan foto ulang | Tidak |
| `legacy` | Data sebelum fitur ini (tanpa foto). Dihitung seperti diterima | Ya |

```mermaid
stateDiagram-v2
    [*] --> menunggu_foto: petugas simpan pengambilan
    menunggu_foto --> menunggu_validasi: foto terunggah
    menunggu_validasi --> diterima: admin terima
    menunggu_validasi --> ditolak: admin tolak (alasan wajib)
    ditolak --> menunggu_foto: petugas hitung ulang dan foto ulang
    diterima --> [*]
```

Setiap percobaan pengajuan adalah satu baris `PICKUP_SUBMISSIONS` dengan nomor percobaan (`attempt_no`). Riwayat percobaan tidak dihapus.

## 4. Aturan Bisnis

1. **Foto wajib:** pengambilan dengan jumlah karung lebih dari 0 tidak bisa disimpan tanpa foto. Tepat **1 foto per percobaan**. Foto memperlihatkan **seluruh karung** hasil pengambilan rumah itu, tersusun agar bisa dihitung satu per satu. **Bukan foto rumah atau warga.** Admin menghitung karung pada foto dan membandingkannya dengan jumlah yang diajukan.
2. **Jumlah karung yang diajukan** (`declared_bags`) ditetapkan petugas dan **tidak bisa diubah admin**. Admin hanya **menerima** atau **menolak**.
3. **Penolakan wajib beralasan** (maksimal 500 karakter). Setelah ditolak, petugas membuat percobaan baru (hitung ulang, foto baru). Foto dan jumlah lama tetap tersimpan sebagai riwayat.
4. Keputusan admin **tidak bisa diubah** setelah dibuat. Setelah `diterima`, petugas tidak bisa mengubah jumlah atau foto.
5. **Karung dihitung resmi hanya untuk status `diterima` dan `legacy`.** Karung yang menunggu atau ditolak tidak masuk kartu Karung dan laporan, tetapi ditampilkan sebagai penghitung terpisah.
6. **Tarif per karung:** tarif per karung dikunci saat pengajuan (`rate_per_bag`, ditetapkan server dari tarif rumah). Tagihan = `declared_bags x rate_per_bag`.
7. Admin tidak bisa menerima pengajuan yang fotonya belum terunggah.
8. Hanya **admin** yang memvalidasi. Petugas tidak bisa memvalidasi pengambilannya sendiri.
9. 💡 Foto identik (SHA-256 sama) pada pengajuan lain ditandai "foto mirip", dan admin melihat selisih waktu dari pengajuan sebelumnya oleh petugas yang sama. Keduanya hanya penanda, bukan penolakan otomatis.
10. Skip tidak berubah (tanpa foto) untuk sementara.

## 5. Integrasi Uang (opsi yang dipakai: B) ⚠️

Keputusan "karung dihitung setelah validasi" dan "pembayaran di halaman Kasbon" saya tafsirkan sebagai **Opsi B**. Mohon dikonfirmasi (bagian 16, D1).

| | **Opsi B (dipakai di spesifikasi ini)** | Opsi A (alternatif) |
|---|---|---|
| Kapan pembayaran boleh dicatat | **Setelah `diterima`** (atau `legacy`) | Boleh saat masih menunggu validasi |
| Tagihan sebelum validasi | Estimasi, tidak bisa dibayar | Tagihan sementara, bisa dibayar |
| Bila admin menolak | Tidak ada uang tercatat, jadi cukup hitung ulang | Uang sudah tercatat, tagihan berubah: bisa terjadi **kelebihan bayar** yang butuh mekanisme kredit atau pengembalian (tabel dan aturan baru) |
| Kelemahan | Kas bergantung kecepatan validasi admin. Uang yang diterima di tempat sebelum validasi **belum tercatat** | Lebih rumit, uang pengembalian harus diaudit |

Aturan Opsi B:

1. Pencatatan pembayaran (`POST` pembayaran yang sudah ada) **ditolak** bila catatan belum berstatus `diterima` atau `legacy`.
2. Saat `diterima`: `bagsCount` dan `feeAmount` catatan ditetapkan dari percobaan yang diterima. Aturan pembayaran lama (dibatasi sebesar sisa, append-only, void) **tidak berubah**.
3. Saat percobaan baru setelah penolakan: `bagsCount` dan `feeAmount` ditimpa dengan nilai baru. Aman karena belum ada pembayaran (dijaga dengan pengecekan "tidak ada pembayaran aktif").
4. Kasbon (rumah dengan sisa tagihan) hanya menghitung catatan `diterima` dan `legacy`.
5. ⚠️ Risiko operasional: karena pembayaran baru bisa dicatat setelah validasi, antrean validasi yang menumpuk menunda pencatatan kas. Butuh indikator umur antrean di dasbor admin.

## 6. Arsitektur Gambar

| Lapis | Keputusan | Catatan |
|---|---|---|
| **Pengambilan** | `<input type="file" accept="image/*" capture="environment">` | Sederhana. Di sebagian perangkat galeri tetap bisa dipilih. Jalur naik: kamera dalam aplikasi lewat `getUserMedia` (butuh HTTPS) bila ada kecurangan foto lama |
| **Pemrosesan di HP** | Perkecil sisi terpanjang menjadi 1280 px, kompres JPEG kualitas sekitar 0,75, ukuran target 150–300 KB. Tempel **watermark** pada piksel: tanggal dan jam WIB, nama petugas, RT dan nama pemilik (D5). Hitung SHA-256 hasil akhir | Pakai canvas. JPEG dipilih karena paling kompatibel. Karena foto hanya memuat karung, watermark inilah yang mengaitkan foto dengan rumah |
| **Penyimpanan lokal (offline)** | Dexie, tabel `submissions`. 💡 Simpan sebagai **ArrayBuffer + mime** (bukan Blob) untuk menghindari kekhasan penyimpanan Blob di sebagian browser. Minta `navigator.storage.persist()` (upaya terbaik) | Hapus data biner lokal setelah terunggah dan terkonfirmasi |
| **Unggah** | Dua tahap: (1) metadata pengajuan lewat `/sync/push` (ID dibuat di perangkat, idempoten), (2) unggah biner terpisah. Pekerja unggah berurutan, maksimal sekitar 8 per menit, dengan backoff pada 429, 5xx, atau jaringan putus | Menghindari rate limit 10/menit tanpa mengubah konfigurasi server. 40 foto sekitar 5 menit |
| **Validasi server** | Multer memori, batas 2 MB, cek **magic bytes** (JPEG, PNG), hitung ulang SHA-256 dan cocokkan dengan yang diumumkan, kunci berkas dibuat server (tidak pernah dari input pengguna) | Olah ulang di server (mis. `sharp`) = dependensi baru, **ditunda** sampai disetujui |
| **Penyimpanan server** | Antarmuka **`StorageService`** (put, get stream, exists, delete). Driver 1: **disk lokal** di folder dari env `STORAGE_DIR`, di luar folder web, dengan Docker volume. Driver 2 (nanti): penyimpanan objek S3-compatible | Di platform hosting umumnya disk container sementara kecuali memakai volume persisten (D2). Database hanya menyimpan `photo_key` |
| **Penyajian** | Lewat endpoint backend dengan login dan otorisasi: admin semua, petugas hanya miliknya. Header `X-Content-Type-Options: nosniff`, `Cache-Control: private`. **Tidak ada URL publik** | Foto karung berisiko privasi lebih rendah, tetapi latar belakang bisa memuat rumah atau orang |
| **Integritas** | Waktu server (`submitted_at`, `photo_uploaded_at`) sebagai acuan; waktu perangkat hanya informasi; hash untuk foto mirip; selisih waktu antarpengajuan; watermark | EXIF dan GPS tidak dipercaya, GPS ditunda. Lihat bagian 6.1 |
| **Thumbnail** | Tidak di versi 1. Galeri admin memakai foto yang sama (sekitar 200 KB) dengan `loading="lazy"` dan paginasi 12 per halaman | Tambah thumbnail bila galeri terasa lambat |
| **Retensi** | Belum ada penghapusan otomatis. Perlu keputusan masa simpan (D2) | Foto karung berisiko privasi lebih rendah daripada foto rumah, tetapi latar belakang bisa memuat data pribadi (UU PDP). Perkiraan volume sekitar 32 MB per hari (160 foto x 200 KB) |
| **Cadangan** | Folder penyimpanan harus ikut dicadangkan bersama database | |

Batas yang jujur: sistem **tidak bisa memastikan jumlah karung dari foto**. Kontrolnya adalah pemeriksaan manusia oleh admin. SOP foto penting: semua karung terlihat dan terhitung, misalnya berjajar rapi.

### 6.1 Foto karung, bukan foto rumah: konsekuensinya

Karena foto hanya memperlihatkan karung, foto itu **tidak menyebutkan sendiri rumah mana**. Keterkaitannya dengan rumah hanya berasal dari catatan di aplikasi, watermark, dan waktu. Ini melemahkan bukti "per rumah" dalam satu hal: petugas bisa memotret tumpukan karung yang sama untuk dua rumah berbeda.

| Pengaman | Cara kerja | Status |
|---|---|---|
| Watermark | Waktu WIB, petugas, RT, dan nama pemilik tertulis di piksel foto | Dipakai |
| Waktu server | `submitted_at` dan `photo_uploaded_at` dari server | Dipakai |
| Hash SHA-256 | Foto identik pada dua pengajuan ditandai "foto mirip" | Dipakai (hanya foto yang persis sama) |
| Selisih waktu | Admin melihat jarak waktu dari pengajuan sebelumnya oleh petugas yang sama (sangat dekat = perlu dicek). Dihitung saat tampil, tanpa kolom baru | Dipakai |
| Kamera dalam aplikasi | Foto harus diambil langsung, bukan dari galeri | Usulan (D11) |
| Penanda rumah di samping karung | Kertas atau kapur bernomor rumah ikut terfoto | Perlu persetujuan pembimbing (D11), menambah beban petugas |
| Kecocokan lokasi (GPS) | Butuh koordinat rumah yang belum ada, dan menyangkut privasi | Ditunda |
| Hash perseptual (foto hampir sama) | Mendeteksi tumpukan yang sama difoto ulang | Ditunda |

## 7. Skema Data (migrasi baru)

```mermaid
erDiagram
    PICKUP_RECORDS ||--o{ PICKUP_SUBMISSIONS : "percobaan pengajuan"
    USERS ||--o{ PICKUP_SUBMISSIONS : "diajukan petugas"
    USERS ||--o{ PICKUP_SUBMISSIONS : "diputuskan admin"
    PICKUP_SUBMISSIONS ||--o| PICKUP_SUBMISSIONS : "foto mirip"

    PICKUP_RECORDS {
        uuid id PK "tabel v1"
        string validation_status "BARU: legacy, menunggu_foto, menunggu_validasi, diterima, ditolak"
        uuid current_submission_id FK "BARU, nullable"
    }
    PICKUP_SUBMISSIONS {
        uuid id PK "dibuat di perangkat (idempoten)"
        uuid record_id FK
        int attempt_no "mulai 1, unik bersama record_id"
        int declared_bags "jumlah karung yang diajukan"
        int rate_per_bag "rupiah, tarif saat diajukan (server)"
        uuid submitted_by FK
        datetime client_captured_at "waktu perangkat, tidak dipercaya"
        datetime submitted_at "waktu server"
        string photo_key "nullable sampai terunggah"
        string photo_mime
        int photo_size_bytes
        int photo_width
        int photo_height
        string photo_sha256
        datetime photo_uploaded_at "nullable"
        uuid duplicate_of_id FK "nullable, penanda foto mirip"
        string status "menunggu_foto, menunggu_validasi, diterima, ditolak"
        uuid decided_by FK "nullable"
        datetime decided_at "nullable"
        string reject_reason "wajib bila ditolak"
        datetime created_at
        datetime updated_at
    }
```

| Aspek | Aturan |
|---|---|
| Keunikan | (`record_id`, `attempt_no`) unik |
| Indeks | (`status`, `submitted_at`), (`photo_sha256`), (`record_id`) |
| Migrasi data | Catatan lama berstatus `sudah_diambil` diberi `validation_status = 'legacy'`. Catatan `belum_diambil` dibiarkan kosong. Migrasi harus idempoten dan **dicadangkan dulu** |
| Immutabilitas | Baris pengajuan yang sudah diputuskan tidak boleh diubah |
| `PickupRecord.bagsCount` dan `feeAmount` | Tetap dipakai untuk kompatibilitas, tetapi karung resmi hanya dihitung dari status `diterima` dan `legacy` |

## 8. Kontrak API ⚠️ (agen memverifikasi konvensi path yang berlaku)

| Endpoint | Peran | Fungsi |
|---|---|---|
| `/sync/push` (diperluas) | petugas | Payload pengambilan menambah `submission`: `id`, `attemptNo`, `declaredBags`, `clientCapturedAt`, `photoSha256`. Server menetapkan `rate_per_bag` dan status `menunggu_foto`. Idempoten menurut `id`. Ditolak 409 bila catatan sudah `diterima` |
| `/sync/pull` (diperluas) | petugas | Menambah per catatan: `validationStatus`, percobaan saat ini (`attemptNo`, `status`, `rejectReason`) |
| `POST /pickups/submissions/:id/photo` | petugas (miliknya) | Unggah multipart (`photo`). Validasi ukuran, magic bytes, hash. Idempoten. Mengubah status ke `menunggu_validasi` |
| `GET /pickups/submissions/:id/photo` | admin (semua), petugas (miliknya) | Mengalirkan gambar dengan otorisasi |
| `GET /admin/validations` | admin | Daftar dengan filter `status`, `collectorId`, `areaId`, `startDate`, `endDate`, `page`, `pageSize`; urut `submitted_at` menaik |
| `GET /admin/validations/summary` | admin | Jumlah menunggu per petugas dan umur tertua |
| `GET /admin/validations/:id` | admin | Detail: foto, karung diajukan, rumah, petugas, riwayat percobaan dan alasan penolakan sebelumnya |
| `POST /admin/validations/:id/accept` | admin | Terima. Menetapkan `bagsCount` dan `feeAmount` catatan |
| `POST /admin/validations/:id/reject` | admin | Tolak dengan `reason` wajib |
| Endpoint pembayaran (yang ada) | petugas | Tambah penjaga: catatan harus `diterima` atau `legacy` |
| Endpoint statistik dan laporan (yang ada) | — | Karung hanya `diterima` dan `legacy`, tambah penghitung menunggu dan ditolak |

Semua GET baru di frontend memakai pembantu `cachedGet`, dengan pembatalan cache setelah aksi terima, tolak, dan pengajuan.

## 9. Sinkronisasi Offline

1. Petugas menyimpan pengambilan: catatan dan data pengajuan (jumlah, foto sebagai ArrayBuffer, hash) masuk antrean Dexie. Status lokal `menunggu_unggah`.
2. Saat online: `/sync/push` mengirim metadata, lalu pekerja unggah mengirim foto satu per satu.
3. `runPull` **tidak menimpa** pengajuan yang masih di antrean lokal.
4. Bila server menjawab 409 (catatan sudah `diterima`), pengajuan lokal ditandai konflik dan ditampilkan ke petugas.
5. Data antrean lama (dibuat sebelum fitur ini) tanpa foto: ⚠️ keputusan D9, usulan: diterima sebagai `legacy` selama satu rilis peralihan.
6. Kegagalan unggah berulang menandai pengajuan `gagal` dan memberi tombol coba lagi. Logout tidak boleh menghapus antrean yang belum terunggah.

## 10. Perubahan UI

**Petugas**
- Kartu pengambilan: tombol **Ambil Foto**, pratinjau, **Ulangi Foto**. Tombol Simpan Pengambilan nonaktif sampai jumlah karung lebih dari 0 dan foto ada. Total diberi label **Estimasi** sampai diterima.
- Status pada kartu: Menunggu validasi, Diterima, **Ditolak (alasan admin)** dengan tombol **Hitung ulang dan foto ulang**. ⚠️ Perlu warna baru untuk "Ditolak" (D6), karena merah dan kuning sudah terpakai.
- Halaman **Kasbon**: tiga bagian: **Siap dibayar** (diterima), **Menunggu validasi** (tidak bisa dibayar), **Ditolak, perlu hitung ulang** (tidak bisa dibayar). Label "(estimasi data lokal)" diperjelas.
- Beranda: kartu Karung hanya menghitung karung yang divalidasi, ditambah "Menunggu validasi: N rumah". Progres: dihitung selesai bila diajukan dan tidak ditolak (D4).

**Admin**
- Halaman **Validasi** (kartu di dasbor dengan lencana jumlah menunggu, ⚠️ D7 penempatan navigasi): antrean berbentuk galeri (foto, karung, rumah, petugas, jam, penanda foto menunggu, penanda foto mirip, selisih waktu dari pengajuan sebelumnya oleh petugas yang sama, nomor percobaan). Detail dengan foto penuh. Aksi **Terima dan berikutnya** serta **Tolak** (dialog alasan memakai komponen dialog alasan yang sudah ada).
- Dasbor menampilkan umur pengajuan tertua yang belum divalidasi.

## 11. Sequence Diagram

### S1 — Petugas menyimpan pengambilan dengan foto

```mermaid
sequenceDiagram
    actor P as Petugas
    participant UI as Aplikasi (kartu rumah)
    participant IP as ImageProcessor
    participant DX as Dexie
    P->>UI: atur jumlah karung
    P->>UI: tekan "Ambil Foto"
    UI->>IP: proses(foto)
    IP->>IP: perkecil 1280 px, kompres JPEG
    IP->>IP: tempel watermark (waktu WIB, petugas, rumah)
    IP->>IP: hitung SHA-256
    IP-->>UI: foto siap dan pratinjau
    P->>UI: tekan "Simpan Pengambilan"
    UI->>DX: simpan pengajuan (ArrayBuffer, hash, jumlah) dan antrean sync
    UI-->>P: status "Menunggu unggah"
```

### S2 — Sinkronisasi dan unggah foto

```mermaid
sequenceDiagram
    participant W as Pekerja Unggah
    participant DX as Dexie
    participant API as Backend
    participant ST as StorageService
    participant DB as Database
    W->>DX: ambil antrean sync dan pengajuan
    W->>API: POST /sync/push (metadata pengajuan)
    API->>DB: simpan submission (status menunggu_foto), tarif dari server
    API-->>W: diterima (idempoten menurut id)
    loop satu foto per giliran, sekitar 8 per menit
        W->>API: POST /pickups/submissions/id/photo
        API->>API: cek pemilik, ukuran, magic bytes, SHA-256
        alt valid
            API->>ST: put(photo_key, data)
            API->>DB: isi data foto, tandai foto mirip bila hash sama, status menunggu_validasi
            API-->>W: 200
            W->>DX: hapus data biner lokal
        else 429 atau jaringan putus
            W->>W: tunggu dan coba lagi (backoff)
        else tidak valid
            API-->>W: 400
            W->>DX: tandai gagal
        end
    end
```

### S3 — Admin menerima

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Halaman Validasi
    participant API as Backend
    participant DB as Database
    AD->>UI: buka antrean
    UI->>API: GET /admin/validations
    API-->>UI: daftar (terlama dulu)
    AD->>UI: buka detail
    UI->>API: GET /pickups/submissions/id/photo
    API-->>UI: foto (dengan otorisasi)
    AD->>UI: tekan "Terima dan berikutnya"
    UI->>API: POST /admin/validations/id/accept
    API->>DB: (satu transaksi) submission diterima, catatan: bagsCount, feeAmount, validation_status
    API-->>UI: sukses
    UI-->>AD: tampil pengajuan berikutnya
```

### S4 — Admin menolak, petugas merevisi

```mermaid
sequenceDiagram
    actor AD as Admin
    actor P as Petugas
    participant API as Backend
    participant DB as Database
    AD->>API: POST /admin/validations/id/reject (alasan)
    API->>DB: submission ditolak, catatan berstatus ditolak
    API-->>AD: sukses
    P->>API: sync pull
    API-->>P: status ditolak dan alasan
    P->>P: hitung ulang karung dan foto ulang
    P->>API: sync push (percobaan baru, attempt_no + 1)
    API->>DB: cek tidak ada pembayaran aktif, timpa bagsCount dan feeAmount (estimasi)
    API->>DB: submission baru, status menunggu_foto
    Note over P,API: foto diunggah seperti S2, lalu kembali ke antrean admin
```

### S5 — Pembayaran di halaman Kasbon

```mermaid
sequenceDiagram
    actor P as Petugas
    participant UI as Halaman Kasbon
    participant API as Backend
    participant DB as Database
    P->>UI: buka Kasbon
    UI->>API: ambil kasbon (sinkron)
    API-->>UI: Siap dibayar, Menunggu validasi, Ditolak
    P->>UI: pilih catatan Siap dibayar dan isi uang diterima
    UI->>API: tambah pembayaran
    API->>DB: cek status diterima atau legacy
    alt belum divalidasi atau ditolak
        API-->>UI: 400 belum bisa dibayar
    else valid
        API->>DB: tambah pembayaran (dibatasi sisa, append-only)
        API-->>UI: sukses
    end
```

### S6 — Penyajian foto dengan otorisasi

```mermaid
sequenceDiagram
    actor U as Pengguna
    participant API as Backend
    participant ST as StorageService
    U->>API: GET /pickups/submissions/id/photo (token)
    API->>API: cek peran dan kepemilikan
    alt admin, atau petugas pemilik
        API->>ST: get(photo_key)
        ST-->>API: aliran data
        API-->>U: gambar (nosniff, private)
    else bukan pemilik
        API-->>U: 403
    end
```

## 12. Dampak Laporan dan Beranda

| Tempat | Perubahan |
|---|---|
| Beranda petugas: kartu Karung | Hanya `diterima` dan `legacy`; tambah penghitung "Menunggu validasi" |
| Beranda: progres | Selesai = diajukan dan tidak ditolak (D4) |
| Laporan per wilayah dan statistik | Karung hanya divalidasi. Dasar tanggal: tanggal pengambilan (D3) |
| Laporan kas | Pemasukan tidak berubah (pembayaran hanya muncul setelah validasi) |
| Kasbon | Tiga bagian status (lihat bagian 10) |
| Dasbor admin | Lencana dan umur antrean validasi |

## 13. Tes Wajib

**Backend:** siklus pengajuan (idempoten, percobaan ke-N), terima dan tolak (alasan wajib, tidak bisa diputuskan dua kali, hanya admin), penjaga pembayaran (ditolak sebelum diterima, legacy diizinkan), unggah foto (magic bytes, ukuran, hash tidak cocok, kepemilikan, idempoten), penanda foto mirip, otorisasi penyajian foto (petugas tidak bisa melihat foto orang lain), perhitungan karung hanya divalidasi, bagian Kasbon, migrasi `legacy`, konflik 409 pada catatan yang sudah diterima.
**Frontend:** pemrosesan gambar (hitung ukuran, watermark, hash), gerbang tombol Simpan (jumlah dan foto), pekerja unggah (urutan, jeda, backoff, coba lagi), kartu menurut status, bagian Kasbon, antrean dan detail validasi (terima, tolak, alasan wajib).
Baseline: semua tes yang ada harus tetap lulus.

## 14. Urutan Pengerjaan (commit manual oleh pemilik)

1. Skema, migrasi (dicadangkan dulu), `StorageService` driver disk, tes.
2. Backend: pengajuan lewat sync push dan pull, unggah dan penyajian foto, tes.
3. Backend: endpoint validasi (daftar, ringkasan, detail, terima, tolak), penjaga pembayaran, perubahan statistik dan Kasbon, tes.
4. Frontend: pemrosesan gambar, komponen ambil foto, Dexie, pekerja unggah, tes.
5. Frontend: kartu pengambilan, status, halaman Kasbon, Beranda.
6. Frontend: halaman Validasi admin.
7. Docker volume dan env, README, daftar uji manual di perangkat nyata.

## 15. Risiko

| # | Risiko | Mitigasi |
|---|---|---|
| 1 | Penyimpanan berkas di produksi (disk container sementara) | Volume persisten atau penyimpanan objek (D2) |
| 2 | Kuota dan penyimpanan IndexedDB di HP (terutama iOS) | ArrayBuffer, `persist()`, hapus setelah unggah, uji di perangkat nyata |
| 3 | Rate limit saat banyak foto | Pekerja berjeda 8 per menit |
| 4 | Admin menjadi hambatan, kas tertunda (Opsi B) | Lencana, umur antrean, kecepatan UI "Terima dan berikutnya" |
| 5 | Foto lama dipakai ulang | Hash, watermark, waktu server; kamera dalam aplikasi bila perlu |
| 6 | Foto = data pribadi | Tanpa URL publik, otorisasi ketat, masa simpan (D2), tidak ada di log |
| 7 | Migrasi data uang | Cadangkan, idempoten, `legacy` untuk data lama |
| 8 | Perubahan sinkronisasi yang rawan | Tes konflik dan antrean lama, tidak menimpa antrean lokal |
| 9 | Beban perangkat murah (kompresi gambar) | Satu foto per pengambilan, ukuran 1280 px |
| 10 | Foto tumpukan karung yang sama dipakai untuk dua rumah (foto tidak memuat rumah) | Watermark, waktu server, hash, selisih waktu, kamera dalam aplikasi (D11) |

## 16. Keputusan Terbuka

| # | Keputusan | Usulan saya |
|---|---|---|
| **D1** | **Kapan pembayaran boleh dicatat?** Opsi B: hanya setelah validasi. Opsi A: boleh sebelum validasi, tetapi butuh mekanisme kelebihan bayar | **B** (lebih sederhana, sesuai pernyataan Anda). Mohon konfirmasi. Konsekuensinya uang yang diterima sebelum validasi belum tercatat |
| D2 | Tempat penyimpanan foto di produksi dan masa simpan | Disk dengan volume persisten dulu, penyimpanan objek nanti. Masa simpan ditentukan bersama pembimbing |
| D3 | Dasar tanggal karung di laporan: tanggal pengambilan atau tanggal validasi | Tanggal pengambilan, dengan penghitung "menunggu validasi" |
| D4 | Progres Beranda: selesai saat diajukan atau saat divalidasi | Saat diajukan dan tidak ditolak |
| D5 | Isi watermark: apakah nama pemilik rumah ikut tertulis di foto | Ya, foto privat dan membantu admin |
| D6 | Warna status "Ditolak" | Warna baru (misalnya oranye) yang berbeda dari merah dan kuning |
| D7 | Penempatan menu Validasi di navigasi admin | Kartu di dasbor, bukan ikon baru |
| D8 | Batas jumlah penolakan per catatan (eskalasi bila berulang) | Tanpa batas dulu |
| D9 | Antrean lokal lama tanpa foto saat rilis | Diterima sebagai `legacy` selama satu rilis peralihan |
| D10 | Pelacakan foto mirip: hanya penanda, tanpa penolakan otomatis | Penanda saja |
| D11 | Pengaman pemakaian ulang foto karung: kamera dalam aplikasi (bukan galeri) dan/atau penanda nomor rumah di samping karung | Kamera dalam aplikasi dulu; penanda rumah ditanyakan ke pembimbing. GPS ditunda |

## 17. Ditunda (atas keputusan pemilik)

- Bukti foto untuk skip.
- Peran pengawas dan log audit aksi admin (transparansi admin).
- Jalan pintas beban kerja admin (aksi massal, pengambilan sampel).
- Hitung karung otomatis dari foto, GPS, pembatalan validasi yang sudah diterima.
- Foto nota pengeluaran (E6): dapat memakai `StorageService` yang sama setelah fitur ini selesai.
