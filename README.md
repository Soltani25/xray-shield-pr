# XRay Shield — سازنده و اعتبارسنج کانفیگ Xray-core

ابزار وب فارسی و راست‌چین برای **ساخت، اعتبارسنجی و خروجی‌گرفتن کانفیگ واقعی Xray-core** (سازگار با `v26.11.9`).
این پروژه هیچ سرور VPN یا کانفیگ آماده‌ای در خود ندارد؛ شما اطلاعات سرور خودتان را وارد می‌کنید و ابزار کانفیگ کامل کلاینت (JSON)، خروجی outbound و لینک اشتراک سازگار با v2rayNG/NekoBox را می‌سازد.

> **صادقانه:** این ابزار «اتصال» یا «پینگ» یا «سرعت» را تست نمی‌کند. اعتبارسنجی فقط ساختاری است:
> - در مرورگر: موتور TypeScript قواعد Xray را بررسی می‌کند.
> - در سرور (اختیاری): همان کانفیگ تولیدشده با باینری واقعی و پین‌شدهٔ Xray با دستور `xray run -test` بررسی می‌شود؛ این هم فقط صحت اسکیمای کانفیگ را تأیید می‌کند، نه اتصال به سرور مقصد را.

## آدرس‌های آنلاین

| بخش | آدرس |
| --- | --- |
| رابط کاربری (Render Static Site) | https://xray-shield-pr.onrender.com/ |
| رابط کاربری (GitHub Pages، بدون API سروری) | https://soltani25.github.io/xray-shield-pr/ |
| API اعتبارسنجی (Render Free Web Service) | https://xray-shield-api.onrender.com |

- نسخهٔ Render با متغیر `VITE_API_BASE_URL` به API وصل است و دکمهٔ «اعتبارسنجی با هستهٔ واقعی Xray (سرور)» را فعال نشان می‌دهد.
- نسخهٔ GitHub Pages بدون API ساخته می‌شود؛ اعتبارسنجی مرورگری در هر دو نسخه فعال است.
- سرویس رایگان Render بعد از ۱۵ دقیقه بی‌ترافیکی خواب می‌رود و بیدار شدنش حدود یک دقیقه طول می‌کشد. برای همین درخواست اعتبارسنجی سروری تا ۷۵ ثانیه صبر می‌کند و اولین کلیک ممکن است کند باشد.

## امکانات

- شروع **خالی و صادقانه** (بدون سرور جعلی، بدون کانفیگ تصادفی، بدون وضعیت جعلی «متصل»).
- افزودن/ویرایش کانفیگ برای پروتکل‌های **VLESS، VMess، Trojan، Shadowsocks، SOCKS، HTTP**.
- پشتیبانی انتقال‌ها: **RAW (TCP)، WebSocket، gRPC، HTTPUpgrade، XHTTP**.
- پشتیبانی امنیت انتقال: **None (فقط برای هاست‌های خصوصی/لوپ‌بک)، TLS، REALITY**.
  REALITY یک حالت امنیت انتقال است (روی VLESS/Trojan + RAW/gRPC/XHTTP)، نه یک پروتکل مستقل.
- ورود کانفیگ از **لینک اشتراک** (VLESS/VMess/Trojan/Shadowsocks/SOCKS/HTTP) یا **JSON خروجی Xray**.
- خروجی‌ها فقط برای کانفیگ معتبر ساخته می‌شوند: لینک اشتراک + QR، کانفیگ کامل کلاینت (شامل inboundهای محلی SOCKS/HTTP)، و outbound تنها.
- کپی/دانلود خروجی‌ها و نمایش جزئیات خطاها.
- نمونه‌های آزمایشی برچسب‌دار با `example.com` (شامل یک نمونهٔ عمداً ناقص Shadowsocks برای نمایش خطای دقیق `Shadowsocks password is not specified.`).
- داده‌ها فقط در **حافظهٔ همان تب** نگه داشته می‌شوند (Zustand)؛ در `localStorage`، `IndexedDB` یا سرور ذخیره نمی‌شوند و با رفرش پاک می‌شوند.
- رابط کاربری موبایل‌پسند و RTL فارسی.

## قواعد مهم موتور کانفیگ

