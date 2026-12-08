> ⚠️ **PERHATIAN**: Dokumen ini berisi diagram historis. Untuk diagram terkini yang terpelihara, lihat:
> - ERD: [erd-final.md](./erd-final.md)
> - Arsitektur: [architecture.md](./architecture.md)
> - Sequence Diagram: [sequence-diagrams.md](./sequence-diagrams.md)
> - Class Diagram: [class-diagram.md](./class-diagram.md)

# Planning Aplikasi Pemungutan Sampah — Fase 2 (Admin dan Operasional)

> ⚠️ **STATUS (8 Desember 2026, WIB): Sebagian besar fitur di dokumen ini sudah diimplementasikan, lihat `erd-final.md` sebagai acuan utama.** Blok A selesai: pengeluaran/setoran/laporan kas, wilayah & rute & multi-petugas, serta penundaan jadwal admin (F17–F32, `README.md` §10). Yang **belum** dikerjakan: Blok B — QRIS (F33–F34) dan Pengumuman WhatsApp (F35–F37). Diagram usulan di dokumen ini tidak lagi menjadi kontrak; kontrak aktual ada di controller + `erd-final.md` v2.1.

> **Status: Iterasi 1 SELESAI (Fase 2 Aktif)** — melanjutkan `planning-aplikasi-sampah.md` (v7) dan `erd-final.md` (v2.0).
> Skema database dan modul backend untuk Iterasi 1 Fase 2 (Expenses, ExpenseCategories, ExpenseItems, ExpenseReceipts, CashHandovers, Payment method/verification, serta penagihan tarif per karung) telah aktif di PostgreSQL & Prisma.
> ⚠️ = belum pasti / perlu dikonfirmasi untuk iterasi berikutnya (Wilayah/Rute, Penundaan, WA). 💡 = usulan atau tafsiran saya, bukan keputusan.

## 0. Ringkasan Keputusan

| # | Keputusan |
|---|---|
| 1 | Prioritas paling mendesak: **manajemen pengeluaran** dan **pembelanjaan barang**, dipegang **admin** |
| 2 | **Setoran tunai** petugas ke admin **dicatat** |
| 3 | **Foto nota** pengeluaran **opsional** |
| 4 | **4 petugas**, masing-masing memegang **satu RT (wilayah)**, agar pertanggungjawaban per wilayah jelas |
| 5 | **Rute diatur admin** |
| 6 | Bukan jadwal petugas, melainkan **penundaan jadwal pengambilan** (mis. hujan badai Jumat jadi Sabtu) oleh admin |
| 7 | Rumah yang **ditunda admin** tidak dihitung "belum selesai" di progres petugas; skip oleh petugas tetap dihitung belum selesai dan terbawa |
| 8 | Non tunai: **QRIS**, pilih cara yang paling memudahkan (usulan: QRIS statis dengan verifikasi admin) |
| 9 | **Pengumuman WhatsApp** ke warga dan grup RT: jadwal pengambilan, informasi humas, informasi lain. MVP berupa **teks siap bagikan** |
| 10 | **Karung = satuan hitung** (sampah kecil dikumpulkan petugas dalam satu karung dihitung 1 karung) |
| 11 | Fitur yang **memakai pihak ketiga** (QRIS, WhatsApp) dikerjakan **paling akhir** |
| 12 | Armada dan inventori **belum dijadwalkan** (menunggu penjelasan kebutuhan) |

## 1. Urutan Pengerjaan

| Blok | Fase | Isi | Pihak ketiga |
|---|---|---|---|
| A | **1** | Pengeluaran, pembelanjaan barang, setoran tunai, laporan kas | Tidak ada (foto nota bergantung tempat penyimpanan file) |
| A | **2** | Wilayah (RT), riwayat pemegang, rute, laporan per wilayah | Tidak ada |
| A | **3** | Penundaan jadwal pengambilan oleh admin | Tidak ada |
| B | **4** | QRIS | Bank / penyedia pembayaran |
| B | **5 (paling akhir)** | Pengumuman WhatsApp | WhatsApp |
| — | Belum dijadwalkan | Armada, inventori | — |

## 2. Lingkup Fitur

Kode melanjutkan F16 dari dokumen sebelumnya.

| Kode | Fitur | Aktor | Fase |
|---|---|---|---|
| F17 | Kelola kategori pengeluaran | Admin | 1 |
| F18 | Catat pengeluaran dan pembelanjaan barang | Admin | 1 |
| F19 | Unggah foto nota (opsional) | Admin | 1 |
| F20 | Batalkan (void) pengeluaran | Admin | 1 |
| F21 | Catat setoran tunai petugas | Admin | 1 |
| F22 | Batalkan (void) setoran | Admin | 1 |
| F23 | Laporan kas | Admin | 1 |
| F24 | Saldo tunai per petugas | Admin | 1 |
| F25 | Kelola wilayah dan pemegang wilayah | Admin | 2 |
| F26 | Migrasi rumah lama ke wilayah (satu kali) | Admin | 2 |
| F27 | Atur rute per wilayah | Admin | 2 |
| F28 | Daftar Rumah terurut rute | Petugas | 2 |
| F29 | Laporan per wilayah | Admin | 2 |
| F30 | Tunda pengambilan | Admin | 3 |
| F31 | Batalkan penundaan | Admin | 3 |
| F32 | Dampak penundaan pada Beranda dan Daftar Rumah | Petugas | 3 |
| F33 | Catat pembayaran QRIS (statis) | Petugas | 4 |
| F34 | Verifikasi pembayaran non tunai | Admin | 4 |
| F35 | Kelola templat pesan | Admin | 5 |
| F36 | Atur grup WhatsApp per wilayah | Admin | 5 |
| F37 | Susun dan bagikan pengumuman WhatsApp | Admin | 5 |

