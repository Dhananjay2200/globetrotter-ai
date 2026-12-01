#!/usr/bin/env bash
set -euo pipefail

# World Tourist (worldtourism.in) - Fast VPS Deployment Script
# Usage: bash deploy.sh [service-name]
# Supports PM2 (wt-api / wt-worker or custom name) AND systemd services.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE_NAME="${1:-${VPS_SERVICE_NAME:-}}"
PORT="${PORT:-8000}"

if [ -f "$ROOT_DIR/.env" ]; then
  ENV_PORT="$(grep -E '^PORT=' "$ROOT_DIR/.env" | tail -n 1 | cut -d '=' -f 2 | tr -d '\r"' || true)"
  if [ -n "$ENV_PORT" ]; then
    PORT="$ENV_PORT"
  fi
fi

REQ_HASH="$(sha256sum "$ROOT_DIR/requirements.txt" | awk '{print $1}')"
REQ_STAMP="$ROOT_DIR/.deploy_req.sha256"
if [ -x "$ROOT_DIR/venv/bin/pip" ]; then
  PIP_BIN="$ROOT_DIR/venv/bin/pip"
elif [ -x "$ROOT_DIR/.venv/bin/pip" ]; then
  PIP_BIN="$ROOT_DIR/.venv/bin/pip"
elif [ -x "$ROOT_DIR/../venv/bin/pip" ]; then
  PIP_BIN="$ROOT_DIR/../venv/bin/pip"
else
  PIP_BIN="python3 -m pip"
fi

if [ ! -f "$REQ_STAMP" ] || [ "$(cat "$REQ_STAMP")" != "$REQ_HASH" ]; then
  echo "[*] requirements.txt changed — installing Python dependencies..."
  $PIP_BIN install -r "$ROOT_DIR/requirements.txt"
  echo "$REQ_HASH" > "$REQ_STAMP"
else
  echo "[*] Python dependencies unchanged — skipping pip install."
fi

echo "[*] Building React frontend bundle..."
cd "$ROOT_DIR/frontend"
LOCK_FILE="package.json"
if [ -f package-lock.json ]; then
  LOCK_FILE="package-lock.json"
fi
NPM_HASH="$(sha256sum "$LOCK_FILE" | awk '{print $1}')"
NPM_STAMP=".deploy_npm.sha256"

if [ ! -d node_modules ] || [ ! -f "$NPM_STAMP" ] || [ "$(cat "$NPM_STAMP")" != "$NPM_HASH" ]; then
  if [ -f package-lock.json ]; then
    npm ci
  else
    npm install
  fi
  echo "$NPM_HASH" > "$NPM_STAMP"
else
  echo "[*] Frontend dependencies unchanged — skipping npm ci."
fi

npm run build
cd "$ROOT_DIR"

restarted=false

# Prefer systemd if an explicit unit exists and is configured
if [ -n "$SERVICE_NAME" ] && command -v systemctl >/dev/null 2>&1; then
  if systemctl list-unit-files --type=service | grep -q "^${SERVICE_NAME}.service"; then
    echo "[*] Restarting systemd service: ${SERVICE_NAME}..."
    if [ "$(id -u)" -eq 0 ]; then
      systemctl restart "$SERVICE_NAME"
    else
      sudo -n systemctl restart "$SERVICE_NAME"
    fi
    restarted=true
  fi
fi

# Support PM2 process manager (e.g., wt-api & wt-worker)
if [ "$restarted" = false ] && command -v pm2 >/dev/null 2>&1; then
  if [ -n "$SERVICE_NAME" ] && pm2 describe "$SERVICE_NAME" >/dev/null 2>&1; then
    echo "[*] Restarting PM2 process: $SERVICE_NAME..."
    pm2 restart "$SERVICE_NAME" --update-env
    restarted=true
  elif pm2 describe wt-api >/dev/null 2>&1 || pm2 describe wt-worker >/dev/null 2>&1; then
    echo "[*] Restarting PM2 World Tourism processes..."
    pm2 restart all --update-env
    restarted=true
  fi
fi

# Fallback to common systemd unit names
if [ "$restarted" = false ] && command -v systemctl >/dev/null 2>&1; then
  for fallback_svc in worldtourism globetrotter-ai; do
    if systemctl list-unit-files --type=service | grep -q "^${fallback_svc}.service"; then
      echo "[*] Restarting fallback systemd service: ${fallback_svc}..."
      if [ "$(id -u)" -eq 0 ]; then
        systemctl restart "$fallback_svc"
      else
        sudo -n systemctl restart "$fallback_svc"
      fi
      restarted=true
      break
    fi
  done
fi

if [ "$restarted" = false ]; then
  echo "[-] No matching systemd unit or PM2 process found to restart."
  exit 1
fi

if command -v nginx >/dev/null 2>&1; then
  if [ "$(id -u)" -eq 0 ]; then
    nginx -t >/dev/null 2>&1 && systemctl reload nginx || true
  else
    sudo -n nginx -t >/dev/null 2>&1 && sudo -n systemctl reload nginx || true
  fi
fi

echo "[*] Waiting for backend health check on http://127.0.0.1:${PORT}/api/v1/health/live..."
for i in $(seq 1 25); do
  if curl -fsS "http://127.0.0.1:${PORT}/api/v1/health/live" >/dev/null 2>&1; then
    STATUS_CODE="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${PORT}/")"
    echo "[+] Deployment healthy! GET / returned HTTP $STATUS_CODE"
    exit 0
  fi
  sleep 1
done

echo "[-] Backend did not pass health check on port ${PORT}."
exit 1
