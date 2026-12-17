// src/utils/configValidator.ts
//
// Single source of truth for validation, Xray-core v26 outbound JSON
// generation, full client config generation and share-link conversion.
//
// Canonical schema decisions (verified against Xray-core v26.11.9 source,
// official Project X docs and the real `xray run -test` binary):
//  * Outbound settings are flat: settings.address/port/id/password/method...
//  * Transport is described by streamSettings.method
//    ("raw" | "websocket" | "grpc" | "httpupgrade" | "xhttp").
//  * Transport security is streamSettings.security ("none" | "tls" | "reality").
//  * REALITY is a transport security mode, not a protocol.
//  * REALITY client settings use realitySettings.password for the client
//    public key (the old field name was "publicKey"; both are accepted when
//    importing, the generator emits "password").
//  * Shadowsocks raw model: server, server_port, method, password, name.
//    A UUID is never accepted as a Shadowsocks password, and a missing
//    password fails with exactly "Shadowsocks password is not specified.".
//  * Generated JSON is structurally validated before it is returned. The
//    binary (`xray run -test`) is the final authority and is run in CI.
//  * Share links are generated from the same validated, normalized model.

export type Protocol = 'vless' | 'vmess' | 'trojan' | 'shadowsocks' | 'socks' | 'http';
export type TransportMethod = 'raw' | 'websocket' | 'grpc' | 'httpupgrade' | 'xhttp';
export type StreamSecurity = 'none' | 'tls' | 'reality';

export const PROTOCOLS: Protocol[] = ['vless', 'vmess', 'trojan', 'shadowsocks', 'socks', 'http'];
export const TRANSPORT_METHODS: TransportMethod[] = ['raw', 'websocket', 'grpc', 'httpupgrade', 'xhttp'];
export const STREAM_SECURITIES: StreamSecurity[] = ['none', 'tls', 'reality'];
export const SS_METHODS = [
  'aes-128-gcm',
  'aes-256-gcm',
  'chacha20-poly1305',
  'chacha20-ietf-poly1305',
  'xchacha20-poly1305',
  'xchacha20-ietf-poly1305',
  '2022-blake3-aes-128-gcm',
  '2022-blake3-aes-256-gcm',
  '2022-blake3-chacha20-poly1305',
];
export const VMESS_SECURITIES = ['auto', 'aes-128-gcm', 'chacha20-poly1305'];
export const TLS_FINGERPRINTS = [
  'chrome', 'firefox', 'safari', 'ios', 'android', 'edge', '360', 'qq',
  'random', 'randomized', 'randomizednoalpn',
];
export const VLESS_FLOWS = ['xtls-rprx-vision'];

export interface RealityOptions {
  /** Client public key (x25519, 32 bytes, URL-safe base64 without padding). */
  publicKey?: string;
  shortId?: string;
  fingerprint?: string;
  spiderX?: string;
}

export interface RawConfig {
  id?: string;
  name?: string;
  protocol: Protocol;
  demo?: boolean;
  server?: string;
  /** Canonical port field (all protocols, including Shadowsocks). */
  server_port?: number;
  /** Legacy alias accepted on input, never emitted by normalizeConfig. */
  port?: number;
  uuid?: string;
  password?: string;
  username?: string;
  method?: string;
  encryption?: string;
  flow?: string;
  vmessSecurity?: string;
  network?: string;
  security?: string;
  /** Legacy alias for security accepted on input. */
  tls?: string;
  sni?: string;
  alpn?: string[];
  fingerprint?: string;
  realityOpts?: RealityOptions;
  wsPath?: string;
  wsHost?: string;
  grpcServiceName?: string;
  xhttpMode?: string;
  alterId?: number;
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  config?: RawConfig;
}

export interface BuildResult {
  ok: boolean;
  errors?: string[];
  /** Canonical proxy outbound object (Xray v26 schema). */
  outbound?: Record<string, unknown>;
  link?: string;
  config?: RawConfig;
}

export interface XrayBuildResult extends BuildResult {
  /** Complete runnable Xray client configuration. */
  xrayConfig?: Record<string, unknown>;
}

export interface ParseResult {
  ok: boolean;
  errors: string[];
  config?: RawConfig;
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

export const isBlank = (value: unknown): boolean => {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value.trim().length === 0;
  return false;
};

const clean = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const t = value.trim();
  return t.length ? t : undefined;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const HOSTNAME_RE = /^(?=.{1,253}$)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

export const isValidUuid = (value: unknown): value is string => {
  return typeof value === 'string' && UUID_RE.test(value.trim());
};

export const isValidPortValue = (value: unknown): value is number => {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 65535;
};

export const stripBrackets = (host: string): string => {
  const h = host.trim();
  return h.startsWith('[') && h.endsWith(']') ? h.slice(1, -1) : h;
};

export const formatHostForUri = (host: string): string => {
  const h = stripBrackets(host);
  return h.includes(':') ? `[${h}]` : h;
};

export const isValidIpv4 = (host: string): boolean => {
  const m = IPV4_RE.exec(host);
  if (!m) return false;
  return m.slice(1).every((part) => {
    if (part.length > 1 && part.startsWith('0')) return false;
    const n = Number(part);
    return n >= 0 && n <= 255;
  });
};

export const isValidIpv6 = (host: string): boolean => {
  if (!host.includes(':') || !/^[0-9a-fA-F:.]+$/.test(host)) return false;
  try {
    // WHATWG URL parser validates IPv6 literals.
    new URL(`http://[${host}]/`);
    return host.includes(':');
  } catch {
    return false;
  }
};

export const isValidServerHost = (value: unknown): value is string => {
  if (typeof value !== 'string') return false;
  const host = stripBrackets(value);
  if (!host || host.length > 253) return false;
  if (host.includes(':')) return isValidIpv6(host);
  if (IPV4_RE.test(host)) return isValidIpv4(host);
  return HOSTNAME_RE.test(host);
};

/** Private, loopback, link-local and CGNAT ranges (no TLS required there). */
export const isPrivateHost = (value: unknown): boolean => {
  if (typeof value !== 'string') return false;
  const h = stripBrackets(value).toLowerCase();
  if (!h) return false;
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local')) return true;
  if (IPV4_RE.test(h)) {
    const o = h.split('.').map(Number);
    if (o.some((n) => n > 255)) return false;
    if (o[0] === 10 || o[0] === 127 || o[0] === 0) return true;
    if (o[0] === 192 && o[1] === 168) return true;
    if (o[0] === 172 && o[1] >= 16 && o[1] <= 31) return true;
    if (o[0] === 169 && o[1] === 254) return true;
    if (o[0] === 100 && o[1] >= 64 && o[1] <= 127) return true;
    return false;
  }
  if (h.includes(':')) {
    const lower = h.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) return true;
    if (lower.startsWith('::ffff:127.')) return true;
  }
  return false;
};

export const resolvePort = (cfg: RawConfig): number | undefined => {
  if (typeof cfg.server_port === 'number') return cfg.server_port;
  if (typeof cfg.port === 'number') return cfg.port;
  return undefined;
};

const normalizePortInput = (cfg: RawConfig): number | undefined => {
  if (cfg.server_port !== undefined) return cfg.server_port;
  return cfg.port;
};

// ---------------------------------------------------------------------------
// Base64 helpers (standard and URL-safe)
// ---------------------------------------------------------------------------

const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
};

const base64ToBytes = (b64: string): Uint8Array => {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
};

export const encodeBase64 = (input: string): string => {
  return bytesToBase64(new TextEncoder().encode(input));
};

export const decodeBase64 = (input: string): string => {
  return new TextDecoder().decode(base64ToBytes(input.trim()));
};

export const encodeBase64Url = (input: string): string => {
  return encodeBase64(input).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const decodeBase64Url = (input: string): string => {
  let s = input.trim();
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4 !== 0) s += '=';
  return decodeBase64(s);
};

export const decodeBase64Tolerant = (input: string): string => {
  try {
    return decodeBase64(input);
  } catch {
    return decodeBase64Url(input);
  }
};

export const decodeBase64Bytes = (input: string): Uint8Array => {
  let s = input.trim().replace(/-/g, '+').replace(/_/g, '/');
  if (!s || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) throw new Error('Invalid base64');
  s = s.replace(/=+$/, '');
  if (s.length % 4 === 1) throw new Error('Invalid base64 length');
  s += '='.repeat((4 - (s.length % 4)) % 4);
  return base64ToBytes(s);
};