Tidak termasuk: QRIS dinamis lewat gateway dan WhatsApp Groups API (otomatis penuh). Bila nanti dipilih, sequence diagram dibuat terpisah.

## 3. Aturan Bisnis

**Umum**
1. Semua tanggal bisnis (tanggal pengeluaran, penundaan, rentang laporan) memakai **WIB**; rentang mingguan = Senin–Minggu.
2. Data uang **append-only**: pengeluaran dan setoran tidak diedit atau dihapus, koreksi lewat **void** dengan alasan wajib (siapa, kapan, mengapa tercatat).
3. Fitur F17–F24 dan F25–F27, F29–F31, F34–F37 hanya untuk role **admin**. ⚠️ Diasumsikan admin bekerja saat online (tidak masuk antrean sync).
4. 💡 Petugas tidak melihat data pengeluaran.

**Fase 1: Pengeluaran dan setoran**
5. **Pembelanjaan barang** = pengeluaran berkategori `barang` dengan rincian item (nama, jumlah, satuan, harga satuan). Total = Σ rincian, divalidasi server. Kategori lain cukup jumlah dan keterangan.
6. Kategori tidak dihapus, hanya dinonaktifkan (karena sudah dipakai pengeluaran).
7. **Foto nota opsional**: nol atau lebih foto per pengeluaran. ⚠️ Batas ukuran dan jumlah, serta tempat penyimpanan file, belum ditentukan.
8. **Saldo tunai petugas** = Σ pembayaran **tunai** aktif yang ia terima − Σ setoran aktif. Pembayaran non tunai tidak masuk saldo tunai.
9. **Laporan kas** = pemasukan (pembayaran aktif; non tunai hanya yang terverifikasi) − pengeluaran aktif, per periode, kategori, dan wilayah (opsional).

**Fase 2: Wilayah dan rute**
10. **1 wilayah (RT) = 1 petugas aktif; 1 petugas = 1 wilayah.** Setiap rumah termasuk tepat satu wilayah.
11. `houses.collector_id` tetap ada (denormalisasi) dan dijaga sama dengan pemegang wilayah dalam satu transaksi saat pemegang diganti. Record terbuka wilayah itu ikut pindah ke pemegang baru; record yang sudah diambil tetap atas nama petugas saat itu (dasar pertanggungjawaban historis).
12. Pergantian pemegang wilayah hanya oleh admin dan tercatat di riwayat.
13. **Rute oleh admin**: urutan rumah dalam wilayah (`route_order`) dan catatan rute (teks). ⚠️ Arti "rules" rute belum dijelaskan.

**Fase 3: Penundaan jadwal**
14. Admin menunda pengambilan untuk **semua wilayah** atau **satu wilayah** pada satu tanggal, dengan kategori alasan dan keterangan.
15. Penundaan **tidak menggeser siklus mingguan tetap**. Rumah yang belum diambil terbawa otomatis ke hari berikutnya (mekanisme terbawa yang sudah ada).
16. Rumah yang ditunda admin ditandai `source = admin_adjustment`, dikeluarkan dari daftar aktif dan penyebut progres pada tanggal asal.
17. Penundaan dapat dibatalkan selama tanggal asalnya belum lewat.
18. Sebelum fase 5, admin memberi tahu warga secara manual.

**Fase 4: QRIS (usulan opsi A)**
19. Pembayaran QRIS statis dicatat petugas dengan status `belum_terverifikasi`; admin mencocokkan dengan mutasi lalu **terima** atau **tolak** (alasan wajib). Yang ditolak tidak dihitung dan sisa tagihan kembali.
20. Dapat dicatat saat offline; verifikasi memerlukan online.

**Fase 5: Pengumuman WhatsApp**
21. Draf pengumuman dibuat dari templat dengan placeholder yang dikenali (`{tanggal_lama}`, `{tanggal_baru}`, `{wilayah}`, `{alasan}`, `{tarif}`).
22. MVP: aplikasi menyiapkan teks, admin menekan "Bagikan ke WhatsApp" lalu memilih grup RT sendiri. Aplikasi tidak bisa memastikan pesan benar-benar terkirim (status `shared` = tombol bagikan ditekan).
23. **Tidak menyimpan nomor WhatsApp pribadi warga**; sasarannya grup per RT.

## 4. ERD v2 — Delta

