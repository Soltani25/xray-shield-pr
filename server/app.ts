// HTTP API for Xray Shield:
//   GET  /api/health   -> liveness (also used by the keep-awake workflow)
//   POST /api/validate -> builds a canonical Xray config with the shared
//                         engine, then runs real `xray run -test` on it.
//
// The API never accepts arbitrary Xray JSON: only a RawConfig, which the
// engine converts into the bounded canonical schema. This keeps temp files
// free of user-controlled paths/features and ensures validation matches what
// the browser generates. Request bodies and xray output are never logged.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { buildXrayConfig, type RawConfig } from '../src/utils/configValidator';
import { buildSubscription, describeNodes, readRegisteredNodes } from './nodes';
import {
  DEFAULT_TIMEOUT_MS,
  DEFAULT_XRAY_VERSION,
  resolveXrayPath,
  runXrayTest,
  type XrayRunner,
  type XrayTestResult,
} from './xray';

export const DEFAULT_CORS_ORIGINS = [
  'https://xray-shield-pr.onrender.com',
  'https://soltani25.github.io',
];

const DEFAULT_BODY_LIMIT = 16 * 1024; // 16 KiB
const DEFAULT_RATE_WINDOW_MS = 60_000;
const DEFAULT_RATE_MAX = 30;

export interface AppOptions {
  xrayPath?: string;
  xrayVersion?: string;
  corsOrigins?: string[];
  runner?: XrayRunner;
  bodyLimitBytes?: number;
  rateWindowMs?: number;
  rateMax?: number;
  maxConcurrent?: number;
  now?: () => number;
  timeoutMs?: number;
}

interface RateEntry {
  count: number;
  resetAt: number;
}

function timingSafeTokenEqual(a: string, b: string): boolean {
  // Constant-time comparison for equal-length UTF-8 token strings.
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left[i] ^ right[i];
  return diff === 0;
}

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '').toLowerCase();
}

function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
  extraHeaders: Record<string, string> = {},
): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...extraHeaders,
  });
  res.end(body);
}

function clientIp(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (first) {
    const ip = first.split(',')[0]?.trim();
    if (ip) return ip;
  }
  return req.socket.remoteAddress ?? 'unknown';
}

type BodyResult =
  | { ok: true; text: string }
  | { ok: false; status: number; error: string };

function readLimitedBody(req: IncomingMessage, limit: number): Promise<BodyResult> {
  return new Promise((resolve) => {
    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > limit) {
      req.resume();
      resolve({ ok: false, status: 413, error: 'Request body is too large' });
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    let done = false;
    const finish = (result: BodyResult) => {
      if (done) return;
      done = true;
      resolve(result);
    };
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        req.removeAllListeners('data');
        req.resume();
        finish({ ok: false, status: 413, error: 'Request body is too large' });
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      finish({ ok: true, text: Buffer.concat(chunks).toString('utf8') });
    });
    req.on('error', () => {
      finish({ ok: false, status: 400, error: 'Could not read request body' });
    });
  });
}