export const encodeSsCredential = (method: string, password: string): string => {
  return encodeBase64(`${method}:${password}`);
};

export const decodeSsCredential = (encoded: string): { method?: string; password?: string; error?: string } => {
  let decoded: string;
  try {
    decoded = decodeBase64Tolerant(encoded);
  } catch {
    return { error: 'ss:// credential is not valid base64' };
  }
  const sep = decoded.indexOf(':');
  if (sep <= 0 || sep === decoded.length - 1) {
    return { error: 'ss:// credential must be "method:password"' };
  }
  return { method: decoded.slice(0, sep), password: decoded.slice(sep + 1) };
};

// ---------------------------------------------------------------------------
// REALITY / Shadowsocks 2022 primitives
// ---------------------------------------------------------------------------

/** REALITY client public key: 32 bytes, URL-safe base64 without padding (43 chars). */
export const isValidRealityPublicKey = (value: unknown): value is string => {
  if (typeof value !== 'string') return false;
  if (!/^[A-Za-z0-9_-]{43}$/.test(value)) return false;
  try {
    return decodeBase64Bytes(value).length === 32;
  } catch {
    return false;
  }
};

export const isValidShortId = (value: unknown): boolean => {
  if (typeof value !== 'string') return false;
  if (value.length === 0) return true;
  if (value.length > 16 || value.length % 2 !== 0) return false;
  return /^[0-9a-fA-F]+$/.test(value);
};

export const ss2022KeyLength = (method: string): number | null => {
  if (method === '2022-blake3-aes-128-gcm') return 16;
  if (method === '2022-blake3-aes-256-gcm' || method === '2022-blake3-chacha20-poly1305') return 32;
  return null;
};

export const validateSs2022Password = (method: string, password: string): string | null => {
  const expected = ss2022KeyLength(method);
  if (expected === null) return null;
  const parts = password.split(':');
  for (const part of parts) {
    if (!part) {
      return `Shadowsocks 2022 password must contain base64 key(s) for ${method}`;
    }
    let len: number;
    try {
      len = decodeBase64Bytes(part).length;
    } catch {
      return `Shadowsocks 2022 password must be valid base64 for ${method}`;
    }
    if (len !== expected) {
      return `Shadowsocks 2022 password key must decode to ${expected} bytes for ${method}`;
    }
  }
  return null;
};

// ---------------------------------------------------------------------------
// Normalization
// ---------------------------------------------------------------------------

export const normalizeTransport = (value: unknown): string => {
  if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) return 'raw';
  const v = typeof value === 'string' ? value.trim().toLowerCase() : String(value);
  switch (v) {
    case 'raw':
    case 'tcp':
      return 'raw';
    case 'ws':
    case 'websocket':
      return 'websocket';
    case 'grpc':
      return 'grpc';
    case 'httpupgrade':
      return 'httpupgrade';
    case 'xhttp':
    case 'splithttp':
      return 'xhttp';
    default:
      return v;
  }
};

/** Canonical value written into streamSettings.method. */
export const xrayTransportMethod = (value: unknown): string => normalizeTransport(value);

/** Value used inside share links (v2rayNG / NekoBox speak tcp for raw). */
export const linkTransportType = (value: unknown): string => {
  const m = normalizeTransport(value);
  if (m === 'raw') return 'tcp';
  if (m === 'websocket') return 'ws';
  return m;
};

export const normalizeConfig = (cfg: RawConfig): RawConfig => {
  const protocol = cfg.protocol;
  const out: RawConfig = { ...cfg };
  if (protocol) out.protocol = protocol;
  if (out.id !== undefined) out.id = String(out.id);
  if (out.name !== undefined) {
    const t = out.name.trim();
    // Shadowsocks requires an explicit name; other protocols default below.
    out.name = t;
  }
  if (out.server !== undefined) out.server = stripBrackets(String(out.server).trim());

  const port = normalizePortInput(cfg);
  if (port !== undefined) out.server_port = port;
  delete out.port;

  const security = clean(cfg.security) ?? clean(cfg.tls) ?? 'none';
  out.security = security.toLowerCase();
  out.tls = out.security;
  out.network = normalizeTransport(cfg.network);

  out.sni = clean(cfg.sni);
  out.wsHost = clean(cfg.wsHost);
  out.wsPath = clean(cfg.wsPath) ? clean(cfg.wsPath) : (out.network === 'websocket' || out.network === 'httpupgrade' || out.network === 'xhttp' ? '/' : undefined);
  out.grpcServiceName = clean(cfg.grpcServiceName);
  out.xhttpMode = clean(cfg.xhttpMode)?.toLowerCase();
  out.fingerprint = clean(cfg.fingerprint)?.toLowerCase();

  if (Array.isArray(cfg.alpn)) {
    const alpn = cfg.alpn.map((v) => String(v).trim()).filter(Boolean);
    out.alpn = alpn.length ? alpn : undefined;
  } else {
    out.alpn = undefined;
  }

  if (cfg.realityOpts) {
    const rp = cfg.realityOpts;
    out.realityOpts = {
      publicKey: clean(rp.publicKey),
      shortId: typeof rp.shortId === 'string' ? rp.shortId.trim() : undefined,
      fingerprint: clean(rp.fingerprint)?.toLowerCase(),
      spiderX: clean(rp.spiderX),
    };
    if (out.security === 'reality') {
      if (!out.realityOpts.fingerprint && out.fingerprint) out.realityOpts.fingerprint = out.fingerprint;
      if (!out.realityOpts.spiderX) out.realityOpts.spiderX = '/';
    }
  } else if (out.security === 'reality') {
    out.realityOpts = { spiderX: '/', fingerprint: out.fingerprint };
  }

  if (protocol === 'vless') {
    out.encryption = clean(cfg.encryption) ?? 'none';
    out.flow = clean(cfg.flow)?.toLowerCase();
  } else {
    out.flow = undefined;
  }

  if (protocol === 'vmess') {
    const sec = clean(cfg.vmessSecurity)?.toLowerCase() ?? 'auto';
    out.vmessSecurity = sec === 'none' || sec === 'zero' ? 'auto' : sec;
  }

  if (protocol === 'shadowsocks') {
    out.method = clean(cfg.method)?.toLowerCase();
    if (typeof cfg.password === 'string') out.password = cfg.password;
  }

  if (protocol === 'socks' || protocol === 'http') {
    out.username = typeof cfg.username === 'string' ? cfg.username.trim() : cfg.username;
    if (typeof cfg.password === 'string') out.password = cfg.password;
  }

  if (!out.name && protocol !== 'shadowsocks') out.name = protocol;

  return out;
};

// ---------------------------------------------------------------------------
// Stream / security validation (VLESS, VMess, Trojan)
// ---------------------------------------------------------------------------

const validateRealityOptions = (cfg: RawConfig, label: string, errors: string[]) => {
  const rp = cfg.realityOpts;
  if (!rp || isBlank(rp.publicKey)) {
    errors.push(`${label} REALITY publicKey is required`);
  } else if (!isValidRealityPublicKey(rp.publicKey)) {
    errors.push(`${label} REALITY publicKey must be 32 bytes encoded as URL-safe base64 without padding`);
  }
  const fingerprint = rp?.fingerprint ?? '';
  if (!rp || isBlank(fingerprint)) {
    errors.push(`${label} REALITY fingerprint is required`);
  } else if (!TLS_FINGERPRINTS.includes(fingerprint)) {
    errors.push(`Unsupported REALITY fingerprint: ${fingerprint}`);
  }
  if (rp?.shortId !== undefined) {
    if (!isValidShortId(rp.shortId)) {
      errors.push(`${label} REALITY shortId must be an even-length hex string of at most 16 characters`);
    }
  }
  if (rp?.spiderX !== undefined && rp.spiderX !== '') {
    if (!rp.spiderX.startsWith('/')) errors.push(`${label} REALITY spiderX must be a path starting with "/"`);
  }
};