Hanya tabel baru dan kolom baru pada tabel lama (stub bertanda "v1"). Tabel lama selengkapnya ada di `erd-final.md`.

```mermaid
erDiagram
    USERS ||--o{ AREAS : "memegang (1 petugas 1 wilayah)"
    AREAS ||--o{ HOUSES : "berisi"
    AREAS ||--o{ AREA_ASSIGNMENT_HISTORY : "riwayat pemegang"
    USERS ||--o{ AREA_ASSIGNMENT_HISTORY : "pernah memegang"
    USERS ||--o{ EXPENSES : "dicatat admin"
    EXPENSE_CATEGORIES ||--o{ EXPENSES : "dikelompokkan"
    EXPENSES ||--o{ EXPENSE_ITEMS : "rincian barang"
    EXPENSES ||--o{ EXPENSE_RECEIPTS : "foto nota"
    AREAS ||--o{ EXPENSES : "dibebankan (opsional)"
    USERS ||--o{ CASH_HANDOVERS : "menyetor"
    AREAS ||--o{ SCHEDULE_ADJUSTMENTS : "cakupan (opsional)"
    SCHEDULE_ADJUSTMENTS ||--o{ PICKUP_SKIPS : "memicu"
    SCHEDULE_ADJUSTMENTS ||--o{ OUTBOUND_MESSAGES : "diumumkan lewat"
    MESSAGE_TEMPLATES ||--o{ OUTBOUND_MESSAGES : "dasar"
    AREAS ||--o{ OUTBOUND_MESSAGES : "grup tujuan (opsional)"
    PICKUP_RECORDS ||--o{ PAYMENTS : "dibayar lewat"
    USERS ||--o{ PAYMENTS : "memverifikasi"

    USERS {
        uuid id PK "tabel v1"
    }
    HOUSES {
        uuid id PK "tabel v1"
        uuid area_id FK "BARU"
        int route_order "BARU, urutan rute dalam wilayah"
    }
    PICKUP_RECORDS {
        uuid id PK "tabel v1"
    }
    PICKUP_SKIPS {
        uuid id PK "tabel v1"
        string source "BARU: petugas, admin_adjustment"
        uuid adjustment_id FK "BARU, nullable"
    }
    PAYMENTS {
        uuid id PK "tabel v1"
        string method "BARU (fase 4): tunai, qris, transfer"
        string external_ref "BARU (fase 4), nullable"
        string verification_status "BARU (fase 4): terverifikasi, belum_terverifikasi, ditolak"
        uuid verified_by FK "BARU (fase 4), nullable"
        datetime verified_at "BARU (fase 4), nullable"
        string reject_reason "BARU (fase 4), nullable"
    }
    AREAS {
        uuid id PK
        string name "mis. RT 01"
        uuid collector_id FK "unik di antara wilayah aktif"
        string route_notes
        string wa_group_name "nullable, fase 5"
        string wa_group_invite_url "nullable, fase 5"
        bool is_active
        datetime updated_at
    }
    AREA_ASSIGNMENT_HISTORY {
        uuid id PK
        uuid area_id FK
        uuid collector_id FK
        datetime started_at
        datetime ended_at "nullable"
        uuid changed_by FK
    }
    EXPENSE_CATEGORIES {
        uuid id PK
        string name UK
        string kind "barang, operasional, lainnya"
        bool is_active
    }
    EXPENSES {
        uuid id PK
        uuid category_id FK
        date expense_date "WIB"
        int amount "rupiah, lebih dari 0"
        string description
        string vendor_name "nullable"
        uuid area_id FK "nullable"
        uuid recorded_by FK
        datetime created_at
        datetime voided_at "nullable"
        string void_reason "wajib bila void"
        uuid voided_by FK "nullable"
    }
    EXPENSE_ITEMS {
        uuid id PK
        uuid expense_id FK
        string item_name
        int quantity
        string unit
        int unit_price "rupiah"
        int line_total "rupiah"
    }
    EXPENSE_RECEIPTS {
        uuid id PK
        uuid expense_id FK
        string file_key
        string mime_type
        int size_bytes
        datetime uploaded_at
    }
    CASH_HANDOVERS {
        uuid id PK
        uuid collector_id FK
        int amount "rupiah"
        datetime handed_over_at
        uuid received_by FK
        string note "nullable"
        datetime voided_at "nullable"
        uuid voided_by FK "nullable"
        string void_reason "wajib bila void"
    }
    SCHEDULE_ADJUSTMENTS {
        uuid id PK
        string scope "all, area"
        uuid area_id FK "nullable"
        date original_date "WIB"
        date new_date "WIB, informasi"
        string reason_category "cuaca, libur, lainnya"
        string reason_text
        uuid created_by FK
        datetime created_at
        datetime cancelled_at "nullable"
    }
    MESSAGE_TEMPLATES {
        uuid id PK
        string type "jadwal_diundur, jadwal_rutin, humas, info_lain"
        string body_template
        bool is_active
    }
    OUTBOUND_MESSAGES {
        uuid id PK
        string type
        string body
        uuid area_id FK "nullable"
        uuid adjustment_id FK "nullable"
        string channel "whatsapp_share"
        string status "draft, shared"
        uuid created_by FK
        datetime created_at
    }
```

