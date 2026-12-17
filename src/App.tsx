import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileJson,
  Globe,
  Info,
  Layers,
  Link2,
  Lock,
  Network,
  Plus,
  Search,
  Server,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore, type ConfigItem } from './store';
import { API_BASE_URL, isBackendConfigured } from './utils/backendValidation';
import type { RawConfig } from './utils/configValidator';
import { PROTOCOL_LABELS } from './utils/ui';
import ConfigCard from './components/ConfigCard';
import ConfigDetails from './components/ConfigDetails';
import ConfigFormModal from './components/ConfigFormModal';
import ImportModal from './components/ImportModal';
import RepositoryFinder from './components/RepositoryFinder';

type FormState =
  | { mode: 'add' }
  | { mode: 'edit'; item: ConfigItem }
  | null;

const REPO_URL = 'https://github.com/Soltani25/xray-shield-pr';

const PROTOCOL_FEATURES = [
  { name: 'VLESS', detail: 'UUID + encryption: none (الزامی در Xray v26)' },
  { name: 'VMess', detail: 'UUID + security (auto / aes-128-gcm / chacha20-poly1305)' },
  { name: 'Trojan', detail: 'رمز عبور + انتقال دلخواه' },
  { name: 'Shadowsocks', detail: 'روش‌های AEAD و 2022-blake3 با کلید معتبر' },
  { name: 'SOCKS', detail: 'با یا بدون نام کاربری/رمز' },
  { name: 'HTTP', detail: 'خروجی HTTP با یا بدون احراز هویت' },
];

const CAPABILITY_CARDS: Array<{
  icon: typeof Layers;
  title: string;
  lines: string[];
  tone: string;
}> = [
  {
    icon: Layers,
    title: 'پروتکل‌ها',
    tone: 'text-indigo-300 border-indigo-500/30 bg-indigo-500/10',
    lines: [
      'VLESS، VMess، Trojan، Shadowsocks، SOCKS و HTTP',
      'Shadowsocks با روش‌های aes-128/256-gcm، chacha20-ietf-poly1305، xchacha20-* و 2022-blake3-*',
      'UUID هرگز به‌عنوان رمز Shadowsocks استفاده نمی‌شود؛ نبود رمز یک خطای مشخص است',
    ],
  },
  {
    icon: Network,
    title: 'انتقال (Transport)',
    tone: 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10',
    lines: [
      'RAW (TCP)، WebSocket، gRPC، HTTPUpgrade و XHTTP',
      'WebSocket/HTTPUpgrade/XHTTP با path و Host؛ gRPC با serviceName',
      'REALITY فقط با RAW، gRPC یا XHTTP',
    ],
  },
  {
    icon: Lock,
    title: 'امنیت انتقال',
    tone: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10',
    lines: [
      'none فقط برای آدرس‌های خصوصی/محلی (Xray اتصال بدون رمز به دامنه عمومی را رد می‌کند)',
      'TLS با SNI و fingerprint اختیاری و ALPN',
      'REALITY با کلید عمومی ۴۳ کاراکتری، shortId و SpiderX — فقط برای VLESS/Trojan',
    ],
  },
  {
    icon: FileJson,
    title: 'خروجی‌ها',
    tone: 'text-fuchsia-300 border-fuchsia-500/30 bg-fuchsia-500/10',
    lines: [
      'کانفیگ کامل کلاینت Xray (inboundهای SOCKS/HTTP محلی + outboundهای proxy/direct/block)',
      'Outbound تنها با تگ proxy برای قرار گرفتن در کانفیگ موجود',
      'لینک اشتراک vless://, vmess://, trojan://, ss://, socks://, http:// و کد QR',
    ],
  },
  {
    icon: ShieldCheck,
    title: 'اعتبارسنجی سه‌مرحله‌ای',
    tone: 'text-amber-300 border-amber-500/30 bg-amber-500/10',
    lines: [
      '۱) نرمال‌سازی و بررسی قواعد هر پروتکل پیش از ساخت خروجی',
      '۲) ساخت JSON استاندارد Xray v26 و بررسی ساختاری کامل آن',
      '۳) اجرای واقعی xray run -test روی Xray-core v26.11.9 در CI و به‌صورت اختیاری روی سرور',
    ],
  },
  {
    icon: Server,
    title: 'محدودیت‌های صادقانه',
    tone: 'text-rose-300 border-rose-500/30 bg-rose-500/10',
    lines: [
      'هیچ سرور، اشتراک یا اعتبارنامه‌ای در این صفحه وجود ندارد؛ نمونه‌ها با example.com آزمایشی‌اند',
      'کانفیگ‌ها فقط در حافظه همین تب مرورگر می‌مانند و با رفرش پاک می‌شوند',
      'xray run -test فقط ساختار را بررسی می‌کند و اتصال واقعی به سرور را تست نمی‌کند',
    ],
  },
];

