#!/usr/bin/env bash
set -euo pipefail

RAW="https://raw.githubusercontent.com/AustraliaCash/australiacash.github.io/website-redesign/stats-api"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

if ! id oem >/dev/null 2>&1; then
  echo "Expected service account 'oem' was not found. Stop here and adjust the service unit for this VPS."
  exit 1
fi
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20 or newer is required."
  exit 1
fi
NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
if [ "$NODE_MAJOR" -lt 18 ]; then
  echo "Node.js 18+ required; found $(node --version). Upgrade Node before installing."
  exit 1
fi

curl -fsSL "$RAW/server.mjs" -o "$TMP/server.mjs"
curl -fsSL "$RAW/aus-stats-api.service" -o "$TMP/aus-stats-api.service"
sudo install -d -o oem -g users /opt/aus-stats-api
sudo install -o oem -g users -m 0644 "$TMP/server.mjs" /opt/aus-stats-api/server.mjs
sudo install -o root -g root -m 0644 "$TMP/aus-stats-api.service" /etc/systemd/system/aus-stats-api.service

if [ ! -f /etc/aus-stats-api.env ]; then
  read -r -p "AustraliaCash Core RPC username (from aus.conf): " RPC_USER </dev/tty
  read -r -s -p "AustraliaCash Core RPC password: " RPC_PASSWORD </dev/tty
  echo
  if [ -z "$RPC_USER" ] || [ -z "$RPC_PASSWORD" ]; then
    echo "RPC username and password are required."
    exit 1
  fi
  sudo install -o root -g root -m 0600 /dev/null /etc/aus-stats-api.env
  printf '%s\n' \
    'API_HOST=127.0.0.1' \
    'API_PORT=8788' \
    'AUS_RPC_URL=http://127.0.0.1:4466/' \
    "AUS_RPC_USER=$RPC_USER" \
    "AUS_RPC_PASSWORD=$RPC_PASSWORD" \
    'ALLOWED_ORIGIN=https://australiacash.github.io' \
    'CACHE_MS=30000' \
    'SUPPLY_CACHE_MS=600000' | sudo tee /etc/aus-stats-api.env >/dev/null
  unset RPC_PASSWORD
fi
sudo chmod 600 /etc/aus-stats-api.env
sudo systemctl daemon-reload
sudo systemctl enable --now aus-stats-api
sudo systemctl --no-pager --full status aus-stats-api
echo
echo "Local API test:"
curl -fsS http://127.0.0.1:8788/api/stats || {
  echo "The service is installed but its local API test failed. Check: sudo journalctl -u aus-stats-api -n 80 --no-pager"
  exit 1
}
echo
echo "Service installed. Next add the documented /api/stats Nginx location, then run nginx -t and reload Nginx."