const validateTlsStream = (cfg: RawConfig, label: string, errors: string[]) => {
  const method = cfg.network as TransportMethod;
  const security = cfg.security as StreamSecurity;

  if (!TRANSPORT_METHODS.includes(method)) {
    errors.push(`${label} transport method must be one of: ${TRANSPORT_METHODS.join(', ')}`);
  }
  if (!STREAM_SECURITIES.includes(security)) {
    errors.push(`${label} security must be one of: ${STREAM_SECURITIES.join(', ')}`);
  }

  if (security === 'none') {
    if (!isPrivateHost(cfg.server)) {
      errors.push(`${label} without TLS or REALITY is only allowed for private or local servers`);
    }
  } else if (security === 'tls') {
    if (isBlank(cfg.sni)) errors.push(`${label} sni (serverName) is required for TLS`);
    if (cfg.fingerprint && !TLS_FINGERPRINTS.includes(cfg.fingerprint)) {
      errors.push(`Unsupported TLS fingerprint: ${cfg.fingerprint}`);
    }
  } else if (security === 'reality') {
    if (method !== 'raw' && method !== 'grpc' && method !== 'xhttp') {
      errors.push(`${label} REALITY only supports raw, grpc and xhttp transport methods`);
    }
    if (isBlank(cfg.sni)) errors.push(`${label} sni (serverName) is required for REALITY`);
    validateRealityOptions(cfg, label, errors);
  }

  if (method === 'grpc' && isBlank(cfg.grpcServiceName)) {
    errors.push(`${label} gRPC serviceName is required`);
  }
  if (method === 'httpupgrade' || method === 'xhttp') {
    if (!cfg.wsPath || !cfg.wsPath.startsWith('/')) {
      errors.push(`${label} ${method} path must start with "/"`);
    }
  }
  if (method === 'websocket') {
    if (!cfg.wsPath || !cfg.wsPath.startsWith('/')) {
      errors.push(`${label} WebSocket path must start with "/"`);
    }
  }
  if (method === 'xhttp' && cfg.xhttpMode && !['auto', 'packet-up', 'stream-up', 'stream-one'].includes(cfg.xhttpMode)) {
    errors.push(`${label} xhttp mode must be one of: auto, packet-up, stream-up, stream-one`);
  }
};

// ---------------------------------------------------------------------------
// Per-protocol validation
// ---------------------------------------------------------------------------

export function validateVlessConfig(input: RawConfig): ValidationResult {
  const cfg = normalizeConfig(input);
  const errors: string[] = [];
  if (isBlank(cfg.uuid)) errors.push('VLESS UUID is required');
  else if (!isValidUuid(cfg.uuid)) errors.push('VLESS UUID is invalid');
  if (isBlank(cfg.server)) errors.push('VLESS server is required');
  else if (!isValidServerHost(cfg.server)) errors.push('VLESS server must be a valid hostname or IP');
  if (!isValidPortValue(cfg.server_port)) errors.push('VLESS port must be an integer between 1 and 65535');
  if (cfg.encryption !== 'none') errors.push('VLESS encryption must be "none"');
  validateTlsStream(cfg, 'VLESS', errors);
  if (cfg.flow) {
    if (!VLESS_FLOWS.includes(cfg.flow)) {
      errors.push(`Unsupported VLESS flow: ${cfg.flow}`);
    } else {
      if (cfg.network !== 'raw') errors.push('VLESS flow xtls-rprx-vision requires raw transport');
      if (cfg.security !== 'tls' && cfg.security !== 'reality') {
        errors.push('VLESS flow xtls-rprx-vision requires TLS or REALITY');
      }
    }
  }
  return { ok: errors.length === 0, errors, config: cfg };
}

export function validateVmessConfig(input: RawConfig): ValidationResult {
  const cfg = normalizeConfig(input);
  const errors: string[] = [];
  if (isBlank(cfg.uuid)) errors.push('VMess UUID is required');
  else if (!isValidUuid(cfg.uuid)) errors.push('VMess UUID is invalid');
  if (isBlank(cfg.server)) errors.push('VMess server is required');
  else if (!isValidServerHost(cfg.server)) errors.push('VMess server must be a valid hostname or IP');
  if (!isValidPortValue(cfg.server_port)) errors.push('VMess port must be an integer between 1 and 65535');
  if (!cfg.vmessSecurity || !VMESS_SECURITIES.includes(cfg.vmessSecurity)) {
    errors.push(`VMess security must be one of: ${VMESS_SECURITIES.join(', ')}`);
  }
  if (cfg.security === 'reality') {
    errors.push('VMess does not support REALITY; share links used by v2rayNG and NekoBox cannot carry REALITY keys. Use VLESS or Trojan.');
  } else {
    validateTlsStream(cfg, 'VMess', errors);
  }
  if (cfg.alterId !== undefined && (typeof cfg.alterId !== 'number' || !Number.isInteger(cfg.alterId) || cfg.alterId < 0 || cfg.alterId > 16)) {
    errors.push('VMess alterId must be an integer between 0 and 16');
  }
  return { ok: errors.length === 0, errors, config: cfg };
}

export function validateTrojanConfig(input: RawConfig): ValidationResult {
  const cfg = normalizeConfig(input);
  const errors: string[] = [];
  if (isBlank(cfg.password)) errors.push('Trojan password is required');
  if (isBlank(cfg.server)) errors.push('Trojan server is required');
  else if (!isValidServerHost(cfg.server)) errors.push('Trojan server must be a valid hostname or IP');
  if (!isValidPortValue(cfg.server_port)) errors.push('Trojan port must be an integer between 1 and 65535');
  validateTlsStream(cfg, 'Trojan', errors);
  return { ok: errors.length === 0, errors, config: cfg };
}

export function validateShadowsocksConfig(input: RawConfig): ValidationResult {
  const cfg = normalizeConfig(input);
  const errors: string[] = [];
  if (isBlank(cfg.server)) errors.push('Shadowsocks server is required');
  else if (!isValidServerHost(cfg.server)) errors.push('Shadowsocks server must be a valid hostname or IP');
  if (!isValidPortValue(cfg.server_port)) errors.push('Shadowsocks port must be an integer between 1 and 65535');
  if (isBlank(cfg.method)) errors.push('Shadowsocks method is required');
  else if (!SS_METHODS.includes(cfg.method as string)) errors.push(`Unsupported Shadowsocks method: ${cfg.method}`);
  const password = cfg.password ?? '';
  if (isBlank(password)) {
    errors.push('Shadowsocks password is not specified.');
  } else if (isValidUuid(password)) {
    errors.push('Shadowsocks password must not be a UUID');
  } else if (cfg.method && SS_METHODS.includes(cfg.method)) {
    const keyError = validateSs2022Password(cfg.method, password);
    if (keyError) errors.push(keyError);
  }
  if (isBlank(cfg.name)) errors.push('Shadowsocks name is required');
  return { ok: errors.length === 0, errors, config: cfg };
}

const validateCredentialProtocol = (input: RawConfig, label: string): ValidationResult => {
  const cfg = normalizeConfig(input);
  const errors: string[] = [];
  if (isBlank(cfg.server)) errors.push(`${label} server is required`);
  else if (!isValidServerHost(cfg.server)) errors.push(`${label} server must be a valid hostname or IP`);
  if (!isValidPortValue(cfg.server_port)) errors.push(`${label} port must be an integer between 1 and 65535`);
  const hasUser = !isBlank(cfg.username);
  const hasPass = !isBlank(cfg.password);
  if (hasUser !== hasPass) errors.push(`${label} username and password must both be provided or both be empty`);
  return { ok: errors.length === 0, errors, config: cfg };
};

export function validateSocksConfig(input: RawConfig): ValidationResult {
  return validateCredentialProtocol(input, 'SOCKS');
}

export function validateHttpConfig(input: RawConfig): ValidationResult {
  return validateCredentialProtocol(input, 'HTTP');
}

const VALIDATORS: Record<Protocol, (cfg: RawConfig) => ValidationResult> = {
  vless: validateVlessConfig,
  vmess: validateVmessConfig,
  trojan: validateTrojanConfig,
  shadowsocks: validateShadowsocksConfig,
  socks: validateSocksConfig,
  http: validateHttpConfig,
};

export const validateConfig = (cfg: RawConfig | null | undefined): ValidationResult => {
  if (!cfg || typeof cfg !== 'object') return { ok: false, errors: ['Config is required'] };
  if (!cfg.protocol || !PROTOCOLS.includes(cfg.protocol as Protocol)) {
    return { ok: false, errors: [`Unknown protocol: ${String(cfg.protocol)}`] };
  }
  return VALIDATORS[cfg.protocol](cfg);
};

export const validateAllConfigs = (configs: RawConfig[]): ValidationResult[] => {
  return configs.map((cfg) => validateConfig(cfg));
};

// ---------------------------------------------------------------------------
// Canonical Xray v26 outbound builders
// ---------------------------------------------------------------------------

