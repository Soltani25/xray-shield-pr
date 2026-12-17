#!/usr/bin/env bash
set -euo pipefail
XRAY_BIN="${XRAY_BIN:-$(command -v xray || true)}"
CONFIG="${XRAY_CONFIG:-/usr/local/etc/xray/config.json}"
PORT="${XRAY_PORT:-8443}"
SNI="${XRAY_REALITY_SNI:-www.cloudflare.com}"
DEST="${XRAY_REALITY_DEST:-www.cloudflare.com:443}"
[[ -n "$XRAY_BIN" && -x "$XRAY_BIN" ]] || { echo "ERROR: Xray binary not found"; exit 1; }
[[ -f "$CONFIG" ]] || { echo "ERROR: config not found: $CONFIG"; exit 1; }
command -v jq >/dev/null && command -v openssl >/dev/null || { echo "ERROR: jq and openssl are required"; exit 1; }
if ss -lnt | awk '{print $4}' | grep -Eq "[:.]$PORT$"; then echo "ERROR: TCP port $PORT is already occupied"; exit 1; fi
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
KEYS="$("$XRAY_BIN" x25519 2>&1)"
PRIV="$(printf '%s\n' "$KEYS" | sed -nE 's/^PrivateKey:[[:space:]]*([^[:space:]]+).*$/\1/p' | head -n1)"
PUB="$(printf '%s\n' "$KEYS" | sed -nE 's/^(Password|PublicKey):[[:space:]]*([^[:space:]]+).*$/\2/p' | head -n1)"
[[ -n "$PRIV" && -n "$PUB" ]] || { echo "ERROR: xray x25519 output could not be parsed"; exit 1; }
UUID="$("$XRAY_BIN" uuid)"; SID="$(openssl rand -hex 8)"
jq -e '.inbounds and (.inbounds|type=="array")' "$CONFIG" >/dev/null
jq --arg tag "xray-shield-$PORT" --argjson port "$PORT" --arg priv "$PRIV" --arg sni "$SNI" --arg dest "$DEST" --arg sid "$SID" --arg uuid "$UUID" '.inbounds += [{"tag":$tag,"listen":"0.0.0.0","port":$port,"protocol":"vless","settings":{"clients":[{"id":$uuid,"flow":"xtls-rprx-vision"}],"decryption":"none"},"streamSettings":{"network":"raw","security":"reality","realitySettings":{"show":false,"dest":$dest,"xver":0,"serverNames":[$sni],"privateKey":$priv,"shortIds":[$sid]}}}]' "$CONFIG" > "$TMP/config.json"
"$XRAY_BIN" run -test -config "$TMP/config.json"
BACKUP="$CONFIG.backup.$(date -u +%Y%m%dT%H%M%SZ)"
cp "$CONFIG" "$BACKUP"
install -m 600 "$TMP/config.json" "$CONFIG"
if ! systemctl restart xray || ! systemctl is-active --quiet xray; then
  echo "ERROR: Xray failed after update; restoring previous config"
  install -m 600 "$BACKUP" "$CONFIG"
  systemctl restart xray || true
  exit 1
fi
IP="$(curl -4fsS --max-time 8 https://api.ipify.org || hostname -I | awk '{print $1}')"
LINK="vless://$UUID@$IP:$PORT?encryption=none&flow=xtls-rprx-vision&security=reality&sni=$SNI&fp=chrome&pbk=$PUB&sid=$SID&type=tcp#xray-shield"
echo "DEPLOY_OK"
echo "Server: $IP"
echo "Port: $PORT"
echo "$LINK"