## 5. Sequence Diagram per Fitur

### Fase 1 — Pengeluaran dan setoran

#### F17 — Kelola kategori pengeluaran

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant ES as ExpenseService
    participant DB as Database
    AD->>UI: buka daftar kategori
    UI->>ES: listCategories()
    ES->>DB: baca expense_categories
    DB-->>ES: data
    ES-->>UI: daftar kategori
    AD->>UI: tambah / ubah nama dan jenis / nonaktifkan
    UI->>ES: saveCategory(data)
    ES->>DB: cek nama unik
    alt nama sudah dipakai
        ES-->>UI: error
        UI-->>AD: pesan nama sudah ada
    else valid
        ES->>DB: simpan kategori
        ES-->>UI: sukses
        UI-->>AD: daftar diperbarui
    end
```

#### F18 — Catat pengeluaran dan pembelanjaan barang

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant ES as ExpenseService
    participant DB as Database
    AD->>UI: tekan "Tambah pengeluaran"
    UI->>ES: listCategories(aktif)
    ES-->>UI: kategori
    AD->>UI: isi tanggal (WIB), kategori, keterangan, vendor, wilayah (opsional)
    alt kategori berjenis barang
        AD->>UI: isi rincian item (nama, jumlah, satuan, harga satuan)
        UI->>UI: hitung line_total dan total
    else kategori lain
        AD->>UI: isi jumlah
    end
    opt ada foto nota
        AD->>UI: lampirkan foto (lihat F19)
    end
    AD->>UI: simpan
    UI->>ES: createExpense(data)
    ES->>ES: validasi (jumlah lebih dari 0, tanggal tidak di masa depan, total sama dengan jumlah rincian)
    alt tidak valid
        ES-->>UI: error per kolom
        UI-->>AD: tampil pesan
    else valid
        ES->>DB: simpan expenses dan expense_items (satu transaksi)
        opt ada foto terunggah
            ES->>DB: simpan expense_receipts
        end
        ES-->>UI: sukses
        UI-->>AD: pengeluaran tercatat
    end
```

#### F19 — Unggah foto nota (opsional)

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant ES as ExpenseService
    participant FS as Penyimpanan File
    AD->>UI: pilih foto nota
    UI->>UI: cek tipe dan ukuran (batas ⚠️ belum ditentukan)
    UI->>ES: uploadReceipt(file)
    ES->>ES: validasi ulang tipe dan ukuran di server
    alt tidak valid
        ES-->>UI: error
        UI-->>AD: foto ditolak
    else valid
        ES->>FS: simpan file
        FS-->>ES: file_key
        ES-->>UI: file_key
        UI-->>AD: foto terlampir
    end
    Note over ES,FS: file_key disimpan di expense_receipts saat pengeluaran disimpan (F18). Unggahan tanpa pengeluaran dibersihkan berkala
```

#### F20 — Batalkan (void) pengeluaran

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant ES as ExpenseService
    participant DB as Database
    AD->>UI: buka pengeluaran, tekan "Batalkan"
    UI-->>AD: minta alasan
    AD->>UI: isi alasan
    alt alasan kosong
        UI-->>AD: tolak, alasan wajib
    else terisi
        UI->>ES: voidExpense(id, reason)
        ES->>DB: cek belum dibatalkan
        alt sudah dibatalkan
            ES-->>UI: error
        else belum
            ES->>DB: voided_at, voided_by, void_reason
            ES-->>UI: sukses
            UI-->>AD: ditandai batal, tetap tampil di riwayat, tidak dihitung laporan
        end
    end
```

#### F21 — Catat setoran tunai petugas
⚠️ Diasumsikan admin yang mencatat saat menerima uang.

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant CS as CashService
    participant DB as Database
    AD->>UI: pilih petugas, tekan "Catat setoran"
    UI->>CS: getCashBalance(collectorId)
    CS->>DB: Σ pembayaran tunai aktif dikurangi Σ setoran aktif
    DB-->>CS: angka
    CS-->>UI: saldo tunai petugas
    UI-->>AD: tampil saldo
    AD->>UI: isi jumlah, waktu, catatan
    UI->>CS: createHandover(collectorId, amount, note)
    CS->>CS: validasi (jumlah lebih dari 0)
    opt jumlah melebihi saldo tunai
        CS-->>UI: peringatan ⚠️ (blokir atau hanya peringatan belum diputuskan)
    end
    CS->>DB: simpan cash_handovers (received_by = admin)
    CS-->>UI: sukses
    UI-->>AD: setoran tercatat, saldo diperbarui
```

#### F22 — Batalkan (void) setoran

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant CS as CashService
    participant DB as Database
    AD->>UI: buka setoran, tekan "Batalkan"
    UI-->>AD: minta alasan
    AD->>UI: isi alasan
    alt alasan kosong
        UI-->>AD: tolak, alasan wajib
    else terisi
        UI->>CS: voidHandover(id, reason)
        CS->>DB: voided_at, voided_by, void_reason
        CS-->>UI: sukses
        UI-->>AD: setoran batal, saldo tunai petugas dihitung ulang
    end
```