const buildStreamSettings = (cfg: RawConfig): Record<string, unknown> | undefined => {
  if (cfg.protocol !== 'vless' && cfg.protocol !== 'vmess' && cfg.protocol !== 'trojan') return undefined;
  const method = xrayTransportMethod(cfg.network);
  const security = cfg.security ?? 'none';
  const stream: Record<string, unknown> = { method, security };

  if (security === 'tls') {
    const tls: Record<string, unknown> = { serverName: cfg.sni };
    if (cfg.fingerprint) tls.fingerprint = cfg.fingerprint;
    if (cfg.alpn && cfg.alpn.length) tls.alpn = cfg.alpn;
    stream.tlsSettings = tls;
  } else if (security === 'reality') {
    const rp = cfg.realityOpts ?? {};
    const reality: Record<string, unknown> = {
      serverName: cfg.sni,
      fingerprint: rp.fingerprint,
      password: rp.publicKey,
      spiderX: rp.spiderX || '/',
    };
    if (rp.shortId) reality.shortId = rp.shortId;
    else reality.shortId = '';
    stream.realitySettings = reality;
  }

  if (method === 'websocket') {
    const ws: Record<string, unknown> = { path: cfg.wsPath || '/' };
    if (cfg.wsHost) ws.host = cfg.wsHost;
    stream.wsSettings = ws;
  } else if (method === 'grpc') {
    stream.grpcSettings = { serviceName: cfg.grpcServiceName };
  } else if (method === 'httpupgrade') {
    const hu: Record<string, unknown> = { path: cfg.wsPath || '/' };
    if (cfg.wsHost) hu.host = cfg.wsHost;
    stream.httpupgradeSettings = hu;
  } else if (method === 'xhttp') {
    const xhttp: Record<string, unknown> = { path: cfg.wsPath || '/', mode: cfg.xhttpMode || 'auto' };
    if (cfg.wsHost) xhttp.host = cfg.wsHost;
    stream.xhttpSettings = xhttp;
  }
  return stream;
};

const buildProxyOutboundFromValidated = (c: RawConfig): Record<string, unknown> => {
  const port = resolvePort(c);
  let settings: Record<string, unknown>;
  switch (c.protocol) {
    case 'vless':
      settings = {
        address: c.server,
        port,
        id: c.uuid,
        encryption: 'none',
      };
      if (c.flow) settings.flow = c.flow;
      break;
    case 'vmess':
      settings = {
        address: c.server,
        port,
        id: c.uuid,
        security: c.vmessSecurity || 'auto',
      };
      break;
    case 'trojan':
      settings = { address: c.server, port, password: c.password };
      break;
    case 'shadowsocks':
      settings = { address: c.server, port, method: c.method, password: c.password };
      break;
    case 'socks':
    case 'http':
      settings = { address: c.server, port };
      if (!isBlank(c.username)) {
        settings.user = c.username;
        settings.pass = c.password;
      }
      break;
    default:
      throw new Error(`Unsupported protocol: ${String(c.protocol)}`);
  }
  const outbound: Record<string, unknown> = {
    tag: 'proxy',
    protocol: c.protocol,
    settings,
  };
  const stream = buildStreamSettings(c);
  if (stream) outbound.streamSettings = stream;
  return outbound;
};

const buildOutboundFromRaw = (cfg: RawConfig): BuildResult & { outboundInternal?: Record<string, unknown> } => {
  const vr = validateConfig(cfg);
  if (!vr.ok || !vr.config) return { ok: false, errors: vr.errors };
  const c = vr.config;
  const outbound = buildProxyOutboundFromValidated(c);
  const linkResult = buildLinkFromValidated(c);
  return {
    ok: true,
    outbound,
    outboundInternal: outbound,
    link: linkResult.ok ? linkResult.link : undefined,
    errors: linkResult.ok ? undefined : linkResult.errors,
    config: c,
  };
};

export const buildShadowsocksOutbound = (cfg: RawConfig): BuildResult => {
  const r = buildOutboundFromRaw({ ...cfg, protocol: 'shadowsocks' });
  return { ok: r.ok, errors: r.errors, outbound: r.outbound, link: r.link, config: r.config };
};

export const buildVlessOutbound = (cfg: RawConfig): BuildResult => {
  const r = buildOutboundFromRaw({ ...cfg, protocol: 'vless' });
  return { ok: r.ok, errors: r.errors, outbound: r.outbound, link: r.link, config: r.config };
};

export const buildVmessOutbound = (cfg: RawConfig): BuildResult => {
  const r = buildOutboundFromRaw({ ...cfg, protocol: 'vmess' });
  return { ok: r.ok, errors: r.errors, outbound: r.outbound, link: r.link, config: r.config };
};

export const buildTrojanOutbound = (cfg: RawConfig): BuildResult => {
  const r = buildOutboundFromRaw({ ...cfg, protocol: 'trojan' });
  return { ok: r.ok, errors: r.errors, outbound: r.outbound, link: r.link, config: r.config };
};

/** Builds the canonical proxy outbound for any supported protocol. */
export const buildOutbound = (cfg: RawConfig): BuildResult => {
  if (!cfg || !cfg.protocol || !PROTOCOLS.includes(cfg.protocol as Protocol)) {
    return { ok: false, errors: ['Unknown protocol'] };
  }
  const r = buildOutboundFromRaw(cfg);
  return { ok: r.ok, errors: r.errors, outbound: r.outbound, link: r.link, config: r.config };
};

// ---------------------------------------------------------------------------
// Share links
// ---------------------------------------------------------------------------

const appendTransportLinkParams = (params: URLSearchParams, cfg: RawConfig) => {
  const method = normalizeTransport(cfg.network);
  params.set('type', linkTransportType(method));
  if (method === 'websocket' || method === 'httpupgrade' || method === 'xhttp') {
    params.set('path', cfg.wsPath || '/');
    if (cfg.wsHost) params.set('host', cfg.wsHost);
    if (method === 'xhttp') params.set('mode', cfg.xhttpMode || 'auto');
  } else if (method === 'grpc') {
    params.set('serviceName', cfg.grpcServiceName as string);
  }
};

const appendStreamLinkParams = (params: URLSearchParams, cfg: RawConfig) => {
  const security = cfg.security ?? 'none';
  params.set('security', security);
  if (security === 'tls') {
    if (cfg.sni) params.set('sni', cfg.sni);
    if (cfg.fingerprint) params.set('fp', cfg.fingerprint);
    if (cfg.alpn && cfg.alpn.length) params.set('alpn', cfg.alpn.join(','));
  } else if (security === 'reality') {
    if (cfg.sni) params.set('sni', cfg.sni);
    const rp = cfg.realityOpts ?? {};
    if (rp.publicKey) params.set('pbk', rp.publicKey);
    if (rp.shortId) params.set('sid', rp.shortId);
    if (rp.fingerprint) params.set('fp', rp.fingerprint);
    if (rp.spiderX) params.set('spx', rp.spiderX);
  }
};

const buildLinkFromValidated = (c: RawConfig): BuildResult => {
  const name = c.name || c.protocol;
  const host = formatHostForUri(c.server as string);
  const port = resolvePort(c);
  switch (c.protocol) {
    case 'vless': {
      const params = new URLSearchParams();
      params.set('encryption', 'none');
      appendStreamLinkParams(params, c);
      if (c.flow) params.set('flow', c.flow);
      appendTransportLinkParams(params, c);
      return {
        ok: true,
        link: `vless://${encodeURIComponent(c.uuid as string)}@${host}:${port}?${params.toString()}#${encodeURIComponent(name)}`,
      };
    }
    case 'vmess': {
      const method = normalizeTransport(c.network);
      const obj: Record<string, string> = {
        v: '2',
        ps: name,
        add: c.server as string,
        port: String(port),
        id: c.uuid as string,
        aid: '0',
        scy: c.vmessSecurity || 'auto',
        net: linkTransportType(method),
        type: 'none',
        host: '',
        path: '',
        tls: c.security === 'tls' ? 'tls' : '',
        sni: '',
        alpn: '',
        fp: '',
      };
      if (method === 'websocket' || method === 'httpupgrade' || method === 'xhttp') {
        obj.host = c.wsHost || '';
        obj.path = c.wsPath || '/';
      } else if (method === 'grpc') {
        obj.path = c.grpcServiceName || '';
        obj.host = '';
        obj.type = '';
      }
      if (c.security === 'tls') {
        obj.sni = c.sni || '';
        obj.fp = c.fingerprint || '';
        obj.alpn = (c.alpn ?? []).join(',');
      }
      return { ok: true, link: `vmess://${encodeBase64(JSON.stringify(obj))}` };
    }
    case 'trojan': {
      const params = new URLSearchParams();
      appendStreamLinkParams(params, c);
      appendTransportLinkParams(params, c);
      return {
        ok: true,
        link: `trojan://${encodeURIComponent(c.password as string)}@${host}:${port}?${params.toString()}#${encodeURIComponent(name)}`,
      };
    }
    case 'shadowsocks': {
      const cred = encodeBase64Url(`${c.method}:${c.password}`);
      return { ok: true, link: `ss://${cred}@${host}:${port}#${encodeURIComponent(name)}` };
    }
    case 'socks': {
      if (!isBlank(c.username)) {
        const cred = encodeBase64Url(`${c.username}:${c.password}`);
        return { ok: true, link: `socks://${cred}@${host}:${port}#${encodeURIComponent(name)}` };
      }
      return { ok: true, link: `socks://${host}:${port}#${encodeURIComponent(name)}` };
    }
    case 'http': {
      const auth = !isBlank(c.username)
        ? `${encodeURIComponent(c.username as string)}:${encodeURIComponent(c.password as string)}@`
        : '';
      return { ok: true, link: `http://${auth}${host}:${port}#${encodeURIComponent(name)}` };
    }
    default:
      return { ok: false, errors: [`Unknown protocol: ${String(c.protocol)}`] };
  }
};

