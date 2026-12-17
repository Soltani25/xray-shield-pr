import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  Info,
  Link2,
  Loader2,
  Pencil,
  Server,
  ShieldCheck,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import type { ConfigItem } from '../store';
import {
  isBackendConfigured,
  validateWithBackend,
  type BackendValidationResponse,
} from '../utils/backendValidation';
import {
  NETWORK_LABELS,
  PROTOCOL_COLORS,
  PROTOCOL_LABELS,
  SECURITY_LABELS,
  downloadFile,
  safeFilename,
} from '../utils/ui';
import CopyButton from './CopyButton';

interface Props {
  item: ConfigItem;
  onClose: () => void;
  onEdit: (item: ConfigItem) => void;
  onDelete: (id: string) => void;
}

type Tab = 'link' | 'xray' | 'outbound';

const codeBlockCls =
  'bg-darker/80 border border-border rounded-xl p-3 font-mono text-[11px] leading-5 text-slate-200 overflow-auto max-h-72 whitespace-pre';

export default function ConfigDetails({ item, onClose, onEdit, onDelete }: Props) {
  const [tab, setTab] = useState<Tab>(item.link ? 'link' : 'xray');
  const [validationState, setValidationState] = useState<'idle' | 'loading' | 'done'>('idle');
  const [validation, setValidation] = useState<BackendValidationResponse | null>(null);
  const hasBackend = isBackendConfigured();
  const raw = item.raw;
  const isStream = item.protocol === 'vless' || item.protocol === 'vmess' || item.protocol === 'trojan';
  const baseName = safeFilename(item.name, item.protocol);

  const linkText = item.link ?? '';
  const xrayText = item.xrayConfig ? JSON.stringify(item.xrayConfig, null, 2) : '';
  const outboundText = item.outboundJson ? JSON.stringify(item.outboundJson, null, 2) : '';

  const runBackendValidation = async () => {
    if (validationState === 'loading') return;
    setValidationState('loading');
    setValidation(null);
    const result = await validateWithBackend(raw);
    setValidation(result);
    setValidationState('done');
  };

  const handleDelete = () => {
    if (window.confirm('این کانفیگ از حافظه مرورگر حذف شود؟')) onDelete(item.id);
  };

  const tabs: Array<{ key: Tab; label: string; icon: typeof Link2; disabled?: boolean }> = [
    { key: 'link', label: 'لینک اشتراک و QR', icon: Link2, disabled: !item.link },
    { key: 'xray', label: 'کانفیگ کامل Xray', icon: Terminal, disabled: !item.xrayConfig },
    { key: 'outbound', label: 'Outbound', icon: FileJson, disabled: !item.outboundJson },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`جزئیات ${item.name}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[94vh] sm:max-h-[90vh] overflow-y-auto glass-card !bg-card rounded-t-2xl sm:rounded-2xl border-border shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 px-4 sm:px-6 py-4 bg-card/95 backdrop-blur border-b border-border">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md border ${PROTOCOL_COLORS[item.protocol]}`}>
                {PROTOCOL_LABELS[item.protocol]}
              </span>
              {item.demo && (
                <span className="text-[10px] px-2 py-0.5 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-300">
                  Demo — آزمایشی
                </span>
              )}
              <span className={`text-[10px] px-2 py-0.5 rounded-md border ${
                item.errors.length
                  ? 'border-danger/30 bg-danger/15 text-red-300'
                  : 'border-success/30 bg-success/15 text-emerald-300'
              }`}>
                {item.errors.length ? 'نیازمند اصلاح' : 'ساختار معتبر'}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold break-words leading-7">{item.name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="p-2 rounded-lg hover:bg-dark/70 text-text-muted hover:text-text transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {item.demo && (
            <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2 leading-5">
              این یک نمونه آزمایشی با دامنه رزروشده example.com و مقادیر ساختگی است؛ سرور واقعی نیست و اتصال برقرار نمی‌کند.
            </p>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div className="rounded-xl bg-dark/50 border border-border p-3 min-w-0">
              <p className="text-[10px] text-text-muted mb-1">سرور</p>
              <p dir="ltr" className="text-xs font-mono text-left truncate">{raw.server || '—'}</p>
            </div>
            <div className="rounded-xl bg-dark/50 border border-border p-3">
              <p className="text-[10px] text-text-muted mb-1">پورت</p>
              <p dir="ltr" className="text-xs font-mono text-left">{raw.server_port ?? '—'}</p>
            </div>
            <div className="rounded-xl bg-dark/50 border border-border p-3">
              <p className="text-[10px] text-text-muted mb-1">پروتکل</p>
              <p className="text-xs font-bold">{PROTOCOL_LABELS[item.protocol]}</p>
            </div>
            {isStream && (
              <>
                <div className="rounded-xl bg-dark/50 border border-border p-3">
                  <p className="text-[10px] text-text-muted mb-1">انتقال</p>
                  <p className="text-xs font-bold">{NETWORK_LABELS[raw.network ?? 'raw'] ?? raw.network}</p>
                </div>
                <div className="rounded-xl bg-dark/50 border border-border p-3">
                  <p className="text-[10px] text-text-muted mb-1">امنیت</p>
                  <p className="text-xs font-bold">{SECURITY_LABELS[raw.security ?? 'none'] ?? raw.security}</p>
                </div>
                <div className="rounded-xl bg-dark/50 border border-border p-3 min-w-0">
                  <p className="text-[10px] text-text-muted mb-1">SNI</p>
                  <p dir="ltr" className="text-xs font-mono text-left truncate">{raw.sni || '—'}</p>
                </div>
              </>
            )}
          </div>

          {item.errors.length > 0 ? (
            <div className="rounded-xl border border-danger/40 bg-danger/10 p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-danger mb-2">
                <AlertTriangle className="w-4 h-4 shrink-0" /> خطاهای اعتبارسنجی
              </h3>
              <ul className="space-y-1.5 text-xs text-red-100 list-disc pr-5 leading-5">
                {item.errors.map((err, i) => <li key={i} className="break-words">{err}</li>)}
              </ul>
              <p className="text-[11px] text-red-200/80 mt-3 leading-5">
                تا زمانی که این خطاها برطرف نشوند، هیچ لینک، QR یا JSON برای این کانفیگ تولید نمی‌شود. کانفیگ را ویرایش کنید.
              </p>
            </div>
          ) : (
            <>
              <div>
                <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="خروجی‌ها">
                  {tabs.map((t) => {
                    const Icon = t.icon;
                    const active = tab === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        disabled={t.disabled}
                        onClick={() => setTab(t.key)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap border transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                          active
                            ? 'bg-primary/25 border-primary/50 text-white'
                            : 'bg-dark/50 border-border text-text-muted hover:text-text'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" /> {t.label}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3">
                  {tab === 'link' && item.link && (
                    <div className="space-y-3">
                      <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">
                        <div className="bg-white p-3 rounded-xl shrink-0" aria-label="کد QR لینک اشتراک">
                          <QRCodeSVG value={linkText} size={148} bgColor="#ffffff" fgColor="#0f172a" level="M" />
                        </div>
                        <div className="flex-1 min-w-0 w-full space-y-2.5">
                          <p className="text-[11px] text-text-muted leading-5">
                            این لینک از همان مدل دادهٔ اعتبارسنجی‌شده ساخته شده و در کلاینت‌های سازگار (v2rayNG، NekoBox و مشابه) قابل ورود است. QR فقط همین لینک را در خود دارد.
                          </p>
                          <pre dir="ltr" className={`${codeBlockCls} max-h-28`}>{linkText}</pre>
                          <div className="flex flex-wrap gap-2">
                            <CopyButton text={linkText} label="کپی لینک" />
                            <button
                              type="button"
                              onClick={() => downloadFile(`${baseName}-link.txt`, `${linkText}\n`, 'text/plain;charset=utf-8')}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-dark/60 border border-border text-text-muted text-xs font-bold hover:text-text transition-colors"
                            >
                              <Download className="w-4 h-4" /> دانلود لینک
                            </button>
                          </div>
                        </div>
                      </div>
                      <div className="rounded-xl bg-dark/40 border border-border p-3 text-[11px] text-text-muted leading-5 space-y-1">
                        {item.protocol === 'http' && (
                          <p>• لینک <code dir="ltr">http://</code> در NekoBox پشتیبانی می‌شود؛ v2rayNG لینک HTTP ندارد — در صورت نیاز از خروجی JSON استفاده کنید.</p>
                        )}
                        {item.protocol === 'vmess' && (
                          <p>• VMess + REALITY در این ابزار پشتیبانی نمی‌شود؛ برای REALITY از VLESS یا Trojan استفاده کنید.</p>
                        )}
                        {item.protocol === 'vless' && raw.security === 'reality' && (
                          <p>• در لینک REALITY، کلید عمومی با پارامتر <code dir="ltr">pbk</code>، شناسه کوتاه با <code dir="ltr">sid</code> و مسیر با <code dir="ltr">spx</code> منتقل می‌شود.</p>
                        )}
                        <p>• برای اتصال واقعی، این لینک باید به سرور Xray واقعی شما اشاره کند؛ مقادیر آزمایشی این ابزار فقط ساختار را نشان می‌دهند.</p>
                      </div>
                    </div>
                  )}

                  {tab === 'xray' && item.xrayConfig && (
                    <div className="space-y-3">
                      <p className="text-[11px] text-text-muted leading-5">
                        کانفیگ کامل کلاینت Xray-core v26 برای اجرا با دستور <code dir="ltr" className="text-indigo-200">xray run -c xray-config.json</code>. این فایل شامل inboundهای محلی SOCKS روی <code dir="ltr">127.0.0.1:10808</code> و HTTP روی <code dir="ltr">127.0.0.1:10809</code> و خروجی‌های <code dir="ltr">direct</code> و <code dir="ltr">block</code> است.
                      </p>
                      <pre dir="ltr" className={codeBlockCls}>{xrayText}</pre>
                      <div className="flex flex-wrap gap-2">
                        <CopyButton text={xrayText} label="کپی کانفیگ کامل" />
                        <button
                          type="button"
                          onClick={() => downloadFile(`${baseName}-xray-config.json`, `${xrayText}\n`, 'application/json;charset=utf-8')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-secondary/20 border border-secondary/30 text-cyan-200 text-xs font-bold hover:bg-secondary/30 transition-colors"
                        >
                          <Download className="w-4 h-4" /> دانلود xray-config.json
                        </button>
                      </div>
                    </div>
                  )}

                  {tab === 'outbound' && item.outboundJson && (
                    <div className="space-y-3">
                      <p className="text-[11px] text-text-muted leading-5">
                        فقط خروجی پروکسی با تگ <code dir="ltr">proxy</code> و ساختار flat استاندارد Xray v26 (بدون آرایه‌های قدیمی <code dir="ltr">vnext</code>/<code dir="ltr">servers</code>). برای قرار دادن در کانفیگ موجود خودتان.
                      </p>
                      <pre dir="ltr" className={codeBlockCls}>{outboundText}</pre>
                      <div className="flex flex-wrap gap-2">
                        <CopyButton text={outboundText} label="کپی Outbound" />
                        <button
                          type="button"
                          onClick={() => downloadFile(`${baseName}-outbound.json`, `${outboundText}\n`, 'application/json;charset=utf-8')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-dark/60 border border-border text-text-muted text-xs font-bold hover:text-text transition-colors"
                        >
                          <Download className="w-4 h-4" /> دانلود outbound.json
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Optional real xray run -test via backend */}
              <div className="rounded-xl border border-border bg-dark/40 p-3 sm:p-4">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-300 mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold">اعتبارسنجی با هستهٔ واقعی Xray (سرور)</h3>
                    <p className="text-[11px] text-text-muted leading-5 mt-1">
                      خروجی بالا قبلاً به‌صورت ساختاری در مرورگر بررسی شده است. با دکمه زیر، همان کانفیگ به‌صورت دستی به سرویس اعتبارسنجی ارسال می‌شود تا <code dir="ltr">xray run -test</code> واقعی روی آن اجرا شود.
                    </p>
                    {!hasBackend ? (
                      <p className="mt-2 text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2 leading-5">
                        سرویس اعتبارسنجی سروری برای این نسخه فعال نیست (متغیر <code dir="ltr">VITE_API_BASE_URL</code> در زمان build تنظیم نشده است).
                      </p>
                    ) : (
                      <div className="mt-2.5 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={runBackendValidation}
                            disabled={validationState === 'loading'}
                            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-500/20 border border-emerald-500/35 text-emerald-200 text-xs font-bold hover:bg-emerald-500/30 transition-colors disabled:opacity-50 disabled:cursor-wait"
                          >
                            {validationState === 'loading' ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                            {validationState === 'loading' ? 'در حال اجرای xray run -test…' : 'اجرای xray run -test روی سرور'}
                          </button>
                          <span className="text-[10px] text-text-muted">فقط با کلیک شما ارسال می‌شود؛ روی سرور ذخیره یا لاگ نمی‌شود.</span>
                        </div>
                        <p className="text-[10px] text-amber-200/70 leading-5">
                          توجه: کانفیگ شامل رمز/UUID است و از طریق HTTPS به سرویس رایگان Render ارسال می‌شود. اگر مایل نیستید، این دکمه را نزنید؛ اعتبارسنجی ساختاری مرورگر کافی است.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {validationState === 'done' && validation && (
                  <div
                    role="status"
                    className={`mt-3 rounded-xl border p-3 ${
                      validation.ok
                        ? 'border-emerald-500/35 bg-emerald-500/10'
                        : 'border-danger/40 bg-danger/10'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {validation.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-300 mt-0.5 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-red-300 mt-0.5 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs font-bold ${validation.ok ? 'text-emerald-200' : 'text-red-200'}`}>
                          {validation.ok
                            ? `تأیید شد توسط Xray-core ${validation.xrayVersion ?? ''}${validation.durationMs !== undefined ? ` (${validation.durationMs} میلی‌ثانیه)` : ''}`
                            : validation.stage === 'engine'
                              ? 'موتور داخلی این کانفیگ را رد کرد'
                              : 'اجرای xray run -test ناموفق بود'}
                        </p>
                        {validation.errors && validation.errors.length > 0 && (
                          <ul className="mt-1.5 space-y-1 text-[11px] text-red-100 list-disc pr-5 leading-5">
                            {validation.errors.map((err, i) => <li key={i} className="break-words">{err}</li>)}
                          </ul>
                        )}
                        {validation.output && (
                          <pre dir="ltr" className={`${codeBlockCls} mt-2 max-h-44 text-[10px]`}>{validation.output}</pre>
                        )}
                        <p className="text-[10px] text-text-muted mt-2 flex items-start gap-1.5 leading-5">
                          <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          <span>{validation.note ?? 'xray run -test فقط ساختار کانفیگ را بررسی می‌کند و اتصال به سرور راه دور را تست نمی‌کند.'}</span>
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary/20 border border-primary/30 text-indigo-200 text-xs font-bold hover:bg-primary/30 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" /> ویرایش کانفیگ
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-danger/10 border border-danger/30 text-red-300 text-xs font-bold hover:bg-danger/20 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" /> حذف
              </button>
            </div>
            <span className="text-[10px] text-text-muted flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5" /> فقط در حافظه مرورگر
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