#### F23 — Laporan kas

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant RS as ReportService
    participant DB as Database
    AD->>UI: pilih rentang (hari ini, mingguan Senin–Minggu, bulanan, kustom) dan filter kategori / wilayah
    UI->>RS: getCashReport(range, filter)
    RS->>DB: Σ pembayaran aktif (tunai, dan non tunai terverifikasi) menurut paid_at WIB
    RS->>DB: Σ pengeluaran aktif menurut expense_date
    RS->>RS: saldo = pemasukan dikurangi pengeluaran, rincian per kategori
    RS-->>UI: laporan
    UI-->>AD: ringkasan dan rincian
```

#### F24 — Saldo tunai per petugas

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant RS as ReportService
    participant DB as Database
    AD->>UI: buka "Saldo petugas"
    UI->>RS: getCollectorBalances(range?)
    RS->>DB: per petugas: Σ pembayaran tunai aktif dan Σ setoran aktif
    RS->>RS: saldo = diterima dikurangi disetor
    RS-->>UI: daftar petugas dengan saldo
    UI-->>AD: tampil saldo dan riwayat setoran
```

### Fase 2 — Wilayah dan rute

#### F25 — Kelola wilayah dan pemegang wilayah

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant AS as AreaService
    participant DB as Database
    AD->>UI: buka daftar wilayah
    UI->>AS: listAreas()
    AS->>DB: wilayah dan pemegang aktif
    DB-->>AS: data
    AS-->>UI: daftar
    alt buat wilayah
        AD->>UI: isi nama (mis. RT 01)
        UI->>AS: createArea(name)
        AS->>DB: cek nama unik, simpan
        AS-->>UI: sukses
    else tetapkan atau ganti pemegang
        AD->>UI: pilih wilayah dan petugas
        UI->>AS: assignCollector(areaId, collectorId)
        AS->>DB: cek petugas approved dan berrole collector
        AS->>DB: cek petugas belum memegang wilayah aktif lain
        alt melanggar aturan
            AS-->>UI: error
            UI-->>AD: pesan alasan
        else valid
            AS->>DB: (satu transaksi) tutup riwayat lama, buka riwayat baru
            AS->>DB: areas.collector_id = petugas baru
            AS->>DB: houses.collector_id semua rumah wilayah = petugas baru
            AS->>DB: record terbuka wilayah ikut ke petugas baru
            AS-->>UI: sukses
            UI-->>AD: pemegang wilayah diperbarui
        end
    end
    Note over AS,DB: petugas lama dan baru menerima perubahan saat sinkronisasi berikutnya
```

#### F26 — Migrasi rumah lama ke wilayah (satu kali)

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant AS as AreaService
    participant DB as Database
    AD->>UI: buka "Migrasi wilayah"
    UI->>AS: previewMigration()
    AS->>DB: kelompokkan rumah menurut kolom rt, hitung petugas pemegang per RT
    AS-->>UI: pratinjau (RT, jumlah rumah, petugas)
    opt RT dipegang lebih dari satu petugas
        UI-->>AD: tandai konflik ⚠️
        AD->>UI: pilih satu petugas untuk RT itu
    end
    AD->>UI: konfirmasi
    UI->>AS: runMigration(plan)
    AS->>DB: (satu transaksi) buat areas, isi houses.area_id, riwayat awal, sesuaikan collector_id
    AS-->>UI: ringkasan hasil
    UI-->>AD: migrasi selesai
```

#### F27 — Atur rute per wilayah

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant AS as AreaService
    participant DB as Database
    AD->>UI: pilih wilayah, tekan "Atur rute"
    UI->>AS: listHousesByArea(areaId)
    AS->>DB: rumah beserta route_order
    AS-->>UI: daftar rumah
    AD->>UI: ubah urutan rumah dan isi catatan rute
    UI->>AS: saveRoute(areaId, orderedHouseIds, routeNotes)
    AS->>AS: validasi semua rumah milik wilayah dan urutan unik
    alt tidak valid
        AS-->>UI: error
    else valid
        AS->>DB: (satu transaksi) houses.route_order dan areas.route_notes
        AS-->>UI: sukses
        UI-->>AD: rute tersimpan
    end
    Note over AS,DB: petugas menerima urutan baru saat sinkronisasi berikutnya
```

#### F28 — Daftar Rumah terurut rute (petugas)
Perubahan pada F6.

```mermaid
sequenceDiagram
    actor P as Petugas
    participant UI as Aplikasi
    participant S as RecordService
    participant DB as Database lokal/server
    P->>UI: buka Daftar Rumah
    UI->>S: listHouses(collector, today, keyword?)
    S->>DB: record terbuka dan diambil hari ini (tanpa rumah ditunda admin, lihat F32)
    DB-->>S: data
    S->>S: urutkan menurut route_order, rumah tanpa urutan di akhir
    S-->>UI: daftar dan catatan rute wilayah
    UI-->>P: kartu berurutan rute, catatan rute tampil di atas
    Note over UI,DB: urutan dan catatan rute tersimpan di Dexie untuk mode offline