- **Shadowsocks**: فیلدهای اجباری `server`، `server_port`، `method`، `password`، `name`. UUID هرگز به‌عنوان password استفاده نمی‌شود. اگر رمز خالی باشد، تولید خروجی متوقف می‌شود و دقیقاً خطای `Shadowsocks password is not specified.` نمایش داده می‌شود. روش‌های مجاز محدود به روش‌های تأییدشدهٔ Xray v26 هستند: `aes-128-gcm`، `aes-256-gcm`، `chacha20-poly1305`، `chacha20-ietf-poly1305`، `xchacha20-poly1305`، `xchacha20-ietf-poly1305`، `2022-blake3-aes-128-gcm`، `2022-blake3-aes-256-gcm`، `2022-blake3-chacha20-poly1305`.
- **VLESS**: `settings` تخت (flat) با `encryption: "none"` صریح؛ `network` استاندارد (`raw`/`websocket`/`grpc`/`httpupgrade`/`xhttp`)؛ `flow` فقط برای VLESS + RAW + TLS/REALITY.
- **REALITY**: کلید عمومی کلاینت در خروجی به‌صورت `realitySettings.password` نوشته می‌شود (ورودی قدیمی `publicKey` هم پذیرفته و نرمال‌سازی می‌شود)؛ فقط برای VLESS/Trojan با RAW/gRPC/XHTTP.
- **TLS**: نیازمند `sni` است. حالت `none` فقط برای هاست‌های خصوصی/لوپ‌بک مجاز است.
- **VMess/Trojan/SOCKS/HTTP**: طبق اسکیمای متعارف Xray v26 ساخته و اعتبارسنجی می‌شوند.
- قبل از هر نمایش/کپی/دانلود، خروجی با ساختار کامل `{ log, inbounds, outbounds }` از نظر ساختاری اعتبارسنجی می‌شود.

## پشتهٔ فنی

- React 18 + TypeScript + Vite 6
- Zustand (فقط حافظه)
- Tailwind CSS v4
- lucide-react، qrcode.react
- Vitest (۸۵ تست: موتور کانفیگ، استور، API سرور و اجرای Xray)
- ESLint (flat config) + TypeScript strict
- Backend: Node.js (`node:http`) + esbuild، بدون فریمورک سنگین
- Xray-core پین‌شده: `v26.11.9` (دانلود با بررسی SHA2-256)

## ساختار پروژه

```
src/
  App.tsx                      # رابط کاربری فارسی/RTL
  store.ts                     # Zustand store در حافظه + تست‌ها
  configs/index.ts             # حالت اولیهٔ خالی + نمونه‌های آزمایشی برچسب‌دار
  components/                  # فرم، ورود از لینک/JSON، کارت‌ها، جزئیات، کپی
  utils/configValidator.ts     # موتور اعتبارسنجی، ساخت JSON/outbound/لینک (+ ۶۵ تست)
  utils/backendValidation.ts   # کلاینت API سروری (VITE_API_BASE_URL)
  utils/ui.ts
server/
  index.ts                     # نقطهٔ شروع API (PORT پیش‌فرض 10000)
  app.ts                       # مسیرهای /api/health و /api/validate + محدودیت‌ها
  xray.ts                      # اجرای امن `xray run -test` با باینری پین‌شده
  app.test.ts, xray.test.ts
scripts/
  fetch-xray.mjs               # دانلود Xray v26.11.9 + بررسی SHA2-256 + استخراج ZIP
  xray-fixtures.mjs            # تولید ۱۹ فیکسچر از موتور مشترک
  verify-xray-fixtures.mjs     # اجرای `xray run -test` روی همهٔ فیکسچرها
render.yaml                    # Blueprint سرویس رایگان API روی Render
.github/workflows/
  ci.yml                       # typecheck، lint، تست، تأیید فیکسچرها با Xray واقعی، build
  deploy.yml                   # انتشار GitHub Pages
  keep-awake.yml               # پینگ زمان‌بندی‌شدهٔ /api/health برای بیدار ماندن Render
```

## اجرای محلی

نیازمندی: Node.js 20 یا جدیدتر (توسعه با Node 22/26 تست شده).

```bash
npm ci
npm run dev          # http://localhost:3000/xray-shield-pr/
```

دستورات دیگر:

```bash
npm run typecheck
npm run lint
npm run test         # ۸۵ تست
npm run build        # خروجی فرانت‌اند در dist/
npm run fetch:xray   # دانلود Xray v26.11.9 در bin/ با بررسی SHA2-256
npm run build:server # باندل سرور در server/dist/index.js
npm run start:server # اجرای API روی PORT (پیش‌فرض 10000)
```

### اجرای API به‌صورت محلی

```bash
npm run fetch:xray
npm run build:server
# ویندوز: XRAY_BIN=bin\xray.exe  (در لینوکس/مک همان bin/xray خودکار پیدا می‌شود)
XRAY_BIN=bin/xray.exe npm run start:server
# تست سلامت:
curl http://localhost:10000/api/health
```

