// src/utils/configValidator.ts
//
// Core validation, JSON building and link generation for XRay protocol
// configs (vless, vmess, trojan, shadowsocks, reality).
//
// Design rules enforced here:
//  * Shadowsocks model requires: server, port (alias: server_port), method, password, name.
//  * A UUID is never accepted as a Shadowsocks password.
//  * JSON output is validated (parse + structure) before it is returned.
//  * Links are generated from the same validated model that produced the JSON.

export type Protocol = 'vless' | 'vmess' | 'trojan' | 'shadowsocks' | 'reality';

export interface RealityOptions {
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
  port?: number;
  server_port?: number;
  uuid?: string;
  password?: string;
  method?: string;
  encryption?: string;
  network?: string;
  tls?: string;
  sni?: string;
  alterId?: number;
  realityOpts?: RealityOptions;
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  config?: RawConfig;
}

export interface BuildResult {
  ok: boolean;
  errors?: string[];
  outbound?: Record<string, unknown>;
  link?: string;
  config?: RawConfig;
}

export interface ParsedSSLink {
  ok: boolean;
  errors: string[];
  method?: string;
  password?: string;
  server?: string;
  port?: number;
  name?: string;
}

const PROTOCOLS: Protocol[] = ['vless', 'vmess', 'trojan', 'shadowsocks', 'reality'];

const SS_METHODS = ['aes-256-gcm', 'aes-256-cfb', 'aes-256-ctr', 'chacha20-ietf-poly1305', 'chacha20-ietf-cipher'];
const VLESS_ENCRYPTIONS = ['none', 'aes-256-gcm', 'chacha20-ietf-poly1305'];
const NETWORKS = ['tcp', 'ws', 'grpc', 'h2', 'httpupgrade', 'splithttp'];
const TLS_MODES = ['tls', 'none', 'reality'];
const FINGERPRINTS = ['chrome', 'firefox', 'safari', 'edge', 'ios'];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

export const isBlank = (value: unknown): boolean => {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value.trim().length === 0;
  return true;
};

export const isValidUuid = (value: unknown): value is string => {
  return typeof value === 'string' && UUID_RE.test(value.trim());
};

export const isValidPortValue = (value: unknown): value is number => {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 65535;
};

export const resolvePort = (cfg: RawConfig): number | undefined => {
  if (typeof cfg.port === 'number') return cfg.port;
  if (typeof cfg.server_port === 'number') return cfg.server_port;
  return undefined;
};

const isValidNetworkValue = (value: unknown): value is string => typeof value === 'string' && NETWORKS.includes(value);
const isValidTlsModeValue = (value: unknown): value is string => typeof value === 'string' && TLS_MODES.includes(value);
const isValidVlessEncryptionValue = (value: unknown): value is string => typeof value === 'string' && VLESS_ENCRYPTIONS.includes(value);
const isValidSsMethodValue = (value: unknown): value is string => typeof value === 'string' && SS_METHODS.includes(value);
const isValidFingerprintValue = (value: unknown): value is string => typeof value === 'string' && FINGERPRINTS.includes(value);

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
  return new TextDecoder().decode(base64ToBytes(input));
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

// ---------------------------------------------------------------------------
// Shadowsocks credential encoding: "method:password" -> base64
// ---------------------------------------------------------------------------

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
// Per-protocol validation
// ---------------------------------------------------------------------------

export function validateShadowsocksConfig(cfg: RawConfig): ValidationResult {
  const errors: string[] = [];
  if (isBlank(cfg.server)) errors.push('Shadowsocks server is required (server)');
  else if (!/^[a-zA-Z0-9._:-]+$/.test((cfg.server as string).trim())) errors.push('Shadowsocks server must be a non-empty hostname or IP');
  const port = resolvePort(cfg);
  if (!isValidPortValue(port)) errors.push('Shadowsocks port must be an integer between 1 and 65535');
  if (isBlank(cfg.method)) errors.push('Shadowsocks method is required');
  else if (!isValidSsMethodValue(cfg.method)) errors.push(`Unsupported Shadowsocks method: ${cfg.method}`);
  if (isBlank(cfg.password)) errors.push('Shadowsocks password is not specified.');
  else if (isValidUuid(cfg.password)) errors.push('Shadowsocks password must not be a UUID');
  if (isBlank(cfg.name)) errors.push('Shadowsocks name is required');
  return { ok: errors.length === 0, errors };
}

