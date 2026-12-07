#!/usr/bin/env bash
set -euo pipefail

# Pastikan skrip berjalan dari folder tempat skrip ini berada (root project)
cd "$(dirname "$0")"

DB_CHOICE_RAW="${1:-}"

select_database_mode() {
    while true; do
        if [[ -z "$DB_CHOICE_RAW" ]]; then
            echo ""
            echo "Pilih database yang ingin dijalankan:"
            echo "  [1] DB Asli (bersihku_db - port 5434)"
            echo "  [2] DB Test (bersihku_test_db - port 5435)"
            read -r -p "Masukkan pilihan [1/2]: " input_choice
        else
            input_choice="$DB_CHOICE_RAW"
            DB_CHOICE_RAW=""
        fi

        case "${input_choice,,}" in
            1|real|asli|prod|db_asli)
                DB_MODE="real"
                COMPOSE_FILE="docker-compose.yml"
                DB_NAME="bersihku_db"
                DB_PORT="5434"
                DB_URL="postgresql://postgres:postgres@localhost:5434/bersihku_db?schema=public"
                break
                ;;
            2|test|e2e|db_test)
                DB_MODE="test"
                COMPOSE_FILE="docker-compose.test.yml"
                DB_NAME="bersihku_test_db"
                DB_PORT="5435"
                DB_URL="postgresql://postgres:postgres@localhost:5435/bersihku_test_db?schema=public"
                break
                ;;
            *)
                echo "Pilihan tidak valid. Masukkan 1 (DB Asli) atau 2 (DB Test)."
                ;;
        esac
    done
}

select_database_mode

# --- MENDAPATKAN IP LOKAL SECARA DINAMIS ---
IP_ADDR=$(ip route get 1.1.1.1 2>/dev/null | awk '{print $7; exit}')
if [ -z "$IP_ADDR" ]; then
    IP_ADDR=$(hostname -I | awk '{print $1}')
fi
# -------------------------------------------

echo ""
echo "Mode terpilih : ${DB_MODE} (${DB_NAME}, port ${DB_PORT})"
echo "Memulai Database (Docker)..."
docker compose -f "$COMPOSE_FILE" up -d --wait

# Bersihkan proses lama yang masih memakai port aplikasi sebelum memulai Node.js.
fuser -k 3000/tcp 2>/dev/null || true
fuser -k 5173/tcp 2>/dev/null || true

echo "Memulai Backend..."
(
    cd backend
    unset VITE_API_URL
    if [[ "$DB_MODE" == "test" ]]; then
        export DATABASE_URL="$DB_URL"
        export NODE_ENV="test"
    else
        unset DATABASE_URL NODE_ENV
    fi
    npm run start:dev > ../backend.log 2>&1
) &

echo "Memulai Frontend (dengan akses jaringan lokal)..."
(
    cd frontend
    unset VITE_API_URL
    npm run dev -- --host > ../frontend.log 2>&1
) &

echo "Menunggu Backend siap..."
backend_ready=false
for ((attempt = 1; attempt <= 30; attempt++)); do
    if curl --silent --fail --max-time 1 http://127.0.0.1:3000/ >/dev/null; then
        backend_ready=true
        break
    fi
    sleep 1
done

if [[ "$backend_ready" != true ]]; then
    echo "Backend belum siap setelah 30 detik. Periksa backend.log."
    tail -n 40 backend.log
    exit 1
fi

echo ""
echo "Semua service berjalan di background!"
echo "Database Mode   : ${DB_MODE} (${DB_NAME} @ localhost:${DB_PORT})"
echo "Frontend Laptop : http://localhost:5173"
echo "Frontend HP     : http://${IP_ADDR}:5173  <--- Buka ini di HP"
echo "Backend         : http://${IP_ADDR}:3000"
echo ""
echo "Catatan: Lihat backend.log dan frontend.log jika ada error."