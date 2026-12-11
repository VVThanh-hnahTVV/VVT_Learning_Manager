#!/usr/bin/env bash
# Khởi động CourseHub. Lần đầu uv sẽ tự tạo môi trường và cài thư viện.
set -e
cd "$(dirname "$0")"

HOST="${HOST:-127.0.0.1}"
PORT="${PORT:-8777}"

echo "CourseHub đang chạy tại: http://${HOST}:${PORT}"
exec uv run uvicorn app.main:app --host "$HOST" --port "$PORT"
