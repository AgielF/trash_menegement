> ⚠️ **PERHATIAN**: Dokumen ini berisi diagram historis. Untuk diagram terkini yang terpelihara, lihat:
> - ERD: [erd-final.md](./erd-final.md)
> - Arsitektur: [architecture.md](./architecture.md)
> - Sequence Diagram: [sequence-diagrams.md](./sequence-diagrams.md)
> - Class Diagram: [class-diagram.md](./class-diagram.md)

# Spesifikasi Peningkatan Modul Keuangan Admin (E1–E5 dan A1)

> ✅ **SELESAI DIIMPLEMENTASIKAN (8 Desember 2026, WIB)** — E1–E5 dan A1 sudah ada di kode: `GET /expenses/suggestions`, rincian item opsional semua kategori, `purchasesByItem` + `itemizedAmount` di laporan kas, pemasukan per petugas menurut `receivedBy`, dan `VoidReasonDialog` (pengganti `window.prompt`). Acuan kini: `erd-final.md` v2.1 dan `README.md` §10.
> Catatan: §2 "Kondisi Saat Ini" di bawah adalah potret audit sebelum implementasi (termasuk `AdminFinancePage` 933 baris — kini 657 baris ditambah subfolder `finance/`), bukan keadaan sekarang.
>
> **Status asli draf:** DRAFT v1 — dasar: laporan audit kode (backend, frontend, skema) dan keputusan pemilik proyek.
> Cakupan: halaman **Keuangan & Pengeluaran** (`/admin/finance`). Tidak ada fitur baru berupa modul inventori; yang ada diperkaya.
> ⚠️ = belum pasti / agen wajib memverifikasi. 💡 = usulan atau tafsiran saya.

## 0. Ringkasan Keputusan

| # | Keputusan |
|---|---|
| 1 | Daripada membuat modul inventori, **yang sudah ada diperkaya** |
| 2 | **A1:** pemasukan per petugas di Laporan Kas dihitung menurut **penerima uang (`receivedBy`)**, sama dengan saldo tunai |
| 3 | **E1:** rincian item pengeluaran **opsional di kategori apa pun** |
| 4 | **Foto nota (E6) dikerjakan belakangan**, tidak termasuk spesifikasi ini |
| 5 | Pengeluaran, setoran, dan pembayaran tetap **append-only** (koreksi lewat void) |
| 6 | Semua tanggal bisnis memakai **WIB** |

## 1. Ruang Lingkup

**Termasuk**

| Kode | Peningkatan |
|---|---|
| A1 | Pemasukan per petugas menurut penerima (`receivedBy`) |
| E1 | Rincian item opsional di semua kategori, jumlah terkunci otomatis |
| E2 | Bagian **"Pembelian per Barang"** di Laporan Kas |
| E3 | **Saran** nama barang dan satuan |
| E4 | **Cari dan filter** riwayat pengeluaran, dengan paginasi |
| E5 | **Void dengan dialog** (pengganti `window.prompt`), untuk pengeluaran dan setoran |

**Tidak termasuk (sengaja)**
- Foto nota (E6): endpoint unggah, tempat penyimpanan file, UI.
- Saldo stok, distribusi ke petugas, opname (inventori penuh).
- Pembayaran dari rumah yang sudah dihapus lunak (lihat A2 di bagian 10).
- Perbaikan unit test lama `pickups.controller.spec.ts`.
- Tab Kategori dan Setoran Tunai, kecuali dialog void (E5).

## 2. Kondisi Saat Ini (fakta dari audit)

