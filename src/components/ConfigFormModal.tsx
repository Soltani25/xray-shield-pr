import { useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, Check, Eye, EyeOff, X } from 'lucide-react';
import {
  PROTOCOLS,
  SS_METHODS,
  STREAM_SECURITIES,
  TLS_FINGERPRINTS,
  TRANSPORT_METHODS,
  VLESS_FLOWS,
  VMESS_SECURITIES,
  normalizeTransport,
  resolvePort,
  validateConfig,
  type Protocol,
  type RawConfig,
  type StreamSecurity,
  type TransportMethod,
} from '../utils/configValidator';
import { PROTOCOL_LABELS } from '../utils/ui';

interface FormState {
  protocol: Protocol;
  name: string;
  server: string;
  port: string;
  uuid: string;
  password: string;
  username: string;
  method: string;
  flow: string;
  vmessSecurity: string;
  network: TransportMethod;
  security: StreamSecurity;
  sni: string;
  fingerprint: string;
  alpn: string;
  publicKey: string;
  shortId: string;
  spiderX: string;
  grpcServiceName: string;
  wsPath: string;
  wsHost: string;
  xhttpMode: string;
}

const inputCls =
  'w-full bg-dark/60 border border-border rounded-lg px-3 py-2 text-sm text-text placeholder:text-text-muted/60 focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/40';
const selectCls = `${inputCls} appearance-none`;
const labelCls = 'block text-xs font-bold text-text-muted mb-1.5';

const XHTTP_MODES = ['auto', 'packet-up', 'stream-up', 'stream-one'];

function isTransport(value: string): value is TransportMethod {
  return (TRANSPORT_METHODS as string[]).includes(value);
}
function isSecurity(value: string): value is StreamSecurity {
  return (STREAM_SECURITIES as string[]).includes(value);
}

function toForm(initial?: RawConfig): FormState {
  const rawNetwork = normalizeTransport(initial?.network);
  return {
    protocol: initial?.protocol && PROTOCOLS.includes(initial.protocol) ? initial.protocol : 'vless',
    name: initial?.name ?? '',
    server: initial?.server ?? '',
    port: (() => {
      const p = initial ? resolvePort(initial) : undefined;
      return p !== undefined && Number.isFinite(p) ? String(p) : '';
    })(),
    uuid: initial?.uuid ?? '',
    password: initial?.password ?? '',
    username: initial?.username ?? '',
    method: initial?.method ?? 'chacha20-ietf-poly1305',
    flow: initial?.flow ?? '',
    vmessSecurity: initial?.vmessSecurity ?? 'auto',
    network: isTransport(rawNetwork) ? rawNetwork : 'raw',
    security: isSecurity(initial?.security ?? '') ? (initial?.security as StreamSecurity) : 'none',
    sni: initial?.sni ?? '',
    fingerprint: initial?.security === 'reality'
      ? (initial.realityOpts?.fingerprint || initial.fingerprint || 'chrome')
      : (initial?.fingerprint ?? ''),
    alpn: (initial?.alpn ?? []).join(', '),
    publicKey: initial?.realityOpts?.publicKey ?? '',
    shortId: initial?.realityOpts?.shortId ?? '',
    spiderX: initial?.realityOpts?.spiderX ?? '/',
    grpcServiceName: initial?.grpcServiceName ?? '',
    wsPath: initial?.wsPath ?? '',
    wsHost: initial?.wsHost ?? '',
    xhttpMode: initial?.xhttpMode ?? 'auto',
  };
}

