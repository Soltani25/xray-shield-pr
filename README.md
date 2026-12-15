# 🛡️ XRay Shield Pro - سیستم ضد DPI نسل جدید

<p align="center">
  <img src="https://img.shields.io/badge/Configs-700+-blue?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Protocol-VLESS%20%7C%20VMESS%20%7C%20Trojan%20%7C%20SS%20%7C%20REALITY-green?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Anti--DPI-Active-red?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Encryption-AES--256--GCM-purple?style=for-the-badge" />
</p>

## ✨ ویژگی‌ها

### 🔒 پروتکل‌های پشتیبانی شده
- **VLESS** - پروتکل سبک و سریع نسل جدید
- **VMESS** - پروتکل کلاسیک با رمزنگاری قوی
- **Trojan** - پروتکل مخفی با ظاهر ترافیک عادی
- **Shadowsocks** - پروتکل ساده و سریع
- **REALITY** - پروتکل غیرقابل تشخیص توسط DPI

### 🛡️ تکنولوژی‌های ضد DPI
| تکنولوژی | توضیحات |
|----------|---------|
| REALITY Protocol | غیرقابل تشخیص توسط سیستم‌های DPI |
| Fragment TLS | تکه‌تکه کردن handshake برای عبور از فایروال |
| Fake SNI | استفاده از SNI جعلی سایت‌های معتبر |
| WebSocket CDN | اتصال از طریق CDN با ترافیک وبسایت واقعی |
| gRPC Tunnel | تونل gRPC با ظاهر ترافیک Google |
| AES-256-GCM | رمزنگاری نظامی ۲۵۶ بیتی |

### 🌍 سرورها
- 🇺🇸 آمریکا (East & West)
- 🇩🇪 آلمان
- 🇳🇱 هلند
- 🇬🇧 انگلستان
- 🇫🇷 فرانسه
- 🇨🇦 کانادا
- 🇯🇵 ژاپن
- 🇸🇬 سنگاپور
- 🇸🇪 سوئد
- 🇫🇮 فنلاند

### ⚡ قابلیت‌ها
- ۷۰۰+ کانفیگ بروزرسانی شده
- بروزرسانی هوشمند خودکار هر ۲۴ ساعت
- لینک اشتراک (Subscription)
- فیلتر بر اساس پروتکل و کشور
- مرتب‌سازی بر اساس سرعت و پینگ
- رابط کاربری فارسی (RTL)
- کپی سریع لینک کانفیگ
- نمایش جزئیات کامل هر کانفیگ

## 🚀 نصب و راه‌اندازی

```bash
# نصب وابستگی‌ها
npm install

# اجرای حالت توسعه
npm run dev

# بیلد برای تولید
npm run build
```

## 🌐 استقرار در GitHub Pages

پروژه به صورت خودکار با GitHub Actions به GitHub Pages deploy می‌شود.

### فعال‌سازی GitHub Pages:
1. به مخزن خود بروید
2. **Settings → Pages**
3. در بخش **Source**، گزینه **Deploy from a branch** را انتخاب کنید
4. Branch را روی **gh-pages** و پوشه را روی **/ (root)** تنظیم کنید
5. **Save** را بزنید

### آدرس وب‌سایت:
```
https://YOUR_USERNAME.github.io/xray-shield-pro/
```

### GitHub Actions:
- **CI Build Check**: هر push و pull request را بررسی می‌کند
- **Deploy to GitHub Pages**: به صورت خودکار روی شاخه main deploy می‌کند

## 📱 نحوه استفاده

### لینک اشتراک
لینک اشتراک را در اپلیکیشن‌های زیر وارد کنید:
- **v2rayN** (ویندوز)
- **v2rayNG** (اندروید)
- **Streisand** (iOS)
- **NekoBox** (اندروید)
- **Hiddify** (کراس پلتفرم)

### کانفیگ تکی
هر کانفیگ را می‌توانید به صورت تکی کپی و استفاده کنید.

## 🔧 ساختار پروتکل‌ها

### VLESS + REALITY
```
vless://uuid@server:port?encryption=none&type=grpc&security=reality&sni=www.google.com&fp=chrome&pbk=publickey&sid=shortid#name
```

### VMESS + WebSocket + TLS
```
vmess://base64encodedconfig
```

### Trojan + gRPC
```
trojan://password@server:port?security=tls&sni=www.cloudflare.com&type=grpc#name
```

## 🛡️ تکنیک‌های مخفی ضد DPI

1. **تشخیص‌گریزی REALITY**: استفاده از TLS حقیقی به جای جعل
2. **Fragment**: تقسیم بسته‌های TLS به قطعات کوچک
3. **Fingerprint Mimic**: تقلید اثر انگشت مرورگرهای واقعی
4. **SNI Spoofing**: نمایش SNI سایت‌های معتبر
5. **Traffic Obfuscation**: مبهم‌سازی ترافیک

## 📊 آمار

| شاخص | مقدار |
|------|-------|
| تعداد کانفیگ | ۷۰۰+ |
| پروتکل‌ها | ۵ نوع |
| سرورها | ۱۰+ کشور |
| آپتایم | ۹۹.۸% |
| بروزرسانی | هر ۲۴ ساعت |

## ⚠️ سلب مسئولیت
این پروژه صرفاً جهت اهداف آموزشی و تحقیقاتی توسعه داده شده است.

## 📄 لایسنس
MIT License
