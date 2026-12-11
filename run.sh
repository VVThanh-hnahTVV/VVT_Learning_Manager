
#!/usr/bin/env bash

# CourseHub Launcher
set -Eeuo pipefail

cd "$(dirname "$0")"

HOST="${HOST:-127.0.0.1}"
PORT="${PORT:-8777}"
URL="http://${HOST}:${PORT}/"

echo "================================"
echo "       CourseHub Launcher"
echo "================================"

# 1. Kiểm tra port
if ss -ltnH "sport = :${PORT}" | grep -q .; then
    echo "[INFO] Port ${PORT} đã được sử dụng."
    echo "[INFO] Bỏ qua khởi động server."
else
    echo "[INFO] Đang khởi động CourseHub..."

    # Chạy server background
    nohup uv run uvicorn app.main:app \
        --host "$HOST" \
        --port "$PORT" \
        > /tmp/coursehub.log 2>&1 &

    SERVER_PID=$!
    echo "$SERVER_PID" > /tmp/coursehub.pid
fi

# 2. Chờ server sẵn sàng
echo "[INFO] Đang kiểm tra server..."

READY=false

for i in {1..30}; do
    if curl -fsS "$URL" >/dev/null 2>&1; then
        READY=true
        break
    fi
    sleep 1
done

# 3. Kiểm tra kết quả
if [ "$READY" = false ]; then
    echo "[ERROR] CourseHub không phản hồi sau 30 giây."
    echo "[ERROR] Kiểm tra log: /tmp/coursehub.log"
    exit 1
fi

echo "[SUCCESS] CourseHub đang hoạt động!"

# 4. Mở Chrome
if command -v google-chrome >/dev/null 2>&1; then
    google-chrome --new-window "$URL" >/dev/null 2>&1 &
elif command -v google-chrome-stable >/dev/null 2>&1; then
    google-chrome-stable --new-window "$URL" >/dev/null 2>&1 &
else
    echo "[WARNING] Không tìm thấy Google Chrome."
    xdg-open "$URL" >/dev/null 2>&1 &
fi

echo "[SUCCESS] Đã mở CourseHub trên trình duyệt."

