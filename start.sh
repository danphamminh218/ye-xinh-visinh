#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"
PORT="${PORT:-8765}"
echo "Khởi động YÊ XINH tại http://127.0.0.1:${PORT} ..."
python3 server.py
