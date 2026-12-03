# Petunjuk GitHub Copilot — Bersihku

## Cara kerja wajib

- Kerjakan dalam tahap yang terpisah: **analisis/recon → rencana → implementasi → verifikasi → laporan**. Jangan langsung mengubah kode berdasarkan asumsi atau menambal gejala tanpa memahami alur dan kontraknya.
- Untuk perubahan fitur, bug lintas modul, skema, API, atau keputusan arsitektur: tahap awal bersifat baca-saja. Periksa implementasi terkait, tes, konfigurasi, dan dokumentasi; lalu sampaikan rencana yang menyebut file/area, pendekatan, risiko, dependensi, dan pertanyaan. **Berhenti dan minta persetujuan sebelum implementasi.** Lanjutkan hanya setelah pengguna menyetujui. Perubahan kecil yang secara eksplisit diminta langsung boleh dikerjakan setelah recon yang proporsional, tetapi tetap jangan melewati verifikasi.
- Implementasikan satu irisan logis kecil pada satu waktu. Ikuti pola yang sudah ada; jangan memperluas cakupan, merombak modul terkait, atau menambah dependensi tanpa alasan dan persetujuan.
- Jangan menjalankan `git add` atau `git commit` sebelum pengguna mengonfirmasi secara eksplisit. Jangan mengubah riwayat Git atau melakukan force push.
- Akhiri pekerjaan dengan ringkasan perubahan, perintah dan hasil verifikasi yang benar-benar dijalankan, serta asumsi, keterbatasan, dan keputusan yang masih diperlukan. Jangan mengklaim tes lulus tanpa bukti.

## Konteks dan arsitektur

- Bersihku adalah aplikasi operasional pemungutan sampah dan iuran dengan frontend React 19 + TypeScript + Vite, PWA/local-first berbasis Dexie/IndexedDB, Zustand dan Axios; backend NestJS + TypeScript + Prisma + PostgreSQL.
- Frontend diorganisasi per fitur (`frontend/src/features`) dan lapisan bersama (`frontend/src/shared`). Backend adalah modular monolith dengan domain di `backend/src/modules`. Pertahankan batas dan pola yang sudah ada; baca kode sebelum menambah abstraksi.
- README root, `architecture.md`, `erd-final.md`, dokumen planning, serta `frontend/AGENTS.md` dan `frontend/agentic-frontend-playbook.md` adalah rujukan. Terapkan aturan frontend yang lebih spesifik saat menyentuh frontend.
- Jangan menebak endpoint, field, skema respons, aturan bisnis, atau desain. Verifikasi pada controller/DTO/schema dan kontrak nyata yang relevan. Bila bukti tidak cukup atau sumber bertentangan, laporkan dan minta keputusan.

## Integritas domain, keamanan, dan kualitas

- Perlakukan pembayaran sebagai append-only: koreksi melalui void/audit, bukan edit atau hapus; validasi sisa tagihan di UI dan server. Pertahankan idempotensi dan integritas transaksi.
- Pertahankan alur offline-first: Dexie sebagai sumber data lokal, outbox untuk perubahan tertunda, sinkronisasi yang aman dari duplikasi dan tidak menimpa perubahan lokal tertunda. Jangan mengubah versi skema Dexie lama; gunakan migrasi versi baru.
- Semua tanggal bisnis menggunakan WIB (`Asia/Jakarta`) melalui util terpusat, bukan waktu lokal perangkat secara langsung.
- Otorisasi harus ditegakkan server; pemeriksaan UI hanya untuk UX. Jangan bocorkan token, rahasia, password, atau data pribadi di log, frontend, atau artefak tes.
- Ikuti TypeScript strict dan validasi input pada batas sistem. Hindari `any`, pengabaian tipe, duplikasi logika bisnis, serta perubahan test/config untuk sekadar membuat pemeriksaan lulus. Tambahkan atau perbarui tes regresi untuk perilaku yang berubah.
- UI tetap mobile-first, aksesibel, dan memiliki status loading/kosong/error/offline yang sesuai untuk layar data.

## Verifikasi

Jalankan dari direktori package yang sesuai; workspace ini tidak memiliki satu `package.json` root:

- Frontend: `cd frontend && npm run verify` (typecheck, ESLint, Prettier, Vitest, dan build).
- Backend: `cd backend && npx tsc --noEmit`, `nest build`, dan `npm run verify` sesuai cakupan perubahan. `npm run verify` menjalankan lint, pemeriksaan format, Jest, dan build.
- Verifikasi hanya area yang relevan untuk perubahan kecil; untuk perubahan lintas frontend/backend, jalankan verifikasi keduanya bila lingkungan memungkinkan. Jika suatu perintah gagal karena lingkungan, dependency, atau layanan eksternal, laporkan kegagalan tersebut apa adanya dan jangan menyamarkannya.

## Git dan pesan perubahan

- Gunakan format Conventional Commits `<type>: <subject>` (contoh: `fix: cegah pembayaran melebihi sisa tagihan`).
- Tidak perlu membuat commit kecuali diminta dan dikonfirmasi secara eksplisit. Jangan pernah staging atau commit tanpa konfirmasi pengguna.
- Jangan sertakan `.env`, rahasia, `dist`, `coverage`, atau data pribadi dalam perubahan.
