// src/configs/index.ts
//
// The app starts with an honest EMPTY state: no real server, credential,
// password or UUID is bundled. Users add their own configs in memory (nothing
// is persisted) or explicitly load the clearly-labelled demo examples below.
//
// Demo values use reserved documentation domains (example.com) and fake keys.
// They are structurally valid/invalid examples for trying the UI only and must
// never be treated as real servers.

import type { RawConfig } from '../utils/configValidator';

/** Deterministic 32-byte placeholder key in URL-safe base64 without padding. */
const DEMO_REALITY_PUBLIC_KEY = 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY';

export interface DemoConfig extends RawConfig {
  id: string;
}

export const demoConfigs: DemoConfig[] = [
  {
    id: 'demo-vless-tls',
    protocol: 'vless',
    name: 'نمونه VLESS + TLS (آزمایشی)',
    server: 'example.com',
    server_port: 443,
    uuid: '123e4567-e89b-12d3-a456-426614174000',
    encryption: 'none',
    network: 'websocket',
    security: 'tls',
    sni: 'example.com',
    wsPath: '/ws',
    wsHost: 'example.com',
    fingerprint: 'chrome',
    demo: true,
  },
  {
    id: 'demo-vless-reality',
    protocol: 'vless',
    name: 'نمونه VLESS + REALITY (آزمایشی)',
    server: 'example.com',
    server_port: 443,
    uuid: '123e4567-e89b-12d3-a456-426614174000',
    encryption: 'none',
    network: 'raw',
    security: 'reality',
    sni: 'www.example.com',
    flow: 'xtls-rprx-vision',
    realityOpts: {
      publicKey: DEMO_REALITY_PUBLIC_KEY,
      shortId: '0123456789abcdef',
      fingerprint: 'chrome',
      spiderX: '/',
    },
    demo: true,
  },
  {
    id: 'demo-shadowsocks',
    protocol: 'shadowsocks',
    name: 'نمونه Shadowsocks (آزمایشی)',
    server: 'example.com',
    server_port: 8388,
    method: 'chacha20-ietf-poly1305',
    password: 'demo-password-not-real',
    demo: true,
  },
  {
    // Intentionally missing the password: demonstrates the exact engine error
    // "Shadowsocks password is not specified." No link/JSON is generated.
    id: 'demo-shadowsocks-incomplete',
    protocol: 'shadowsocks',
    name: 'نمونه ناقص Shadowsocks — بدون رمز (آزمایشی)',
    server: 'example.com',
    server_port: 8388,
    method: 'chacha20-ietf-poly1305',
    demo: true,
  },
];

/** Nothing is bundled by default; the UI starts with an honest empty state. */
export const initialConfigs: RawConfig[] = [];
