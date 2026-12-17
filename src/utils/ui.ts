import type { Protocol } from './configValidator';

export const PROTOCOL_LABELS: Record<Protocol, string> = {
  vless: 'VLESS',
  vmess: 'VMess',
  trojan: 'Trojan',
  shadowsocks: 'Shadowsocks',
  socks: 'SOCKS',
  http: 'HTTP',
};

export const PROTOCOL_COLORS: Record<Protocol, string> = {
  vless: 'bg-primary/20 text-indigo-300 border-primary/30',
  vmess: 'bg-secondary/20 text-cyan-300 border-secondary/30',
  trojan: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
  shadowsocks: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  socks: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  http: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/30',
};

export const SECURITY_LABELS: Record<string, string> = {
  none: 'بدون TLS',
  tls: 'TLS',
  reality: 'REALITY',
};

export const NETWORK_LABELS: Record<string, string> = {
  raw: 'RAW',
  websocket: 'WebSocket',
  grpc: 'gRPC',
  httpupgrade: 'HTTPUpgrade',
  xhttp: 'XHTTP',
};

export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below (e.g. denied clipboard permission).
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function safeFilename(name: string, fallback: string): string {
  const cleaned = name
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return cleaned || fallback;
}
