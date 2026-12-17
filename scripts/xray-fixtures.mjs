#!/usr/bin/env node
// Generates real Xray-core client configs from the project's config engine.
//
// Usage:
//   node --experimental-strip-types scripts/xray-fixtures.mjs <output-dir>
//
// Every fixture is produced through buildXrayConfig() (the same code path the
// browser UI uses). `.negative` fixtures are intentionally rejected by the
// engine and exist only to document/schema-check them against the binary.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const outDir = resolve(process.argv[2] ?? join(root, '.xray-fixtures'));
const validatorUrl = pathToFileURL(join(root, 'src/utils/configValidator.ts')).href;
const { buildXrayConfig, encodeBase64 } = await import(validatorUrl);

const UUID = '123e4567-e89b-12d3-a456-426614174000';
const UUID_2 = '123e4567-e89b-42d3-a456-426614174001';
// Deterministic 32-byte key, URL-safe base64 without padding (43 chars).
const PUBKEY = 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY';
const SS2022_KEY_16 = encodeBase64('0123456789abcdef');

const fixtures = {
  'vless-ws-tls': {
    protocol: 'vless', name: 'vless-ws-tls', server: 'example.com', server_port: 443, uuid: UUID,
    encryption: 'none', network: 'websocket', security: 'tls', sni: 'example.com',
    fingerprint: 'chrome', wsPath: '/ws', wsHost: 'cdn.example.com',
  },
  'vless-raw-tls-vision': {
    protocol: 'vless', name: 'vless-raw-tls-vision', server: 'example.com', server_port: 443, uuid: UUID,
    encryption: 'none', network: 'raw', security: 'tls', sni: 'example.com',
    flow: 'xtls-rprx-vision', fingerprint: 'chrome', alpn: ['h2', 'http/1.1'],
  },
  'vless-raw-reality': {
    protocol: 'vless', name: 'vless-raw-reality', server: 'example.com', server_port: 443, uuid: UUID,
    encryption: 'none', network: 'raw', security: 'reality', sni: 'www.example.com', flow: 'xtls-rprx-vision',
    realityOpts: { publicKey: PUBKEY, shortId: '0123456789abcdef', fingerprint: 'chrome', spiderX: '/' },
  },
  'vless-grpc-tls': {
    protocol: 'vless', name: 'vless-grpc-tls', server: 'example.com', server_port: 443, uuid: UUID,
    encryption: 'none', network: 'grpc', security: 'tls', sni: 'example.com', grpcServiceName: 'grpc-svc',
  },
  'vless-httpupgrade-tls': {
    protocol: 'vless', name: 'vless-httpupgrade-tls', server: 'example.com', server_port: 443, uuid: UUID,
    encryption: 'none', network: 'httpupgrade', security: 'tls', sni: 'example.com',
    wsPath: '/hu', wsHost: 'cdn.example.com',
  },
  'vless-xhttp-tls': {
    protocol: 'vless', name: 'vless-xhttp-tls', server: 'example.com', server_port: 443, uuid: UUID,
    encryption: 'none', network: 'xhttp', security: 'tls', sni: 'example.com',
    wsPath: '/xhttp', wsHost: 'cdn.example.com', xhttpMode: 'auto',
  },
  'vless-raw-none-private': {
    protocol: 'vless', name: 'vless-raw-none-private', server: '10.0.0.1', server_port: 443, uuid: UUID,
    encryption: 'none', network: 'raw', security: 'none',
  },
  'vmess-ws-tls': {
    protocol: 'vmess', name: 'vmess-ws-tls', server: 'example.com', server_port: 443, uuid: UUID_2,
    vmessSecurity: 'auto', network: 'websocket', security: 'tls', sni: 'example.com',
    wsPath: '/vmess', wsHost: 'cdn.example.com',
  },
  'vmess-grpc-tls': {
    protocol: 'vmess', name: 'vmess-grpc-tls', server: 'example.com', server_port: 443, uuid: UUID,
    vmessSecurity: 'aes-128-gcm', network: 'grpc', security: 'tls', sni: 'example.com', grpcServiceName: 'grpc-svc',
  },
  'vmess-raw-none-private': {
    protocol: 'vmess', name: 'vmess-raw-none-private', server: '10.0.0.1', server_port: 443, uuid: UUID,
    vmessSecurity: 'auto', network: 'raw', security: 'none',
  },
  'trojan-raw-tls': {
    protocol: 'trojan', name: 'trojan-raw-tls', server: 'example.com', server_port: 443,
    password: 'trojan-secret', network: 'raw', security: 'tls', sni: 'example.com',
  },
  'trojan-ws-tls': {
    protocol: 'trojan', name: 'trojan-ws-tls', server: 'example.com', server_port: 443,
    password: 'trojan-secret', network: 'websocket', security: 'tls', sni: 'example.com', wsPath: '/trojan',
  },
  'trojan-raw-reality': {
    protocol: 'trojan', name: 'trojan-raw-reality', server: 'example.com', server_port: 443,
    password: 'trojan-secret', network: 'raw', security: 'reality', sni: 'www.example.com',
    realityOpts: { publicKey: PUBKEY, shortId: '', fingerprint: 'firefox', spiderX: '/' },
  },
  'shadowsocks-gcm': {
    protocol: 'shadowsocks', name: 'shadowsocks-gcm', server: 'example.com', server_port: 8388,
    method: 'aes-256-gcm', password: 'ss-secret',
  },
  'shadowsocks-2022': {
    protocol: 'shadowsocks', name: 'shadowsocks-2022', server: 'example.com', server_port: 8388,
    method: '2022-blake3-aes-128-gcm', password: SS2022_KEY_16,
  },
  'socks-auth': {
    protocol: 'socks', name: 'socks-auth', server: '127.0.0.1', server_port: 1080,
    username: 'alice', password: 'socks-secret',
  },
  'socks-noauth': {
    protocol: 'socks', name: 'socks-noauth', server: '127.0.0.1', server_port: 1080,
  },
  'http-auth': {
    protocol: 'http', name: 'http-auth', server: '127.0.0.1', server_port: 8080,
    username: 'alice', password: 'http-secret',
  },
  'http-noauth': {
    protocol: 'http', name: 'http-noauth', server: '127.0.0.1', server_port: 8080,
  },
};

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

let failed = 0;
for (const [name, cfg] of Object.entries(fixtures)) {
  const result = buildXrayConfig(cfg);
  if (!result.ok || !result.xrayConfig) {
    console.error(`FAIL ${name}:`, result.errors);
    failed += 1;
    continue;
  }
  writeFileSync(join(outDir, `${name}.json`), `${JSON.stringify(result.xrayConfig, null, 2)}\n`, 'utf8');
  console.log(`ok ${name} -> ${result.link?.slice(0, 42)}…`);
}

if (failed) {
  console.error(`${failed} fixture(s) failed engine validation`);
  process.exit(1);
}
console.log(`Wrote ${Object.keys(fixtures).length} valid Xray v26 fixtures to ${outDir}`);
