import { afterEach, describe, expect, it } from 'vitest';
import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp, type AppOptions } from './app';
import type { XrayTestResult } from './xray';

const UUID = '123e4567-e89b-12d3-a456-426614174000';
const VALID_SS = {
  protocol: 'shadowsocks',
  name: 'ss-node',
  server: 'example.com',
  server_port: 8388,
  method: 'chacha20-ietf-poly1305',
  password: 'test-secret',
};
const ALLOWED_ORIGIN = 'https://xray-shield-pr.onrender.com';

const servers: Server[] = [];

async function start(options: AppOptions = {}) {
  const server = createApp({ runner: async () => ({ ok: true, exitCode: 0, timedOut: false, durationMs: 12, output: 'Configuration OK.', errors: [] }), ...options });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  return `http://127.0.0.1:${port}`;
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => new Promise<void>((resolve) => s.close(() => resolve()))));
});

function post(base: string, path: string, body: unknown, headers: Record<string, string> = {}) {
  return fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('GET /api/health', () => {
  it('returns liveness metadata without secrets', async () => {
    const base = await start({ xrayVersion: '26.11.9' });
    const res = await fetch(`${base}/api/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const json = await res.json();
    expect(json).toMatchObject({ ok: true, service: 'xray-shield-api', xrayVersion: '26.11.9' });
    expect(JSON.stringify(json)).not.toContain('secret');
  });

  it('rejects unsupported methods and unknown routes', async () => {
    const base = await start();
    expect((await post(base, '/api/health', {})).status).toBe(405);
    const missing = await fetch(`${base}/api/nope`);
    expect(missing.status).toBe(404);
  });
});

describe('node registry and subscription', () => {
  it('lists only safe node metadata and protects share links with a bearer token', async () => {
    const previousNodes = process.env.XRAY_NODES_JSON;
    const previousToken = process.env.SUBSCRIPTION_TOKEN;
    process.env.XRAY_NODES_JSON = JSON.stringify([
      { id: 'node-a', name: 'Test node', config: VALID_SS },
    ]);
    process.env.SUBSCRIPTION_TOKEN = 'test-subscription-token';
    try {
      const base = await start();
      const inventory = await fetch(`${base}/api/nodes`);
      expect(inventory.status).toBe(200);
      const listed = await inventory.json();
      expect(listed).toMatchObject({ ok: true, total: 1, ready: 1 });
      expect(JSON.stringify(listed)).not.toContain('test-secret');

      const denied = await fetch(`${base}/api/subscription`);
      expect(denied.status).toBe(401);
      const allowed = await fetch(`${base}/api/subscription`, {
        headers: { Authorization: 'Bearer test-subscription-token' },
      });
      expect(allowed.status).toBe(200);
      const links = await allowed.text();
      expect(links).toContain('ss://');
      expect(links).not.toContain('test-secret');
    } finally {
      if (previousNodes === undefined) delete process.env.XRAY_NODES_JSON;
      else process.env.XRAY_NODES_JSON = previousNodes;
      if (previousToken === undefined) delete process.env.SUBSCRIPTION_TOKEN;
      else process.env.SUBSCRIPTION_TOKEN = previousToken;
    }
  });

  it('fails closed when the registry JSON is malformed', async () => {
    const previousNodes = process.env.XRAY_NODES_JSON;
    process.env.XRAY_NODES_JSON = '{bad-json';
    try {
      const base = await start();
      const response = await fetch(`${base}/api/nodes`);
      expect(response.status).toBe(503);
    } finally {
      if (previousNodes === undefined) delete process.env.XRAY_NODES_JSON;
      else process.env.XRAY_NODES_JSON = previousNodes;
    }
  });
});

describe('POST /api/validate', () => {
  it('runs the runner on the canonical engine config and returns xray output', async () => {
    let received: Record<string, unknown> | null = null;
    const base = await start({
      runner: async (cfg) => {
        received = cfg;
        return { ok: true, exitCode: 0, timedOut: false, durationMs: 7, output: 'Configuration OK. <tmp>', errors: [] };
      },
    });
    const res = await post(base, '/api/validate', { config: VALID_SS });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toMatchObject({ ok: true, stage: 'xray-test', xrayVersion: '26.11.9', output: 'Configuration OK. <tmp>' });
    expect(JSON.stringify(json)).not.toContain('test-secret');
    // Runner receives only the canonical generated Xray config.
    const cfg = received as Record<string, unknown> | null;
    expect(cfg).toBeTruthy();
    const outbounds = (cfg as Record<string, unknown>).outbounds as Array<Record<string, unknown>>;
    expect(outbounds[0].tag).toBe('proxy');
    expect(outbounds[0].protocol).toBe('shadowsocks');
    expect(outbounds[0].settings).toMatchObject({ address: 'example.com', port: 8388, password: 'test-secret' });
  });

  it('stops at the engine stage for invalid configs (e.g. missing Shadowsocks password)', async () => {
    let called = false;
    const base = await start({
      runner: async () => {
        called = true;
        return { ok: true, exitCode: 0, timedOut: false, durationMs: 1, output: 'Configuration OK.', errors: [] };
      },
    });
    const { password: _omitted, ...noPassword } = VALID_SS;
    void _omitted;
    const res = await post(base, '/api/validate', { config: noPassword });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.stage).toBe('engine');
    expect(json.errors).toContain('Shadowsocks password is not specified.');
    expect(called).toBe(false);
  });

  it('reports failed xray tests from the runner', async () => {
    const failed: XrayTestResult = {
      ok: false, exitCode: 23, timedOut: false, durationMs: 20,
      output: 'failed to build outbound handler', errors: ['failed to build outbound handler'],
    };
    const base = await start({ runner: async () => failed });
    const res = await post(base, '/api/validate', { config: VALID_SS });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toMatchObject({ ok: false, stage: 'xray-test', output: failed.output, errors: failed.errors });
  });

  it('rejects malformed requests without calling the runner', async () => {
    let called = false;
    const base = await start({
      runner: async () => {
        called = true;
        return { ok: true, exitCode: 0, timedOut: false, durationMs: 1, output: 'Configuration OK.', errors: [] };
      },
    });
    expect((await post(base, '/api/validate', '{not json')).status).toBe(400);
    expect((await post(base, '/api/validate', { nope: true })).status).toBe(400);
    expect((await post(base, '/api/validate', { config: [] })).status).toBe(400);
    const wrongType = await fetch(`${base}/api/validate`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' });
    expect(wrongType.status).toBe(415);
    expect((await fetch(`${base}/api/validate`)).status).toBe(405);
    expect(called).toBe(false);
  });

  it('limits request body size', async () => {
    const base = await start({ bodyLimitBytes: 256 });
    const huge = { config: { ...VALID_SS, name: 'x'.repeat(1000) } };
    const res = await post(base, '/api/validate', huge);
    expect(res.status).toBe(413);
  });

  it('rate limits repeated requests per client IP', async () => {
    let t = 1_000_000;
    const base = await start({ rateMax: 2, rateWindowMs: 60_000, now: () => t });
    expect((await post(base, '/api/validate', { config: VALID_SS }, { 'X-Forwarded-For': '203.0.113.7' })).status).toBe(200);
    expect((await post(base, '/api/validate', { config: VALID_SS }, { 'X-Forwarded-For': '203.0.113.7' })).status).toBe(200);
    const third = await post(base, '/api/validate', { config: VALID_SS }, { 'X-Forwarded-For': '203.0.113.7' });
    expect(third.status).toBe(429);
    expect(third.headers.get('retry-after')).toBeTruthy();
    // Another IP still works.
    expect((await post(base, '/api/validate', { config: VALID_SS }, { 'X-Forwarded-For': '203.0.113.8' })).status).toBe(200);
    // After the window resets, the first IP works again.
    t += 61_000;
    expect((await post(base, '/api/validate', { config: VALID_SS }, { 'X-Forwarded-For': '203.0.113.7' })).status).toBe(200);
  });

  it('caps concurrent xray runs', async () => {
    let release: (() => void) | null = null;
    let markStarted: (() => void) | null = null;
    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    let calls = 0;
    const base = await start({
      maxConcurrent: 1,
      runner: () => {
        calls += 1;
        if (calls > 1) {
          return Promise.resolve({ ok: true, exitCode: 0, timedOut: false, durationMs: 5, output: 'Configuration OK.', errors: [] });
        }
        return new Promise<XrayTestResult>((resolve) => {
          release = () => resolve({ ok: true, exitCode: 0, timedOut: false, durationMs: 5, output: 'Configuration OK.', errors: [] });
          (markStarted as (() => void) | null)?.();
        });
      },
    });
    // Use one fresh TCP connection per request so the test does not depend on
    // how a client pools/pipelines HTTP/1.1 requests.
    const postFresh = (path: string, body: unknown) =>
      new Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: string }>((resolve, reject) => {
        const url = new URL(path, base);
        const payload = JSON.stringify(body);
        const req = httpRequest(
          {
            hostname: url.hostname,
            port: Number(url.port),
            path: url.pathname,
            method: 'POST',
            agent: false,
            headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
          },
          (res) => {
            let text = '';
            res.setEncoding('utf8');
            res.on('data', (chunk) => { text += chunk; });
            res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: text }));
          },
        );
        req.on('error', reject);
        req.end(payload);
      });
    const first = postFresh('/api/validate', { config: VALID_SS });
    await started;
    const second = await postFresh('/api/validate', { config: VALID_SS });
    expect(second.status).toBe(503);
    expect(second.headers['retry-after']).toBe('5');
    const releaseFn = release as (() => void) | null;
    releaseFn?.();
    const firstRes = await first;
    expect(firstRes.status).toBe(200);
    // Slot is released after the first finishes.
    const third = await postFresh('/api/validate', { config: VALID_SS });
    expect(third.status).toBe(200);
  });
});

describe('CORS', () => {
  it('allows configured frontend origins and blocks unknown origins', async () => {
    const base = await start({ corsOrigins: [ALLOWED_ORIGIN] });
    const ok = await post(base, '/api/validate', { config: VALID_SS }, { Origin: ALLOWED_ORIGIN });
    expect(ok.status).toBe(200);
    expect(ok.headers.get('access-control-allow-origin')).toBe(ALLOWED_ORIGIN);
    expect(ok.headers.get('vary')).toContain('Origin');

    const preflight = await fetch(`${base}/api/validate`, {
      method: 'OPTIONS',
      headers: { Origin: ALLOWED_ORIGIN, 'Access-Control-Request-Method': 'POST' },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe(ALLOWED_ORIGIN);

    const blocked = await post(base, '/api/validate', { config: VALID_SS }, { Origin: 'https://evil.example' });
    expect(blocked.status).toBe(403);
    expect(blocked.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('allows non-browser clients without an Origin header', async () => {
    const base = await start({ corsOrigins: [ALLOWED_ORIGIN] });
    const res = await fetch(`${base}/api/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('VLESS/REALITY engine integration through the API', () => {
  it('accepts a valid REALITY config and sends canonical streamSettings.method/password to the runner', async () => {
    let received: Record<string, unknown> | null = null;
    const base = await start({
      runner: async (cfg) => {
        received = cfg;
        return { ok: true, exitCode: 0, timedOut: false, durationMs: 2, output: 'Configuration OK.', errors: [] };
      },
    });
    const pubkey = 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY';
    const res = await post(base, '/api/validate', {
      config: {
        protocol: 'vless', name: 'reality', server: 'example.com', server_port: 443, uuid: UUID,
        encryption: 'none', network: 'raw', security: 'reality', sni: 'www.example.com',
        realityOpts: { publicKey: pubkey, shortId: 'ab', fingerprint: 'chrome', spiderX: '/' },
      },
    });
    const json = await res.json();
    expect(json.ok).toBe(true);
    const stream = (received as unknown as { outbounds: Array<{ streamSettings: Record<string, unknown> }> }).outbounds[0].streamSettings;
    expect(stream.method).toBe('raw');
    expect(stream.realitySettings).toMatchObject({ password: pubkey, shortId: 'ab' });
  });
});