export function createApp(options: AppOptions = {}) {
  const xrayPath = options.xrayPath ?? resolveXrayPath();
  const xrayVersion = options.xrayVersion ?? process.env.XRAY_VERSION ?? DEFAULT_XRAY_VERSION;
  const allowedOrigins = new Set((options.corsOrigins ?? DEFAULT_CORS_ORIGINS).map(normalizeOrigin));
  const runner: XrayRunner = options.runner ?? ((cfg) => runXrayTest(cfg, { xrayPath, timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS }));
  const bodyLimit = options.bodyLimitBytes ?? DEFAULT_BODY_LIMIT;
  const rateWindowMs = options.rateWindowMs ?? DEFAULT_RATE_WINDOW_MS;
  const rateMax = options.rateMax ?? DEFAULT_RATE_MAX;
  const maxConcurrent = options.maxConcurrent ?? 2;
  const now = options.now ?? (() => Date.now());
  const rate = new Map<string, RateEntry>();
  let active = 0;

  const applyCors = (req: IncomingMessage, res: ServerResponse): boolean => {
    const origin = req.headers.origin;
    if (!origin) return true; // non-browser clients (curl / uptime checks)
    const normalized = normalizeOrigin(origin);
    if (!allowedOrigins.has(normalized)) return false;
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '600');
    return true;
  };

  const checkRate = (ip: string): { allowed: boolean; retryAfter: number } => {
    const t = now();
    // Opportunistic cleanup so the map does not grow unbounded.
    if (rate.size > 1000) {
      for (const [key, entry] of rate) {
        if (entry.resetAt <= t) rate.delete(key);
      }
    }
    const entry = rate.get(ip);
    if (!entry || entry.resetAt <= t) {
      rate.set(ip, { count: 1, resetAt: t + rateWindowMs });
      return { allowed: true, retryAfter: 0 };
    }
    if (entry.count >= rateMax) {
      return { allowed: false, retryAfter: Math.max(1, Math.ceil((entry.resetAt - t) / 1000)) };
    }
    entry.count += 1;
    return { allowed: true, retryAfter: 0 };
  };

  const handler = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const method = (req.method ?? 'GET').toUpperCase();
    let pathname = '/';
    try {
      pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    } catch {
      sendJson(res, 400, { ok: false, errors: ['Malformed URL'] });
      return;
    }

    if (!applyCors(req, res)) {
      sendJson(res, 403, { ok: false, errors: ['Origin is not allowed'] });
      return;
    }

    if (method === 'OPTIONS') {
      res.writeHead(204, { 'Cache-Control': 'no-store' });
      res.end();
      return;
    }

    if (pathname === '/api/health') {
      if (method !== 'GET') {
        sendJson(res, 405, { ok: false, errors: ['Method not allowed'] }, { Allow: 'GET, OPTIONS' });
        return;
      }
      sendJson(res, 200, {
        ok: true,
        service: 'xray-shield-api',
        xrayVersion,
        validation: 'xray run -test (schema check, not connectivity)',
        uptimeSeconds: Math.round(process.uptime()),
        time: new Date(now()).toISOString(),
      });
      return;
    }

    if (pathname === '/api/nodes') {
      if (method !== 'GET') {
        sendJson(res, 405, { ok: false, errors: ['Method not allowed'] }, { Allow: 'GET, OPTIONS' });
        return;
      }
      try {
        const nodes = describeNodes(readRegisteredNodes());
        sendJson(res, 200, {
          ok: true,
          total: nodes.length,
          ready: nodes.filter((node) => node.ready).length,
          nodes: nodes.map(({ id, name, protocol, server, port, ready, errors }) => ({
            id, name, protocol, server, port, ready, ...(errors ? { errors } : {}),
          })),
          note: 'Node metadata only. Render is the control plane; each listed endpoint must be a separately reachable Xray server.',
        });
      } catch {
        sendJson(res, 503, { ok: false, errors: ['Node registry is misconfigured. Check XRAY_NODES_JSON in Render environment.'] });
      }
      return;
    }

    if (pathname === '/api/subscription') {
      if (method !== 'GET') {
        sendJson(res, 405, { ok: false, errors: ['Method not allowed'] }, { Allow: 'GET, OPTIONS' });
        return;
      }
      const expectedToken = process.env.SUBSCRIPTION_TOKEN ?? '';
      const authorization = String(req.headers.authorization ?? '');
      const suppliedToken = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
      if (!expectedToken || suppliedToken.length !== expectedToken.length ||
          !timingSafeTokenEqual(suppliedToken, expectedToken)) {
        sendJson(res, 401, { ok: false, errors: ['A valid Bearer subscription token is required'] }, { 'WWW-Authenticate': 'Bearer' });
        return;
      }
      try {
        const entries = buildSubscription(readRegisteredNodes());
        const body = entries.map((entry) => entry.link).join('\\n');
        res.writeHead(200, {
          'Content-Type': 'text/plain; charset=utf-8',
          'Content-Length': Buffer.byteLength(body),
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        });
        res.end(body);
      } catch {
        sendJson(res, 503, { ok: false, errors: ['Node registry is misconfigured. Check XRAY_NODES_JSON in Render environment.'] });
      }
      return;
    }

    if (pathname === '/api/validate') {
      if (method !== 'POST') {
        sendJson(res, 405, { ok: false, errors: ['Method not allowed'] }, { Allow: 'POST, OPTIONS' });
        return;
      }
      const contentType = String(req.headers['content-type'] ?? '').toLowerCase();
      if (!contentType.startsWith('application/json')) {
        sendJson(res, 415, { ok: false, errors: ['Content-Type must be application/json'] });
        return;
      }
      const limited = checkRate(clientIp(req));
      if (!limited.allowed) {
        sendJson(
          res,
          429,
          { ok: false, errors: ['Too many validation requests. Please try again shortly.'] },
          { 'Retry-After': String(limited.retryAfter) },
        );
        return;
      }
      if (active >= maxConcurrent) {
        sendJson(
          res,
          503,
          { ok: false, errors: ['Validation service is busy. Please try again shortly.'] },
          { 'Retry-After': '5' },
        );
        return;
      }
      const bodyResult = await readLimitedBody(req, bodyLimit);
      if (!bodyResult.ok) {
        if (bodyResult.status === 413) res.setHeader('Connection', 'close');
        sendJson(res, bodyResult.status, { ok: false, errors: [bodyResult.error] });
        return;
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(bodyResult.text);
      } catch {
        sendJson(res, 400, { ok: false, errors: ['Request body is not valid JSON'] });
        return;
      }
      const record = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
      const rawConfig = record?.config;
      if (!rawConfig || typeof rawConfig !== 'object' || Array.isArray(rawConfig)) {
        sendJson(res, 400, { ok: false, errors: ['Request body must be JSON: {"config": { ... }}'] });
        return;
      }

      active += 1;
      try {
        const built = buildXrayConfig({ ...(rawConfig as RawConfig), id: undefined, demo: undefined });
        if (!built.ok || !built.xrayConfig) {
          sendJson(res, 200, {
            ok: false,
            stage: 'engine',
            xrayVersion,
            errors: built.errors ?? ['Configuration is invalid'],
          });
          return;
        }
        const result: XrayTestResult = await runner(built.xrayConfig);
        sendJson(res, 200, {
          ok: result.ok,
          stage: 'xray-test',
          xrayVersion,
          durationMs: result.durationMs,
          output: result.output,
          errors: result.errors,
          note: 'xray run -test validates the config schema/structure; it does not connect to the remote server.',
        });
      } catch {
        // Never log request bodies, configs, or stack traces containing secrets.
        sendJson(res, 500, { ok: false, stage: 'xray-test', errors: ['Internal validation error'] });
      } finally {
        active -= 1;
      }
      return;
    }

    sendJson(res, 404, { ok: false, errors: ['Not found'] });
  };

  // HTTP/1.1 requires responses on one connection to be written in request
  // order. Some clients may pipeline requests, so chain handlers per socket
  // (the next pipelined request starts only after the previous response ends).
  const socketChains = new WeakMap<import('node:net').Socket, Promise<void>>();
  const server = createServer((req, res) => {
    const socket = req.socket;
    const previous = socketChains.get(socket) ?? Promise.resolve();
    let releaseChain!: () => void;
    const current = new Promise<void>((resolve) => {
      releaseChain = resolve;
    });
    socketChains.set(socket, current);
    let released = false;
    const done = () => {
      if (released) return;
      released = true;
      if (socketChains.get(socket) === current) socketChains.delete(socket);
      releaseChain();
    };
    res.once('finish', done);
    res.once('close', done);
    void previous.then(() => {
      void handler(req, res).catch(() => {
        if (!res.headersSent) sendJson(res, 500, { ok: false, errors: ['Internal server error'] });
        else res.end();
      });
    });
  });
  return server;
}
