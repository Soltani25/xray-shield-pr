import { describe, it, expect } from 'vitest';
import {
  RawConfig,
  validateShadowsocksConfig,
  validateVlessConfig,
  validateVmessConfig,
  validateTrojanConfig,
  buildShadowsocksOutbound,
  buildLink,
  parseSSLink,
  parseOutboundJson,
  encodeBase64,
  decodeBase64,
  encodeBase64Url,
  decodeBase64Url,
  encodeSsCredential,
  decodeSsCredential,
  isValidUuid,
  isValidPortValue,
} from './configValidator';

const UUID = '123e4567-e89b-12d3-a456-426614174000';

// ---------------------------------------------------------------------------
// Shadowsocks
// ---------------------------------------------------------------------------

describe('Shadowsocks validation', () => {
  it('rejects an empty password', () => {
    const cfg: RawConfig = {
      protocol: 'shadowsocks',
      name: 'ss',
      server: 'example.com',
      port: 443,
      method: 'chacha20-ietf-poly1305',
      password: '',
    };
    const result = validateShadowsocksConfig(cfg);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('Shadowsocks password is not specified.');
  });

  it('accepts a valid Shadowsocks config', () => {
    const cfg: RawConfig = {
      protocol: 'shadowsocks',
      name: 'ss',
      server: 'example.com',
      port: 443,
      method: 'chacha20-ietf-poly1305',
      password: 'my-secret',
    };
    const result = validateShadowsocksConfig(cfg);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects a password that is a UUID', () => {
    const cfg: RawConfig = {
      protocol: 'shadowsocks',
      name: 'ss',
      server: 'example.com',
      port: 443,
      method: 'aes-256-gcm',
      password: UUID,
    };
    const result = validateShadowsocksConfig(cfg);
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('must not be a UUID');
  });

  it('accepts a password containing special characters', () => {
    const cfg: RawConfig = {
      protocol: 'shadowsocks',
      name: 'ss',
      server: 'example.com',
      port: 443,
      method: 'aes-256-gcm',
      password: 'p@ss:w/rd+==',
    };
    const result = validateShadowsocksConfig(cfg);
    expect(result.ok).toBe(true);
  });

  it('rejects an invalid port', () => {
    const cfg: RawConfig = {
      protocol: 'shadowsocks',
      name: 'ss',
      server: 'example.com',
      port: 0,
      method: 'aes-256-gcm',
      password: 'secret',
    };
    const result = validateShadowsocksConfig(cfg);
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('port');
  });
});

// ---------------------------------------------------------------------------
// Other protocols: incomplete configs
// ---------------------------------------------------------------------------

describe('incomplete protocol configs', () => {
  it('VLESS config is incomplete', () => {
    const result = validateVlessConfig({ protocol: 'vless', name: 'vless' });
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('VMess config is incomplete', () => {
    const result = validateVmessConfig({ protocol: 'vmess', name: 'vmess' });
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('Trojan config is incomplete', () => {
    const result = validateTrojanConfig({ protocol: 'trojan', name: 'trojan' });
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('UUID validation rejects an invalid UUID', () => {
    expect(isValidUuid('not-a-uuid')).toBe(false);
    expect(isValidUuid(UUID)).toBe(true);
  });

  it('port validation rejects invalid ports', () => {
    expect(isValidPortValue(0)).toBe(false);
    expect(isValidPortValue(70000)).toBe(false);
    expect(isValidPortValue(443)).toBe(true);
  });

  it('VLESS with tls requires sni', () => {
    const cfg: RawConfig = {
      protocol: 'vless',
      name: 'vless',
      uuid: UUID,
      server: 'example.com',
      port: 443,
      encryption: 'none',
      network: 'tcp',
      tls: 'tls',
      sni: '',
    };
    const result = validateVlessConfig(cfg);
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('sni');
  });
});

// ---------------------------------------------------------------------------
// Shadowsocks outbound JSON + link (single source)
// ---------------------------------------------------------------------------

describe('Shadowsocks JSON and link', () => {
  const validSS: RawConfig = {
    protocol: 'shadowsocks',
    name: 'ss-demo',
    server: 'example.com',
    port: 443,
    method: 'chacha20-ietf-poly1305',
    password: 'my-secret',
  };

  it('buildShadowsocksOutbound produces the Xray structure', () => {
    const result = buildShadowsocksOutbound(validSS);
    expect(result.ok).toBe(true);
    if (!result.ok || !result.outbound) return;
    expect(result.outbound.tag).toBe('proxy');
    expect(result.outbound.protocol).toBe('shadowsocks');
    const settings = result.outbound.settings as { servers: Array<Record<string, unknown>> };
    expect(settings.servers.length).toBe(1);
    expect(settings.servers[0].address).toBe('example.com');
    expect(settings.servers[0].port).toBe(443);
    expect(settings.servers[0].method).toBe('chacha20-ietf-poly1305');
    expect(settings.servers[0].password).toBe('my-secret');
  });

  it('buildLink produces a standard ss:// link that can be parsed back', () => {
    const result = buildLink(validSS);
    expect(result.ok).toBe(true);
    expect(result.link).toMatch(/^ss:\/\/[A-Za-z0-9+/=]+@example\.com:443#/);
    if (!result.link) return;
    const parsed = parseSSLink(result.link);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.method).toBe('chacha20-ietf-poly1305');
      expect(parsed.password).toBe('my-secret');
      expect(parsed.server).toBe('example.com');
      expect(parsed.port).toBe(443);
    }
  });

  it('parseOutboundJson validates the produced JSON', () => {
    const built = buildShadowsocksOutbound(validSS);
    expect(built.ok).toBe(true);
    if (!built.outbound) return;
    const text = JSON.stringify({ outbounds: [built.outbound] });
    const parsed = parseOutboundJson(text);
    expect(parsed.ok).toBe(true);
  });

  it('parseOutboundJson rejects incomplete JSON', () => {
    const parsed = parseOutboundJson('{"outbounds":[]}');
    expect(parsed.ok).toBe(false);
    if (parsed.errors) expect(parsed.errors.length).toBeGreaterThan(0);
  });

  it('parseOutboundJson rejects invalid JSON text', () => {
    const parsed = parseOutboundJson('not json');
    expect(parsed.ok).toBe(false);
    if (parsed.errors) expect(parsed.errors[0]).toContain('not valid JSON');
  });

  it('parseSSLink rejects a broken link', () => {
    const parsed = parseSSLink('ss://@@@');
    expect(parsed.ok).toBe(false);
    expect(parsed.errors.length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Base64 helpers
// ---------------------------------------------------------------------------

describe('base64 helpers', () => {
  it('round-trips standard and URL-safe base64', () => {
    const input = 'p@ss:w/rd+==';
    const b64 = encodeBase64(input);
    expect(decodeBase64(b64)).toBe(input);
    const b64u = encodeBase64Url(input);
    expect(decodeBase64Url(b64u)).toBe(input);
  });

  it('encodes and decodes ss:// credentials', () => {
    const cred = encodeSsCredential('aes-256-gcm', 'p@ss:w/rd+==');
    expect(cred).toBe(encodeBase64('aes-256-gcm:p@ss:w/rd+=='));
    const decoded = decodeSsCredential(cred);
    expect(decoded.method).toBe('aes-256-gcm');
    expect(decoded.password).toBe('p@ss:w/rd+==');
  });
});
