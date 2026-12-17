import { useState, type FormEvent } from 'react';
import { AlertTriangle, FileJson, Link2, Upload, X } from 'lucide-react';
import {
  parseOutboundJson,
  parseShareLink,
  type RawConfig,
} from '../utils/configValidator';

interface Props {
  onImport: (raw: RawConfig) => void;
  onClose: () => void;
}

const inputCls =
  'w-full bg-dark/60 border border-border rounded-lg px-3 py-2 text-sm text-text placeholder:text-text-muted/60 focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/40';

export default function ImportModal({ onImport, onClose }: Props) {
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<string[]>([]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setErrors(['لینک اشتراک یا JSON کانفیگ را وارد کنید.']);
      return;
    }
    const isJson = trimmed.startsWith('{') || trimmed.startsWith('[');
    const result = isJson ? parseOutboundJson(trimmed) : parseShareLink(trimmed);
    if (!result.ok || !result.config) {
      setErrors(result.errors && result.errors.length ? result.errors : ['ورودی قابل تشخیص یا معتبر نیست.']);
      return;
    }
    setErrors([]);
    onImport(result.config);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="ورود از لینک یا JSON"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl max-h-[92vh] overflow-y-auto glass-card !bg-card rounded-t-2xl sm:rounded-2xl border-border shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-border">
          <div>
            <h2 className="text-lg font-bold">ورود از لینک اشتراک یا JSON</h2>
            <p className="text-[11px] text-text-muted mt-0.5">ورودی ابتدا با موتور اعتبارسنجی بررسی و سپس به ساختار استاندارد Xray v26 تبدیل می‌شود.</p>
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

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4" noValidate>
          <div className="flex flex-wrap gap-1.5 text-[11px]" dir="ltr">
            {['vless://', 'vmess://', 'trojan://', 'ss://', 'socks://', 'http://', 'Xray JSON'].map((s) => (
              <span key={s} className="px-2 py-1 rounded-md bg-dark/60 border border-border text-text-muted font-mono">{s}</span>
            ))}
          </div>

          <label className="block">
            <span className="flex items-center gap-2 text-xs font-bold text-text-muted mb-1.5">
              <Link2 className="w-3.5 h-3.5" /> لینک اشتراک
              <span className="text-text-muted/60">یا</span>
              <FileJson className="w-3.5 h-3.5" /> JSON خروجی/کانفیگ Xray
            </span>
            <textarea
              aria-label="لینک یا JSON"
              dir="ltr"
              rows={8}
              value={text}
              onChange={(e) => { setText(e.target.value); if (errors.length) setErrors([]); }}
              placeholder={'vless://...\nیا\n{\n  "outbounds": [ ... ]\n}\n\nJSON تک‌خروجی (Outbound) و ساختارهای قدیمی vnext/servers نیز پشتیبانی می‌شوند.'}
              className={`${inputCls} font-mono text-xs leading-5 text-left resize-y`}
              spellCheck={false}
              autoFocus
            />
          </label>

          {errors.length > 0 && (
            <div role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3">
              <p className="flex items-center gap-2 text-xs font-bold text-danger mb-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" /> ورودی پذیرفته نشد:
              </p>
              <ul className="space-y-1 text-xs text-red-200 list-disc pr-5">
                {errors.map((err, i) => <li key={i}>{err}</li>)}
              </ul>
            </div>
          )}

          <div className="rounded-xl bg-dark/40 border border-border p-3 text-[11px] text-text-muted leading-5 space-y-1">
            <p>• لینک‌های <code dir="ltr">vmess://</code> با کلید REALITY پشتیبانی نمی‌شوند؛ برای REALITY از VLESS/Trojan استفاده کنید.</p>
            <p>• لینک‌های <code dir="ltr">http://</code> فقط در کلاینت‌هایی مثل NekoBox وارد می‌شوند؛ در غیر این صورت از JSON استفاده کنید.</p>
            <p>• نام موجود در JSON خروجی ممکن است <code dir="ltr">proxy</code> باشد؛ بعد از ورود می‌توانید آن را ویرایش کنید.</p>
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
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
              <Upload className="w-4 h-4" /> بررسی و افزودن
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
