#!/data/data/com.termux/files/usr/bin/bash
set -e
cd "$(dirname "$0")"

echo "=== CHEATYBOT | TERMUX ==="

if ! command -v node >/dev/null 2>&1; then
  pkg update -y
  pkg install nodejs-lts -y
fi

if ! command -v git >/dev/null 2>&1; then
  pkg install git -y
fi

if [ ! -d node_modules ]; then
  echo "[INFO] Instaluję zależności..."
  npm install
fi

echo "[INFO] Startuję bota..."
npm start