function StatCard({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card/60 px-4 py-3 text-center min-w-[6.5rem] flex-1 sm:flex-none">
      <p dir="ltr" className={`text-2xl font-black leading-8 ${tone}`}>{value.toLocaleString('fa-IR')}</p>
      <p className="text-[11px] text-text-muted mt-0.5 whitespace-nowrap">{label}</p>
    </div>
  );
}

export default function App() {
  const configs = useStore((s) => s.configs);
  const addConfig = useStore((s) => s.addConfig);
  const updateConfig = useStore((s) => s.updateConfig);
  const removeConfig = useStore((s) => s.removeConfig);
  const loadDemoConfigs = useStore((s) => s.loadDemoConfigs);
  const clearConfigs = useStore((s) => s.clearConfigs);

  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [formState, setFormState] = useState<FormState>(null);
  const [showImport, setShowImport] = useState(false);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<'ok' | 'warn'>('ok');

  const detailsItem = configs.find((c) => c.id === detailsId) ?? null;

  const stats = useMemo(() => {
    const total = configs.length;
    const valid = configs.filter((c) => c.errors.length === 0).length;
    return { total, valid, invalid: total - valid };
  }, [configs]);

  const hasDemo = configs.some((c) => c.demo);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return configs;
    return configs.filter((c) => {
      const hay = [
        c.name,
        c.protocol,
        PROTOCOL_LABELS[c.protocol],
        c.raw.server ?? '',
        String(c.raw.server_port ?? ''),
        c.link ?? '',
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [configs, query]);

  const notify = (text: string, tone: 'ok' | 'warn' = 'ok') => {
    setNotice(text);
    setNoticeTone(tone);
  };

  const handleAddSave = (raw: RawConfig) => {
    const wasEdit = formState?.mode === 'edit';
    if (formState?.mode === 'edit') {
      const saved = updateConfig(formState.item.id, raw);
      notify(saved.errors.length ? 'تغییرات ذخیره شد، اما کانفیگ هنوز خطا دارد.' : 'کانفیگ ویرایش شد و خروجی‌ها دوباره ساخته شدند.', saved.errors.length ? 'warn' : 'ok');
    } else {
      addConfig(raw);
      notify('کانفیگ بررسی، نرمال‌سازی و در صورت معتبر بودن به همراه خروجی‌ها و لینک اضافه شد.');
    }
    setFormState(null);
    if (wasEdit) setDetailsId(null);
  };

  const handleImport = (raw: RawConfig) => {
    const saved = addConfig(raw);
    setShowImport(false);
    if (saved.errors.length) {
      notify(`ورودی اضافه شد اما معتبر نیست: ${saved.errors[0]}`, 'warn');
    } else {
      notify('ورودی با موفقیت به ساختار استاندارد Xray تبدیل و اضافه شد.');
    }
    setDetailsId(saved.id);
  };

  const handleLoadDemo = () => {
    const added = loadDemoConfigs();
    notify(
      added > 0
        ? `${added.toLocaleString('fa-IR')} نمونه آزمایشی اضافه شد؛ این‌ها سرور واقعی نیستند و فقط برای آزمایش رابط کاربری‌اند.`
        : 'نمونه‌های آزمایشی از قبل در فهرست هستند.',
      'warn',
    );
  };

  const handleClear = () => {
    if (!configs.length) return;
    if (window.confirm('همه کانفیگ‌ها از حافظه مرورگر پاک شوند؟')) {
      clearConfigs();
      setDetailsId(null);
      setQuery('');
      notify('فهرست کانفیگ‌ها پاک شد.');
    }
  };

  const openEdit = (item: ConfigItem) => {
    setDetailsId(null);
    setFormState({ mode: 'edit', item });
  };

  const handleDeleteFromDetails = (id: string) => {
    removeConfig(id);
    setDetailsId(null);
    notify('کانفیگ حذف شد.');
  };

  let backendHost = '';
  if (isBackendConfigured()) {
    try {
      backendHost = new URL(API_BASE_URL).host;
    } catch {
      backendHost = API_BASE_URL;
    }
  }

  return (
    <div className="min-h-screen gradient-bg text-text">
      {/* Header */}
      <header className="border-b border-border/70 bg-darker/60 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shrink-0 shadow-lg shadow-primary/20">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-extrabold leading-6 truncate">XRay Shield</h1>
              <p className="text-[11px] text-text-muted leading-4 truncate">سازنده و اعتبارسنج کانفیگ Xray-core</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span dir="ltr" className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-1.5 rounded-lg bg-dark/60 border border-border text-text-muted">
              <Terminal className="w-3.5 h-3.5 text-indigo-300" /> Xray v26.11.9
            </span>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-dark/60 border border-border text-text-muted hover:text-text hover:border-primary/40 transition-colors"
            >
              <Globe className="w-3.5 h-3.5" /> GitHub
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 sm:py-10 space-y-8 sm:space-y-10">
        {/* Hero */}
        <section className="glass-card rounded-3xl p-5 sm:p-8 relative overflow-hidden">
          <div className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-primary/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-28 -right-16 w-72 h-72 rounded-full bg-secondary/15 blur-3xl pointer-events-none" />
          <div className="relative flex flex-col lg:flex-row gap-6 lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-primary/15 border border-primary/30 text-indigo-200 mb-3">
                <Sparkles className="w-3.5 h-3.5" /> پشتیبانی کامل از ساختار استاندارد Xray v26.11.9
              </span>
              <h2 className="text-2xl sm:text-3xl font-black leading-[1.4] sm:leading-[1.35]">
                کانفیگ Xray واقعی بساز،{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-l from-indigo-300 via-cyan-300 to-emerald-300">اعتبارسنجی کن</span>
                {' '}و خروجی بگیر
              </h2>
              <p className="mt-3 text-sm text-text-muted leading-7">
                این ابزار کانفیگ شما را با قواعد دقیق Xray-core بررسی و نرمال‌سازی می‌کند، سپس یک کانفیگ کامل کلاینت
                (JSON)، خروجی outbound و لینک اشتراک سازگار با v2rayNG/NekoBox می‌سازد. هیچ سرور یا کانفیگ آماده‌ای
                در این صفحه وجود ندارد؛ اطلاعات خودتان را وارد کنید یا نمونه‌های آزمایشی را بارگذاری کنید.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 lg:justify-end">
              <StatCard label="کل کانفیگ‌ها" value={stats.total} tone="text-white" />
              <StatCard label="ساختار معتبر" value={stats.valid} tone="text-emerald-300" />
              <StatCard label="نیازمند اصلاح" value={stats.invalid} tone="text-red-300" />
            </div>
          </div>

          <div className="relative mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] leading-5">
            <p className="flex items-start gap-2 rounded-xl bg-dark/45 border border-border px-3 py-2.5 text-text-muted">
              <Lock className="w-3.5 h-3.5 text-emerald-300 mt-0.5 shrink-0" />
              <span><strong className="text-text">فقط در حافظه:</strong> کانفیگ‌ها در localStorage، IndexedDB یا سرور ذخیره نمی‌شوند و با رفرش یا بستن تب پاک می‌شوند.</span>
            </p>
            <p className="flex items-start gap-2 rounded-xl bg-dark/45 border border-border px-3 py-2.5 text-text-muted">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-300 mt-0.5 shrink-0" />
              <span>
                <strong className="text-text">اعتبارسنجی سروری:</strong>{' '}
                {isBackendConfigured() ? (
                  <span dir="auto">فعال روی <code dir="ltr" className="text-emerald-200">{backendHost}</code> — فقط با کلیک شما و روی همان کانفیگ ساخته‌شده اجرا می‌شود.</span>
                ) : (
                  <span>در این نسخه غیرفعال است (VITE_API_BASE_URL تنظیم نشده)؛ اعتبارسنجی ساختاری مرورگر همیشه فعال است.</span>
                )}
              </span>
            </p>
          </div>
        </section>

        {notice && (
          <div
            role="status"
            className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-xs leading-6 ${
              noticeTone === 'warn'
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-100'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
            }`}
          >
            <span className="flex items-start gap-2">
              {noticeTone === 'warn'
                ? <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                : <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />}
              <span>{notice}</span>
            </span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="بستن پیام"
              className="p-1 rounded-md hover:bg-black/20 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Workspace */}
        <section className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold flex items-center gap-2">
                <Settings className="w-5 h-5 text-indigo-300" /> کانفیگ‌های شما
              </h2>
              <p className="text-[11px] text-text-muted mt-0.5">هر کانفیگ پس از افزودن یا ورود، بلافاصله بررسی و خروجی‌هایش ساخته می‌شود.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setFormState({ mode: 'add' })}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-l from-primary to-primary-dark text-white text-xs font-bold hover:opacity-90 transition-opacity shadow-lg shadow-primary/20"
              >
                <Plus className="w-4 h-4" /> افزودن کانفیگ
              </button>
              <button
                type="button"
                onClick={() => setShowImport(true)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-dark/60 border border-border text-text text-xs font-bold hover:border-primary/40 transition-colors"
              >
                <Upload className="w-4 h-4" /> ورود از لینک یا JSON
              </button>
              <button
                type="button"
                onClick={handleLoadDemo}
                disabled={hasDemo && configs.some((c) => c.id.startsWith('demo-'))}
                title="افزودن نمونه‌های آزمایشی با دامنه example.com — سرور واقعی نیستند"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs font-bold hover:bg-amber-500/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Sparkles className="w-4 h-4" /> بارگذاری نمونه‌های آزمایشی
              </button>
            </div>
          </div>

          {configs.length > 0 && (
            <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-text-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="جستجو در کانفیگ‌ها"
                  placeholder="جستجو بر اساس نام، پروتکل، سرور یا پورت…"
                  className="w-full bg-dark/60 border border-border rounded-xl pr-9 pl-3 py-2.5 text-xs text-text placeholder:text-text-muted/60 focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/40"
                />
              </div>
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-danger/10 border border-danger/30 text-red-300 text-xs font-bold hover:bg-danger/20 transition-colors shrink-0"
              >
                <Trash2 className="w-4 h-4" /> پاک کردن همه
              </button>
            </div>
          )}

          {configs.length === 0 ? (
            <div className="glass-card rounded-3xl border border-dashed border-border/90 p-8 sm:p-12 text-center">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/15 border border-primary/25 flex items-center justify-center mb-4">
                <Server className="w-8 h-8 text-indigo-300" />
              </div>
              <h3 className="text-base sm:text-lg font-extrabold">هنوز هیچ کانفیگی اضافه نشده است</h3>
              <p className="mt-2 max-w-xl mx-auto text-xs sm:text-sm text-text-muted leading-7">
                اطلاعات سرور Xray خودتان (آدرس، پورت، پروتکل و اعتبارنامه) را با دکمه «افزودن کانفیگ» وارد کنید،
                یا یک لینک اشتراک / JSON خروجی Xray را وارد کنید. برای آشنایی با رابط کاربری می‌توانید نمونه‌های
                آزمایشی را بارگذاری کنید — این نمونه‌ها سرور واقعی نیستند.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setFormState({ mode: 'add' })}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-l from-primary to-primary-dark text-white text-xs font-bold hover:opacity-90 transition-opacity"
                >
                  <Plus className="w-4 h-4" /> افزودن اولین کانفیگ
                </button>
                <button
                  type="button"
                  onClick={handleLoadDemo}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs font-bold hover:bg-amber-500/20 transition-colors"
                >
                  <Sparkles className="w-4 h-4" /> نمایش نمونه‌های آزمایشی
                </button>
              </div>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[10px] text-text-muted">
                {['vless://', 'vmess://', 'trojan://', 'ss://', 'socks://', 'http://', 'Xray JSON'].map((item) => (
                  <span key={item} dir="ltr" className="px-2 py-1 rounded-md bg-dark/50 border border-border font-mono">{item}</span>
                ))}
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center text-sm text-text-muted">
              کانفیگی با عبارت «{query}» پیدا نشد.
              <button type="button" onClick={() => setQuery('')} className="block mx-auto mt-3 text-xs font-bold text-indigo-300 hover:text-indigo-200">
                پاک کردن جستجو
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filtered.map((item) => (
                <ConfigCard
                  key={item.id}
                  item={item}
                  onOpen={(c) => setDetailsId(c.id)}
                  onEdit={openEdit}
                />
              ))}
            </div>
          )}
        </section>

        {/* Public GitHub repository discovery */}
        <RepositoryFinder />

        {/* Honest feature / limits */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <Layers className="w-5 h-5 text-indigo-300" /> امکانات واقعی و محدودیت‌ها
            </h2>
            <p className="text-[11px] text-text-muted mt-0.5">فقط چیزهایی که این نسخه واقعاً انجام می‌دهد؛ بدون آمار ساختگی، بدون ادعای اتصال یا سرعت.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {CAPABILITY_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <article key={card.title} className="glass-card rounded-2xl p-4 sm:p-5">
                  <div className={`w-9 h-9 rounded-xl border flex items-center justify-center mb-3 ${card.tone}`}>
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <h3 className="text-sm font-extrabold mb-2">{card.title}</h3>
                  <ul className="space-y-1.5">
                    {card.lines.map((line, i) => (
                      <li key={i} className="flex items-start gap-2 text-[11px] text-text-muted leading-5">
                        <span className="mt-2 w-1 h-1 rounded-full bg-indigo-400 shrink-0" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>

          <div className="glass-card rounded-2xl p-4 sm:p-5">
            <h3 className="text-sm font-extrabold mb-3 flex items-center gap-2">
              <Link2 className="w-4 h-4 text-cyan-300" /> پشتیبانی پروتکل‌ها در ساخت خروجی
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {PROTOCOL_FEATURES.map((p) => (
                <div key={p.name} className="rounded-xl bg-dark/45 border border-border px-3 py-2.5">
                  <p dir="ltr" className="text-left text-xs font-extrabold text-indigo-200 font-mono">{p.name}</p>
                  <p className="text-[11px] text-text-muted leading-5 mt-1">{p.detail}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 rounded-xl bg-amber-500/10 border border-amber-500/20 px-3.5 py-3 text-[11px] text-amber-100/90 leading-6 space-y-1">
              <p className="flex items-start gap-2">
                <Info className="w-3.5 h-3.5 mt-1 shrink-0" />
                <span><strong>REALITY</strong> یک حالت امنیت انتقال است، نه پروتکل مستقل؛ فقط برای VLESS و Trojan روی RAW/gRPC/XHTTP پشتیبانی می‌شود و در VMess/SOCKS/HTTP رد می‌شود. لینک <code dir="ltr">vmess://</code> نمی‌تواند REALITY را منتقل کند.</span>
              </p>
              <p className="flex items-start gap-2">
                <Info className="w-3.5 h-3.5 mt-1 shrink-0" />
                <span>لینک <code dir="ltr">http://</code> فقط در کلاینت‌هایی مثل NekoBox وارد می‌شود (v2rayNG لینک HTTP ندارد)؛ در این موارد از خروجی JSON استفاده کنید.</span>
              </p>
              <p className="flex items-start gap-2">
                <Info className="w-3.5 h-3.5 mt-1 shrink-0" />
                <span>برای اتصال واقعی به یک سرور Xray واقعی نیاز دارید؛ این صفحه یک ابزار کلاینت‌ساید است و سرور VPN یا پروکسی ارائه نمی‌دهد.</span>
              </p>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-border/70 pt-6 pb-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-text-muted">
          <p className="flex items-center gap-1.5 text-center sm:text-right">
            <Shield className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
            XRay Shield — ابزار ساخت و اعتبارسنجی کانفیگ Xray-core v26.11.9 (بدون سرور و بدون ذخیره‌سازی اطلاعات)
          </p>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="hover:text-text transition-colors shrink-0">
            Soltani25/xray-shield-pr
          </a>
        </footer>
      </main>

      {/* Modals */}
      {formState && (
        <ConfigFormModal
          initial={formState.mode === 'edit' ? { ...formState.item.raw, name: formState.item.name } : undefined}
          isEdit={formState.mode === 'edit'}
          onSave={handleAddSave}
          onClose={() => setFormState(null)}
        />
      )}

      {showImport && (
        <ImportModal onImport={handleImport} onClose={() => setShowImport(false)} />
      )}

      {detailsItem && (
        <ConfigDetails
          item={detailsItem}
          onClose={() => setDetailsId(null)}
          onEdit={openEdit}
          onDelete={handleDeleteFromDetails}
        />
      )}
    </div>
  );
}
