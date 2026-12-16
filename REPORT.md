# گزارش نهایی تعمیر XRay Shield Pro

## ۱. علت دقیق خطای اولیه
خطای `failed to build outbound handler for protocol shadowsocks > Shadowsocks password is not specified.` ریشه در مسیر تولید کانفیگ داشت:
- در `src/App.tsx` (دو نسخه تکراری برای کارت و مودال) لینک Shadowsocks با `btoa(`${config.encryption}:${config.uuid}`)` ساخته می‌شد؛ یعنی به‌جای `password` از `uuid` استفاده می‌شد.
- مدل داده (`src/store.ts`) هیچ فیلد `password` یا `method` مستقلی برای Shadowsocks نداشت؛ همه‌چیز با `Math.random()` از جمله UUID تولید می‌شد.
- هیچ ماژول تولید JSON اعتبارسنجی‌شده وجود نداشت؛ خروجی JSON مدل، فیلد `password` خالی/تعریف‌نشده داشت و Xray-core آن را رد می‌کرد.

## ۲. فایل‌های اصلاح‌شده
- `src/utils/configValidator.ts` (جدید)
- `src/utils/configValidator.test.ts` (جدید)
- `src/configs/index.ts` (جدید)
- `src/store.ts`
- `src/App.tsx`
- `package.json` + `package-lock.json`
- `vite.config.ts` (جایگزین `vite.config.js`)
- `tsconfig.json`
- `eslint.config.js` (جدید)
- `.env.example` (جدید)
- `README.md`
- `.github/workflows/ci.yml`

## ۳. تغییرات هر فایل
- **configValidator.ts**: اعتبارسنجی جداگانه هر پروتکل (Shadowsocks, VLESS, VMess, Trojan, REALITY)، بررسی UUID/پورت/SNI/رمز، رد کردن UUID به‌عنوان رمز Shadowsocks، ساخت JSON استاندارد Xray برای Shadowsocks با `tag: "proxy"`، ساخت و Parse لینک `ss://`، Base64 و URL-safe Base64 صحیح، بررسی ساختار outbound JSON (`parseOutboundJson`).
- **configValidator.test.ts**: ۱۹ تست برای رمز خالی/معتبر/کاراکتر خاص، UUID نامعتبر، پورت نامعتبر، SNI خالی، JSON ناقص/خراب، لینک ss:// خراب، کانفیگ ناقص VLESS/VMess/Trojan، Base64.
- **configs/index.ts**: منبع واحد کانفیگ‌ها؛ بدون داده تصادفی. شامل یک کانفیگ Shadowsocks بدون رمز (برای نمایش دقیق خطا) و یک کانفیگ Demo با مقادیر آزمایشی.
- **store.ts**: حذف کامل `Math.random()`، حذف ۷۰۰ کانفیگ جعلی، حذف سرورهای آنلاین/پینگ/سرعت جعلی؛ اعتبارسنجی هر کانفیگ در زمان بارگذاری و وضعیت `unconfigured | demo | valid`.
- **App.tsx**: نمایش خطای دقیق، نشانگر اعتبارسنجی، دکمه Copy فقط برای کانفیگ معتبر، QR Code برای کانفیگ معتبر، Export JSON و Export Subscription، حذف Speed Test تصادفی، نمایش پیام واقعی نبودن سرور.
- **vite.config.ts**: افزودن تنظیمات Vitest و حفظ `base: '/xray-shield-pr/'`.
- **package.json**: اسکریپت‌های `test` (vitest) و `lint` (eslint) و devDependencies جدید.
- **ci.yml**: افزودن مراحل lint و test.

## ۴. Commit ID
- `a3ad5a7` — fix: real config validation, Shadowsocks password/JSON/link generation, remove fake data

## ۵. نتیجه Build
موفق: `npm run build` (Vite 6) — خروجی در `dist/`.

## ۶. نتیجه تست‌ها
- `npm run typecheck`: موفق
- `npm run lint`: موفق (۰ خطا)
- `npm run test`: ۱۹ تست موفق از ۱۹
- بررسی Runtime: صفحه در مرورگر بدون خطای Console رندر شد.

## ۷. وضعیت انتشار
GitHub Actions:
- CI Build Check: موفق
- Deploy to GitHub Pages: موفق
سایت به‌روزرسانی و بررسی شد (HTTP 200 و دارا بودن کد جدید).

## ۸. لینک سایت
https://soltani25.github.io/xray-shield-pr/

## ۹. نمونه JSON سالم Shadowsocks
```json
{
  "tag": "proxy",
  "protocol": "shadowsocks",
  "settings": {
    "servers": [
      {
        "address": "api.example.com",
        "port": 443,
        "method": "chacha20-ietf-poly1305",
        "password": "test-password"
      }
    ]
  }
}
```

## ۱۰. نمونه لینک ss:// سالم (اطلاعات آزمایشی)
```
ss://Y2hhY2hhMjAtaWV0Zi1wb2x5MTMwNTp0ZXN0LXBhc3N3b3Jk@api.example.com:443#ss-test
```
(رمزنگاری: `chacha20-ietf-poly1305`، رمز: `test-password`)

## ۱۱. متغیرهای محیطی موردنیاز
- پلتفرم: GitHub Actions + GitHub Pages (استاتیک). متغیر محیطی سرور در زمان اجرا در مرورگر وجود ندارد.
- `VITE_*` فقط برای اطلاعات عمومی غیرمحرمانه.
- رمزها/UUIDها باید از یک Backend امن تزریق شوند (`.env.example` مستند شده است). هیچ Secret در کد یا خروجی Build قرار نگرفته است.

## ۱۲. مشکلات باقی‌مانده (به‌دلیل نبود سرور/اعتبارنامه واقعی)
- اتصال واقعی (DNS/TCP/TLS handshake) تست نشد چون هیچ سرور واقعی و اعتبارنامه‌ای در دسترس نیست؛ هیچ ادعای Connected وجود ندارد.
- تست Parse با باینری Xray-core انجام نشد (در محیط موجود نبود)؛ اعتبارسنجی ساختاری و Parse JSON/لینک در کد و تست‌ها انجام شد.
- کانفیگ‌های VLESS/VMess/Trojan/REALITY به‌صورت `unconfigured` نمایش داده می‌شوند تا اطلاعات واقعی از Backend تزریق شود.
