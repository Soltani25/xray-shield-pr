# اجرای VLESS روی همان Cloudflare Pages پروژه

این افزونه یک **VLESS over WebSocket با خروجی TCP** را به‌صورت Pages Function اضافه می‌کند؛ VPS و Xray-core سمت سرور لازم ندارد. تابع از API رسمی `cloudflare:sockets` برای اتصال TCP خروجی استفاده می‌کند.

> این پیاده‌سازی فقط TCP است. UDP، QUIC و قابلیت‌های کامل یک VPS/Xray server را ارائه نمی‌کند. محدودیت‌های پلن Cloudflare و شرایط استفاده Cloudflare همچنان اعمال می‌شوند. پایداری اتصال‌های طولانی و کیفیت خروجی باید روی حساب و شبکه واقعی آزمایش شود.

## فایل‌ها

- `functions/tunnel/[[path]].js`: مسیر WebSocket مخفی و تونل VLESS
- `functions/_shared/vless.js`: اعتبارسنجی UUID و تجزیه هدر VLESS

## پیش‌نیاز مهم

پروژه Cloudflare باید **Pages متصل به همین مخزن GitHub** باشد و از build command فعلی پروژه و پوشه خروجی `dist` استفاده کند. پوشه `functions/` باید در ریشه مخزن بماند، نه داخل `dist/`. اگر سایت فقط با GitHub Pages یا Render منتشر می‌شود، این تابع آنجا اجرا نمی‌شود.

## تنظیم Secretها در Cloudflare

1. وارد Cloudflare Dashboard شو و از **Workers & Pages** همان Pages project متصل به این مخزن را باز کن.
2. به **Settings → Variables and Secrets** برو.
3. در بخش Production دو مقدار از نوع **Encrypt / Secret** اضافه کن:
   - `VLESS_UUID`: یک UUID نسخه 4 شخصی و تصادفی.
   - `VLESS_WS_PATH`: یک مسیر تصادفی طولانی که با `/tunnel/` شروع شود؛ برای مثال `/tunnel/REPLACE-WITH-A-LONG-RANDOM-SECRET`.
4. همین دو مقدار را برای Preview هم فقط اگر قصد آزمایش Preview داری تنظیم کن.
5. Save کن و سپس از **Deployments** آخرین Production deployment را دوباره Deploy کن.

این دو مقدار عمداً در GitHub، کد Worker یا متغیرهای عمومی frontend قرار نمی‌گیرند. UUID و مسیر واقعی را در مخزن عمومی یا پیام عمومی منتشر نکن.

## ساخت لینک سازگار با V2RayNG

پس از Deploy موفق، آدرس Pages پروژه را بردار؛ مثلاً `your-project.pages.dev`. در Xray Shield یک کانفیگ جدید با این مقادیر بساز:

| فیلد | مقدار |
|---|---|
| Protocol | VLESS |
| Server | دامنه Pages خودت، بدون `https://` |
| Port | `443` |
| UUID | همان Secret مقدار `VLESS_UUID` |
| Encryption | `none` |
| Network | WebSocket |
| Security | TLS |
| SNI | دامنه Pages خودت |
| Host | دامنه Pages خودت |
| WS Path | همان Secret مقدار `VLESS_WS_PATH` |

سپس از Xray Shield لینک VLESS/QR را خروجی بگیر و در V2RayNG وارد کن. مسیر باید دقیقاً با Secret یکی باشد.

## آزمون اولیه

- درخواست عادی به ریشه دامنه باید پاسخ `404` بدهد.
- مسیر اشتباه باید `404` بدهد.
- مسیر صحیح فقط در WebSocket Upgrade وارد تونل می‌شود.
- پس از واردکردن لینک در V2RayNG، ابتدا یک مقصد TCP ساده و مجاز را آزمایش کن.

پاسخ `101 Switching Protocols` به‌تنهایی اثبات نمی‌کند که خروجی TCP تا مقصد برقرار شده است؛ اتصال واقعی را از داخل کلاینت آزمایش کن.

## محدودیت‌ها و عیب‌یابی

- این تونل VLESS TCP است؛ UDP و DNS مبتنی بر UDP را پشتیبانی نمی‌کند.
- این سرویس Xray-core کامل نیست و نمی‌تواند Reality، inboundهای دیگر یا تمام قابلیت‌های Xray را اجرا کند.
- Workers/Pages محدودیت منابع، تعداد درخواست و اتصال‌های هم‌زمان دارد؛ برای استفاده سنگین یا تضمین uptime، VPS جایگزین‌پذیر نیست.
- اگر خطای 404 می‌بینی، مطمئن شو Pages deployment از شاخه حاوی پوشه `functions/` ساخته شده و مسیر/UUID در Secrets محیط Production دقیقاً تنظیم شده‌اند.
- اگر WebSocket برقرار می‌شود اما داده عبور نمی‌کند، محدودیت اتصال خروجی، مقصد/پورت یا سقف منابع Cloudflare را بررسی کن.
- هرگز UUID یا مسیر محرمانه را در issue، log عمومی یا اسکرین‌شات منتشر نکن.

منابع رسمی:
- https://developers.cloudflare.com/pages/functions/routing/
- https://developers.cloudflare.com/pages/functions/bindings/
- https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/
- https://developers.cloudflare.com/workers/examples/websockets/