```

#### F29 — Laporan per wilayah

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant RS as ReportService
    participant DB as Database
    AD->>UI: pilih rentang dan (opsional) wilayah
    UI->>RS: getAreaReport(range, areaId?)
    RS->>DB: per wilayah: jumlah rumah, diambil, skip petugas beserta alasan, ditunda admin, karung
    RS->>DB: uang diterima (tunai dan non tunai), kasbon, setoran, pengeluaran wilayah
    RS->>DB: pemegang wilayah pada rentang (riwayat)
    RS->>RS: hitung total dan saldo tunai
    RS-->>UI: laporan per wilayah
    UI-->>AD: tampil ringkasan, rincian, dan nama petugas pada periode itu
```

### Fase 3 — Penundaan jadwal

#### F30 — Tunda pengambilan

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant SS as ScheduleService
    participant DB as Database
    AD->>UI: buka "Tunda pengambilan"
    AD->>UI: pilih cakupan (semua wilayah / satu wilayah), tanggal asal, tanggal baru, kategori alasan, keterangan
    UI->>SS: createAdjustment(data)
    SS->>SS: validasi (tanggal asal hari ini atau ke depan, belum ada penundaan sama)
    alt tidak valid
        SS-->>UI: error
        UI-->>AD: pesan alasan
    else valid
        SS->>DB: simpan schedule_adjustments
        alt tanggal asal hari ini
            SS->>DB: tandai skip admin (source admin_adjustment) untuk record terbuka rumah dalam cakupan
        else tanggal asal di masa depan
            Note over SS,DB: penandaan dibuat saat record tanggal itu dibuat (Mulai Ambil Sampah)
        end
        SS-->>UI: ringkasan (jumlah rumah terdampak)
        UI-->>AD: penundaan tercatat
    end
    Note over UI,AD: sebelum fase 5, admin memberi tahu warga secara manual
```

#### F31 — Batalkan penundaan

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant SS as ScheduleService
    participant DB as Database
    AD->>UI: buka penundaan aktif, tekan "Batalkan"
    UI->>SS: cancelAdjustment(id)
    SS->>DB: cek tanggal asal belum lewat
    alt sudah lewat
        SS-->>UI: error
        UI-->>AD: tidak bisa dibatalkan
    else belum
        SS->>DB: cancelled_at = sekarang
        SS->>DB: hapus penandaan skip admin terkait (bukan skip petugas) pada record yang belum diambil
        SS-->>UI: sukses
        UI-->>AD: penundaan dibatalkan, rumah kembali ke daftar normal
    end
```

#### F32 — Dampak penundaan pada Beranda dan Daftar Rumah

```mermaid
sequenceDiagram
    actor P as Petugas
    participant UI as Aplikasi
    participant S as RecordService
    participant DB as Database lokal/server
    P->>UI: buka Beranda atau Daftar Rumah pada tanggal penundaan
    UI->>S: getSummary / listHouses(collector, today)
    S->>DB: record terbuka dan skip hari ini
    DB-->>S: data
    S->>S: rumah berskip admin_adjustment dikeluarkan dari daftar aktif dan penyebut progres
    S-->>UI: data dan informasi penundaan (alasan, tanggal baru)
    UI-->>P: banner "Pengambilan ditunda", progres tidak terpengaruh
    Note over S,DB: keesokan hari rumah muncul lagi sebagai terbawa
```

### Fase 4 — QRIS (Blok B, pihak ketiga)

#### F33 — Catat pembayaran QRIS (statis)
⚠️ Layar belum didesain; perubahan pada F7 dan F13.

```mermaid
sequenceDiagram
    actor P as Petugas
    participant UI as Aplikasi
    participant PS as PaymentService
    participant DB as Database lokal
    P->>UI: pada form bayar, pilih metode QRIS
    UI-->>P: tampil kode QRIS mitra
    Note over P,UI: warga memindai dan membayar di aplikasi bank atau dompet digital miliknya
    P->>UI: isi jumlah dan (opsional) referensi transaksi
    UI->>PS: addPayment(recordId, amount, method qris, externalRef?)
    PS->>PS: amount = min(amount, sisa catatan)
    PS->>DB: tambah payments (verification_status belum_terverifikasi)
    PS->>DB: hitung ulang payment_status
    PS-->>UI: sukses
    UI-->>P: tercatat, menunggu verifikasi admin
    Note over PS,DB: boleh offline lalu disinkronkan. Tidak menambah saldo tunai petugas
```

#### F34 — Verifikasi pembayaran non tunai

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant PS as PaymentService
    participant DB as Database
    AD->>UI: buka "Verifikasi pembayaran"
    UI->>PS: listUnverified()
    PS->>DB: payments non tunai belum terverifikasi
    DB-->>PS: data
    PS-->>UI: daftar
    AD->>UI: cocokkan dengan mutasi, pilih terima atau tolak
    alt tolak
        UI-->>AD: minta alasan
        AD->>UI: isi alasan
        UI->>PS: verifyPayment(id, tolak, reason)
        PS->>DB: verification_status ditolak, reject_reason, verified_by, verified_at
        PS->>DB: hitung ulang payment_status (pembayaran ditolak tidak dihitung)
    else terima
        UI->>PS: verifyPayment(id, terima)
        PS->>DB: verification_status terverifikasi, verified_by, verified_at
    end
    PS-->>UI: sukses
    UI-->>AD: daftar diperbarui
    Note over PS,DB: petugas menerima status baru saat sinkronisasi berikutnya
