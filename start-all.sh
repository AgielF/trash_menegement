#!/bin/bash

# Pastikan skrip berjalan dari folder tempat skrip ini berada (root project)
cd "$(dirname "$0")"

# --- MENDAPATKAN IP LOKAL SECARA DINAMIS ---
# Cara 1: Mendapatkan IP dari rute jaringan utama (paling akurat)
IP_ADDR=$(ip route get 1.1.1.1 2>/dev/null | awk '{print $7; exit}')

# Cara 2 (Fallback): Jika laptop tidak terhubung internet, ambil IP pertama dari hostname
if [ -z "$IP_ADDR" ]; then
    IP_ADDR=$(hostname -I | awk '{print $1}')
fi
# -------------------------------------------

echo "Memulai Database (Docker)..."
# Menggunakan --wait agar skrip menunggu sampai DB benar-benar siap (Healthy)
docker compose up -d --wait

echo "Memulai Backend..."
# Menggunakan subshell ( ) agar tidak mengubah direktori utama
(cd backend && npm run start:dev > ../backend.log 2>&1) &

echo "Memulai Frontend (dengan akses jaringan lokal)..."
# Tambahkan -- --host agar Vite mendengarkan IP 0.0.0.0 (bisa diakses HP)
(cd frontend && npm run dev -- --host > ../frontend.log 2>&1) &

echo ""
echo "Semua service berjalan di background!"
echo "Frontend Laptop : http://localhost:5173"
echo "Frontend HP     : http://${IP_ADDR}:5173  <--- Buka ini di HP"
echo "Backend         : http://${IP_ADDR}:3000"
echo ""
echo "Catatan: Lihat backend.log dan frontend.log jika ada error."