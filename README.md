# XRay Shield Pro

سیستم ضد DPI با پشتیبانی از پروتکل‌های **VLESS**, **VMESS**, **Trojan**, **Shadowsocks** و **REALITY**.
این پروژه یک ابزار واقعی است: کانفیگ‌ها از مدل داده واحد تولید می‌شوند، هر کانفیگ قبل از نمایش یا کپی اعتبارسنجی می‌شود و لینک‌ها و JSON‌ها فقط برای کانفیگ‌های معتبر ساخته می‌شوند.

## تکنولوژی

- React 18 + TypeScript + Vite 6
- Zustand برای state
- Tailwind CSS v4 (via @tailwindcss/vite)
- framer-motion برای انیمیشن
- qrcode.react برای نمایش QR Code
- Vitest برای تست خودکار
- ESLint (flat config) برای لینگ

## دستورات

```bash
npm install      # نصب وابستگی‌ها
npm run dev      # اجرای dev server
npm run build    # ساخت production
npm run typecheck
npm run test     # تست‌های Vitest
npm run lint     # ESLint
```

## ساختار

```
src/
  configs/index.ts            # منبع واحد کانفیگ‌ها (بدون داده جعلی)
  store.ts                    # Zustand store + تبدیل RawConfig به ConfigItem
  utils/configValidator.ts    # اعتبارسنجی، ساخت JSON و لینک برای هر پروتکل
  utils/configValidator.test.ts
  App.tsx                     # رابط کاربری (فارسی، راست‌چین)
vite.config.ts
tsconfig.json
eslint.config.js
.env.example
.github/workflows/ci.yml
.github/workflows/deploy.yml
```

## مدل داده و قوانین اعتبارسنجی

- **Shadowsocks**: فیلدهای `server`, `port` (یا `server_port`), `method`, `password`, `name` الزامی است. رمز هرگز به‌عنوان UUID استفاده نمی‌شود. روش‌های مجاز: `aes-256-gcm`, `aes-256-cfb`, `aes-256-ctr`, `chacha20-ietf-poly1305`, `chacha20-ietf-cipher`.
- **VLESS**: `uuid` معتبر، `server`, `port`, `encryption` (`none|aes-256-gcm|chacha20-ietf-poly1305`), `network` (`tcp|ws|grpc|h2|httpupgrade|splithttp`) و `sni` در صورت فعال بودن TLS.
- **VMess**: `uuid`, `server`, `port`, `alterId`، `network`، `tls` و `sni` در صورت فعال بودن TLS.
- **Trojan**: `password`, `server`, `port`, `tls` (باید `tls` باشد) و `sni`.
- **REALITY**: `publicKey`, `shortId` معتبر.

اگر رمز واقعی وجود ندارد، تولید کانفیگ و لینک متوقف می‌شود و دقیقاً خطای مربوطه در UI نشان داده می‌شود (مثلاً `Shadowsocks password is not specified.`).

## لینک‌های استاندارد

- Shadowsocks: `ss://<base64("method:password")>@<server>:<port>#<name>`
- VLESS: `vless://<uuid>@<server>:<port>?encryption=...&type=...&security=...&sni=...#<name>`
- VMess: `vmess://<base64(JSON)>` (JSON شامل `v`, `ps`, `add`, `port`, `id`, `aid`, `net`, `tls`, `sni`)
- Trojan: `trojan://:<password>@<server>:<port>?security=tls&sni=...&type=...#<name>`

## Environment Variables

فایل `.env.example` را ببینید. رمز واقعی هرگز در کد، VITE_ variables، .env عمومی یا لاگ قرار نمی‌گیرد. این یک frontend استاتیک است و متغیرهای سرور فقط Backend می‌تواند فراهم کند.

## گزارش کامل

گزارش کامل کار (علت خطا، فایل‌ها، نتایج) در [`REPORT.md`](./REPORT.md) آمده است.