### تأیید فیکسچرها با Xray واقعی

```bash
npm run fetch:xray
npm run fixtures:generate
npm run fixtures:verify
```

در تست‌ها اگر متغیر `XRAY_BIN` به باینری واقعی Xray اشاره کند، تست‌های اجرای واقعی هم انجام می‌شوند:

```powershell
$env:XRAY_BIN = "C:\path\to\xray.exe"; npm test
```

## Render control plane و اشتراک نودهای Xray

Render در این معماری فقط **control plane/API** است؛ هر نودی که در اشتراک نمایش داده می‌شود باید یک سرور Xray مستقل با IP/دامنه و پورت عمومیِ قابل‌دسترسی باشد. نصب باینری Xray روی Render Web Service آن را به VPN endpoint تبدیل نمی‌کند.

### تنظیم متغیرهای محیطی در Render

در داشبورد سرویس API از بخش Environment این دو متغیر را به‌صورت Secret تنظیم کنید:

- `XRAY_NODES_JSON`: آرایه JSON از نودهای واقعی. هر عضو باید `id`، `name` و `config` داشته باشد. `config` همان ساختار `RawConfig` موتور پروژه است.
- `SUBSCRIPTION_TOKEN`: یک توکن تصادفی قوی (حداقل 32 بایت تصادفی). این مقدار را در چت، کد فرانت‌اند یا مخزن قرار ندهید.

نمونهٔ ساختار (از اطلاعات واقعی سرور خود استفاده کنید؛ مقادیر زیر صرفاً نمونه‌اند و قابل اتصال نیستند):

```json
[
  {
    "id": "node-de-01",
    "name": "Germany Node 01",
    "config": {
      "protocol": "vless",
      "server": "YOUR_REAL_SERVER_HOST",
      "server_port": 443,
      "uuid": "YOUR_REAL_UUID",
      "network": "raw",
      "security": "reality",
      "sni": "YOUR_CONFIGURED_REALITY_DESTINATION",
      "realityOpts": {
        "publicKey": "YOUR_REALITY_PUBLIC_KEY",
        "shortId": "YOUR_REAL_SHORT_ID",
        "fingerprint": "chrome"
      }
    }
  }
]
```

این فقط قالب داده است؛ تا وقتی inbound متناظر روی سرور نصب و پورت آن از اینترنت قابل‌دسترسی نباشد، لینک تولیدشده اتصال برقرار نمی‌کند. مقادیر نمونه را عیناً وارد نکنید.

### APIها

- `GET /api/nodes`: فهرست امن نودها و وضعیت اعتبارسنجی ساختاری؛ رمزها و لینک‌های اشتراک را برنمی‌گرداند.
- `GET /api/subscription`: لینک‌های اشتراک متنی؛ نیازمند هدر `Authorization: Bearer <SUBSCRIPTION_TOKEN>` است و پاسخ `no-store` دارد.
- `GET /api/health`: سلامت API.

نمونهٔ درخواست اشتراک:

```bash
curl -H "Authorization: Bearer $SUBSCRIPTION_TOKEN" \
  https://xray-shield-api.onrender.com/api/subscription
```

**ماندگاری:** رجیستری از متغیر محیطی Render خوانده می‌شود، نه دیسک یا حافظهٔ موقت. تغییر نودها با ویرایش `XRAY_NODES_JSON` در Render و deploy/restart انجام می‌شود. هیچ API عمومی برای ثبت نود بدون احراز هویت اضافه نشده است.

**محدودیت فعلی:** این نسخه لینک‌ها را از اطلاعات نودهای از پیش راه‌اندازی‌شده می‌سازد؛ از راه دور روی سرور inbound نصب نمی‌کند و اتصال TCP/پینگ را از Render تأیید نمی‌کند. برای افزودن نود، ابتدا Xray و inbound متناظر را روی میزبان واقعی آماده کنید.

## API اعتبارسنجی (سرور)

- `GET /api/health` — وضعیت سرویس، نسخهٔ Xray، وجود باینری و تعداد درخواست‌های در حال اجرا. برای health check و پینگ بیدارباش استفاده می‌شود.
- `POST /api/validate` — بدنه: `{ "config": <RawConfig> }`.
  1. همان موتور اعتبارسنجی مرورگر در سرور اجرا می‌شود؛ اگر نامعتبر بود: `200` با `{ ok: false, stage: "engine", errors: [...] }`.
  2. اگر معتبر بود، کانفیگ کامل ساخته می‌شود و `xray run -test` واقعی روی آن اجرا می‌شود؛ نتیجه: `{ ok, stage: "xray-test", xrayVersion, durationMs, output, errors, note }`.
  - پاسخ `note` صراحتاً می‌گوید که این تست فقط schema را بررسی می‌کند و به سرور مقصد وصل نمی‌شود.
