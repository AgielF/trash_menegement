# Architecture Final v1.0 — Aplikasi Pemungutan Sampah (Kontz / Bersihku)

> 📖 **DOKUMEN KANONIK** — File ini adalah sumber kebenaran tunggal untuk Arsitektur Sistem (diagram makro, modul backend, folder frontend, alur auth). Link ke file ini dari dokumen lain menggunakan path relatif. Sequence diagram kini kanonik di [sequence-diagrams.md](./sequence-diagrams.md); class diagram kode di [class-diagram.md](./class-diagram.md).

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

**Foto:** hanya JPEG hasil re-encode `sharp` (q80) yang disimpan via `StorageService`; di DB hanya `photoKey`. Perincian alurnya ada di [sequence-diagrams.md](./sequence-diagrams.md) §4–5.

---

## 2. Alur Utama & Sequence Diagram

> 📖 Sequence diagram lengkap: [sequence-diagrams.md](./sequence-diagrams.md) — Login + CSRF, Pickup Offline + Foto, Sinkronisasi Outbox, Validasi Admin, Upload Foto (Sharp), Pembayaran Kasbon.