| Hal | Fakta | Bukti |
|---|---|---|
| Rincian item | Tabel `ExpenseItem` ada. Wajib untuk kategori jenis `barang`, **dilarang** untuk jenis lain. Jumlah harus sama dengan Σ rincian (hanya untuk `barang`) | `expenses.service.ts:67-101` |
| Data nyata | Kedua kategori di data pengguna berjenis operasional, jadi rincian tidak pernah tampil. Pembelian karung tercatat tanpa rincian | Tangkapan layar tab Kategori |
| Laporan kas | `expenses` dengan `items` sudah dimuat per pengeluaran, belum diagregasi | `reports.service.ts:118-125, 193` |
| Atribusi pemasukan | Laporan kas menghitung per **pemilik catatan** (`record.collectorId`), sedangkan saldo tunai per **penerima** (`payment.receivedBy`) | `reports.service.ts:138` vs `:244` |
| Riwayat | `GET /expenses` mengembalikan maksimal 100 baris tanpa filter, respons berupa array | `expenses.service.ts:44-50` |
| Index DB | `Expense` sudah punya `@@index([expenseDate, voidedAt])` dan `@@index([categoryId, expenseDate])`; `ExpenseItem` hanya `@@index([expenseId])` | `schema.prisma:251-252, 267` |
| Void | Memakai `window.prompt` (pengeluaran dan setoran) | `AdminFinancePage.tsx:256, 297` |
| Ukuran halaman | `AdminFinancePage.tsx` 933 baris, padahal pedoman proyek: halaman di bawah 200 baris | Audit |
| Throttler | Rate limit global 10 permintaan per menit | `app.module.ts:26-47` |

## 3. Perubahan per Butir

### A1 — Pemasukan per petugas menurut penerima

| Aspek | Perubahan |
|---|---|
| Backend | `ReportsService.cashReport`: kunci agregasi `incomeByCollector` diganti dari `payment.record.collectorId` ke `payment.receivedBy`; nama dari `payment.receiver.fullName` (kolom ini sudah di-`select`). Hapus `select` `record.collector` bila tidak dipakai lagi |
| Bentuk respons | **Tidak berubah** (`collectorId`, `collectorName`, `amount`). Maknanya: penerima uang |
| Frontend | Label "Pemasukan per Petugas" diberi keterangan kecil "menurut penerima uang". Tanpa perubahan skema Zod |
| Tes | Pembayaran dengan `receivedBy` ≠ `record.collectorId` harus masuk ke penerima |

### E1 — Rincian item opsional di semua kategori

Aturan baru (💡 tafsiran saya atas keputusan "opsional di kategori apa pun"):

| # | Aturan |
|---|---|
| R1 | Rincian item **boleh** ada di kategori jenis apa pun |
| R2 | Kategori jenis `barang` **tetap wajib** memiliki minimal 1 rincian (perilaku lama dipertahankan) |
| R3 | Bila `items` terisi (jenis apa pun), `amount` **harus sama** dengan Σ `lineTotal`; bila tidak ada `items`, `amount` diisi manual |
| R4 | Batas: `amount` ≤ 2.147.483.647; `items` ≤ 50 baris 💡; `quantity` ≤ 1.000.000 💡; `unitPrice` ≤ 2.147.483.647; `lineTotal` ≤ 2.147.483.647 (sudah ada) |
| R5 | Normalisasi teks saat simpan: `itemName` dan `unit` dipangkas dan spasi ganda dirapatkan. Huruf besar-kecil **tidak diubah** |
| R6 | Pengeluaran lama tanpa rincian tetap valid, tanpa migrasi data |
| R7 | Pesan galat "Rincian item hanya berlaku untuk kategori barang" **dihapus** |

| Aspek | Perubahan |
|---|---|
| Backend | `expenses.service.ts` (hapus larangan, perluas pengecekan total ke semua jenis, normalisasi). `create-expense.dto.ts`: `@Max` pada `amount`, `unitPrice`, `quantity`; `@ArrayMaxSize(50)` pada `items` |
| Frontend | Bagian "Rincian Barang" tampil untuk semua kategori. Untuk `barang`: selalu tampil dan wajib. Untuk jenis lain: tombol "Tambah rincian barang" (bila dibuka, kolom jumlah menjadi otomatis dan terkunci; bila ditutup, jumlah diisi manual). Teks opsi jenis di tab Kategori diperbarui ("Barang (wajib rincian item)", "Operasional (rincian item opsional)", "Lainnya (rincian item opsional)") |
| DB | Tanpa migrasi |

### E2 — Pembelian per Barang (Laporan Kas)