export const buildLink = (cfg: RawConfig): BuildResult => {
  const vr = validateConfig(cfg);
  if (!vr.ok || !vr.config) return { ok: false, errors: vr.errors };
  const r = buildLinkFromValidated(vr.config);
  return { ...r, config: vr.config };
};

// ---------------------------------------------------------------------------
// Full Xray client config
// ---------------------------------------------------------------------------

const deepEqual = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((v, i) => deepEqual(v, b[i]));
  }
  if (typeof a === 'object' && typeof b === 'object') {
    const ak = Object.keys(a as Record<string, unknown>).filter((k) => (a as Record<string, unknown>)[k] !== undefined);
    const bk = Object.keys(b as Record<string, unknown>).filter((k) => (b as Record<string, unknown>)[k] !== undefined);
    if (ak.length !== bk.length) return false;
    return ak.every((k) => deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
  }
  return false;
};

export const buildXrayConfigObject = (cfg: RawConfig): XrayBuildResult => {
  const built = buildOutboundFromRaw(cfg);
  if (!built.ok || !built.outbound || !built.config) {
    return { ok: false, errors: built.errors ?? ['Invalid configuration'] };
  }
  if (!built.link) {
    return { ok: false, errors: built.errors ?? ['Cannot build a share link for this configuration'] };
  }
  const xrayConfig: Record<string, unknown> = {
    log: { loglevel: 'warning' },
    inbounds: [
      {
        tag: 'socks-in',
        listen: '127.0.0.1',
        port: 10808,
        protocol: 'socks',
        settings: { auth: 'noauth', udp: true },
      },
      {
        tag: 'http-in',
        listen: '127.0.0.1',
        port: 10809,
        protocol: 'http',
        settings: {},
      },
    ],
    outbounds: [
      built.outbound,
      { tag: 'direct', protocol: 'freedom', settings: {} },
      { tag: 'block', protocol: 'blackhole', settings: {} },
    ],
  };
  const check = validateXrayConfig(xrayConfig);
  if (!check.ok) return { ok: false, errors: check.errors };
  return {
    ok: true,
    outbound: built.outbound,
    xrayConfig,
    link: built.link,
    errors: built.errors,
    config: built.config,
  };
};

/** Builds and validates a complete Xray client config plus its share link. */
export const buildXrayConfig = (cfg: RawConfig): XrayBuildResult => buildXrayConfigObject(cfg);

// ---------------------------------------------------------------------------
// Import: outbound / full Xray config JSON
// ---------------------------------------------------------------------------

const asRecord = (value: unknown): Record<string, unknown> | null => {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
};

const asArray = (value: unknown): unknown[] | null => (Array.isArray(value) ? value : null);

const nonEmptyString = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() ? value.trim() : undefined);

const parseAlpnValue = (value: unknown): string[] | undefined => {
  if (Array.isArray(value)) {
    const list = value.map((v) => String(v).trim()).filter(Boolean);
    return list.length ? list : undefined;
  }
  if (typeof value === 'string') {
    const list = value.split(',').map((v) => v.trim()).filter(Boolean);
    return list.length ? list : undefined;
  }
  return undefined;
};

const mapStreamSettings = (
  outbound: Record<string, unknown>,
  settings: Record<string, unknown>,
): Partial<RawConfig> => {
  const stream = asRecord(outbound.streamSettings) ?? {};
  const legacyTls = asRecord(settings.tlsSettings) ?? {};
  const networkRaw = stream.method ?? stream.network ?? settings.network;
  const network = normalizeTransport(networkRaw);
  const explicitSecurity = nonEmptyString(stream.security) ?? nonEmptyString(settings.tls) ?? nonEmptyString(settings.security);
  // Some legacy Trojan configs carried only \"tlsSettings\" inside \"settings\"
  // without an explicit \"security\" value.
  const securityRaw = explicitSecurity ?? (Object.keys(legacyTls).length > 0 ? 'tls' : 'none');
  const security = securityRaw.toLowerCase();
  const tlsSettings = asRecord(stream.tlsSettings) ?? legacyTls;
  const realitySettings = asRecord(stream.realitySettings);
  const wsSettings = asRecord(stream.wsSettings);
  const grpcSettings = asRecord(stream.grpcSettings);
  const httpupgradeSettings = asRecord(stream.httpupgradeSettings);
  const xhttpSettings = asRecord(stream.xhttpSettings) ?? asRecord(stream.splithttpSettings);

  const out: Partial<RawConfig> = {
    network,
    security,
  };

  const wsHeaders = wsSettings ? asRecord(wsSettings.headers) : null;
  const wsHeadersHost = wsHeaders
    ? nonEmptyString(wsHeaders.Host) ?? nonEmptyString(wsHeaders.host)
    : undefined;

  if (security === 'reality' && realitySettings) {
    out.sni = nonEmptyString(realitySettings.serverName);
    out.realityOpts = {
      // Current docs name the client public key field "password";
      // "publicKey" is the legacy name. Accept both.
      publicKey: nonEmptyString(realitySettings.password) ?? nonEmptyString(realitySettings.publicKey),
      shortId: typeof realitySettings.shortId === 'string' ? realitySettings.shortId : undefined,
      fingerprint: nonEmptyString(realitySettings.fingerprint)?.toLowerCase(),
      spiderX: nonEmptyString(realitySettings.spiderX),
    };
  } else if (security === 'tls') {
    out.sni = nonEmptyString(tlsSettings.serverName);
    out.fingerprint = nonEmptyString(tlsSettings.fingerprint)?.toLowerCase();
    out.alpn = parseAlpnValue(tlsSettings.alpn);
  }

  if (network === 'websocket' && wsSettings) {
    out.wsPath = nonEmptyString(wsSettings.path);
    out.wsHost = nonEmptyString(wsSettings.host) ?? wsHeadersHost;
  } else if (network === 'httpupgrade' && httpupgradeSettings) {
    out.wsPath = nonEmptyString(httpupgradeSettings.path);
    out.wsHost = nonEmptyString(httpupgradeSettings.host);
  } else if (network === 'xhttp' && xhttpSettings) {
    out.wsPath = nonEmptyString(xhttpSettings.path);
    out.wsHost = nonEmptyString(xhttpSettings.host);
    out.xhttpMode = nonEmptyString(xhttpSettings.mode)?.toLowerCase();
  } else if (network === 'grpc' && grpcSettings) {
    out.grpcServiceName = nonEmptyString(grpcSettings.serviceName);
  }

  return out;
};

