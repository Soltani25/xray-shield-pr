import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { buildXrayConfig } from '../src/utils/configValidator';
import { resolveXrayPath, runXrayTest } from './xray';

const envBinary = process.env.XRAY_BIN ?? '';
const realBinary = envBinary && existsSync(envBinary) ? envBinary : null;

const validConfig = buildXrayConfig({
  protocol: 'trojan', name: 'trojan-ws', server: 'example.com', server_port: 443,
  password: 'test-secret', network: 'websocket', security: 'tls', sni: 'example.com', wsPath: '/ws',
});

describe('runXrayTest error handling', () => {
  it('returns a friendly error when the binary is missing', async () => {
    const result = await runXrayTest({ outbounds: [] }, { xrayPath: resolveXrayPath({ XRAY_BIN: 'C:/definitely/missing/xray-binary' } as NodeJS.ProcessEnv), timeoutMs: 1000 });
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('Xray binary is not installed');
    expect(result.output).not.toContain('xray-shield-');
  });

  it('resolves default binary inside project bin directory', () => {
    const resolved = resolveXrayPath({} as NodeJS.ProcessEnv);
    expect(resolved).toMatch(/[\\/]bin[\\/]xray(\.exe)?$/);
  });
});

describe.skipIf(!realBinary)('runXrayTest with real Xray binary', () => {
  it('passes a canonical engine config with `Configuration OK.`', async () => {
    expect(validConfig.ok && validConfig.xrayConfig).toBeTruthy();
    const result = await runXrayTest(validConfig.xrayConfig as Record<string, unknown>, { xrayPath: realBinary as string, timeoutMs: 10_000 });
    expect(result.ok).toBe(true);
    expect(result.exitCode).toBe(0);
    expect(result.output).toContain('Configuration OK.');
    expect(result.output).not.toContain('xray-shield-');
    expect(result.output).not.toContain('test-secret');
    expect(result.errors).toEqual([]);
  });

  it('rejects a schema-invalid Xray config (VLESS without encryption)', async () => {
    const bad = {
      log: { loglevel: 'warning' },
      outbounds: [{
        tag: 'proxy', protocol: 'vless',
        settings: { address: '10.0.0.1', port: 443, id: '123e4567-e89b-12d3-a456-426614174000' },
        streamSettings: { method: 'raw', security: 'none' },
      }],
    };
    const result = await runXrayTest(bad, { xrayPath: realBinary as string, timeoutMs: 10_000 });
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.output).not.toContain('xray-shield-');
  });
});