```

### Fase 5 — Pengumuman WhatsApp (Blok B, paling akhir)

#### F35 — Kelola templat pesan

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant MS as MessageService
    participant DB as Database
    AD->>UI: buka templat pesan
    UI->>MS: listTemplates()
    MS->>DB: baca message_templates
    DB-->>MS: data
    MS-->>UI: daftar templat
    AD->>UI: ubah isi templat atau aktif / nonaktif
    UI->>MS: saveTemplate(data)
    MS->>MS: validasi placeholder yang dikenali
    alt placeholder tidak dikenal
        MS-->>UI: error
        UI-->>AD: pesan placeholder tidak valid
    else valid
        MS->>DB: simpan templat
        MS-->>UI: sukses
        UI-->>AD: templat diperbarui
    end
```

#### F36 — Atur grup WhatsApp per wilayah

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant AS as AreaService
    participant DB as Database
    AD->>UI: buka wilayah, pilih "Grup WhatsApp"
    AD->>UI: isi nama grup dan tautan undangan (opsional)
    UI->>AS: saveAreaWaGroup(areaId, name, inviteUrl)
    AS->>AS: validasi bentuk tautan undangan
    alt tidak valid
        AS-->>UI: error
    else valid
        AS->>DB: update areas.wa_group_name dan wa_group_invite_url
        AS-->>UI: sukses
        UI-->>AD: grup tersimpan
    end
```

#### F37 — Susun dan bagikan pengumuman WhatsApp

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Aplikasi (role admin)
    participant MS as MessageService
    participant DB as Database
    participant WA as WhatsApp (aplikasi di HP admin)
    AD->>UI: buka "Pengumuman", pilih jenis dan tujuan (satu wilayah / semua)
    alt jenis jadwal diundur
        AD->>UI: pilih penundaan (F30)
        UI->>MS: composeFromAdjustment(adjustmentId)
    else jenis lain
        UI->>MS: composeFromTemplate(type, params)
    end
    MS->>DB: ambil templat aktif, data wilayah, penundaan, dan tarif
    MS->>MS: isi placeholder
    MS->>DB: simpan outbound_messages (status draft)
    MS-->>UI: teks pengumuman
    UI-->>AD: tampil, bisa disunting
    loop untuk setiap grup RT tujuan
        AD->>UI: tekan "Bagikan ke WhatsApp"
        UI->>WA: buka WhatsApp dengan teks siap kirim
        AD->>WA: pilih grup RT dan kirim sendiri
        UI->>MS: markShared(messageId)
        MS->>DB: status shared
    end
    UI-->>AD: pengumuman ditandai dibagikan
    Note over UI,WA: aplikasi tidak bisa memastikan pesan benar-benar terkirim
```

## 6. Class Diagram — Delta

Hanya kelas dan relasi baru. Kelas v1 yang berubah ditandai "(v1)".