const mapOutboundToRawConfig = (outbound: Record<string, unknown>): RawConfig | null => {
  const protocol = outbound.protocol;
  if (typeof protocol !== 'string' || !PROTOCOLS.includes(protocol as Protocol)) return null;
  const settings = asRecord(outbound.settings);
  if (!settings) return null;
  const tag = nonEmptyString(outbound.tag);
  const base: Partial<RawConfig> = { protocol: protocol as Protocol, name: tag };

  // Legacy user arrays: vnext[0].users[0] (VLESS/VMess) or clients[0] (old VMess).
  let nestedServer: Record<string, unknown> | null = null;
  let nestedUser: Record<string, unknown> | null = null;
  const vnext = asArray(settings.vnext);
  if (vnext && vnext.length) {
    nestedServer = asRecord(vnext[0]);
    const users = nestedServer ? asArray(nestedServer.users) : null;
    if (users && users.length) nestedUser = asRecord(users[0]);
  }
  const clients = asArray(settings.clients);
  if (!nestedUser && clients && clients.length) nestedUser = asRecord(clients[0]);
  const servers = asArray(settings.servers);
  if (!nestedServer && servers && servers.length) nestedServer = asRecord(servers[0]);

  const legacyServerObj = asRecord(settings.server);

  if (protocol === 'vless' || protocol === 'vmess') {
    const src = nestedServer && (nestedServer.address !== undefined || nestedUser) ? nestedServer : settings;
    const userSrc = nestedUser ?? settings;
    const address = nonEmptyString(src.address);
    const port = typeof src.port === 'number' ? src.port : Number(src.port);
    const id = nonEmptyString(userSrc.id);
    if (!address || !Number.isFinite(port) || !id) return null;
    const mapped: RawConfig = {
      ...base,
      protocol: protocol as Protocol,
      server: address,
      server_port: port,
      uuid: id,
      ...mapStreamSettings(outbound, settings),
    };
    if (protocol === 'vless') {
      mapped.encryption = nonEmptyString(userSrc.encryption) ?? 'none';
      mapped.flow = nonEmptyString(userSrc.flow)?.toLowerCase();
    } else {
      mapped.vmessSecurity = nonEmptyString(userSrc.security)?.toLowerCase() ?? 'auto';
    }
    return mapped;
  }

  if (protocol === 'trojan') {
    // Current canonical: flat settings.address/port/password.
    // Legacy: settings.server.address/port + password + settings.network/tlsSettings.
    let address = nonEmptyString(settings.address);
    let port = typeof settings.port === 'number' ? settings.port : Number(settings.port);
    let password = typeof settings.password === 'string' ? settings.password : undefined;
    if ((!address || !Number.isFinite(port) || password === undefined) && legacyServerObj) {
      address = address ?? nonEmptyString(legacyServerObj.address);
      if (!Number.isFinite(port) || port === 0) {
        port = typeof legacyServerObj.port === 'number' ? legacyServerObj.port : Number(legacyServerObj.port);
      }
      if (password === undefined && typeof legacyServerObj.password === 'string') password = legacyServerObj.password;
    }
    if ((!address || !Number.isFinite(port) || password === undefined) && nestedServer) {
      address = address ?? nonEmptyString(nestedServer.address);
      if (!Number.isFinite(port) || port === 0) {
        port = typeof nestedServer.port === 'number' ? nestedServer.port : Number(nestedServer.port);
      }
      if (password === undefined) {
        password = typeof nestedServer.password === 'string'
          ? nestedServer.password
          : (nestedUser && typeof nestedUser.password === 'string' ? nestedUser.password : undefined);
      }
    }
    if (!address || !Number.isFinite(port) || password === undefined) return null;
    const mapped: RawConfig = {
      ...base,
      protocol: 'trojan',
      server: address,
      server_port: port,
      password,
    };
    const streamFields = mapStreamSettings(outbound, settings);
    const merged: RawConfig = {
      ...mapped,
      ...streamFields,
      // Legacy Trojan had tlsSettings/sni inside "settings".
      sni: streamFields.sni ?? nonEmptyString(settings.sni),
    };
    return merged;
  }

  if (protocol === 'shadowsocks') {
    let src: Record<string, unknown> | null = settings;
    if (typeof settings.address !== 'string') src = nestedServer;
    if (!src) return null;
    const address = nonEmptyString(src.address);
    const port = typeof src.port === 'number' ? src.port : Number(src.port);
    const method = nonEmptyString(src.method);
    const password = typeof src.password === 'string' ? src.password : undefined;
    if (!address || !Number.isFinite(port) || !method || password === undefined) return null;
    return {
      ...base,
      protocol: 'shadowsocks',
      server: address,
      server_port: port,
      method,
      password,
    };
  }

  // socks / http
  const address = nonEmptyString(settings.address) ?? (nestedServer ? nonEmptyString(nestedServer.address) : undefined);
  const port = typeof settings.port === 'number' ? settings.port : Number(settings.port ?? nestedServer?.port);
  if (!address || !Number.isFinite(port)) return null;
  const user = typeof settings.user === 'string' ? settings.user : undefined;
  const pass = typeof settings.pass === 'string' ? settings.pass : undefined;
  return {
    ...base,
    protocol: protocol as Protocol,
    server: address,
    server_port: port,
    username: user,
    password: pass,
  };
};

/** Structural validation of a complete Xray client config (not a connectivity test). */
export const validateXrayConfig = (value: unknown): { ok: boolean; errors: string[] } => {
  const errors: string[] = [];
  const root = asRecord(value);
  if (!root) return { ok: false, errors: ['Xray config must be a JSON object'] };
  const outbounds = asArray(root.outbounds);
  if (!outbounds || outbounds.length === 0) return { ok: false, errors: ['Xray config must contain a non-empty "outbounds" array'] };
  const proxyEntry = outbounds.find((entry) => {
    const rec = asRecord(entry);
    return rec !== null && rec.tag === 'proxy';
  });
  const proxy = asRecord(proxyEntry);
  if (!proxy) return { ok: false, errors: ['Xray config must contain an outbound with tag "proxy"'] };
  if (typeof proxy.protocol !== 'string' || !PROTOCOLS.includes(proxy.protocol as Protocol)) {
    return { ok: false, errors: [`Invalid proxy protocol: ${String(proxy.protocol)}`] };
  }
  const mapped = mapOutboundToRawConfig(proxy);
  if (!mapped) return { ok: false, errors: ['Cannot map proxy outbound to the supported Xray schema'] };
  const vr = validateConfig(mapped);
  if (!vr.ok || !vr.config) return { ok: false, errors: vr.errors };
  const canonical = buildProxyOutboundFromValidated(vr.config);
  if (!deepEqual(canonical, proxy)) {
    return { ok: false, errors: ['Proxy outbound is not in canonical Xray-core v26 structure'] };
  }
  const inbounds = root.inbounds;
  if (inbounds !== undefined && (!Array.isArray(inbounds) || inbounds.length === 0)) {
    errors.push('"inbounds" must be a non-empty array when present');
  }
  return { ok: errors.length === 0, errors };
};

export const parseOutboundJson = (text: string): BuildResult => {
  const fail = (errors: string[]): BuildResult => ({ ok: false, errors });
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return fail([`JSON is not valid JSON: ${(err as Error).message}`]);
  }
  const root = asRecord(parsed);
  if (!root) return fail(['JSON root must be an object']);

  let proxy: Record<string, unknown> | null = null;
  if (Array.isArray(root.outbounds)) {
    const entries = root.outbounds as unknown[];
    const byTag = entries.find((entry) => {
      const rec = asRecord(entry);
      return rec !== null && rec.tag === 'proxy';
    });
    proxy = asRecord(byTag);
    if (!proxy) {
      const firstProxyProtocol = entries.find((entry) => {
        const rec = asRecord(entry);
        return rec !== null && typeof rec.protocol === 'string' && PROTOCOLS.includes(rec.protocol as Protocol);
      });
      proxy = asRecord(firstProxyProtocol);
    }
    if (!proxy) return fail(['No proxy outbound found in "outbounds"']);
  } else if (typeof root.protocol === 'string' && asRecord(root.settings)) {
    proxy = root;
  } else {
    return fail(['Expected an Xray config with "outbounds" or a single outbound object with "protocol" and "settings"']);
  }

  if (!PROTOCOLS.includes(proxy.protocol as Protocol)) {
    return fail([`Unsupported protocol: ${String(proxy.protocol)}`]);
  }
  const mapped = mapOutboundToRawConfig(proxy);
  if (!mapped) return fail([`Cannot map outbound with protocol ${String(proxy.protocol)}`]);
  const built = buildOutboundFromRaw(mapped);
  if (!built.ok || !built.outbound || !built.config) {
    return fail(built.errors ?? ['Invalid outbound configuration']);
  }
  return {
    ok: true,
    errors: built.errors,
    outbound: built.outbound,
    link: built.link,
    config: built.config,
  };
};

// ---------------------------------------------------------------------------
// Import: share links
// ---------------------------------------------------------------------------

