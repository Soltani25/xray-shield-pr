// src/configs/index.ts
//
// Single source of truth for the protocol configs shown in the UI.
//
// IMPORTANT: no real server, port, uuid, password or any other credential is
// hard-coded here, and nothing is generated with Math.random(). When a real
// server is available it must be injected from a trusted backend (or from
// public, non-secret environment variables documented in .env.example).
//
// The "Demo" entry uses reserved documentation values (example.com and a
// test-only password) so the fixed Shadowsocks JSON/link/QR generation can be
// verified in the UI. It is labelled Demo and must never be treated as a real
// server.

import { RawConfig } from '../utils/configValidator';

export const sourceConfigs: RawConfig[] = [
  {
    protocol: 'vless',
    name: 'VLESS',
  },
  {
    protocol: 'vmess',
    name: 'VMess',
  },
  {
    protocol: 'trojan',
    name: 'Trojan',
  },
  {
    // Intentionally missing the real password: the UI must show exactly
    // "Shadowsocks password is not specified." and refuse to build a config.
    protocol: 'shadowsocks',
    name: 'Shadowsocks (بدون رمز)',
    server: 'demo.example.com',
    port: 443,
    method: 'chacha20-ietf-poly1305',
  },
  {
    protocol: 'shadowsocks',
    name: 'Shadowsocks (Demo)',
    server: 'demo.example.com',
    port: 443,
    method: 'chacha20-ietf-poly1305',
    password: 'demo-password',
    demo: true,
  },
  {
    protocol: 'reality',
    name: 'REALITY',
  },
];
