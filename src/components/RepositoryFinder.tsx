import { useState } from 'react';
import { ExternalLink, Github, Loader2, Search, Star, CalendarClock, Copy, AlertCircle } from 'lucide-react';

type Repository = {
  id: number;
  full_name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  updated_at: string;
  default_branch: string;
  language: string | null;
};

const SEARCHES = [
  'v2ray 700',
  'v2ray subscription',
  'v2ray config',
  'xray subscription',
];

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'نامشخص' : date.toLocaleDateString('fa-IR');
}

export default function RepositoryFinder() {
  const [query, setQuery] = useState('v2ray subscription');
  const [items, setItems] = useState<Repository[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);

  const search = async (term = query) => {
    const clean = term.trim();
    if (!clean || loading) return;
    setLoading(true);
    setError('');
    setSearched(true);
    setItems([]);
    try {
      const queries = clean.toLowerCase() === 'v2ray subscription'
        ? SEARCHES
        : [clean, `${clean} v2ray`];
      const responses = await Promise.all(queries.map(async (q) => {
        const url = new URL('https://api.github.com/search/repositories');
        url.searchParams.set('q', `${q} in:name,description,readme`);
        url.searchParams.set('sort', 'updated');
        url.searchParams.set('order', 'desc');
        url.searchParams.set('per_page', '15');
        const response = await fetch(url.toString(), {
          headers: { Accept: 'application/vnd.github+json' },
        });
        if (!response.ok) {
          if (response.status === 403 || response.status === 429) {
            throw new Error('محدودیت موقت جست‌وجوی رایگان GitHub API فعال شده است. چند دقیقه بعد دوباره امتحان کنید.');
          }
          throw new Error(`GitHub API پاسخ ${response.status} برگرداند.`);
        }
        return await response.json() as { items?: Repository[] };
      }));
      const unique = new Map<number, Repository>();
      responses.forEach((result) => (result.items ?? []).forEach((item) => unique.set(item.id, item)));
      const ranked = [...unique.values()].sort((a, b) =>
        b.stargazers_count - a.stargazers_count || Date.parse(b.updated_at) - Date.parse(a.updated_at)
      );
      setItems(ranked.slice(0, 30));
      if (!ranked.length) setError('مخزنی با این عبارت پیدا نشد. عبارت جست‌وجو را تغییر دهید.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'جست‌وجو ناموفق بود.');
    } finally {
      setLoading(false);
    }
  };

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      setError('کپی خودکار در این مرورگر در دسترس نیست؛ لینک مخزن را باز کنید و دستی کپی کنید.');
    }
  };

  return (
    <section className="glass-card rounded-3xl p-5 sm:p-7 space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl bg-cyan-500/10 border border-cyan-400/25 flex items-center justify-center shrink-0">
          <Github className="w-5 h-5 text-cyan-200" />
        </div>
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold">جست‌وجوی مخازن عمومی کانفیگ در GitHub</h2>
          <p className="mt-1 text-xs text-text-muted leading-6">
            جست‌وجوی زنده مخازن V2Ray/Xray و اشتراک‌ها؛ لینک مخزن و صفحه اصلی آن برای بررسی و کپی نمایش داده می‌شود.
          </p>
        </div>
      </div>

      <form className="flex flex-col sm:flex-row gap-2" onSubmit={(event) => { event.preventDefault(); void search(); }}>
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-text-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="عبارت جست‌وجوی مخازن"
            placeholder="مثلاً v2ray subscription یا xray config"
            className="w-full bg-dark/60 border border-border rounded-xl pr-9 pl-3 py-3 text-xs text-text placeholder:text-text-muted/60 focus:outline-none focus:border-primary"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-l from-primary to-primary-dark text-white text-xs font-bold disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          جست‌وجو در GitHub
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {['v2ray 700', 'v2ray subscription', 'xray subscription', 'v2ray config'].map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => { setQuery(preset); void search(preset); }}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg border border-border bg-dark/40 text-[11px] text-text-muted hover:text-text hover:border-primary/50 disabled:opacity-40"
          >
            {preset}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-3.5 py-3 text-[11px] text-amber-100/90 leading-6">
        <strong>نکته مهم:</strong> نتیجه جست‌وجو، مخزن مرتبط را پیدا می‌کند؛ اما عدد «۷۰۰ کانفیگ» یا فعال‌بودن تک‌تک سرورها را تضمین نمی‌کند. برای تأیید تعداد و اتصال باید فایل‌های اشتراک و خود کانفیگ‌ها جداگانه بررسی شوند.
      </div>

      {error && (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-3 text-xs text-rose-200 leading-6">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-2 py-8 text-xs text-text-muted">
          <Loader2 className="w-4 h-4 animate-spin" /> در حال جست‌وجوی مخازن عمومی GitHub…
        </div>
      )}

      {!loading && items.length > 0 && (
        <>
          <div className="flex items-center justify-between text-xs">
            <strong>{items.length.toLocaleString('fa-IR')} مخزن پیدا شد</strong>
            <span className="text-text-muted">مرتب‌شده بر اساس ستاره و تازگی</span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {items.map((item) => (
              <article key={item.id} className="rounded-2xl border border-border bg-dark/45 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <a href={item.html_url} target="_blank" rel="noopener noreferrer" className="text-sm font-bold text-cyan-200 hover:text-cyan-100 break-all">
                      {item.full_name}
                    </a>
                    <p className="mt-1.5 text-[11px] text-text-muted leading-5 line-clamp-3">
                      {item.description || 'توضیحی برای این مخزن ثبت نشده است.'}
                    </p>
                  </div>
                  <a href={item.html_url} target="_blank" rel="noopener noreferrer" aria-label="باز کردن مخزن" className="p-2 rounded-lg bg-primary/10 text-indigo-200 hover:bg-primary/20 shrink-0">
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-text-muted">
                  <span className="inline-flex items-center gap-1"><Star className="w-3 h-3 text-amber-300" /> {item.stargazers_count.toLocaleString('fa-IR')}</span>
                  <span className="inline-flex items-center gap-1"><CalendarClock className="w-3 h-3" /> {formatDate(item.updated_at)}</span>
                  {item.language && <span>{item.language}</span>}
                  <span dir="ltr">branch: {item.default_branch}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={item.html_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[11px] font-bold hover:border-primary/50">
                    <Github className="w-3.5 h-3.5" /> مشاهده مخزن
                  </a>
                  <button type="button" onClick={() => void copy(item.html_url)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[11px] font-bold hover:border-primary/50">
                    <Copy className="w-3.5 h-3.5" /> کپی لینک مخزن
                  </button>
                  <button type="button" onClick={() => void copy(`https://raw.githubusercontent.com/${item.full_name}/${item.default_branch}/`)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[11px] font-bold hover:border-primary/50">
                    <Copy className="w-3.5 h-3.5" /> کپی الگوی Raw
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {!loading && !searched && (
        <p className="py-4 text-center text-xs text-text-muted">برای پیدا کردن مخازن، جست‌وجو را اجرا کنید.</p>
      )}
    </section>
  );
}