```mermaid
classDiagram
    class Area {
        +uuid id
        +string name
        +string routeNotes
        +string waGroupName
        +string waGroupInviteUrl
        +bool isActive
        +assignCollector(collectorId)
        +saveRoute(orderedHouseIds, notes)
    }
    class AreaAssignmentHistory {
        +uuid id
        +datetime startedAt
        +datetime endedAt
    }
    class ExpenseCategory {
        +uuid id
        +string name
        +string kind
        +bool isActive
    }
    class Expense {
        +uuid id
        +date expenseDate
        +int amount
        +string description
        +datetime voidedAt
        +void(reason)
    }
    class ExpenseItem {
        +uuid id
        +string itemName
        +int quantity
        +string unit
        +int unitPrice
        +int lineTotal
    }
    class ExpenseReceipt {
        +uuid id
        +string fileKey
        +string mimeType
        +int sizeBytes
    }
    class CashHandover {
        +uuid id
        +int amount
        +datetime handedOverAt
        +datetime voidedAt
        +void(reason)
    }
    class ScheduleAdjustment {
        +uuid id
        +string scope
        +date originalDate
        +date newDate
        +string reasonCategory
        +datetime cancelledAt
        +cancel()
    }
    class MessageTemplate {
        +uuid id
        +string type
        +string bodyTemplate
        +bool isActive
    }
    class OutboundMessage {
        +uuid id
        +string type
        +string body
        +string status
        +markShared()
    }
    class Payment {
        <<v1>>
        +string method
        +string verificationStatus
        +verify(decision, reason)
    }
    class PickupSkip {
        <<v1>>
        +string source
    }
    class House {
        <<v1>>
        +int routeOrder
    }
    class ExpenseService {
        +listCategories()
        +saveCategory(data)
        +createExpense(data)
        +uploadReceipt(file)
        +voidExpense(id, reason)
    }
    class CashService {
        +getCashBalance(collectorId)
        +createHandover(collectorId, amount, note)
        +voidHandover(id, reason)
    }
    class ReportService {
        +getCashReport(range, filter)
        +getCollectorBalances(range)
        +getAreaReport(range, areaId)
    }
    class AreaService {
        +listAreas()
        +createArea(name)
        +assignCollector(areaId, collectorId)
        +previewMigration()
        +runMigration(plan)
        +saveRoute(areaId, orderedHouseIds, notes)
        +saveAreaWaGroup(areaId, name, url)
    }
    class ScheduleService {
        +createAdjustment(data)
        +cancelAdjustment(id)
    }
    class MessageService {
        +listTemplates()
        +saveTemplate(data)
        +composeFromAdjustment(adjustmentId)
        +composeFromTemplate(type, params)
        +markShared(messageId)
    }
    class PaymentService {
        <<v1>>
        +listUnverified()
        +verifyPayment(id, decision, reason)
    }

    Area "1" -- "*" House
    Area "1" *-- "*" AreaAssignmentHistory
    ExpenseCategory "1" -- "*" Expense
    Expense "1" *-- "*" ExpenseItem
    Expense "1" *-- "*" ExpenseReceipt
    Area "1" -- "0..*" Expense
    ScheduleAdjustment "1" -- "*" PickupSkip
    ScheduleAdjustment "1" -- "*" OutboundMessage
    MessageTemplate "1" -- "*" OutboundMessage
    Area "1" -- "*" ScheduleAdjustment
    ExpenseService ..> Expense
    ExpenseService ..> ExpenseCategory
    CashService ..> CashHandover
    ReportService ..> Expense
    ReportService ..> CashHandover
    ReportService ..> Payment
    AreaService ..> Area
    AreaService ..> AreaAssignmentHistory
    ScheduleService ..> ScheduleAdjustment
    ScheduleService ..> PickupSkip
    MessageService ..> MessageTemplate
    MessageService ..> OutboundMessage
    PaymentService ..> Payment
```

## 7. Pertanyaan Terbuka

**Status Keputusan Struktur Data (Iterasi 1):**
1. **Tarif: Rp5.000 per rumah atau per karung?** ✅ **Selesai Diimplementasikan:** Menggunakan sistem tarif per karung (*pay-per-sack*). Tagihan dihitung dinamis saat pengambilan berdasarkan `sacks_count` × tarif per karung (`calculated_amount`). Field `default_fee` pada `HOUSES` didepresiasi.
2. **Setoran Tunai:** ✅ **Selesai Diimplementasikan:** Admin mencatat penerimaan setoran uang tunai dari petugas via tabel `CASH_HANDOVERS` (`collector_id`, `received_by`, `amount`, `handed_over_at`, `note`) dengan audit trail pembatalan (`voided_at`, `voided_by`, `void_reason`).

**Pertanyaan Terbuka untuk Iterasi Selanjutnya (Wilayah, Penundaan, WhatsApp):**
3. **RT yang dipegang lebih dari satu petugas** saat migrasi: bagaimana dipilih?
4. **Pemegang wilayah berhalangan** (sakit, cuti): admin cukup mengganti pemegang sementara?

**Fase 1:**
5. Apakah admin mencatat pengeluaran hanya saat online?
6. Daftar kategori awal pengeluaran (mis. karung, plastik, BBM, perawatan, konsumsi)?
7. Batas ukuran dan jumlah foto nota, serta tempat penyimpanan file (server sendiri dengan volume persisten atau penyimpanan cloud)?
8. Setuju petugas tidak melihat data pengeluaran?

**Fase 2 dan 3:**
9. Apa yang dimaksud "rules" pada rute (urutan saja, atau ada aturan lain seperti jam atau hari)?
10. Apakah laporan kendala dari petugas ke admin (akses tertutup, armada rusak) tetap diinginkan?

**Fase 4 dan 5:**
11. QRIS: apakah mitra sudah punya badan hukum atau merchant QRIS? Siapa pemilik rekening penerima?
12. Placeholder `{tarif}` pada pengumuman: tarif per rumah atau per karung (bergantung pertanyaan 1)?

**Belum dijadwalkan:**
13. Armada dan inventori: kebutuhannya apa (data yang dicatat, siapa pengguna)?

## 8. Langkah Berikutnya

1. Jawab pertanyaan 1 sampai 4 (memengaruhi struktur data), terutama tarif per rumah atau per karung.
2. Finalisasi ERD v2 untuk Fase 1 (kategori, pengeluaran, setoran) sebagai `erd-v2-fase-1.md`.
3. Rancang layar admin dan layar baru petugas mengikuti tema UI yang sudah ada.
4. Longgarkan aturan "jangan ubah backend" untuk fase ini, lalu tentukan batas pekerjaan backend dan frontend per fase.
5. Kerjakan Blok A berurutan (Fase 1, 2, 3); Blok B (QRIS, WhatsApp) paling akhir.
