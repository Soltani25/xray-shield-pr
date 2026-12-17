import { AlertTriangle, ArrowLeft, Copy, Pencil } from 'lucide-react';
import type { ConfigItem } from '../store';
import {
  NETWORK_LABELS,
  PROTOCOL_COLORS,
  PROTOCOL_LABELS,
  SECURITY_LABELS,
} from '../utils/ui';
import CopyButton from './CopyButton';

interface Props {
  item: ConfigItem;
  onOpen: (item: ConfigItem) => void;
  onEdit: (item: ConfigItem) => void;
}

export default function ConfigCard({ item, onOpen, onEdit }: Props) {
  const raw = item.raw;
  const isStream = item.protocol === 'vless' || item.protocol === 'vmess' || item.protocol === 'trojan';
  const statusLabel = item.errors.length > 0 ? 'نیازمند اصلاح' : item.demo ? 'نمونه آزمایشی' : 'ساختار معتبر';
  const statusCls = item.errors.length > 0
    ? 'bg-danger/15 text-red-300 border-danger/30'
    : item.demo
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
      : 'bg-success/15 text-emerald-300 border-success/30';

  return (
    <article
      onClick={() => onOpen(item)}
      className="config-item glass-card rounded-2xl p-4 cursor-pointer flex flex-col gap-3 focus-within:border-primary/50"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`text-[11px] font-extrabold px-2 py-1 rounded-md border ${PROTOCOL_COLORS[item.protocol]}`}>
            {PROTOCOL_LABELS[item.protocol]}
          </span>
          {item.demo && (
            <span className="text-[10px] px-2 py-1 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-300">
              Demo
            </span>
          )}
        </div>
        <span className={`text-[11px] font-bold px-2 py-1 rounded-md border whitespace-nowrap ${statusCls}`}>
          {statusLabel}
        </span>
      </div>

      <div>
        <h3 className="text-sm font-bold break-words leading-6">{item.name}</h3>
        <p dir="ltr" className="text-left text-xs font-mono text-text-muted mt-1 truncate">
          {raw.server || '—'}:{raw.server_port ?? '—'}
        </p>
      </div>

      {item.demo && (
        <p className="text-[11px] text-amber-300/80 leading-5">
          داده آزمایشی با دامنه example.com؛ سرور واقعی نیست.
        </p>
      )}

      {isStream && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-text-muted">
          <span className="px-2 py-1 rounded-md bg-dark/50 border border-border">
            {NETWORK_LABELS[raw.network ?? 'raw'] ?? raw.network}
          </span>
          <span className="px-2 py-1 rounded-md bg-dark/50 border border-border">
            {SECURITY_LABELS[raw.security ?? 'none'] ?? raw.security}
          </span>
          {raw.flow && (
            <span dir="ltr" className="px-2 py-1 rounded-md bg-dark/50 border border-border font-mono text-[10px]">
              {raw.flow}
            </span>
          )}
          {raw.sni && (
            <span dir="ltr" className="px-2 py-1 rounded-md bg-dark/50 border border-border font-mono text-[10px] truncate max-w-[11rem]">
              {raw.sni}
            </span>
          )}
        </div>
      )}

      {item.errors.length > 0 && (
        <div className="rounded-lg border border-danger/25 bg-danger/10 px-3 py-2 space-y-1">
          {item.errors.slice(0, 2).map((err, i) => (
            <p key={i} className="text-[11px] text-red-200 flex items-start gap-1.5 leading-5">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span className="break-words min-w-0">{err}</span>
            </p>
          ))}
          {item.errors.length > 2 && (
            <p className="text-[10px] text-red-300/70">+{item.errors.length - 2} خطای دیگر — برای جزئیات باز کنید</p>
          )}
        </div>
      )}

      <div className="mt-auto pt-2 border-t border-border/60 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onOpen(item); }}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-200 hover:text-white transition-colors py-1.5"
        >
          جزئیات و خروجی‌ها <ArrowLeft className="w-3.5 h-3.5" />
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onEdit(item); }}
            aria-label={`ویرایش ${item.name}`}
            title="ویرایش"
            className="p-2 rounded-lg bg-dark/50 border border-border text-text-muted hover:text-text hover:border-primary/40 transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          {item.link ? (
            <CopyButton
              text={item.link}
              label="کپی لینک"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-primary/20 text-indigo-200 text-xs font-bold border border-primary/30 hover:bg-primary/30 transition-colors"
            />
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-dark/50 text-text-muted/60 text-xs border border-border cursor-not-allowed" title="برای کانفیگ نامعتبر لینک تولید نمی‌شود">
              <Copy className="w-3.5 h-3.5" /> لینک ندارد
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