const safeDecode = (value: string): string | undefined => {
  try {
    return decodeURIComponent(value);
  } catch {
    return undefined;
  }
};

const parseHostPort = (hostPort: string): { host?: string; port?: number; error?: string } => {
  const hp = hostPort.trim();
  if (!hp) return { error: 'host:port is required' };
  if (hp.startsWith('[')) {
    const end = hp.indexOf(']');
    if (end < 0) return { error: 'invalid IPv6 host' };
    const host = hp.slice(1, end);
    const rest = hp.slice(end + 1);
    if (!rest.startsWith(':')) return { error: 'port is required' };
    const port = Number(rest.slice(1));
    return { host, port };
  }
  const colon = hp.lastIndexOf(':');
  if (colon <= 0) return { error: 'host:port is required' };
  const host = hp.slice(0, colon);
  if (host.includes(':')) return { error: 'IPv6 host must be wrapped in [brackets]' };
  const port = Number(hp.slice(colon + 1));
  return { host, port };
};

const parseUrlParams = (params: URLSearchParams): Partial<RawConfig> & { error?: string } => {
  const out: Partial<RawConfig> & { error?: string } = {};
  const type = params.get('type');
  out.network = normalizeTransport(type ?? 'raw');
  const security = (params.get('security') ?? 'none').toLowerCase();
  out.security = security;
  out.sni = nonEmptyString(params.get('sni'));
  out.alpn = parseAlpnValue(params.get('alpn'));
  const headerType = params.get('headerType');
  if (headerType && headerType !== 'none') {
    return { error: `Unsupported headerType: ${headerType}` };
  }
  const path = nonEmptyString(params.get('path'));
  const host = nonEmptyString(params.get('host'));
  if (out.network === 'grpc') {
    out.grpcServiceName = nonEmptyString(params.get('serviceName'));
  } else {
    out.wsPath = path;
    out.wsHost = host;
  }
  if (out.network === 'xhttp') out.xhttpMode = nonEmptyString(params.get('mode'))?.toLowerCase();
  const fp = nonEmptyString(params.get('fp'))?.toLowerCase();
  if (security === 'reality') {
    out.realityOpts = {
      publicKey: nonEmptyString(params.get('pbk')),
      shortId: params.get('sid') ?? undefined,
      fingerprint: fp,
      spiderX: nonEmptyString(params.get('spx')),
    };
  } else if (security === 'tls') {
    out.fingerprint = fp;
  }
  return out;
};

export const parseVlessLink = (link: string): ParseResult => {
  const errors: string[] = [];
  try {
    const u = new URL(link.trim());
    if (u.protocol !== 'vless:') return { ok: false, errors: ['Link must start with vless://'] };
    const uuid = safeDecode(u.username);
    if (!uuid) errors.push('VLESS link must contain a UUID in userinfo');
    const server = stripBrackets(u.hostname);
    const port = Number(u.port);
    const query = parseUrlParams(u.searchParams);
    if (query.error) errors.push(query.error);
    const name = u.hash ? safeDecode(u.hash.slice(1)) : undefined;
    const cfg: RawConfig = {
      protocol: 'vless',
      name: name || 'VLESS',
      server,
      server_port: port,
      uuid,
      encryption: nonEmptyString(u.searchParams.get('encryption')) ?? 'none',
      flow: nonEmptyString(u.searchParams.get('flow'))?.toLowerCase(),
      ...query,
    };
    if (!isValidUuid(cfg.uuid)) errors.push('VLESS UUID is invalid');
    return { ok: errors.length === 0, errors, config: cfg };
  } catch (err) {
    return { ok: false, errors: [`Invalid VLESS link: ${(err as Error).message}`] };
  }
};

export const parseTrojanLink = (link: string): ParseResult => {
  const errors: string[] = [];
  try {
    const u = new URL(link.trim());
    if (u.protocol !== 'trojan:') return { ok: false, errors: ['Link must start with trojan://'] };
    const rawUser = u.username;
    if (!rawUser && u.password) {
      errors.push('Trojan link must place the password before "@" (trojan://password@host:port), not after ":"');
    }
    const password = safeDecode(rawUser);
    if (!password && !errors.length) errors.push('Trojan link must contain a password in userinfo');
    const server = stripBrackets(u.hostname);
    const port = Number(u.port);
    const query = parseUrlParams(u.searchParams);
    if (query.error) errors.push(query.error);
    const name = u.hash ? safeDecode(u.hash.slice(1)) : undefined;
    const cfg: RawConfig = {
      protocol: 'trojan',
      name: name || 'Trojan',
      server,
      server_port: port,
      password,
      ...query,
    };
    return { ok: errors.length === 0, errors, config: cfg };
  } catch (err) {
    return { ok: false, errors: [`Invalid Trojan link: ${(err as Error).message}`] };
  }
};

