import { describe, it, expect } from 'vitest';
import {
  RawConfig,
  validateShadowsocksConfig,
  validateVlessConfig,
  validateVmessConfig,
  validateTrojanConfig,
  validateSocksConfig,
  validateHttpConfig,
  validateConfig,
  normalizeConfig,
  buildShadowsocksOutbound,
  buildOutbound,
  buildXrayConfig,
  buildLink,
  parseShareLink,
  parseSSLink,
  parseOutboundJson,
  validateXrayConfig,
  encodeBase64,
  decodeBase64,
  encodeBase64Url,
  decodeBase64Url,
  encodeSsCredential,
  decodeSsCredential,
  isValidUuid,
  isValidPortValue,
  isValidServerHost,
  isValidRealityPublicKey,
  isValidShortId,
  isPrivateHost,
  normalizeTransport,
} from './configValidator';

const UUID = '123e4567-e89b-12d3-a456-426614174000';
const UUID_2 = '123e4567-e89b-42d3-a456-426614174001';
// 32 ASCII bytes encoded as 43 URL-safe base64 characters (no padding).
const PUBKEY = encodeBase64Url('0123456789abcdef0123456789abcdef');
const SHORT_ID = '0123456789abcdef';
const SS2022_KEY_16 = encodeBase64('0123456789abcdef');

const vlessTls: RawConfig = {
  protocol: 'vless',
  name: 'vless-tls',
  server: 'example.com',
  server_port: 443,
  uuid: UUID,
  encryption: 'none',
  network: 'websocket',
  security: 'tls',
  sni: 'example.com',
  fingerprint: 'chrome',
  wsPath: '/ws',
  wsHost: 'cdn.example.com',
};

const vlessReality: RawConfig = {
  protocol: 'vless',
  name: 'vless-reality',
  server: 'example.com',
  server_port: 443,
  uuid: UUID,
  encryption: 'none',
  network: 'raw',
  security: 'reality',
  sni: 'www.example.com',
  flow: 'xtls-rprx-vision',
  realityOpts: {
    publicKey: PUBKEY,
    shortId: SHORT_ID,
    fingerprint: 'chrome',
    spiderX: '/',
  },
};

const vmessTls: RawConfig = {
  protocol: 'vmess',
  name: 'vmess-grpc',
  server: 'example.com',
  server_port: 443,
  uuid: UUID_2,
  vmessSecurity: 'auto',
  network: 'grpc',
  security: 'tls',
  sni: 'example.com',
  grpcServiceName: 'grpc-svc',
};

const trojanTls: RawConfig = {
  protocol: 'trojan',
  name: 'trojan-ws',
  server: 'example.com',
  server_port: 443,
  password: 'trojan-secret',
  network: 'websocket',
  security: 'tls',
  sni: 'example.com',
  wsPath: '/trojan',
};

const ssValid: RawConfig = {
  protocol: 'shadowsocks',
  name: 'ss-node',
  server: 'example.com',
  server_port: 8388,
  method: 'chacha20-ietf-poly1305',
  password: 'my-secret',
};

// ---------------------------------------------------------------------------
// Shadowsocks
// ---------------------------------------------------------------------------