function toRaw(f: FormState): RawConfig {
  const portText = f.port.trim();
  const port = portText === '' ? undefined : Number(portText);
  const raw: RawConfig = {
    protocol: f.protocol,
    name: f.name.trim(),
    server: f.server.trim(),
    server_port: port,
  };

  switch (f.protocol) {
    case 'vless':
      raw.uuid = f.uuid.trim();
      raw.encryption = 'none';
      break;
    case 'vmess':
      raw.uuid = f.uuid.trim();
      raw.vmessSecurity = f.vmessSecurity;
      break;
    case 'trojan':
      raw.password = f.password;
      break;
    case 'shadowsocks':
      raw.method = f.method;
      raw.password = f.password;
      break;
    case 'socks':
    case 'http':
      raw.username = f.username.trim();
      raw.password = f.password;
      break;
    default:
      break;
  }

  if (f.protocol === 'vless' || f.protocol === 'vmess' || f.protocol === 'trojan') {
    const network = f.network;
    const security = f.protocol === 'vmess' && f.security === 'reality' ? 'tls' : f.security;
    raw.network = network;
    raw.security = security;
    raw.sni = security === 'none' ? undefined : f.sni.trim();
    const fp = f.fingerprint.trim().toLowerCase();
    raw.fingerprint = security === 'none' ? undefined : (fp || undefined);

    if (network === 'websocket' || network === 'httpupgrade' || network === 'xhttp') {
      raw.wsPath = f.wsPath.trim() || undefined;
      raw.wsHost = f.wsHost.trim() || undefined;
    }
    if (network === 'grpc') raw.grpcServiceName = f.grpcServiceName.trim();
    if (network === 'xhttp') raw.xhttpMode = f.xhttpMode || 'auto';

    if (security === 'tls') {
      const alpn = f.alpn.split(',').map((s) => s.trim()).filter(Boolean);
      raw.alpn = alpn.length ? alpn : undefined;
    } else if (security === 'reality') {
      raw.alpn = undefined;
      raw.realityOpts = {
        publicKey: f.publicKey.trim(),
        shortId: f.shortId.trim(),
        fingerprint: fp || 'chrome',
        spiderX: f.spiderX.trim() || '/',
      };
    }
    if (f.protocol === 'vless') {
      raw.flow = network === 'raw' && (security === 'tls' || security === 'reality') && f.flow ? f.flow : undefined;
    }
  }
  return raw;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-text-muted mt-1 leading-5">{hint}</span>}
    </label>
  );
}

interface Props {
  initial?: RawConfig;
  isEdit?: boolean;
  onSave: (raw: RawConfig) => void;
  onClose: () => void;
}