export const parseVmessLink = (link: string): ParseResult => {
  try {
    const trimmed = link.trim();
    if (!/^vmess:\/\//i.test(trimmed)) return { ok: false, errors: ['Link must start with vmess://'] };
    const payload = trimmed.slice('vmess://'.length).split('#')[0];
    let decoded: string;
    try {
      decoded = decodeBase64Tolerant(decodeURIComponent(payload));
    } catch {
      return { ok: false, errors: ['vmess:// payload is not valid base64'] };
    }
    let obj: Record<string, unknown>;
    try {
      const parsed = JSON.parse(decoded);
      const rec = asRecord(parsed);
      if (!rec) return { ok: false, errors: ['vmess:// payload must be a JSON object'] };
      obj = rec;
    } catch (err) {
      return { ok: false, errors: [`vmess:// payload is not valid JSON: ${(err as Error).message}`] };
    }
    const str = (key: string): string | undefined => {
      const v = obj[key];
      if (typeof v === 'string') return v.trim() || undefined;
      if (typeof v === 'number') return String(v);
      return undefined;
    };
    const add = str('add');
    const port = Number(str('port'));
    const id = str('id');
    if (!add || !Number.isFinite(port) || !id) {
      return { ok: false, errors: ['vmess:// JSON must contain add, port and id'] };
    }
    const netRaw = str('net') ?? 'tcp';
    const network = normalizeTransport(netRaw);
    const tls = (str('tls') ?? 'none').toLowerCase();
    const headerType = str('type');
    if (headerType && headerType !== 'none') {
      return { ok: false, errors: [`Unsupported VMess header type: ${headerType}`] };
    }
    const cfg: RawConfig = {
      protocol: 'vmess',
      name: str('ps') || 'VMess',
      server: add,
      server_port: port,
      uuid: id,
      vmessSecurity: (str('scy') ?? 'auto').toLowerCase(),
      network,
      security: tls === 'none' ? 'none' : tls,
      wsHost: str('host'),
      wsPath: str('path'),
      sni: str('sni'),
      alpn: parseAlpnValue(str('alpn')),
      fingerprint: str('fp')?.toLowerCase(),
      alterId: obj.aid !== undefined ? Number(obj.aid) : undefined,
    };
    if (network === 'grpc') {
      cfg.grpcServiceName = str('path');
      cfg.wsPath = undefined;
      cfg.wsHost = str('host') || undefined;
    }
    if (cfg.security === 'reality') {
      return {
        ok: false,
        errors: ['vmess:// share links cannot express REALITY keys; import a full Xray JSON config generated outside this tool or use VLESS/Trojan.'],
        config: cfg,
      };
    }
    return { ok: true, errors: [], config: cfg };
  } catch (err) {
    return { ok: false, errors: [`Invalid vmess:// link: ${(err as Error).message}`] };
  }
};

export const parseSSLink = (link: string): ParseResult => {
  const fail = (msg: string): ParseResult => ({ ok: false, errors: [msg] });
  if (typeof link !== 'string' || !/^ss:\/\//i.test(link.trim())) return fail('Link must start with ss://');
  let rest = link.trim().slice('ss://'.length);
  let name: string | undefined;
  const hashIdx = rest.indexOf('#');
  if (hashIdx >= 0) {
    const decodedName = safeDecode(rest.slice(hashIdx + 1));
    name = decodedName ?? undefined;
    rest = rest.slice(0, hashIdx);
  }
  let query = '';
  const qIdx = rest.indexOf('?');
  if (qIdx >= 0) {
    query = rest.slice(qIdx + 1);
    rest = rest.slice(0, qIdx);
  }
  if (/^(?:.*&)?plugin=/.test(query)) {
    return fail('Shadowsocks plugin links are not supported');
  }

  let method: string | undefined;
  let password: string | undefined;
  let host: string | undefined;
  let port: number | undefined;

  if (!rest.includes('@')) {
    // Legacy format: ss://base64(method:password@host:port)
    let decoded: string | undefined;
    try {
      decoded = decodeBase64Tolerant(safeDecode(rest) ?? rest);
    } catch {
      decoded = undefined;
    }
    if (!decoded || !decoded.includes('@') || !decoded.includes(':')) {
      return fail('ss:// link must contain a base64 credential and host:port');
    }
    const at = decoded.lastIndexOf('@');
    const cred = decoded.slice(0, at);
    const hp = parseHostPort(decoded.slice(at + 1));
    if (hp.error) return fail(`ss:// link: ${hp.error}`);
    const sep = cred.indexOf(':');
    if (sep <= 0) return fail('ss:// credential must be "method:password"');
    method = cred.slice(0, sep);
    password = cred.slice(sep + 1);
    host = hp.host;
    port = hp.port;
  } else {
    const at = rest.lastIndexOf('@');
    let userinfo = rest.slice(0, at);
    const hp = parseHostPort(rest.slice(at + 1));
    if (hp.error) return fail(`ss:// link: ${hp.error}`);
    host = hp.host;
    port = hp.port;
    const decodedUserInfo = safeDecode(userinfo);
    if (decodedUserInfo === undefined) return fail('ss:// userinfo is not valid URL encoding');
    userinfo = decodedUserInfo;
    // SIP002 uses base64url(method:password). A few tools emit plain
    // "method:password"; accept that only when the value already has a colon.
    let credPlain: string;
    if (userinfo.includes(':')) {
      credPlain = userinfo;
    } else {
      try {
        credPlain = decodeBase64Tolerant(userinfo);
      } catch {
        return fail('ss:// credential is not valid base64');
      }
    }
    const sep = credPlain.indexOf(':');
    if (sep <= 0) return fail('ss:// credential must be "method:password"');
    method = credPlain.slice(0, sep);
    password = credPlain.slice(sep + 1);
    if (!validPasswordPresent(password)) password = '';
  }

  if (!method || !password) return fail('ss:// credential must contain method and password');
  if (!isValidPortValue(port)) return fail('ss:// link port must be an integer between 1 and 65535');
  if (!isValidServerHost(host)) return fail('ss:// link host is invalid');
  const cfg: RawConfig = {
    protocol: 'shadowsocks',
    name: name || 'Shadowsocks',
    server: host,
    server_port: port,
    method: method.toLowerCase(),
    password,
  };
  return { ok: true, errors: [], config: cfg };
};

const validPasswordPresent = (password: string | undefined): boolean => typeof password === 'string' && password.length > 0;

export const parseSocksLink = (link: string): ParseResult => {
  const fail = (msg: string): ParseResult => ({ ok: false, errors: [msg] });
  const trimmed = link.trim();
  const m = /^socks5?:\/\/(.*)$/i.exec(trimmed);
  if (!m) return fail('Link must start with socks:// or socks5://');
  let rest = m[1];
  let name: string | undefined;
  const hashIdx = rest.indexOf('#');
  if (hashIdx >= 0) {
    name = safeDecode(rest.slice(hashIdx + 1));
    rest = rest.slice(0, hashIdx);
  }
  let username: string | undefined;
  let password: string | undefined;
  let host: string | undefined;
  let port: number | undefined;

  if (!rest.includes('@')) {
    // Either no-auth host:port, or legacy socks://base64(user:pass@host:port).
    const plainHp = parseHostPort(rest);
    if (plainHp.host && isValidPortValue(plainHp.port)) {
      host = plainHp.host;
      port = plainHp.port;
    } else {
      let decoded: string | undefined;
      try {
        decoded = decodeBase64Tolerant(safeDecode(rest) ?? rest);
      } catch {
        decoded = undefined;
      }
      if (!decoded || !decoded.includes('@')) return fail('socks:// link must contain host:port');
      const at = decoded.lastIndexOf('@');
      const cred = decoded.slice(0, at);
      const hp = parseHostPort(decoded.slice(at + 1));
      if (hp.error) return fail(`socks:// link: ${hp.error}`);
      const sep = cred.indexOf(':');
      if (sep < 0) return fail('socks:// legacy credential must be "user:password"');
      username = cred.slice(0, sep);
      password = cred.slice(sep + 1);
      host = hp.host;
      port = hp.port;
    }
  } else {
    const at = rest.lastIndexOf('@');
    const rawUser = rest.slice(0, at);
    const hp = parseHostPort(rest.slice(at + 1));
    if (hp.error) return fail(`socks:// link: ${hp.error}`);
    host = hp.host;
    port = hp.port;
    const decodedUser = safeDecode(rawUser);
    if (decodedUser === undefined) return fail('socks:// userinfo is not valid URL encoding');
    if (decodedUser) {
      let credPlain: string;
      if (decodedUser.includes(':')) {
        credPlain = decodedUser;
      } else {
        try {
          credPlain = decodeBase64Tolerant(decodedUser);
        } catch {
          return fail('socks:// userinfo is not valid base64');
        }
      }
      const sep = credPlain.indexOf(':');
      if (sep < 0) return fail('socks:// userinfo must contain "user:password"');
      username = credPlain.slice(0, sep);
      password = credPlain.slice(sep + 1);
    }
  }

  if (!isValidPortValue(port)) return fail('socks:// link port must be an integer between 1 and 65535');
  if (!isValidServerHost(host)) return fail('socks:// link host is invalid');
  return {
    ok: true,
    errors: [],
    config: {
      protocol: 'socks',
      name: name || 'SOCKS',
      server: host,
      server_port: port,
      username: username || undefined,
      password: password !== undefined && username ? password : undefined,
    },
  };
};

export const parseHttpLink = (link: string): ParseResult => {
  const fail = (msg: string): ParseResult => ({ ok: false, errors: [msg] });
  const trimmed = link.trim();
  if (/^https:\/\//i.test(trimmed)) {
    return fail('HTTP proxy links with https:// are not supported by Xray HTTP outbound; use an http:// link or full JSON.');
  }
  if (!/^http:\/\//i.test(trimmed)) return fail('Link must start with http://');
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'http:') return fail('Link must start with http://');
    if (u.pathname && u.pathname !== '/') return fail('HTTP proxy link must not contain a path');
    if (u.search) return fail('HTTP proxy link must not contain query parameters');
    const host = stripBrackets(u.hostname);
    const port = u.port ? Number(u.port) : 80;
    if (!isValidPortValue(port)) return fail('HTTP proxy port must be an integer between 1 and 65535');
    if (!isValidServerHost(host)) return fail('HTTP proxy host is invalid');
    const username = safeDecode(u.username);
    const password = safeDecode(u.password);
    const name = u.hash ? safeDecode(u.hash.slice(1)) : undefined;
    return {
      ok: true,
      errors: [],
      config: {
        protocol: 'http',
        name: name || 'HTTP',
        server: host,
        server_port: port,
        username: username || undefined,
        password: password || undefined,
      },
    };
  } catch (err) {
    return fail(`Invalid http:// link: ${(err as Error).message}`);
  }
};

/** Parses any supported share link and validates the resulting config. */
export const parseShareLink = (link: string): ParseResult => {
  if (typeof link !== 'string' || !link.trim()) return { ok: false, errors: ['Link is required'] };
  const trimmed = link.trim();
  let parsed: ParseResult;
  if (/^vless:\/\//i.test(trimmed)) parsed = parseVlessLink(trimmed);
  else if (/^vmess:\/\//i.test(trimmed)) parsed = parseVmessLink(trimmed);
  else if (/^trojan:\/\//i.test(trimmed)) parsed = parseTrojanLink(trimmed);
  else if (/^ss:\/\//i.test(trimmed)) parsed = parseSSLink(trimmed);
  else if (/^socks5?:\/\//i.test(trimmed)) parsed = parseSocksLink(trimmed);
  else if (/^https?:\/\//i.test(trimmed)) parsed = parseHttpLink(trimmed);
  else return { ok: false, errors: ['Unsupported link scheme'] };

  if (!parsed.ok || !parsed.config) return parsed;
  const vr = validateConfig(parsed.config);
  if (!vr.ok || !vr.config) return { ok: false, errors: vr.errors, config: parsed.config };
  return { ok: true, errors: [], config: vr.config };
};