export function validateVlessConfig(cfg: RawConfig): ValidationResult {
  const errors: string[] = [];
  if (isBlank(cfg.uuid)) errors.push('VLESS UUID is required');
  else if (!isValidUuid(cfg.uuid)) errors.push('VLESS UUID is invalid');
  if (isBlank(cfg.server)) errors.push('VLESS server is required');
  if (!isValidPortValue(resolvePort(cfg))) errors.push('VLESS port must be an integer between 1 and 65535');
  if (isBlank(cfg.encryption) || !isValidVlessEncryptionValue(cfg.encryption)) errors.push('VLESS encryption must be one of: none, aes-256-gcm, chacha20-ietf-poly1305');
  if (isBlank(cfg.network) || !isValidNetworkValue(cfg.network)) errors.push(`VLESS network must be one of: ${NETWORKS.join(', ')}`);
  if (isBlank(cfg.tls) || !isValidTlsModeValue(cfg.tls)) errors.push(`VLESS tls mode must be one of: ${TLS_MODES.join(', ')}`);
  if (cfg.tls === 'tls' && isBlank(cfg.sni)) errors.push('VLESS sni is required when tls is enabled');
  return { ok: errors.length === 0, errors };
}

export function validateVmessConfig(cfg: RawConfig): ValidationResult {
  const errors: string[] = [];
  if (isBlank(cfg.uuid)) errors.push('VMess UUID is required');
  else if (!isValidUuid(cfg.uuid)) errors.push('VMess UUID is invalid');
  if (isBlank(cfg.server)) errors.push('VMess server is required');
  if (!isValidPortValue(resolvePort(cfg))) errors.push('VMess port must be an integer between 1 and 65535');
  if (cfg.alterId !== undefined && (typeof cfg.alterId !== 'number' || !Number.isInteger(cfg.alterId) || cfg.alterId < 0 || cfg.alterId > 16)) {
    errors.push('VMess alterId must be an integer between 0 and 16');
  }
  if (isBlank(cfg.network) || !isValidNetworkValue(cfg.network)) errors.push(`VMess network must be one of: ${NETWORKS.join(', ')}`);
  if (isBlank(cfg.tls) || !isValidTlsModeValue(cfg.tls)) errors.push(`VMess tls mode must be one of: ${TLS_MODES.join(', ')}`);
  if (cfg.tls === 'tls' && isBlank(cfg.sni)) errors.push('VMess sni is required when tls is enabled');
  return { ok: errors.length === 0, errors };
}

export function validateTrojanConfig(cfg: RawConfig): ValidationResult {
  const errors: string[] = [];
  if (isBlank(cfg.password)) errors.push('Trojan password is required');
  if (isBlank(cfg.server)) errors.push('Trojan server is required');
  if (!isValidPortValue(resolvePort(cfg))) errors.push('Trojan port must be an integer between 1 and 65535');
  if (isBlank(cfg.tls) || cfg.tls !== 'tls') errors.push('Trojan tls mode must be "tls"');
  if (isBlank(cfg.sni)) errors.push('Trojan sni is required');
  if (isBlank(cfg.network) || !isValidNetworkValue(cfg.network)) errors.push(`Trojan network must be one of: ${NETWORKS.join(', ')}`);
  return { ok: errors.length === 0, errors };
}