describe('Shadowsocks validation', () => {
  it('rejects a missing password with the exact error', () => {
    const result = validateShadowsocksConfig({
      protocol: 'shadowsocks',
      name: 'ss',
      server: 'example.com',
      server_port: 443,
      method: 'chacha20-ietf-poly1305',
    });
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('Shadowsocks password is not specified.');
  });

  it('rejects an empty password with the exact error', () => {
    const result = validateShadowsocksConfig({ ...ssValid, password: '   ' });
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('Shadowsocks password is not specified.');
  });

  it('accepts a valid config and normalizes raw fields to server, server_port, method, password, name', () => {
    const result = validateShadowsocksConfig({ ...ssValid, port: 8388, server_port: undefined });
    expect(result.ok).toBe(true);
    const c = result.config as RawConfig;
    expect(c.server).toBe('example.com');
    expect(c.server_port).toBe(8388);
    expect(c.method).toBe('chacha20-ietf-poly1305');
    expect(c.password).toBe('my-secret');
    expect(c.name).toBe('ss-node');
    expect(c.port).toBeUndefined();
  });

  it('rejects a password that is a UUID', () => {
    const result = validateShadowsocksConfig({ ...ssValid, password: UUID });
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('must not be a UUID');
  });

  it('accepts a password containing special characters', () => {
    const result = validateShadowsocksConfig({ ...ssValid, password: 'p@ss:w/rd+==' });
    expect(result.ok).toBe(true);
  });

  it('rejects an invalid port', () => {
    const result = validateShadowsocksConfig({ ...ssValid, server_port: 70000 });
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('port');
  });

  it('accepts only methods supported by Xray-core v26', () => {
    for (const method of [
      'aes-128-gcm', 'aes-256-gcm', 'chacha20-poly1305', 'chacha20-ietf-poly1305',
      'xchacha20-poly1305', 'xchacha20-ietf-poly1305',
      '2022-blake3-aes-128-gcm', '2022-blake3-aes-256-gcm', '2022-blake3-chacha20-poly1305',
    ]) {
      const password = method.startsWith('2022-')
        ? (method === '2022-blake3-aes-128-gcm' ? SS2022_KEY_16 : encodeBase64('0123456789abcdef0123456789abcdef'))
        : 'my-secret';
      expect(validateShadowsocksConfig({ ...ssValid, method, password }).ok).toBe(true);
    }
    for (const method of ['aes-256-cfb', 'aes-256-ctr', 'chacha20-ietf-cipher', 'rc4-md5']) {
      const result = validateShadowsocksConfig({ ...ssValid, method });
      expect(result.ok).toBe(false);
      expect(result.errors.join(' ')).toContain('Unsupported Shadowsocks method');
    }
  });

  it('validates Shadowsocks 2022 key length and base64', () => {
    expect(validateShadowsocksConfig({ ...ssValid, method: '2022-blake3-aes-128-gcm', password: SS2022_KEY_16 }).ok).toBe(true);
    const shortKey = encodeBase64('too-short');
    const badLen = validateShadowsocksConfig({ ...ssValid, method: '2022-blake3-aes-128-gcm', password: shortKey });
    expect(badLen.ok).toBe(false);
    expect(badLen.errors.join(' ')).toContain('16 bytes');
    const badB64 = validateShadowsocksConfig({ ...ssValid, method: '2022-blake3-aes-256-gcm', password: 'not-base64***' });
    expect(badB64.ok).toBe(false);
    expect(badB64.errors.join(' ')).toContain('valid base64');
    // Multi-user "serverKey:userKey" form.
    const key32 = encodeBase64('0123456789abcdef0123456789abcdef');
    expect(validateShadowsocksConfig({ ...ssValid, method: '2022-blake3-aes-256-gcm', password: `${key32}:${key32}` }).ok).toBe(true);
  });

  it('requires a name', () => {
    const result = validateShadowsocksConfig({ ...ssValid, name: '' });
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('name');
  });
});

// ---------------------------------------------------------------------------
// Shadowsocks outbound JSON + link
// ---------------------------------------------------------------------------