| Aspek | Aturan |
|---|---|
| Sumber | Rincian item dari pengeluaran **aktif** (tanpa void) dalam rentang laporan; semua kategori |
| Pengelompokan | Kunci = `lower(itemName dinormalisasi)` + `|` + `lower(unit dinormalisasi)`. Barang yang sama dengan satuan berbeda menjadi baris berbeda |
| Nama tampil | Ejaan yang paling sering dipakai; bila seri, ejaan terbaru |
| Kolom | `itemName`, `unit`, `quantity` (Σ), `amount` (Σ `lineTotal`), `expenseCount`, `avgUnitPrice` = `round(amount / quantity)` |
| Urutan | `amount` menurun, lalu nama menaik |
| Cakupan | `itemizedAmount` = Σ semua `lineTotal` periode; UI menampilkan "Tercakup rincian: Rp X dari Rp Y" |
| Tempat | Server (`ReportsService.cashReport`), data sudah dimuat. Bukan di klien |
| Frontend | Bagian baru setelah "Pengeluaran per Kategori"; keadaan kosong: "Belum ada pembelian berincian pada periode ini." |
| Kompatibilitas | Field baru memakai `.default([])` / `.default(0)` di skema Zod agar tidak gagal bila frontend dan backend tidak tersebar bersamaan |

### E3 — Saran nama barang dan satuan

| Aspek | Aturan |
|---|---|
| Endpoint | `GET /expenses/suggestions` (admin) |
| Sumber | 500 rincian item terbaru dari pengeluaran **aktif** |
| Pengelompokan | Sama dengan E2 |
| Respons | `items`: `[{ itemName, unit, lastUnitPrice, uses }]` (maksimal 100, urut `uses` menurun lalu terbaru), dan `units`: satuan unik urut frekuensi |
| Frontend | `datalist` untuk nama barang dan satuan; satuan bawaan `pcs, kg, lembar, buah, pak, liter` digabung dengan saran dari server. Memilih nama yang dikenal dan satuan/harga masih kosong → isi otomatis `unit` dan `unitPrice` dari saran terakhir |
| Pemuatan | Sekali saat tab Pengeluaran dibuka dan sekali setelah pengeluaran tersimpan. **Bukan** per ketukan tombol. Kegagalan memuat saran tidak boleh memblokir form |

### E4 — Cari dan filter riwayat pengeluaran

Kontrak `GET /expenses`:

| Parameter | Aturan |
|---|---|
| `q` | Opsional, 1–100 karakter. Cocok (tanpa membedakan huruf, mengandung) dengan `description`, `vendorName`, atau `itemName` rincian |
| `categoryId` | Opsional |
| `status` | `semua` (bawaan), `aktif`, `void` |
| `startDate`, `endDate` | Opsional, `YYYY-MM-DD` (WIB), inklusif. Bila keduanya ada, akhir harus ≥ awal |
| `page` | ≥ 1, bawaan 1 |
| `pageSize` | 1–100, bawaan 20 |

Respons berubah dari array menjadi:

```json
{ "data": [ /* Expense */ ], "page": 1, "pageSize": 20, "total": 57, "hasMore": true }
```

Urutan: `expenseDate` menurun, `createdAt` menurun, `id` menurun (stabil). Pengganti batas 100 baris.

| Aspek | Aturan |
|---|---|
| Frontend | Bilah filter di atas riwayat: kolom cari, kategori, status, tanggal mulai dan akhir, tombol **Terapkan** dan **Reset**, tombol "Muat lebih banyak" (menambah halaman). Setelah simpan atau void: kembali ke halaman 1 dengan filter yang sama |
| Penerapan filter | **Dengan tombol Terapkan (atau Enter), bukan saat mengetik**, karena rate limit 10/menit (lihat bagian 9) |
| DB | Filter tanggal dan kategori sudah punya index. Pencarian teks tidak memakai index (data kecil, diterima) |
| Kompatibilitas | **Breaking:** bentuk respons berubah. Frontend dan backend harus diubah dan dirilis bersamaan (monorepo, satu rangkaian commit) |

### E5 — Void dengan dialog