export function validateRealityConfig(cfg: RawConfig): ValidationResult {
  const errors: string[] = [];
  const opts = cfg.realityOpts;
  if (!opts || isBlank(opts.publicKey)) {
    errors.push('Reality publicKey is required');
  } else if (typeof opts.publicKey !== 'string') {
    errors.push('Reality publicKey must be a string');
  } else {
    try {
      const bytes = base64ToBytes(opts.publicKey);
      if (bytes.length < 16 || bytes.length > 64) errors.push('Reality publicKey must encode between 16 and 64 bytes');
    } catch {
      errors.push('Reality publicKey must be valid base64');
    }
  }
  if (isBlank(opts?.shortId)) errors.push('Reality shortId is required');
  if (opts?.fingerprint && !isValidFingerprintValue(opts.fingerprint)) errors.push(`Unsupported Reality fingerprint: ${opts.fingerprint}`);
  if (isBlank(cfg.server)) errors.push('Reality server is required');
  if (!isValidPortValue(resolvePort(cfg))) errors.push('Reality port must be an integer between 1 and 65535');
  if (isBlank(cfg.sni)) errors.push('Reality sni is required');
  return { ok: errors.length === 0, errors };
}

const VALIDATORS: Record<Protocol, (cfg: RawConfig) => ValidationResult> = {
  vless: validateVlessConfig,
  vmess: validateVmessConfig,
  trojan: validateTrojanConfig,
  shadowsocks: validateShadowsocksConfig,
  reality: validateRealityConfig,
};

export const validateConfig = (cfg: RawConfig | null | undefined): ValidationResult => {
  if (!cfg || typeof cfg !== 'object') return { ok: false, errors: ['Config is required'] };
  if (!cfg.protocol || !PROTOCOLS.includes(cfg.protocol as Protocol)) {
    return { ok: false, errors: [`Unknown protocol: ${String((cfg as RawConfig).protocol)}`] };
  }
  const result = VALIDATORS[cfg.protocol](cfg);
  if (result.ok && result.config === undefined) {
    result.config = cfg;
  }
  return result;
};

export const validateAllConfigs = (configs: RawConfig[]): ValidationResult[] => {
  return configs.map((cfg) => validateConfig(cfg));
};

// ---------------------------------------------------------------------------
// Outbound JSON builders (Xray v2 style outbound objects)
// ---------------------------------------------------------------------------

export const buildShadowsocksOutbound = (cfg: RawConfig): BuildResult => {
  const vr = validateConfig(cfg);
  if (!vr.ok || !vr.config) return { ok: false, errors: vr.errors };
  const c = vr.config;
  const outbound: Record<string, unknown> = {
    tag: 'proxy',
    protocol: 'shadowsocks',
    settings: {
      servers: [
        {
          address: c.server,
          port: resolvePort(c),
          method: c.method,
          password: c.password,
        },
      ],
    },
  };
  const linkResult = buildLink(c);
  return { ok: true, outbound, link: linkResult.link, config: c };
};

export const buildVlessOutbound = (cfg: RawConfig): BuildResult => {
  const vr = validateConfig(cfg);
  if (!vr.ok || !vr.config) return { ok: false, errors: vr.errors };
  const c = vr.config;
  const outbound: Record<string, unknown> = {
    tag: c.name || c.id || 'vless',
    protocol: 'vless',
    settings: {
      vnext: [
        {
          address: c.server,
          port: resolvePort(c),
          users: [
            {
              id: c.uuid,
              encryption: c.encryption,
            },
          ],
        },
      ],
    },
  };
  const linkResult = buildLink(c);
  return { ok: true, outbound, link: linkResult.link, config: c };
};

export const buildVmessOutbound = (cfg: RawConfig): BuildResult => {
  const vr = validateConfig(cfg);
  if (!vr.ok || !vr.config) return { ok: false, errors: vr.errors };
  const c = vr.config;
  const outbound: Record<string, unknown> = {
    tag: c.name || c.id || 'vmess',
    protocol: 'vmess',
    settings: {
      clients: [
        {
          id: c.uuid,
          alterId: typeof c.alterId === 'number' ? c.alterId : 0,
          security: c.encryption || 'auto',
          level: '0',
        },
      ],
    },
  };
  const linkResult = buildLink(c);
  return { ok: true, outbound, link: linkResult.link, config: c };
};

