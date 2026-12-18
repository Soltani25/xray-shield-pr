# XRay Shield: static website and isolated VLESS tunnel

This repository deploys two separate Cloudflare Workers so a TCP-socket runtime issue cannot take down the static website.

## Services

- **Website:** `https://xray-shield-pr.danisadryiran.workers.dev` — static Vite/React assets only. It does not execute custom Worker code.
- **Tunnel:** `https://xray-shield-tunnel.danisadryiran.workers.dev` — dedicated Worker that handles VLESS over WebSocket and TCP egress.

The split is intentional: the frontend is delivered by Cloudflare's static asset network, while the tunnel Worker is isolated and can be monitored independently.

## Deploy

The GitHub Actions workflow `.github/workflows/cloudflare-deploy.yml` builds the frontend and deploys both configurations:

- `wrangler.jsonc` — static website, no Worker entrypoint.
- `wrangler.tunnel.jsonc` — tunnel Worker entrypoint at `worker/tunnel.js`.

Required GitHub Actions secrets for deployment:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

## Configure VLESS secrets

The tunnel will return 404 until both secrets are configured. Add these as repository Actions secrets (Settings → Secrets and variables → Actions):

- `VLESS_UUID`: a private RFC 4122 UUID (UUID v4 recommended).
- `VLESS_WS_PATH`: a long random path beginning with `/tunnel/`, at least 24 characters, using URL-safe characters only.

The workflow uploads these secrets to the **tunnel Worker** after deploying it. Do not put either value in source code, frontend variables, public files, or chat messages. If a value was exposed, rotate it.

## VLESS client settings

Use the tunnel hostname, not the website hostname:

| Field | Value |
|---|---|
| Protocol | VLESS |
| Address | `xray-shield-tunnel.danisadryiran.workers.dev` |
| Port | `443` |
| UUID | Exact `VLESS_UUID` secret |
| Encryption | `none` |
| Network | WebSocket (WS) |
| Security | TLS |
| SNI | `xray-shield-tunnel.danisadryiran.workers.dev` |
| Host | `xray-shield-tunnel.danisadryiran.workers.dev` |
| WS Path | Exact `VLESS_WS_PATH` secret |

## Scope and limitations

- TCP over VLESS/WebSocket only; UDP and QUIC are not implemented.
- This is not a full Xray-core server and does not support arbitrary Xray inbound protocols.
- Cloudflare egress restrictions, account limits, and service terms apply. Test actual connectivity and stability on the target account.
- A successful WebSocket handshake alone does not prove that TCP data is flowing.

## Smoke tests

Every deployment checks:

1. The website root returns HTTP 200 and HTML.
2. The tunnel Worker responds to an invalid test path with HTTP 404. This proves that the tunnel Worker runtime started and handled the request; it does not prove a full VLESS connection.