export default function ConfigFormModal({ initial, isEdit = false, onSave, onClose }: Props) {
  const [form, setForm] = useState<FormState>(() => toForm(initial));
  const [errors, setErrors] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const isStream = form.protocol === 'vless' || form.protocol === 'vmess' || form.protocol === 'trojan';
  const isReality = form.security === 'reality';
  const securityOptions: StreamSecurity[] = form.protocol === 'vmess' ? ['none', 'tls'] : STREAM_SECURITIES;
  const networkOptions: TransportMethod[] = isReality ? ['raw', 'grpc', 'xhttp'] : TRANSPORT_METHODS;
  const showPath = form.network === 'websocket' || form.network === 'httpupgrade' || form.network === 'xhttp';
  const showFlow = form.protocol === 'vless' && form.network === 'raw' && (form.security === 'tls' || form.security === 'reality');

  const onProtocolChange = (protocol: Protocol) => {
    setForm((prev) => {
      const next: FormState = { ...prev, protocol };
      if (protocol === 'vmess' && next.security === 'reality') {
        next.security = 'tls';
      }
      if (protocol === 'shadowsocks' && !SS_METHODS.includes(next.method)) {
        next.method = 'chacha20-ietf-poly1305';
      }
      if (protocol !== 'vless') next.flow = '';
      return next;
    });
    setErrors([]);
  };

  const onSecurityChange = (security: StreamSecurity) => {
    setForm((prev) => {
      const next: FormState = { ...prev, security };
      if (security === 'reality') {
        if (!['raw', 'grpc', 'xhttp'].includes(next.network)) next.network = 'raw';
        if (!next.fingerprint) next.fingerprint = 'chrome';
        if (!next.spiderX) next.spiderX = '/';
      }
      if (security === 'none') next.flow = '';
      return next;
    });
  };

  const onNetworkChange = (network: TransportMethod) => {
    setForm((prev) => ({ ...prev, network, flow: network === 'raw' ? prev.flow : '' }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const raw = toRaw(form);
    const result = validateConfig(raw);
    if (!result.ok || !result.config) {
      setErrors(result.errors.length ? result.errors : ['کانفیگ نامعتبر است.']);
      return;
    }
    onSave(result.config);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? 'ویرایش کانفیگ' : 'افزودن کانفیگ'}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[94vh] sm:max-h-[90vh] overflow-y-auto glass-card !bg-card rounded-t-2xl sm:rounded-2xl border-border shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-card/95 backdrop-blur border-b border-border">
          <div>
            <h2 className="text-lg font-bold">{isEdit ? 'ویرایش کانفیگ' : 'افزودن کانفیگ جدید'}</h2>
            <p className="text-[11px] text-text-muted mt-0.5">
              اطلاعات فقط در حافظه همین تب مرورگر می‌ماند و با رفرش پاک می‌شود.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="p-2 rounded-lg hover:bg-dark/70 text-text-muted hover:text-text transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-6 space-y-6">
          {errors.length > 0 && (
            <div role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3">
              <p className="flex items-center gap-2 text-sm font-bold text-danger mb-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" /> کانفیگ معتبر نیست:
              </p>
              <ul className="space-y-1 text-xs text-red-200 list-disc pr-5">
                {errors.map((err, i) => <li key={i}>{err}</li>)}
              </ul>
            </div>
          )}

          {/* Protocol + common fields */}
          <section className="space-y-4">
            <h3 className="text-sm font-bold text-primary">اطلاعات پایه</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Field label="پروتکل">
                <select
                  aria-label="پروتکل"
                  value={form.protocol}
                  onChange={(e) => onProtocolChange(e.target.value as Protocol)}
                  className={selectCls}
                >
                  {PROTOCOLS.map((p) => (
                    <option key={p} value={p}>{PROTOCOL_LABELS[p]}</option>
                  ))}
                </select>
              </Field>
              <div className="col-span-1 sm:col-span-3">
                <Field label={`نام کانفیگ${form.protocol === 'shadowsocks' ? ' (الزامی)' : ''}`}>
                  <input
                    aria-label="نام کانفیگ"
                    type="text"
                    value={form.name}
                    onChange={(e) => set('name', e.target.value)}
                    placeholder="مثلاً سرور اصلی"
                    className={inputCls}
                  />
                </Field>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <Field label="آدرس سرور (hostname یا IP)" hint="دامنه یا IP سرور Xray خودتان؛ دامنه‌های عمومی معمولاً به TLS/REALITY نیاز دارند.">
                  <input
                    aria-label="آدرس سرور"
                    dir="ltr"
                    type="text"
                    value={form.server}
                    onChange={(e) => set('server', e.target.value)}
                    placeholder="server.example.com"
                    className={`${inputCls} text-left font-mono`}
                    autoComplete="off"
                    spellCheck={false}
                  />
                </Field>
              </div>
              <Field label="پورت">
                <input
                  aria-label="پورت"
                  dir="ltr"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={65535}
                  value={form.port}
                  onChange={(e) => set('port', e.target.value)}
                  placeholder="443"
                  className={`${inputCls} text-left font-mono`}
                />
              </Field>
            </div>
          </section>

          {/* Credentials */}
          <section className="space-y-4">
            <h3 className="text-sm font-bold text-primary">اطلاعات اتصال</h3>
            {form.protocol === 'vless' && (
              <>
                <Field label="UUID (شناسه کاربر)">
                  <input
                    aria-label="UUID"
                    dir="ltr"
                    type="text"
                    value={form.uuid}
                    onChange={(e) => set('uuid', e.target.value)}
                    placeholder="123e4567-e89b-12d3-a456-426614174000"
                    className={`${inputCls} text-left font-mono`}
                    autoComplete="off"
                    spellCheck={false}
                  />
                </Field>
                <p className="text-[11px] text-text-muted leading-5">
                  مقدار <code dir="ltr" className="text-primary">encryption</code> برای VLESS در Xray v26 همیشه <code dir="ltr" className="text-primary">none</code> است و به‌صورت خودکار تنظیم می‌شود.
                </p>
              </>
            )}

            {form.protocol === 'vmess' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <Field label="UUID (شناسه کاربر)">
                    <input
                      aria-label="UUID"
                      dir="ltr"
                      type="text"
                      value={form.uuid}
                      onChange={(e) => set('uuid', e.target.value)}
                      placeholder="123e4567-e89b-12d3-a456-426614174000"
                      className={`${inputCls} text-left font-mono`}
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </Field>
                </div>
                <Field label="رمزنگاری VMess">
                  <select
                    aria-label="رمزنگاری VMess"
                    value={form.vmessSecurity}
                    onChange={(e) => set('vmessSecurity', e.target.value)}
                    className={selectCls}
                  >
                    {VMESS_SECURITIES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </Field>
              </div>
            )}

            {(form.protocol === 'trojan' || form.protocol === 'shadowsocks') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {form.protocol === 'shadowsocks' && (
                  <Field
                    label="روش رمزنگاری (method)"
                    hint={form.method.startsWith('2022-')
                      ? 'برای روش‌های 2022 رمز باید کلید Base64 با طول درست باشد (۱۶ بایت برای aes-128، ۳۲ بایت برای aes-256/chacha20).'
                      : 'روش‌های پشتیبانی‌شده Xray-core v26 در فهرست آمده‌اند.'}
                  >
                    <select
                      aria-label="روش رمزنگاری Shadowsocks"
                      value={form.method}
                      onChange={(e) => set('method', e.target.value)}
                      className={selectCls}
                    >
                      {SS_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </Field>
                )}
                <Field
                  label={form.protocol === 'trojan' ? 'رمز عبور (password)' : 'رمز عبور (password)'}
                  hint={form.protocol === 'shadowsocks' ? 'UUID هرگز به‌عنوان رمز Shadowsocks پذیرفته نمی‌شود.' : undefined}
                >
                  <div className="relative">
                    <input
                      aria-label="رمز عبور"
                      dir="ltr"
                      type={showPassword ? 'text' : 'password'}
                      value={form.password}
                      onChange={(e) => set('password', e.target.value)}
                      placeholder={form.protocol === 'trojan' ? 'Trojan password' : 'Shadowsocks password'}
                      className={`${inputCls} text-left font-mono pl-10`}
                      autoComplete="new-password"
                      spellCheck={false}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'پنهان کردن رمز' : 'نمایش رمز'}
                      className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-text-muted hover:text-text hover:bg-dark/70"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </Field>
              </div>
            )}

            {(form.protocol === 'socks' || form.protocol === 'http') && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="نام کاربری (اختیاری)">
                    <input
                      aria-label="نام کاربری"
                      dir="ltr"
                      type="text"
                      value={form.username}
                      onChange={(e) => set('username', e.target.value)}
                      className={`${inputCls} text-left font-mono`}
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </Field>
                  <Field label="رمز عبور (اختیاری)">
                    <div className="relative">
                      <input
                        aria-label="رمز عبور"
                        dir="ltr"
                        type={showPassword ? 'text' : 'password'}
                        value={form.password}
                        onChange={(e) => set('password', e.target.value)}
                        className={`${inputCls} text-left font-mono pl-10`}
                        autoComplete="new-password"
                        spellCheck={false}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'پنهان کردن رمز' : 'نمایش رمز'}
                        className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-text-muted hover:text-text hover:bg-dark/70"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </Field>
                </div>
                <p className="text-[11px] text-text-muted leading-5">
                  برای پروکسی بدون احراز هویت هر دو فیلد را خالی بگذارید؛ در غیر این صورت هر دو نام کاربری و رمز باید پر باشند.
                </p>
              </>
            )}
          </section>

          {/* Transport and security */}
          {isStream && (
            <section className="space-y-4">
              <h3 className="text-sm font-bold text-primary">انتقال و امنیت (Stream Settings)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="روش انتقال (Transport)">
                  <select
                    aria-label="روش انتقال"
                    value={form.network}
                    onChange={(e) => onNetworkChange(e.target.value as TransportMethod)}
                    className={selectCls}
                  >
                    {networkOptions.map((m) => (
                      <option key={m} value={m}>
                        {m === 'raw' ? 'RAW (TCP)' : m === 'websocket' ? 'WebSocket' : m === 'grpc' ? 'gRPC' : m === 'httpupgrade' ? 'HTTPUpgrade' : 'XHTTP'}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="امنیت انتقال">
                  <select
                    aria-label="امنیت انتقال"
                    value={form.security}
                    onChange={(e) => onSecurityChange(e.target.value as StreamSecurity)}
                    className={selectCls}
                  >
                    {securityOptions.map((s) => (
                      <option key={s} value={s}>
                        {s === 'none' ? 'بدون TLS (فقط سرور خصوصی/محلی)' : s === 'tls' ? 'TLS' : 'REALITY'}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              {form.security === 'none' && (
                <p className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2 leading-5">
                  بدون TLS/REALITY فقط برای آدرس‌های خصوصی یا محلی (مثل 10.x، 192.168.x، 127.0.0.1 یا localhost) مجاز است؛ Xray اتصال بدون رمزنگاری به دامنه عمومی را رد می‌کند.
                </p>
              )}

              {form.security !== 'none' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="SNI / serverName" hint="برای TLS و REALITY الزامی است.">
                    <input
                      aria-label="SNI"
                      dir="ltr"
                      type="text"
                      value={form.sni}
                      onChange={(e) => set('sni', e.target.value)}
                      placeholder={isReality ? 'www.example.com' : 'example.com'}
                      className={`${inputCls} text-left font-mono`}
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </Field>
                  <Field label={isReality ? 'فینگرپرینت (fingerprint) — الزامی' : 'فینگرپرینت (fingerprint) — اختیاری'}>
                    <select
                      aria-label="فینگرپرینت"
                      value={form.fingerprint}
                      onChange={(e) => set('fingerprint', e.target.value)}
                      className={selectCls}
                    >
                      {!isReality && <option value="">بدون فینگرپرینت</option>}
                      {TLS_FINGERPRINTS.map((fp) => <option key={fp} value={fp}>{fp}</option>)}
                    </select>
                  </Field>
                </div>
              )}

              {form.security === 'tls' && (
                <Field label="ALPN (اختیاری، با کاما جدا کنید)" hint="مثلاً h2, http/1.1 — برای gRPC معمولاً h2.">
                  <input
                    aria-label="ALPN"
                    dir="ltr"
                    type="text"
                    value={form.alpn}
                    onChange={(e) => set('alpn', e.target.value)}
                    placeholder="h2, http/1.1"
                    className={`${inputCls} text-left font-mono`}
                    autoComplete="off"
                    spellCheck={false}
                  />
                </Field>
              )}

              {isReality && (
                <div className="space-y-3 rounded-xl border border-purple-500/25 bg-purple-500/5 p-3 sm:p-4">
                  <p className="text-[11px] text-purple-200/90 leading-5">
                    REALITY یک حالت امنیت انتقال است، نه پروتکل جدا. فقط با VLESS یا Trojan و انتقال‌های RAW، gRPC یا XHTTP کار می‌کند.
                  </p>
                  <Field label="کلید عمومی REALITY (pbk)" hint="۳۲ بایت به‌صورت Base64 URL-safe بدون padding (۴۳ کاراکتر). این کلید عمومی سرور است، نه کلید خصوصی.">
                    <input
                      aria-label="کلید عمومی REALITY"
                      dir="ltr"
                      type="text"
                      value={form.publicKey}
                      onChange={(e) => set('publicKey', e.target.value)}
                      placeholder="43-character public key"
                      className={`${inputCls} text-left font-mono text-xs`}
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </Field>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="Short ID (اختیاری)" hint="هگزادسیمال با طول زوج، حداکثر ۱۶ کاراکتر؛ خالی مجاز است.">
                      <input
                        aria-label="Short ID"
                        dir="ltr"
                        type="text"
                        value={form.shortId}
                        onChange={(e) => set('shortId', e.target.value)}
                        placeholder="0123456789abcdef"
                        className={`${inputCls} text-left font-mono`}
                        autoComplete="off"
                        spellCheck={false}
                      />
                    </Field>
                    <Field label="SpiderX (اختیاری)" hint="باید با / شروع شود؛ پیش‌فرض /">
                      <input
                        aria-label="SpiderX"
                        dir="ltr"
                        type="text"
                        value={form.spiderX}
                        onChange={(e) => set('spiderX', e.target.value)}
                        placeholder="/"
                        className={`${inputCls} text-left font-mono`}
                        autoComplete="off"
                        spellCheck={false}
                      />
                    </Field>
                  </div>
                </div>
              )}

              {showFlow && (
                <Field label="Flow (XTLS Vision — اختیاری)" hint="فقط برای VLESS روی RAW با TLS یا REALITY.">
                  <select
                    aria-label="Flow"
                    value={form.flow}
                    onChange={(e) => set('flow', e.target.value)}
                    className={selectCls}
                  >
                    <option value="">بدون Flow</option>
                    {VLESS_FLOWS.map((flow) => <option key={flow} value={flow}>{flow}</option>)}
                  </select>
                </Field>
              )}

              {form.network === 'grpc' && (
                <Field label="نام سرویس gRPC (serviceName)" hint="الزامی برای gRPC">
                  <input
                    aria-label="نام سرویس gRPC"
                    dir="ltr"
                    type="text"
                    value={form.grpcServiceName}
                    onChange={(e) => set('grpcServiceName', e.target.value)}
                    placeholder="grpc-svc"
                    className={`${inputCls} text-left font-mono`}
                    autoComplete="off"
                    spellCheck={false}
                  />
                </Field>
              )}

              {showPath && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="مسیر (path)" hint="باید با / شروع شود؛ اگر خالی بماند / قرار می‌گیرد.">
                    <input
                      aria-label="مسیر"
                      dir="ltr"
                      type="text"
                      value={form.wsPath}
                      onChange={(e) => set('wsPath', e.target.value)}
                      placeholder="/ws"
                      className={`${inputCls} text-left font-mono`}
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </Field>
                  <Field label="Host (اختیاری)" hint="مقدار هدر Host برای WebSocket/HTTPUpgrade/XHTTP">
                    <input
                      aria-label="Host"
                      dir="ltr"
                      type="text"
                      value={form.wsHost}
                      onChange={(e) => set('wsHost', e.target.value)}
                      placeholder="cdn.example.com"
                      className={`${inputCls} text-left font-mono`}
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </Field>
                  {form.network === 'xhttp' && (
                    <Field label="حالت XHTTP (mode)">
                      <select
                        aria-label="حالت XHTTP"
                        value={form.xhttpMode}
                        onChange={(e) => set('xhttpMode', e.target.value)}
                        className={selectCls}
                      >
                        {XHTTP_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </Field>
                  )}
                </div>
              )}
            </section>
          )}

          <div className="sticky bottom-0 -mx-4 sm:-mx-6 -mb-4 sm:-mb-6 px-4 sm:px-6 py-4 bg-card/95 backdrop-blur border-t border-border flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-border text-sm text-text-muted hover:text-text hover:bg-dark/60 transition-colors"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-l from-primary to-primary-dark text-white text-sm font-bold hover:opacity-90 transition-opacity"
            >
              <Check className="w-4 h-4" />
              {isEdit ? 'ذخیره تغییرات' : 'افزودن و ساخت خروجی'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