export const buildTrojanOutbound = (cfg: RawConfig): BuildResult => {
  const vr = validateConfig(cfg);
  if (!vr.ok || !vr.config) return { ok: false, errors: vr.errors };
  const c = vr.config;
  const outbound: Record<string, unknown> = {
    tag: c.name || c.id || 'trojan',
    protocol: 'trojan',
    settings: {
      server: {
        address: c.server,
        port: resolvePort(c),
      },
      password: c.password,
      network: c.network,
      tlsSettings: {
        serverName: c.sni,
      },
    },
  };
  const linkResult = buildLink(c);
  return { ok: true, outbound, link: linkResult.link, config: c };
};

export const buildRealityOutbound = (cfg: RawConfig): BuildResult => {
  const vr = validateConfig(cfg);
  if (!vr.ok || !vr.config) return { ok: false, errors: vr.errors };
  const c = vr.config;
  const opts = c.realityOpts as RealityOptions;
  const outbound: Record<string, unknown> = {
    tag: c.name || c.id || 'reality',
    protocol: 'reality',
    settings: {
      originalSettings: {},
      ...opts,
    },
  };
  const linkResult = buildLink(c);
  return { ok: true, outbound, link: linkResult.link, config: c };
};

const BUILDERS: Record<Protocol, (cfg: RawConfig) => BuildResult> = {
  vless: buildVlessOutbound,
  vmess: buildVmessOutbound,
  trojan: buildTrojanOutbound,
  shadowsocks: buildShadowsocksOutbound,
  reality: buildRealityOutbound,
};

export const buildOutbound = (cfg: RawConfig): BuildResult => {
  if (!cfg || !cfg.protocol || !PROTOCOLS.includes(cfg.protocol as Protocol)) {
    return { ok: false, errors: ['Unknown protocol'] };
  }
  return BUILDERS[cfg.protocol](cfg);
};

// ---------------------------------------------------------------------------
// Link generation (from the validated config)
// ---------------------------------------------------------------------------

export const buildLink = (cfg: RawConfig): BuildResult => {
  const vr = validateConfig(cfg);
  if (!vr.ok || !vr.config) return { ok: false, errors: vr.errors };
  const c = vr.config;
  let link: string;
  switch (c.protocol) {
    case 'vless':
      link = buildVlessLink(c);
      break;
    case 'vmess':
      link = buildVmessLink(c);
      break;
    case 'trojan':
      link = buildTrojanLink(c);
      break;
    case 'shadowsocks':
      link = buildShadowsocksLink(c);
      break;
    case 'reality':
      link = buildRealityLink(c);
      break;
    default:
      return { ok: false, errors: [`Unknown protocol: ${String(c.protocol)}`] };
  }
  return { ok: true, link, config: c };
};

export const buildVlessLink = (cfg: RawConfig): string => {
  const c = cfg;
  const isReality = c.tls === 'reality';
  const params = new URLSearchParams();
  if (isReality) {
    if (c.realityOpts?.publicKey) params.set('pbk', c.realityOpts.publicKey);
    if (c.realityOpts?.shortId) params.set('sid', c.realityOpts.shortId);
    if (c.realityOpts?.fingerprint) params.set('fp', c.realityOpts.fingerprint);
  } else {
    params.set('encryption', c.encryption || 'none');
    params.set('type', c.network || 'tcp');
    params.set('security', c.tls === 'tls' ? 'tls' : 'none');
    if (c.sni) params.set('sni', c.sni);
  }
  const fragment = c.name ? `#${c.name}` : '';
  return `vless://${c.uuid}@${c.server}:${c.port}?${params.toString()}${fragment}`;
};

