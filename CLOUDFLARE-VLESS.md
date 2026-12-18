# XRay Shield روی یک Cloudflare Worker

این پروژه با یک **Cloudflare Worker واحد** هم رابط وب Vite/React را از فایل‌های استاتیک ارائه می‌کند و هم مسیر VLESS over WebSocket را اجرا می‌کند. VPS یا Xray-core سمت سرور لازم نیست.

> محدودیت مهم: پیاده‌سازی فعلی فقط VLESS روی WebSocket با خروجی TCP است. UDP، QUIC و تمام قابلیت‌های Xray-core را ارائه نمی‌کند. محدودیت‌های منابع، سیاست استفاده و محدودیت‌های شبکه Cloudflare همچنان اعمال می‌شوند؛ پایداری و کیفیت اتصال باید روی حساب واقعی آزمایش شود.

## معماری

- `worker/index.js`: ورودی Module Worker؛ درخواست‌های `/tunnel/*` را به هندلر VLESS می‌فرستد و بقیه درخواست‌ها را به Static Assets تحویل می‌دهد.
- `functions/tunnel/[[path]].js`: احراز هویت UUID، پذیرش WebSocket و پل TCP.
- `functions/_shared/vless.js`: اعتبارسنجی UUID و تجزیه هدر VLESS.
- `wrangler.jsonc`: تنظیمات Worker، اتصال پوشه `dist` و اجرای Worker فقط برای مسیر `/tunnel/*`.

درخواست‌های معمول سایت مستقیماً از Cloudflare Static Assets پاسخ می‌گیرند. مسیر تونل با گزینه `run_worker_first` ابتدا وارد کد Worker می‌شود؛ بنابراین دیگر نیازی به Cloudflare Pages Functions نیست.

## تنظیمات Build و Deploy

در تنظیمات Build پروژه متصل به GitHub:

| گزینه | مقدار |
|---|---|
| Root directory | `/` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Worker name | `xray-shield-pr` |

فایل `wrangler.jsonc` در ریشه مخزن باید حفظ شود. دیگر اجازه نده تنظیم خودکار Wrangler یک پیکربندی موقت جایگزین این فایل شود.

## افزودن Secretها

در Cloudflare Dashboard:

1. وارد **Workers & Pages** شو و Worker با نام `xray-shield-pr` را باز کن.
2. به **Settings → Variables and Secrets** برو.
3. در بخش Production دو متغیر از نوع **Secret / Encrypt** بساز:
   - `VLESS_UUID`: یک UUID نسخه 4 تصادفی و خصوصی.
   - `VLESS_WS_PATH`: یک مسیر طولانی و تصادفی که با `/tunnel/` شروع شود؛ نمونه ساختاری: `/tunnel/REPLACE-WITH-LONG-RANDOM-SECRET`.
4. تغییرات را ذخیره کن و آخرین نسخه Worker را دوباره Deploy کن تا تنظیمات اعمال شوند.

مقادیر واقعی را در GitHub، کد frontend، فایل‌های عمومی یا پیام عمومی قرار نده. اگر این Secretها قبلاً جایی منتشر شده‌اند، آن‌ها را عوض کن.

## تنظیم کلاینت VLESS

پس از Deploy، دامنه Worker را استفاده کن؛ برای نمونه:

`xray-shield-pr.danisadryiran.workers.dev`

| فیلد | مقدار |
|---|---|
| Protocol | VLESS |
| Address / Server | دامنه Worker بدون `https://` |
| Port | `443` |
| UUID | مقدار Secret با نام `VLESS_UUID` |
| Encryption | `none` |
| Network | WebSocket (WS) |
| Security | TLS |
| SNI | دامنه Worker |
| Host | دامنه Worker |
| WS Path | مقدار دقیق Secret با نام `VLESS_WS_PATH` |

لینک VLESS را در کلاینتی مانند V2RayNG وارد کن. مسیر باید دقیقاً با Secret یکی باشد.

## آزمون و عیب‌یابی

- صفحه اصلی دامنه باید رابط XRay Shield را نمایش دهد.
- فایل‌های جاوااسکریپت و CSS باید از مسیرهای `/assets/...` با پاسخ موفق بارگذاری شوند.
- درخواست HTTP معمولی به مسیر تونل یا مسیر محرمانه اشتباه باید `404` بگیرد.
- مسیر صحیح فقط در درخواست WebSocket Upgrade پذیرفته می‌شود.
- پاسخ `101 Switching Protocols` به‌تنهایی عبور داده را ثابت نمی‌کند؛ اتصال TCP واقعی را از داخل کلاینت آزمایش کن.

اگر سایت باز می‌شود ولی تونل کار نمی‌کند، وجود هر دو Secret در محیط Production و یکسان بودن مسیر و UUID را بررسی کن. اگر WebSocket برقرار می‌شود اما داده عبور نمی‌کند، مقصد/پورت TCP، محدودیت خروجی و سقف منابع Cloudflare را بررسی کن.

## محدودیت‌ها

- TCP فقط؛ UDP و QUIC پشتیبانی نمی‌شوند.
- این Worker سرور کامل Xray-core نیست و inboundهای Reality یا سایر transportها را اجرا نمی‌کند.
- برای مصرف سنگین، اتصال‌های تضمین‌شده یا uptime قراردادی، این معماری جایگزین VPS اختصاصی نیست.
- از این سرویس فقط مطابق قوانین و شرایط استفاده Cloudflare و قوانین محل استفاده کن.

منابع رسمی:
- https://developers.cloudflare.com/workers/static-assets/binding/
- https://developers.cloudflare.com/workers/static-assets/
- https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/
- https://developers.cloudflare.com/workers/examples/websockets/
