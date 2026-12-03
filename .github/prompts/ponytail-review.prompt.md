---
name: Ponytail Review
description: "Review perubahan Bersihku secara read-only untuk menemukan bug, regresi, risiko keamanan, dan kekurangan verifikasi."
argument-hint: "Opsional: tentukan perubahan, commit, atau area yang ingin ditinjau"
agent: ask
---

Lakukan **review read-only** atas perubahan Bersihku yang tersedia (diff/staged diff, atau area yang diminta: ${input:scope:Perubahan atau area untuk ditinjau}). Patuhi `.github/copilot-instructions.md` dan instruksi spesifik area.

Jangan mengedit file, memperbaiki temuan, menjalankan `git add`/`git commit`, atau mengubah keadaan repository. Jangan menganggap diff staged sebagai seluruh perubahan; periksa status dan konteks terkait bila tersedia, tanpa memodifikasinya.

## Fokus review

- Temukan bug konkret, regresi, ketidakcocokan kontrak API/schema, masalah transaksi atau idempotensi, dan perubahan yang melanggar aturan bisnis.
- Periksa batas otorisasi server, validasi input, paparan rahasia/data pribadi, serta risiko offline/outbox dan konflik sinkronisasi.
- Nilai tes: perilaku baru/regresi tercakup, skenario tepi relevan, dan tidak ada tes yang dilemahkan untuk meluluskan perubahan.
- Periksa dampak pada frontend/backend, migrasi kompatibel, aksesibilitas, serta cakupan dokumentasi bila relevan.
- Laporkan hanya temuan yang bisa ditautkan pada bukti di kode/diff. Bedakan temuan pasti dari pertanyaan atau risiko yang belum terverifikasi.

## Format keluaran

Urutkan temuan dari paling serius. Untuk tiap temuan sertakan **severity**, lokasi file/baris, skenario pemicu, dampak, dan alasan teknis. Jika tidak ada temuan, nyatakan itu dengan jelas dan sebutkan area yang tidak dapat diverifikasi. Akhiri dengan tes/perintah yang sudah dijalankan beserta hasilnya; bila tidak menjalankan tes, katakan demikian.

Gunakan format Conventional Commits `<type>: <subject>` hanya jika diminta memberi saran subject commit. Jangan membuat commit.