export const buildVmessLink = (cfg: RawConfig): string => {
  const c = cfg;
  const obj = {
    v: '2',
    ps: c.name || c.id || '',
    add: c.server,
    port: c.port,
    id: c.uuid,
    aid: typeof c.alterId === 'number' ? c.alterId : 0,
    net: c.network,
    tls: c.tls === 'reality' ? 'reality' : c.tls,
    sni: c.sni,
  };
  return `vmess://${encodeBase64(JSON.stringify(obj))}`;
};

export const buildTrojanLink = (cfg: RawConfig): string => {
  const c = cfg;
  const params = new URLSearchParams();
  params.set('security', 'tls');
  if (c.sni) params.set('sni', c.sni);
  if (c.network) params.set('type', c.network);
  const fragment = c.name ? `#${c.name}` : '';
  return `trojan://:${c.password}@${c.server}:${c.port}?${params.toString()}${fragment}`;
};

export const buildShadowsocksLink = (cfg: RawConfig): string => {
  if (!isValidSsMethodValue(cfg.method) || isBlank(cfg.password)) {
    throw new Error('Invalid Shadowsocks method or password');
  }
  const cred = encodeSsCredential(cfg.method as string, cfg.password as string);
  const fragment = cfg.name ? `#${cfg.name}` : '';
  return `ss://${cred}@${cfg.server}:${cfg.port}${fragment}`;
};

export const buildRealityLink = (cfg: RawConfig): string => {
  const c = cfg;
  const params = new URLSearchParams();
  params.set('security', 'reality');
  if (c.realityOpts?.publicKey) params.set('pbk', c.realityOpts.publicKey);
  if (c.realityOpts?.shortId) params.set('sid', c.realityOpts.shortId);
  if (c.realityOpts?.fingerprint) params.set('fp', c.realityOpts.fingerprint);
  const fragment = c.name ? `#${c.name}` : '';
  return `vless://${c.uuid}@${c.server}:${c.port}?${params.toString()}${fragment}`;
};

// ---------------------------------------------------------------------------
// Link parsing (ss:// etc.)
// ---------------------------------------------------------------------------

export const parseSSLink = (link: string): ParsedSSLink => {
  const result: ParsedSSLink = { ok: false, errors: [] };
  if (typeof link !== 'string' || !link.startsWith('ss://')) {
    result.errors.push('Link must start with ss://');
    return result;
  }
  const [rest, hash] = link.split('#');
  const at = rest.indexOf('@');
  if (at <= 0) {
    result.errors.push('ss:// link must contain userinfo');
    return result;
  }
  const userinfo = rest.slice(5, at);
  const hostPort = rest.slice(at + 1);
  const credential = decodeSsCredential(userinfo);
  if (credential.error) {
    result.errors.push(credential.error);
    return result;
  }
  if (!credential.method || !credential.password) {
    result.errors.push('ss:// credential must contain method and password');
    return result;
  }
  if (!isValidSsMethodValue(credential.method)) {
    result.errors.push(`Unsupported Shadowsocks method: ${credential.method}`);
    return result;
  }
  if (isBlank(credential.password)) {
    result.errors.push('ss:// credential password is empty');
    return result;
  }
  if (isValidUuid(credential.password)) {
    result.errors.push('ss:// credential password must not be a UUID');
    return result;
  }
  const colon = hostPort.lastIndexOf(':');
  if (colon <= 0 || colon === hostPort.length - 1) {
    result.errors.push('ss:// link must contain host:port');
    return result;
  }
  const server = hostPort.slice(0, colon);
  const port = Number(hostPort.slice(colon + 1));
  if (!isValidPortValue(port)) {
    result.errors.push('ss:// link port must be an integer between 1 and 65535');
    return result;
  }
  result.ok = true;
  result.method = credential.method;
  result.password = credential.password;
  result.server = server;
  result.port = port;
  result.name = hash || 'proxy';
  return result;
};

// ---------------------------------------------------------------------------
// Outbound JSON parsing / structure validation
// ---------------------------------------------------------------------------

