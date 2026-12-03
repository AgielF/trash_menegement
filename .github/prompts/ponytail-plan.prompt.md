---
name: Ponytail Plan
description: "Analisis dan susun rencana kerja Bersihku sebelum implementasi; gunakan untuk fitur, bug, refactor, API, atau perubahan skema."
argument-hint: "Jelaskan tujuan/perubahan yang ingin direncanakan"
agent: plan
---

Buat **analisis dan rencana saja** untuk permintaan berikut: ${input:task:Uraikan tugas yang akan direncanakan}.

Patuhi `.github/copilot-instructions.md` dan instruksi spesifik area yang disentuh. Jangan mengedit atau membuat file, memasang dependensi, menjalankan migrasi, atau melakukan perubahan Git pada tahap ini.

## Langkah

1. Baca konteks yang relevan: implementasi saat ini, tes, konfigurasi, dan dokumentasi. Untuk kontrak backend, periksa controller, DTO/validasi, Prisma schema, serta pemanggil frontend yang terkait; jangan mengarang endpoint, field, atau respons.
2. Nyatakan pemahaman masalah dan perilaku yang diharapkan. Bedakan fakta terverifikasi, asumsi, dan hal yang belum diketahui.
3. Susun rencana implementasi berurutan yang menyebut area/file yang kemungkinan diubah, tes yang perlu ditambah, dependensi (atau nyatakan tidak ada), risiko keamanan/data/offline, serta dampak migrasi/API bila ada.
4. Tentukan verifikasi yang sesuai: frontend `npm run verify`; backend `npx tsc --noEmit`, `nest build`, dan `npm run verify` dari `backend`; untuk perubahan lintas area, sertakan keduanya. Jangan mengklaim hasil perintah yang belum dijalankan.
5. Catat pertanyaan dan keputusan yang membutuhkan pengguna.

## Format keluaran

- **Pemahaman tugas**
- **Temuan/recon** (fakta, sumber, asumsi, ketidakpastian)
- **Rencana perubahan** (urutan dan file/area)
- **Tes dan verifikasi**
- **Risiko dan keputusan yang dibutuhkan**

Berhenti setelah menyajikan rencana. Minta persetujuan eksplisit sebelum implementasi; jangan lanjut mengubah kode dalam pemanggilan prompt ini.