describe('Shadowsocks JSON and links', () => {
  it('produces flat canonical Xray v26 settings (no legacy servers array)', () => {
    const result = buildShadowsocksOutbound(ssValid);
    expect(result.ok).toBe(true);
    if (!result.outbound) return;
    expect(result.outbound.tag).toBe('proxy');
    expect(result.outbound.protocol).toBe('shadowsocks');
    expect(result.outbound.settings).toEqual({
      address: 'example.com',
      port: 8388,
      method: 'chacha20-ietf-poly1305',
      password: 'my-secret',
    });
    expect((result.outbound.settings as Record<string, unknown>).servers).toBeUndefined();
    expect(result.outbound.streamSettings).toBeUndefined();
  });

  it('builds a SIP002 ss:// link that parses back to the same config', () => {
    const link = buildLink(ssValid);
    expect(link.ok).toBe(true);
    expect(link.link).toMatch(/^ss:\/\/[A-Za-z0-9_-]+@example\.com:8388#ss-node$/);
    const parsed = parseShareLink(link.link as string);
    expect(parsed.ok).toBe(true);
    expect(parsed.config).toMatchObject({
      protocol: 'shadowsocks',
      server: 'example.com',
      server_port: 8388,
      method: 'chacha20-ietf-poly1305',
      password: 'my-secret',
      name: 'ss-node',
    });
  });

  it('parses legacy fully-base64 ss:// links', () => {
    const legacy = `ss://${encodeBase64('aes-256-gcm:legacy pass@example.com:443')}#legacy`;
    const parsed = parseSSLink(legacy);
    expect(parsed.ok).toBe(true);
    expect(parsed.config).toMatchObject({
      protocol: 'shadowsocks', server: 'example.com', server_port: 443,
      method: 'aes-256-gcm', password: 'legacy pass', name: 'legacy',
    });
  });

  it('rejects plugin links and broken links', () => {
    const plugin = parseSSLink('ss://YWVzLTI1Ni1nY206cGFzcw@example.com:443/?plugin=obfs-local#x');
    expect(plugin.ok).toBe(false);
    expect(plugin.errors.join(' ')).toContain('plugin');
    expect(parseSSLink('ss://@@@').ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// VLESS
// ---------------------------------------------------------------------------

describe('VLESS', () => {
  it('is invalid when incomplete', () => {
    const result = validateVlessConfig({ protocol: 'vless', name: 'vless' });
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('requires UUID, host, port and sni for TLS', () => {
    expect(validateVlessConfig({ ...vlessTls, uuid: 'bad' }).errors.join(' ')).toContain('UUID');
    expect(validateVlessConfig({ ...vlessTls, server: 'bad host!' }).ok).toBe(false);
    expect(validateVlessConfig({ ...vlessTls, server_port: 0 }).ok).toBe(false);
    const noSni = validateVlessConfig({ ...vlessTls, sni: '' });
    expect(noSni.ok).toBe(false);
    expect(noSni.errors.join(' ')).toContain('sni');
  });

  it('only accepts encryption "none"', () => {
    for (const encryption of ['aes-256-gcm', 'chacha20-ietf-poly1305', 'mlkem768x25519plus.native.0rtt']) {
      const r = validateVlessConfig({ ...vlessTls, encryption });
      expect(r.ok).toBe(false);
      expect(r.errors.join(' ')).toContain('encryption');
    }
  });

  it('builds canonical streamSettings.method + wsSettings + tlsSettings', () => {
    const result = buildOutbound(vlessTls);
    expect(result.ok).toBe(true);
    if (!result.outbound) return;
    expect(result.outbound.settings).toEqual({
      address: 'example.com', port: 443, id: UUID, encryption: 'none',
    });
    expect(result.outbound.streamSettings).toEqual({
      method: 'websocket',
      security: 'tls',
      tlsSettings: { serverName: 'example.com', fingerprint: 'chrome' },
      wsSettings: { path: '/ws', host: 'cdn.example.com' },
    });
    const stream = result.outbound.streamSettings as Record<string, unknown>;
    expect(stream.network).toBeUndefined();
    expect((result.outbound.settings as Record<string, unknown>).vnext).toBeUndefined();
  });

  it('generates a vless:// TLS link that round-trips', () => {
    const link = buildLink(vlessTls);
    expect(link.ok).toBe(true);
    const url = new URL(link.link as string);
    expect(url.protocol).toBe('vless:');
    expect(url.username).toBe(UUID);
    expect(url.searchParams.get('security')).toBe('tls');
    expect(url.searchParams.get('type')).toBe('ws');
    expect(url.searchParams.get('path')).toBe('/ws');
    expect(url.searchParams.get('host')).toBe('cdn.example.com');
    expect(url.searchParams.get('sni')).toBe('example.com');
    expect(url.searchParams.get('fp')).toBe('chrome');
    expect(decodeURIComponent(url.hash.slice(1))).toBe('vless-tls');
    const parsed = parseShareLink(link.link as string);
    expect(parsed.ok).toBe(true);
    expect(parsed.config).toMatchObject({
      protocol: 'vless', uuid: UUID, server: 'example.com', server_port: 443,
      network: 'websocket', security: 'tls', sni: 'example.com', wsPath: '/ws', wsHost: 'cdn.example.com',
    });
  });

  it('builds the raw + tls + xtls-rprx-vision combo', () => {
    const cfg: RawConfig = {
      protocol: 'vless', name: 'vision', server: 'example.com', server_port: 443, uuid: UUID,
      network: 'raw', security: 'tls', sni: 'example.com', flow: 'xtls-rprx-vision',
    };
    const res = buildXrayConfig(cfg);
    expect(res.ok).toBe(true);
    if (!res.xrayConfig) return;
    const proxy = (res.xrayConfig.outbounds as Array<Record<string, unknown>>)[0];
    expect(proxy.settings).toMatchObject({ flow: 'xtls-rprx-vision', encryption: 'none' });
    expect(proxy.streamSettings).toMatchObject({ method: 'raw', security: 'tls' });
  });

  it('enforces flow constraints', () => {
    expect(validateVlessConfig({ ...vlessReality, flow: 'xtls-rprx-direct' }).ok).toBe(false);
    expect(validateVlessConfig({ ...vlessTls, flow: 'xtls-rprx-vision' }).errors.join(' ')).toContain('raw transport');
    expect(validateVlessConfig({
      protocol: 'vless', name: 'v', server: '10.0.0.1', server_port: 443, uuid: UUID,
      network: 'raw', security: 'none', flow: 'xtls-rprx-vision',
    }).errors.join(' ')).toContain('TLS or REALITY');
  });

  it('permits security none only for private/local servers', () => {
    const publicCfg: RawConfig = {
      protocol: 'vless', name: 'plain', server: 'example.com', server_port: 80, uuid: UUID,
      network: 'raw', security: 'none',
    };
    const pub = validateVlessConfig(publicCfg);
    expect(pub.ok).toBe(false);
    expect(pub.errors.join(' ')).toContain('private or local');
    const priv = validateVlessConfig({ ...publicCfg, server: '10.0.0.5' });
    expect(priv.ok).toBe(true);
    const local = validateVlessConfig({ ...publicCfg, server: '127.0.0.1' });
    expect(local.ok).toBe(true);
  });

  it('requires serviceName for gRPC', () => {
    const cfg: RawConfig = { ...vlessTls, network: 'grpc', grpcServiceName: '' };
    const res = validateVlessConfig(cfg);
    expect(res.ok).toBe(false);
    expect(res.errors.join(' ')).toContain('serviceName');
  });

  it.each([['websocket'], ['httpupgrade']] as const)('rejects REALITY over %s', (method) => {
    const res = validateVlessConfig({ ...vlessReality, network: method });
    expect(res.ok).toBe(false);
    expect(res.errors.join(' ')).toContain('REALITY only supports raw, grpc and xhttp');
  });
});

// ---------------------------------------------------------------------------
// REALITY
// ---------------------------------------------------------------------------

describe('REALITY', () => {
  it('builds realitySettings with canonical "password" (client public key), not "publicKey"', () => {
    const result = buildOutbound(vlessReality);
    expect(result.ok).toBe(true);
    if (!result.outbound) return;
    const stream = result.outbound.streamSettings as Record<string, unknown>;
    expect(stream.method).toBe('raw');
    expect(stream.security).toBe('reality');
    expect(stream.realitySettings).toEqual({
      serverName: 'www.example.com',
      fingerprint: 'chrome',
      password: PUBKEY,
      shortId: SHORT_ID,
      spiderX: '/',
    });
    const reality = stream.realitySettings as Record<string, unknown>;
    expect(reality.publicKey).toBeUndefined();
  });

  it('generates a vless:// REALITY link with pbk/sid/spx/fp/flow and round-trips', () => {
    const link = buildLink(vlessReality);
    expect(link.ok).toBe(true);
    const url = new URL(link.link as string);
    expect(url.searchParams.get('security')).toBe('reality');
    expect(url.searchParams.get('pbk')).toBe(PUBKEY);
    expect(url.searchParams.get('sid')).toBe(SHORT_ID);
    expect(url.searchParams.get('spx')).toBe('/');
    expect(url.searchParams.get('fp')).toBe('chrome');
    expect(url.searchParams.get('flow')).toBe('xtls-rprx-vision');
    expect(url.searchParams.get('type')).toBe('tcp');
    const parsed = parseShareLink(link.link as string);
    expect(parsed.ok).toBe(true);
    expect(parsed.config?.realityOpts).toEqual({
      publicKey: PUBKEY, shortId: SHORT_ID, fingerprint: 'chrome', spiderX: '/',
    });
  });

  it('validates publicKey: 32 bytes URL-safe base64 without padding', () => {
    expect(isValidRealityPublicKey(PUBKEY)).toBe(true);
    expect(PUBKEY).toHaveLength(43);
    expect(isValidRealityPublicKey(encodeBase64('0123456789abcdef0123456789abcdef'))).toBe(false); // standard base64 may contain + / =
    expect(isValidRealityPublicKey(encodeBase64Url('short'))).toBe(false);
    expect(isValidRealityPublicKey(`${PUBKEY}=`)).toBe(false);
    expect(isValidRealityPublicKey('')).toBe(false);
  });

  it('validates shortId (hex, even length, max 16, empty allowed)', () => {
    expect(isValidShortId('')).toBe(true);
    expect(isValidShortId('aa')).toBe(true);
    expect(isValidShortId('0123456789ABCDEF')).toBe(true);
    expect(isValidShortId('abc')).toBe(false);
    expect(isValidShortId('zz')).toBe(false);
    expect(isValidShortId('0123456789abcdef00')).toBe(false);
  });

  it('rejects invalid REALITY parameters', () => {
    expect(validateVlessConfig({ ...vlessReality, realityOpts: { ...vlessReality.realityOpts, publicKey: '' } }).ok).toBe(false);
    expect(validateVlessConfig({ ...vlessReality, realityOpts: { ...vlessReality.realityOpts, publicKey: 'abc' } }).errors.join(' ')).toContain('publicKey');
    expect(validateVlessConfig({ ...vlessReality, realityOpts: { ...vlessReality.realityOpts, shortId: 'abc' } }).errors.join(' ')).toContain('shortId');
    expect(validateVlessConfig({ ...vlessReality, realityOpts: { ...vlessReality.realityOpts, fingerprint: 'unsafe' } }).ok).toBe(false);
    expect(validateVlessConfig({ ...vlessReality, realityOpts: { ...vlessReality.realityOpts, fingerprint: '' } }).errors.join(' ')).toContain('fingerprint');
    expect(validateVlessConfig({ ...vlessReality, realityOpts: { ...vlessReality.realityOpts, spiderX: 'https://example.com/' } }).errors.join(' ')).toContain('spiderX');
    expect(validateVlessConfig({ ...vlessReality, sni: '' }).errors.join(' ')).toContain('sni');
  });

  it('accepts empty shortId and uppercase hex shortId', () => {
    expect(validateVlessConfig({ ...vlessReality, realityOpts: { ...vlessReality.realityOpts, shortId: '' } }).ok).toBe(true);
    expect(validateVlessConfig({ ...vlessReality, realityOpts: { ...vlessReality.realityOpts, shortId: 'ABCDEF' } }).ok).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// VMess
// ---------------------------------------------------------------------------

describe('VMess', () => {
  it('is invalid when incomplete', () => {
    expect(validateVmessConfig({ protocol: 'vmess', name: 'vmess' }).ok).toBe(false);
  });

  it('builds canonical flat settings and gRPC method', () => {
    const result = buildOutbound(vmessTls);
    expect(result.ok).toBe(true);
    if (!result.outbound) return;
    expect(result.outbound.settings).toEqual({
      address: 'example.com', port: 443, id: UUID_2, security: 'auto',
    });
    expect(result.outbound.streamSettings).toEqual({
      method: 'grpc',
      security: 'tls',
      tlsSettings: { serverName: 'example.com' },
      grpcSettings: { serviceName: 'grpc-svc' },
    });
  });

  it('normalizes legacy none/zero security to auto', () => {
    expect(normalizeConfig({ ...vmessTls, vmessSecurity: 'none' }).vmessSecurity).toBe('auto');
    expect(normalizeConfig({ ...vmessTls, vmessSecurity: 'zero' }).vmessSecurity).toBe('auto');
    expect(validateVmessConfig({ ...vmessTls, vmessSecurity: 'aes-256-gcm' }).ok).toBe(false);
  });

  it('builds a vmess:// base64 JSON link that round-trips', () => {
    const link = buildLink(vmessTls);
    expect(link.ok).toBe(true);
    expect(link.link?.startsWith('vmess://')).toBe(true);
    const payload = JSON.parse(decodeBase64((link.link as string).slice('vmess://'.length)));
    expect(payload).toMatchObject({
      v: '2', ps: 'vmess-grpc', add: 'example.com', port: '443', id: UUID_2,
      aid: '0', scy: 'auto', net: 'grpc', tls: 'tls', sni: 'example.com', path: 'grpc-svc',
    });
    const parsed = parseShareLink(link.link as string);
    expect(parsed.ok).toBe(true);
    expect(parsed.config).toMatchObject({
      protocol: 'vmess', server: 'example.com', server_port: 443, uuid: UUID_2,
      vmessSecurity: 'auto', network: 'grpc', security: 'tls', grpcServiceName: 'grpc-svc',
    });
  });

  it('rejects REALITY (share link clients cannot carry REALITY keys for VMess)', () => {
    const res = validateVmessConfig({
      protocol: 'vmess', name: 'vm', server: 'example.com', server_port: 443, uuid: UUID,
      network: 'raw', security: 'reality', sni: 'example.com',
      realityOpts: { publicKey: PUBKEY, fingerprint: 'chrome', shortId: '' },
    });
    expect(res.ok).toBe(false);
    expect(res.errors.join(' ')).toContain('REALITY');
    const vmessRealityLink = `vmess://${encodeBase64(JSON.stringify({
      v: '2', ps: 'x', add: 'example.com', port: '443', id: UUID, aid: '0', scy: 'auto',
      net: 'tcp', type: 'none', host: '', path: '', tls: 'reality', sni: 'example.com',
    }))}`;
    const parsed = parseShareLink(vmessRealityLink);
    expect(parsed.ok).toBe(false);
    expect(parsed.errors.join(' ')).toContain('REALITY');
  });

  it('rejects unsupported header type in vmess links', () => {
    const bad = `vmess://${encodeBase64(JSON.stringify({
      v: '2', ps: 'x', add: 'example.com', port: '443', id: UUID, aid: '0', scy: 'auto',
      net: 'tcp', type: 'http', host: '', path: '', tls: 'tls', sni: 'example.com',
    }))}`;
    expect(parseShareLink(bad).ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Trojan
// ---------------------------------------------------------------------------

describe('Trojan', () => {
  it('is invalid when incomplete', () => {
    expect(validateTrojanConfig({ protocol: 'trojan', name: 'trojan' }).ok).toBe(false);
  });

  it('requires TLS or REALITY on public servers and requires sni', () => {
    const none = validateTrojanConfig({
      protocol: 'trojan', name: 't', server: 'example.com', server_port: 443, password: 'pw',
      network: 'raw', security: 'none',
    });
    expect(none.ok).toBe(false);
    expect(none.errors.join(' ')).toContain('private or local');
    expect(validateTrojanConfig({ ...trojanTls, sni: '' }).errors.join(' ')).toContain('sni');
  });

  it('builds flat canonical settings (no legacy server object, no settings.network)', () => {
    const result = buildOutbound(trojanTls);
    expect(result.ok).toBe(true);
    if (!result.outbound) return;
    expect(result.outbound.settings).toEqual({
      address: 'example.com', port: 443, password: 'trojan-secret',
    });
    expect(result.outbound.streamSettings).toEqual({
      method: 'websocket',
      security: 'tls',
      tlsSettings: { serverName: 'example.com' },
      wsSettings: { path: '/trojan' },
    });
  });

  it('supports REALITY with canonical realitySettings.password', () => {
    const cfg: RawConfig = {
      protocol: 'trojan', name: 'trojan-reality', server: 'example.com', server_port: 443,
      password: 'pw', network: 'raw', security: 'reality', sni: 'www.example.com',
      realityOpts: { publicKey: PUBKEY, shortId: '', fingerprint: 'firefox', spiderX: '/' },
    };
    const res = buildXrayConfig(cfg);
    expect(res.ok).toBe(true);
    const proxy = (res.xrayConfig?.outbounds as Array<Record<string, unknown>>)[0];
    expect(proxy.streamSettings).toMatchObject({
      method: 'raw', security: 'reality',
      realitySettings: { serverName: 'www.example.com', fingerprint: 'firefox', password: PUBKEY, shortId: '', spiderX: '/' },
    });
    const parsed = parseShareLink(res.link as string);
    expect(parsed.ok).toBe(true);
    expect(parsed.config?.realityOpts?.publicKey).toBe(PUBKEY);
  });

  it('puts the password before @ in trojan:// links and round-trips', () => {
    const link = buildLink(trojanTls);
    expect(link.ok).toBe(true);
    const url = new URL(link.link as string);
    expect(url.username).toBe('trojan-secret');
    expect(url.password).toBe('');
    expect(parsedOk(link.link as string)).toBe(true);
    const parsed = parseShareLink(link.link as string);
    expect(parsed.config).toMatchObject({
      protocol: 'trojan', server: 'example.com', server_port: 443, password: 'trojan-secret',
      network: 'websocket', security: 'tls', sni: 'example.com', wsPath: '/trojan',
    });
  });

  it('rejects the broken trojan://:password@host form', () => {
    const parsed = parseShareLink('trojan://:secret@example.com:443?security=tls&sni=example.com#x');
    expect(parsed.ok).toBe(false);
    expect(parsed.errors.join(' ')).toContain('before "@"');
  });
});

const parsedOk = (link: string) => parseShareLink(link).ok;

// ---------------------------------------------------------------------------
// SOCKS and HTTP
// ---------------------------------------------------------------------------

describe('SOCKS and HTTP', () => {
  const socksAuth: RawConfig = {
    protocol: 'socks', name: 'socks-auth', server: '203.0.113.10', server_port: 1080,
    username: 'alice', password: 's3cret:@/',
  };

  it('validates credentials pairing', () => {
    expect(validateSocksConfig({ ...socksAuth, password: '' }).ok).toBe(false);
    expect(validateSocksConfig({ ...socksAuth, username: '', password: '' }).ok).toBe(true);
    expect(validateHttpConfig({ ...socksAuth, protocol: 'http', username: '', password: 'x' }).ok).toBe(false);
    expect(validateHttpConfig({ ...socksAuth, protocol: 'http', server: '' }).ok).toBe(false);
  });

  it('builds canonical SOCKS outbound with user/pass fields', () => {
    const result = buildOutbound(socksAuth);
    expect(result.ok).toBe(true);
    if (!result.outbound) return;
    expect(result.outbound.settings).toEqual({
      address: '203.0.113.10', port: 1080, user: 'alice', pass: 's3cret:@/',
    });
    expect(result.outbound.streamSettings).toBeUndefined();
    const noAuth = buildOutbound({ ...socksAuth, username: '', password: '' });
    expect(noAuth.outbound?.settings).toEqual({ address: '203.0.113.10', port: 1080 });
  });

  it('round-trips a base64-userinfo socks:// link across v2rayNG/NekoBox conventions', () => {
    const link = buildLink(socksAuth);
    expect(link.ok).toBe(true);
    expect(link.link).toMatch(/^socks:\/\/[A-Za-z0-9_-]+@203\.0\.113\.10:1080#/);
    const parsed = parseShareLink(link.link as string);
    expect(parsed.ok).toBe(true);
    expect(parsed.config).toMatchObject({
      protocol: 'socks', server: '203.0.113.10', server_port: 1080,
      username: 'alice', password: 's3cret:@/',
    });
  });

  it('parses plain-userinfo, no-auth and legacy whole-base64 socks:// links', () => {
    const plain = parseShareLink('socks://user:pass@1.2.3.4:1080#MySocks');
    expect(plain.ok).toBe(true);
    expect(plain.config).toMatchObject({ username: 'user', password: 'pass', server: '1.2.3.4', server_port: 1080 });
    const noAuth = parseShareLink('socks://1.2.3.4:1080#NoAuth');
    expect(noAuth.ok).toBe(true);
    expect(noAuth.config).toMatchObject({ server: '1.2.3.4', server_port: 1080 });
    expect(noAuth.config?.username).toBeUndefined();
    const legacy = parseShareLink(`socks://${encodeBase64('user:pass@1.2.3.4:1080')}#Legacy`);
    expect(legacy.ok).toBe(true);
    expect(legacy.config).toMatchObject({ username: 'user', password: 'pass', server: '1.2.3.4', server_port: 1080 });
  });

  it('builds an http:// proxy link that NekoBox can import and round-trips', () => {
    const cfg: RawConfig = {
      protocol: 'http', name: 'http-proxy', server: 'proxy.example.com', server_port: 8080,
      username: 'user name', password: 'p@ss:word',
    };
    const built = buildOutbound(cfg);
    expect(built.ok).toBe(true);
    expect(built.outbound?.settings).toEqual({
      address: 'proxy.example.com', port: 8080, user: 'user name', pass: 'p@ss:word',
    });
    const link = buildLink(cfg);
    expect(link.ok).toBe(true);
    expect(link.link).toMatch(/^http:\/\/user%20name:p%40ss%3Aword@proxy\.example\.com:8080#/);
    const parsed = parseShareLink(link.link as string);
    expect(parsed.ok).toBe(true);
    expect(parsed.config).toMatchObject({ protocol: 'http', username: 'user name', password: 'p@ss:word' });
  });

  it('rejects https:// proxy links', () => {
    const res = parseShareLink('https://user:pass@proxy.example.com:443#x');
    expect(res.ok).toBe(false);
    expect(res.errors.join(' ')).toContain('https://');
  });
});

// ---------------------------------------------------------------------------
// Full Xray config + JSON import
// ---------------------------------------------------------------------------

describe('full Xray config and JSON import', () => {
  it.each([
    ['vless-tls', vlessTls],
    ['vless-reality', vlessReality],
    ['vmess-grpc', vmessTls],
    ['trojan-ws', trojanTls],
    ['shadowsocks', ssValid],
    ['socks', { protocol: 'socks', name: 'socks', server: '127.0.0.1', server_port: 1080 } as RawConfig],
    ['http', { protocol: 'http', name: 'http', server: '127.0.0.1', server_port: 8080 } as RawConfig],
  ])('buildXrayConfig produces a structurally valid full config for %s', (_name, cfg) => {
    const res = buildXrayConfig(cfg);
    expect(res.ok).toBe(true);
    expect(res.errors).toBeUndefined();
    if (!res.xrayConfig) return;
    expect(Array.isArray(res.xrayConfig.inbounds)).toBe(true);
    const outbounds = res.xrayConfig.outbounds as Array<Record<string, unknown>>;
    expect(outbounds[0].tag).toBe('proxy');
    expect(outbounds.some((o) => o.protocol === 'freedom')).toBe(true);
    expect(validateXrayConfig(res.xrayConfig).ok).toBe(true);
    // Round-trip through JSON text.
    const parsed = parseOutboundJson(JSON.stringify(res.xrayConfig));
    expect(parsed.ok).toBe(true);
    expect(parsed.outbound).toEqual(outbounds[0]);
    expect(parsed.link).toBe(buildLink(parsed.config as RawConfig).link);
  });

  it('canonical config uses streamSettings.method, never legacy keys', () => {
    const res = buildXrayConfig(vlessTls);
    const text = JSON.stringify(res.xrayConfig);
    expect(text).toContain('"method":"websocket"');
    expect(text).not.toContain('"network"');
    expect(text).not.toContain('"vnext"');
    expect(text).not.toContain('"servers"');
  });

  it('parseOutboundJson accepts legacy vnext/servers/clients structures and upgrades them', () => {
    const legacyVless = {
      tag: 'proxy',
      protocol: 'vless',
      settings: {
        vnext: [{ address: 'example.com', port: 443, users: [{ id: UUID, encryption: 'none', flow: 'xtls-rprx-vision' }] }],
      },
      streamSettings: {
        network: 'tcp',
        security: 'tls',
        tlsSettings: { serverName: 'example.com' },
      },
    };
    const vless = parseOutboundJson(JSON.stringify({ outbounds: [legacyVless] }));
    expect(vless.ok).toBe(true);
    expect(vless.config).toMatchObject({
      protocol: 'vless', server: 'example.com', server_port: 443, network: 'raw', security: 'tls', flow: 'xtls-rprx-vision',
    });
    expect(vless.outbound?.settings).toEqual({
      address: 'example.com', port: 443, id: UUID, encryption: 'none', flow: 'xtls-rprx-vision',
    });

    const legacyVmess = {
      tag: 'proxy',
      protocol: 'vmess',
      settings: { vnext: [{ address: 'example.com', port: 443, users: [{ id: UUID, security: 'aes-128-gcm' }] }] },
      streamSettings: { network: 'ws', security: 'tls', tlsSettings: { serverName: 'example.com' }, wsSettings: { path: '/x' } },
    };
    const vmess = parseOutboundJson(JSON.stringify({ outbounds: [legacyVmess] }));
    expect(vmess.ok).toBe(true);
    expect(vmess.config).toMatchObject({ protocol: 'vmess', vmessSecurity: 'aes-128-gcm', network: 'websocket' });

    const legacySs = {
      tag: 'proxy',
      protocol: 'shadowsocks',
      settings: { servers: [{ address: 'example.com', port: 8388, method: 'aes-256-gcm', password: 'pw' }] },
    };
    const ss = parseOutboundJson(JSON.stringify({ outbounds: [legacySs] }));
    expect(ss.ok).toBe(true);
    expect(ss.outbound?.settings).toEqual({ address: 'example.com', port: 8388, method: 'aes-256-gcm', password: 'pw' });

    const legacyTrojan = {
      tag: 'proxy',
      protocol: 'trojan',
      settings: {
        server: { address: 'example.com', port: 443 },
        password: 'pw',
        network: 'ws',
        tlsSettings: { serverName: 'example.com' },
      },
    };
    const trojan = parseOutboundJson(JSON.stringify({ outbounds: [legacyTrojan] }));
    expect(trojan.ok).toBe(true);
    expect(trojan.config).toMatchObject({ protocol: 'trojan', server: 'example.com', server_port: 443 });
    expect(trojan.outbound?.streamSettings).toMatchObject({ method: 'websocket', security: 'tls' });
  });

  it('parseOutboundJson accepts legacy realitySettings.publicKey and emits password', () => {
    const legacy = {
      tag: 'proxy',
      protocol: 'vless',
      settings: { address: 'example.com', port: 443, id: UUID, encryption: 'none' },
      streamSettings: {
        method: 'raw',
        security: 'reality',
        realitySettings: { serverName: 'www.example.com', fingerprint: 'chrome', publicKey: PUBKEY, shortId: SHORT_ID, spiderX: '/' },
      },
    };
    const parsed = parseOutboundJson(JSON.stringify(legacy));
    expect(parsed.ok).toBe(true);
    const reality = (parsed.outbound?.streamSettings as Record<string, unknown>).realitySettings as Record<string, unknown>;
    expect(reality.password).toBe(PUBKEY);
    expect(reality.publicKey).toBeUndefined();
  });

  it('rejects invalid JSON, empty outbounds and non-canonical outbounds', () => {
    const badJson = parseOutboundJson('not json');
    expect(badJson.ok).toBe(false);
    expect(badJson.errors?.[0]).toContain('not valid JSON');
    const empty = parseOutboundJson('{"outbounds":[]}');
    expect(empty.ok).toBe(false);
    const nonCanonical = {
      outbounds: [{
        tag: 'proxy', protocol: 'shadowsocks',
        settings: { servers: [{ address: 'example.com', port: 8388, method: 'aes-256-gcm', password: 'pw' }] },
      }],
    };
    const check = validateXrayConfig(nonCanonical);
    expect(check.ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

describe('helpers', () => {
  it('validates UUIDs and ports', () => {
    expect(isValidUuid('not-a-uuid')).toBe(false);
    expect(isValidUuid(UUID)).toBe(true);
    expect(isValidPortValue(0)).toBe(false);
    expect(isValidPortValue(70000)).toBe(false);
    expect(isValidPortValue(443)).toBe(true);
  });

  it('validates server hosts and private ranges', () => {
    expect(isValidServerHost('example.com')).toBe(true);
    expect(isValidServerHost('sub.example.co.uk')).toBe(true);
    expect(isValidServerHost('1.1.1.1')).toBe(true);
    expect(isValidServerHost('999.1.1.1')).toBe(false);
    expect(isValidServerHost('2001:db8::1')).toBe(true);
    expect(isValidServerHost('bad host')).toBe(false);
    expect(isValidServerHost('http://example.com')).toBe(false);
    expect(isPrivateHost('10.0.0.1')).toBe(true);
    expect(isPrivateHost('172.20.1.1')).toBe(true);
    expect(isPrivateHost('192.168.1.1')).toBe(true);
    expect(isPrivateHost('127.0.0.1')).toBe(true);
    expect(isPrivateHost('localhost')).toBe(true);
    expect(isPrivateHost('example.com')).toBe(false);
    expect(isPrivateHost('8.8.8.8')).toBe(false);
  });

  it('normalizes transport aliases', () => {
    expect(normalizeTransport(undefined)).toBe('raw');
    expect(normalizeTransport('tcp')).toBe('raw');
    expect(normalizeTransport('ws')).toBe('websocket');
    expect(normalizeTransport('splithttp')).toBe('xhttp');
    expect(normalizeTransport('grpc')).toBe('grpc');
  });

  it('round-trips standard and URL-safe base64', () => {
    const input = 'p@ss:w/rd+==';
    expect(decodeBase64(encodeBase64(input))).toBe(input);
    expect(decodeBase64Url(encodeBase64Url(input))).toBe(input);
  });

  it('encodes and decodes ss:// credentials', () => {
    const cred = encodeSsCredential('aes-256-gcm', 'p@ss:w/rd+==');
    expect(cred).toBe(encodeBase64('aes-256-gcm:p@ss:w/rd+=='));
    const decoded = decodeSsCredential(cred);
    expect(decoded.method).toBe('aes-256-gcm');
    expect(decoded.password).toBe('p@ss:w/rd+==');
  });

  it('returns raw errors from validateConfig for unknown protocols', () => {
    // @ts-expect-error deliberately invalid protocol
    expect(validateConfig({ protocol: 'wireguard' }).ok).toBe(false);
    expect(validateConfig(null).ok).toBe(false);
  });
});