const asRecord = (value: unknown): Record<string, unknown> | null => {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
};

const mapOutboundToRawConfig = (outbound: Record<string, unknown>): RawConfig | null => {
  const proto = outbound.protocol;
  if (proto === 'shadowsocks') {
    const settings = asRecord(outbound.settings);
    const servers = settings ? settings.servers : undefined;
    if (!Array.isArray(servers) || servers.length === 0) return null;
    const server = asRecord(servers[0]);
    if (!server) return null;
    if (typeof server.address !== 'string' || typeof server.method !== 'string' || typeof server.password !== 'string' || typeof server.port !== 'number') return null;
    return {
      protocol: 'shadowsocks',
      server: server.address,
      port: server.port,
      method: server.method,
      password: server.password,
      name: typeof outbound.tag === 'string' ? outbound.tag : 'proxy',
    };
  }
  if (proto === 'vmess') {
    const settings = asRecord(outbound.settings);
    const clients = settings ? settings.clients : undefined;
    if (!Array.isArray(clients) || clients.length === 0) return null;
    const client = asRecord(clients[0]);
    if (!client || typeof client.id !== 'string') return null;
    return {
      protocol: 'vmess',
      server: typeof client.add === 'string' ? client.add : '',
      port: typeof client.port === 'number' ? client.port : undefined,
      uuid: client.id,
      alterId: typeof client.aid === 'number' ? client.aid : 0,
      network: typeof client.net === 'string' ? client.net : undefined,
      tls: typeof client.tls === 'string' ? client.tls : undefined,
      sni: typeof client.sni === 'string' ? client.sni : undefined,
      name: typeof outbound.tag === 'string' ? outbound.tag : undefined,
    };
  }
  if (proto === 'trojan') {
    const settings = asRecord(outbound.settings);
    if (!settings) return null;
    const server = asRecord(settings.server);
    if (!server || typeof server.address !== 'string' || typeof server.port !== 'number') return null;
    return {
      protocol: 'trojan',
      server: server.address,
      port: server.port,
      password: typeof settings.password === 'string' ? settings.password : '',
      sni: typeof settings.tlsSettings === 'object' && settings.tlsSettings !== null && typeof (settings.tlsSettings as Record<string, unknown>).serverName === 'string'
        ? ((settings.tlsSettings as Record<string, unknown>).serverName as string)
        : undefined,
      network: typeof settings.network === 'string' ? settings.network : undefined,
      name: typeof outbound.tag === 'string' ? outbound.tag : undefined,
    };
  }
  return null;
};

export const parseOutboundJson = (text: string): BuildResult => {
  const fail = (errors: string[]): BuildResult => ({ ok: false, errors });
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return fail([`Outbound JSON is not valid JSON: ${(err as Error).message}`]);
  }
  const root = asRecord(parsed);
  if (!root) return fail(['Outbound JSON must be an object']);
  if (!Array.isArray(root.outbounds)) return fail(['Outbound JSON must contain an "outbounds" array']);
  const entries = root.outbounds as unknown[];
  const proxy = entries.find((entry) => {
    const rec = asRecord(entry);
    return rec !== null && rec.tag === 'proxy';
  });
  if (!proxy) return fail(['Outbound JSON must contain an outbound with tag "proxy"']);
  const outbound = asRecord(proxy);
  if (!outbound) return fail(['Outbound with tag "proxy" must be an object']);
  if (!outbound.protocol || !PROTOCOLS.includes(outbound.protocol as Protocol)) {
    return fail([`Invalid protocol: ${String(outbound.protocol)}`]);
  }
  const mapped = mapOutboundToRawConfig(outbound);
  if (!mapped) return fail([`Cannot map outbound with tag "proxy" and protocol ${String(outbound.protocol)}`]);
  const vr = validateConfig(mapped);
  if (!vr.ok || !vr.config) return fail(vr.errors);
  return { ok: true, outbound: outbound as Record<string, unknown>, config: vr.config };
};