| Aspek | Aturan |
|---|---|
| Komponen | `VoidReasonDialog` (baru), memakai `Dialog` yang sudah ada. Properti: `title`, `subtitle` (menyebut apa yang dibatalkan), `busy`, `error`, `onConfirm(reason)`, `onCancel` |
| Validasi klien | Alasan wajib (setelah dipangkas), maksimal 500 karakter, penghitung karakter. Server tetap penentu |
| Perilaku | Fokus awal ke kolom alasan; tombol Escape menutup; tombol konfirmasi memakai varian `destructive`; dialog tidak tertutup saat `busy` |
| Dipakai di | `cancelExpense` dan `cancelHandover` (menggantikan kedua `window.prompt`) |
| Komponen pendukung | Bila belum ada kolom teks banyak baris, buat `TextAreaField` di `shared/components/ui` mengikuti pola `TextField` |

## 4. Kontrak API: Sebelum dan Sesudah

| Endpoint | Sebelum | Sesudah |
|---|---|---|
| `POST /expenses` | Rincian hanya untuk kategori `barang` | Rincian untuk semua jenis; `amount` = Σ rincian bila ada rincian; batas nilai baru |
| `GET /expenses` | Array, maksimal 100 | `{ data, page, pageSize, total, hasMore }` dengan filter |
| `GET /expenses/suggestions` | Tidak ada | **Baru** |
| `GET /reports/cash` | `incomeByCollector` per pemilik catatan | Per penerima; tambah `purchasesByItem`, `itemizedAmount` |
| Lainnya | — | Tidak berubah |

## 5. Sequence Diagram

### E1 — Catat pengeluaran dengan rincian opsional

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Halaman Keuangan
    participant ES as ExpensesService
    participant DB as Database
    AD->>UI: pilih kategori
    alt kategori jenis barang
        UI-->>AD: bagian rincian tampil dan wajib
    else jenis lain
        UI-->>AD: tombol "Tambah rincian barang"
        opt admin membuka rincian
            AD->>UI: isi rincian
        end
    end
    alt ada rincian
        UI->>UI: jumlah = Σ (jumlah x harga satuan), kolom jumlah terkunci
    else tanpa rincian
        AD->>UI: isi jumlah manual
    end
    AD->>UI: simpan
    UI->>ES: POST /expenses
    ES->>DB: ambil kategori aktif
    alt kategori barang tanpa rincian
        ES-->>UI: 400 rincian wajib
    else ada rincian dan jumlah tidak sama dengan total
        ES-->>UI: 400 jumlah harus sama dengan total rincian
    else valid
        ES->>ES: normalisasi nama dan satuan
        ES->>DB: simpan pengeluaran dan rincian (nested create)
        ES-->>UI: pengeluaran tersimpan
        UI->>UI: muat ulang riwayat halaman 1 dan saran
    end
```

### E2 dan A1 — Laporan kas

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Tab Laporan Kas
    participant RS as ReportsService
    participant DB as Database
    AD->>UI: pilih rentang, tekan "Tampilkan Laporan"
    UI->>RS: GET /reports/cash
    RS->>DB: pembayaran aktif (tunai, atau non tunai terverifikasi) pada rentang WIB
    RS->>DB: pengeluaran aktif pada rentang beserta rincian
    RS->>RS: pemasukan per petugas menurut receivedBy (A1)
    RS->>RS: kelompokkan rincian per nama dan satuan ternormalisasi (E2)
    RS->>RS: itemizedAmount = Σ lineTotal
    RS-->>UI: laporan dengan purchasesByItem dan itemizedAmount
    UI-->>AD: ringkasan, per petugas, per kategori, pembelian per barang
```

### E3 — Saran nama dan satuan

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Form Pengeluaran
    participant ES as ExpensesService
    participant DB as Database
    AD->>UI: buka tab Pengeluaran
    UI->>ES: GET /expenses/suggestions
    ES->>DB: 500 rincian terbaru dari pengeluaran aktif
    ES->>ES: kelompokkan, hitung uses dan lastUnitPrice
    ES-->>UI: items dan units
    AD->>UI: ketik nama barang
    UI-->>AD: datalist saran
    opt memilih nama yang dikenal
        UI->>UI: isi satuan dan harga bila masih kosong
    end
    Note over UI,ES: saran dimuat ulang setelah pengeluaran tersimpan
