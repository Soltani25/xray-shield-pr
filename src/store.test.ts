import { describe, expect, it } from 'vitest';
import { buildConfigItem } from './store';
import { demoConfigs } from './configs';

describe('buildConfigItem (in-memory store)', () => {
  it('normalizes a valid VLESS TLS config and exposes link/JSON outputs', () => {
    const item = buildConfigItem({
      protocol: 'vless',
      name: '  my-node  ',
      server: '  example.com  ',
      server_port: 443,
      uuid: '123e4567-e89b-12d3-a456-426614174000',
      network: 'ws',
      security: 'tls',
      sni: 'example.com',
      wsPath: '/ws',
    });
    expect(item.ok).toBe(true);
    expect(item.errors).toEqual([]);
    expect(item.name).toBe('my-node');
    expect(item.raw.server).toBe('example.com');
    expect(item.raw.server_port).toBe(443);
    expect(item.raw.encryption).toBe('none');
    expect(item.raw.network).toBe('websocket');
    expect(item.link).toMatch(/^vless:\/\//);
    expect(item.link).toContain('type=ws');
    expect(item.outboundJson).toMatchObject({ tag: 'proxy', protocol: 'vless' });
    expect(item.xrayConfig).toBeTruthy();
  });

  it('fails Shadowsocks without a password with the exact expected error', () => {
    const item = buildConfigItem({
      protocol: 'shadowsocks',
      name: 'ss-no-pass',
      server: 'example.com',
      server_port: 8388,
      method: 'chacha20-ietf-poly1305',
    });
    expect(item.ok).toBe(false);
    expect(item.errors).toContain('Shadowsocks password is not specified.');
    expect(item.link).toBeUndefined();
    expect(item.outboundJson).toBeUndefined();
    expect(item.xrayConfig).toBeUndefined();
  });

  it('validates every bundled demo config item', () => {
    const items = demoConfigs.map((d) => buildConfigItem(d, { id: d.id, demo: true }));
    const incomplete = items.find((i) => i.id === 'demo-shadowsocks-incomplete');
    expect(incomplete?.ok).toBe(false);
    expect(incomplete?.errors).toContain('Shadowsocks password is not specified.');
    for (const item of items.filter((i) => i.id !== 'demo-shadowsocks-incomplete')) {
      expect(item.ok, `${item.id}: ${item.errors.join('; ')}`).toBe(true);
      expect(item.link).toBeTruthy();
      expect(item.xrayConfig).toBeTruthy();
    }
  });

  it('rejects unknown protocols', () => {
    const item = buildConfigItem({
      protocol: 'wireguard' as never,
      server: 'example.com',
      server_port: 51820,
    });
    expect(item.ok).toBe(false);
    expect(item.errors[0]).toContain('Unknown protocol');
  });
});