- خطاهای ورودی: `400` (JSON نامعتبر)، `413` (بدنه بزرگ‌تر از 16KiB)، `415` (Content-Type غیر JSON)، `429` (محدودیت نرخ)، `503` (ظرفیت هم‌زمان پر).
- CORS فقط برای Originهای مجاز (`CORS_ORIGINS`)؛ درخواست‌های بدون Origin (مثل curl/health check) مجازند. Origin غیرمجاز `403` می‌گیرد.

### محدودیت‌ها و امنیت سرور

- اجرای Xray با `spawn` و `shell: false` و آرگومان‌های ثابت.
- هر بررسی در یک پوشهٔ موقت تازه (`mkdtemp`) انجام و در `finally` پاک می‌شود؛ فقط کانفیگ نرمال‌سازی‌شدهٔ موتور نوشته می‌شود، نه بدنهٔ خام درخواست.
- تایم‌اوت هر اجرا ۸ ثانیه، سقف خروجی ۳۲KB، حذف مسیرهای موقت از خروجی، حداکثر ۳۰۰۰ کاراکتر خروجی در پاسخ.
- محدودیت بدنه 16KiB، محدودیت نرخ ۳۰ درخواست در دقیقه به ازای هر IP، حداکثر ۲ اجرای هم‌زمان Xray (مازاد: `503` با `Retry-After`).
- بدنهٔ درخواست‌ها و رمزها لاگ نمی‌شوند. هیچ secretی در ریپو یا متغیرهای `VITE_*` قرار ندارد.
- سقف‌های نرخ در حافظهٔ پروسه هستند و با ری‌استارت صفر می‌شوند (برای سرویس رایگان تک‌نمونه‌ای کافی است).

## استقرار روی Render (رایگان)

### API (Web Service)

فایل `render.yaml` یک Blueprint آماده است:

- `type: web`، `runtime: node`، `plan: free`، `region: singapore`
- `buildCommand`: `npm ci && npm run fetch:xray && npm run build:server`
- `startCommand`: `npm run start:server`
- `healthCheckPath`: `/api/health`
- متغیرها: `NODE_VERSION=22`، `XRAY_VERSION=26.11.9`، `CORS_ORIGINS=https://xray-shield-pr.onrender.com,https://soltani25.github.io`

روش دستی (اگر Blueprint نمی‌خواهید): در داشبورد Render، `New → Web Service`، اتصال ریپو، انتخاب پلن Free و ریجن Singapore، همان build/start/health و متغیرها. پورت با متغیر `PORT` (پیش‌فرض Render: `10000`) تنظیم می‌شود.

نکته‌ها:
- دیسک رایگان موقتی است؛ باینری Xray در هر deploy/restart دوباره دانلود و checksum بررسی می‌شود.
- سرویس رایگان Render فقط HTTP است و **نمی‌تواند سرور VPN مبتنی بر TCP/UDP خام Xray باشد**. برای سرور واقعی Xray به یک VPS نیاز است (در این پروژه وجود ندارد).
- Render سرویس رایگان را بعد از ۱۵ دقیقه بی‌ترافیکی خواب می‌کند؛ بیدار شدن حدود یک دقیقه طول می‌کشد. سهمیهٔ رایگان: **۷۵۰ ساعت instance-hour در ماه به ازای هر workspace** (سرویس‌های خواب‌رفته مصرف نمی‌کنند). اگر سهمیه تمام شود، همهٔ سرویس‌های رایگان تا ابتدای ماه بعد معلق می‌شوند.

### فرانت‌اند (Static Site)

- Build Command: `npm ci && npm run build -- --base=./`
- Publish Directory: `dist`
- متغیر محیطی: `VITE_API_BASE_URL=https://xray-shield-api.onrender.com` (بدون اسلش انتهایی)
- اگر این متغیر تنظیم نشود، دکمهٔ اعتبارسنجی سروری غیرفعال می‌ماند و اعتبارسنجی مرورگری کار می‌کند.

## تکنیک بیدار نگه داشتن سرور رایگان Render

Render بعد از **۱۵ دقیقه بدون ترافیک ورودی** سرویس رایگان را خواب می‌کند. راه‌حل مجاز و بدون ترفند جعلی (بدون پخش صدا، WebSocket ساختگی یا مرورگر بی‌کار) در `.github/workflows/keep-awake.yml` پیاده شده است:

- GitHub Actions با cron `2-59/5 * * * *` (هر ۵ دقیقه، با انحراف از دقیقهٔ صفر ساعت برای کاهش تأخیر GitHub) یک درخواست `GET` سبک به `/api/health` می‌زند.
- اجرای دستی هم با `workflow_dispatch` ممکن است.
- آدرس پیش‌فرض `https://xray-shield-api.onrender.com` است و با متغیر ریپو `BACKEND_URL` قابل تغییر است.
- با متغیر ریپو `KEEP_AWAKE=false` می‌توانید پینگ‌ها را بدون ویرایش فایل خاموش کنید.

محدودیت‌ها و نکات صادقانه:
- GitHub Actions ممکن است اجرای زمان‌بندی‌شده را در ساعات شلوغی (مخصوصاً شروع هر ساعت) با تأخیر یا حذف مواجه کند؛ فاصلهٔ ۵ دقیقه‌ای معمولاً جای کافی تا آستانهٔ ۱۵ دقیقه دارد، ولی تضمین ۱۰۰٪ نیست. اگر یک یا دو اجرا عقب بیفتد ممکن است سرویس بخوابد و اولین درخواست بعدی آن را بیدار کند.
- Workflowهای زمان‌بندی‌شده فقط روی شاخهٔ پیش‌فرض اجرا می‌شوند و GitHub در ریپوهای عمومی بعد از **۶۰ روز بدون فعالیت ریپو** آن‌ها را خودکار غیرفعال می‌کند (با یک push/فعال‌سازی دستی برمی‌گردد).
- بیدار نگه داشتن ۲۴/۷ حدود **۷۳۰ تا ۷۴۴ ساعت در ماه** از ۷۵۰ ساعت رایگان workspace را مصرف می‌کند؛ یعنی حاشیهٔ امن کم است و اگر سرویس رایگان دیگری در همان workspace فعال باشد ممکن است سهمیه تمام شود. در آن صورت Render همهٔ سرویس‌های رایگان را تا ماه بعد معلق می‌کند.
- این روش ترافیک ورودی معمولی HTTP به سرویس است و از قابلیت‌های مستند Render استفاده می‌کند؛ با این حال Render سرویس رایگان را «برای production» نمی‌داند و ممکن است هر زمان آن را ری‌استارت کند.
- جایگزین‌های ساده: سرویس‌های cron خارجی رایگان (مثل cron-job.org) یا مانیتورینگ HTTP (مثل UptimeRobot) با فاصلهٔ ۵ تا ۱۰ دقیقه؛ یا پذیرش cold start و خاموش کردن workflow.

## نتیجهٔ تست‌ها و تأییدها

- `npm run typecheck` و `npm run lint`: بدون خطا.
- `npm run test`: **۸۵ تست موفق** (۶۵ موتور کانفیگ، ۴ استور، ۱۲ API، ۴ اجرای Xray؛ تست‌های واقعی Xray با `XRAY_BIN` اجرا شدند).
- ۱۹ فیکسچر تولیدشده از موتور مشترک (VLESS/VMess/Trojan/Shadowsocks/SOCKS/HTTP در حالت‌های RAW/WS/gRPC/HTTPUpgrade/XHTTP و TLS/REALITY/None) همگی با `xray run -test` روی باینری واقعی Xray `v26.11.9` پاسخ `Configuration OK.` دادند.
- CI گیت‌هاب همین مراحل را روی هر push اجرا می‌کند.

## آنچه این پروژه انجام نمی‌دهد (شفافیت)

- سرور VPN نمی‌سازد و کانفیگ آمادهٔ واقعی ندارد؛ فقط کانفیگ سرور خودتان را می‌سازد و اعتبارسنجی ساختاری می‌کند.
- اتصال واقعی، پینگ، سرعت، تشخیص فیلتر بودن یا «متصل/قطع» را تست نمی‌کند و هیچ عدد جعلی نمایش نمی‌دهد.
- کانفیگ‌ها را ذخیره یا همگام‌سازی نمی‌کند.
- اعتبارسنجی سروری اختیاری است و فقط با کلیک شما همان کانفیگ (شامل اطلاعات ورود) را روی HTTPS به API می‌فرستد؛ API آن را لاگ نمی‌کند.

## لایسنس و مخزن

- مخزن: [Soltani25/xray-shield-pr](https://github.com/Soltani25/xray-shield-pr)
- گزارش تعمیر اولیه: [`REPORT.md`](./REPORT.md)