```

### E4 — Cari dan filter riwayat

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as Riwayat Pengeluaran
    participant ES as ExpensesService
    participant DB as Database
    AD->>UI: isi filter, tekan "Terapkan"
    UI->>ES: GET /expenses?q&categoryId&status&startDate&endDate&page=1
    ES->>ES: validasi parameter (tanggal akhir tidak sebelum tanggal awal)
    ES->>DB: hitung total dan ambil halaman terurut
    ES-->>UI: data, page, pageSize, total, hasMore
    UI-->>AD: daftar halaman 1
    opt hasMore
        AD->>UI: "Muat lebih banyak"
        UI->>ES: GET /expenses (halaman berikutnya)
        ES-->>UI: halaman berikutnya
        UI-->>AD: daftar bertambah
    end
```

### E5 — Void dengan dialog

```mermaid
sequenceDiagram
    actor AD as Admin
    participant UI as VoidReasonDialog
    participant ES as ExpensesService
    participant DB as Database
    AD->>UI: tekan "Void" pada pengeluaran
    UI-->>AD: dialog dengan ringkasan pengeluaran
    AD->>UI: isi alasan, tekan konfirmasi
    alt alasan kosong
        UI-->>AD: pesan alasan wajib, dialog tetap terbuka
    else terisi
        UI->>ES: PATCH /expenses/id/void
        ES->>DB: cek belum dibatalkan, isi voidedAt, voidedBy, voidReason
        alt gagal
            ES-->>UI: error
            UI-->>AD: error di dalam dialog
        else sukses
            ES-->>UI: pengeluaran terbatalkan
            UI-->>AD: dialog tertutup, riwayat diperbarui
        end
    end
    Note over UI,ES: alur yang sama dipakai untuk void setoran (PATCH /cash-handovers/id/void)
```

## 6. Struktur File yang Diharapkan

`AdminFinancePage.tsx` (933 baris) dipecah **hanya pada tab Pengeluaran** dan bagian yang disentuh; tab Kategori dan Setoran Tunai tidak dipindahkan. Nama berkas usulan, agen boleh menyesuaikan dengan pola yang sudah ada:

| Berkas | Isi |
|---|---|
| `features/admin/finance/ExpenseTab.tsx` | Form dan riwayat tab Pengeluaran |
| `features/admin/finance/ExpenseItemsEditor.tsx` | Baris rincian barang, total otomatis, datalist |
| `features/admin/finance/ExpenseHistory.tsx` | Bilah filter, daftar, "Muat lebih banyak" |
| `features/admin/finance/useExpenseHistory.ts` | Pengambilan data riwayat dengan filter dan paginasi |
| `features/admin/finance/useExpenseSuggestions.ts` | Pengambilan saran |
| `features/admin/finance/PurchasesByItem.tsx` | Bagian laporan E2 |
| `features/admin/finance/expenseMath.ts` | Fungsi murni: total rincian, normalisasi teks (bisa dites) |
| `shared/components/ui/VoidReasonDialog.tsx`, `TextAreaField.tsx` | E5 |
| `features/admin/financeApi.ts` | Skema Zod dan fungsi API yang diperbarui |

Backend: `expenses.service.ts`, `expenses.controller.ts`, `dto/create-expense.dto.ts`, `dto/list-expenses.dto.ts` (baru), `reports.service.ts`, serta spec baru untuk keduanya.

## 7. Tes Wajib

**Backend**
- Pembuatan: rincian pada kategori operasional diterima; jumlah ≠ total rincian ditolak untuk semua jenis; kategori `barang` tanpa rincian ditolak; nilai di atas batas ditolak; normalisasi spasi.
- Daftar: filter `q` (deskripsi, vendor, nama barang), kategori, status, rentang tanggal, paginasi, `total` dan `hasMore`, tanggal akhir sebelum awal ditolak.
- Saran: pengelompokan tanpa membedakan huruf, pengecualian pengeluaran void, `lastUnitPrice`.
- Laporan: atribusi menurut `receivedBy` (A1); agregasi `purchasesByItem`, pengecualian void, `itemizedAmount`, `avgUnitPrice`.

**Frontend**
- `expenseMath`: total rincian dan normalisasi.
- `ExpenseItemsEditor`: jumlah terkunci saat ada rincian, wajib untuk `barang`.
- `VoidReasonDialog`: tolak alasan kosong, kirim alasan yang sudah dipangkas, tidak tertutup saat `busy`.

Catatan baseline: satu unit test backend lama (`pickups.controller.spec.ts`) gagal sebelum pekerjaan ini; jangan diperbaiki di sini dan jangan dianggap sebagai regresi.

## 8. Urutan Pengerjaan dan Commit (commit dilakukan manual oleh pemilik)

1. **A1** — backend + tes → `fix(reports): pemasukan per petugas menurut penerima uang`
2. **E1 backend** — aturan, DTO, tes → `feat(expenses): rincian item opsional di semua kategori`
3. **E4 backend** — daftar terfilter dan terpaginasi, tes → `feat(expenses): cari, filter, dan paginasi riwayat`
4. **E3 backend** — saran, tes → `feat(expenses): saran nama barang dan satuan`
5. **E2 backend** — agregasi, tes → `feat(reports): pembelian per barang pada laporan kas`
6. **Frontend: pecah tab Pengeluaran + E1 UI + E5 dialog** → `refactor(finance): pecah tab pengeluaran, rincian opsional, dan dialog void`
7. **Frontend: E4 filter + E3 saran + E2 laporan** → `feat(finance): filter riwayat, saran barang, dan pembelian per barang`
8. **README** — perbaiki status (lihat bagian 10) → `docs(readme): koreksi status fitur keuangan`

Langkah 2 sampai 5 mengubah kontrak, jadi frontend langkah 6 dan 7 harus mengikuti. Seluruh rangkaian dirilis bersamaan.

## 9. Risiko dan Hal yang Wajib Diverifikasi Agen

| # | Hal | Mengapa |
|---|---|---|
| 1 | **Rate limit 10/menit** | Sepengetahuan saya penghitung throttler bersifat per handler per IP, tetapi agen wajib memverifikasi di versi `@nestjs/throttler` yang terpasang. Halaman memuat 6 permintaan sekaligus saat dibuka. Filter dengan tombol Terapkan menghindari galat 429. Bila perlu, pertimbangkan batas lebih longgar khusus rute baca admin (jangan diubah tanpa persetujuan) |
| 2 | Perubahan respons `GET /expenses` | Mengubah array menjadi objek; semua pemakai `fetchExpenses` harus ditelusuri dan diperbarui |
| 3 | Normalisasi dan pengelompokan | Dilakukan di backend dengan fungsi yang sama untuk E2 dan E3 supaya hasilnya konsisten |
| 4 | Pencarian teks | `contains` tanpa membedakan huruf pada kolom teks; di PostgreSQL pakai `mode: 'insensitive'` pada Prisma |
| 5 | Prisma versi 5.14 | Pastikan sintaks filter relasi (`items: { some: ... }`) berlaku di versi terpasang |
| 6 | Bentuk respons Prisma | Bila respons `items` memuat field yang belum ada di skema Zod frontend, `schema.parse` bisa gagal |

## 10. Pertanyaan Terbuka dan Koreksi Dokumentasi

1. **A2 (belum diputuskan):** pembayaran dari rumah yang sudah dihapus lunak. Saldo tunai mengecualikannya, laporan kas tidak, sehingga totalnya bisa tidak cocok. Usulan saya: **dihitung di keduanya**, karena uang yang diterima tetap uang. Tidak dikerjakan sebelum diputuskan.
2. **Tafsiran E1:** kategori `barang` tetap wajib berincian (R2). Bila ingin dilonggarkan juga, beri tahu.
3. **Koreksi README:** README menyatakan unggah foto nota (F19) sudah selesai, padahal tabel `ExpenseReceipt` ada tetapi **endpoint dan UI unggah belum ada**. README perlu dikoreksi (langkah 8). Dokumen lain tidak diubah.
4. **E6 foto nota:** butuh keputusan tempat penyimpanan file (server dengan volume persisten atau penyimpanan cloud), batas ukuran, dan tipe berkas.
