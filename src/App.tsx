import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield, Zap, Globe, Server, RefreshCw, Search,
  Copy, Check, Lock, Eye, Activity,
  Wifi, Download, Upload, AlertTriangle,
  Radio, Cpu, Users, Bell
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useStore, ConfigItem } from './store';

// Header Component
function Header() {
  const { isAutoUpdate, toggleAutoUpdate, activeConnections } = useStore();
  const [showNotif, setShowNotif] = useState(false);

  return (
    <motion.header
      initial={{ y: -50, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="glass-card sticky top-0 z-50 px-6 py-4"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
            className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center"
          >
            <Shield className="w-7 h-7 text-white" />
          </motion.div>
          <div>
            <h1 className="text-xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
              XRay Shield Pro
            </h1>
            <p className="text-xs text-text-muted">سیستم ضد DPI نسل جدید v2.0</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-2 text-sm">
            <Activity className="w-4 h-4 text-success" />
            <span className="text-success">{activeConnections.toLocaleString()}</span>
            <span className="text-text-muted">اتصال فعال</span>
          </div>

          <div className="relative">
            <button
              onClick={() => setShowNotif(!showNotif)}
              className="relative p-2 rounded-lg bg-dark/50 hover:bg-dark transition-colors"
            >
              <Bell className="w-5 h-5 text-text-muted" />
              <span className="absolute top-1 right-1 w-2 h-2 bg-danger rounded-full animate-pulse" />
            </button>

            {showNotif && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="absolute left-0 mt-2 w-80 glass-card rounded-xl p-4 shadow-xl"
              >
                <h3 className="font-bold mb-3">اعلان‌ها</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2 p-2 bg-success/10 rounded-lg">
                    <Check className="w-4 h-4 text-success mt-0.5" />
                    <div>
                      <p className="font-bold">۵۰ کانفیگ جدید اضافه شد</p>
                      <p className="text-xs text-text-muted">۲ دقیقه پیش</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </div>

          <button
            onClick={toggleAutoUpdate}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all ${
              isAutoUpdate
                ? 'bg-success/20 text-success border border-success/30'
                : 'bg-card text-text-muted border border-border'
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${isAutoUpdate ? 'animate-spin' : ''}`} />
            <span className="hidden md:inline">{isAutoUpdate ? 'بروزرسانی خودکار' : 'غیرفعال'}</span>
          </button>
        </div>
      </div>
    </motion.header>
  );
}

// Hero Section with Logo
function HeroSection() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="text-center mb-8 relative"
    >
      <div className="absolute inset-0 bg-gradient-to-b from-primary/10 to-transparent rounded-3xl blur-3xl" />

      <motion.div
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 3, repeat: Infinity }}
        className="relative inline-block mb-6"
      >
        <div className="w-24 h-24 mx-auto rounded-2xl bg-gradient-to-br from-primary via-secondary to-accent p-1 animate-pulse-glow">
          <div className="w-full h-full rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
            <Shield className="w-12 h-12 text-white" />
          </div>
        </div>
      </motion.div>

      <h1 className="text-4xl md:text-5xl font-bold mb-3">
        <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
          XRay Shield Pro
        </span>
      </h1>
      <p className="text-text-muted max-w-2xl mx-auto mb-4">
        سیستم پیشرفته ضد DPI با پروتکل‌های VLESS, VMESS, Trojan, Shadowsocks, REALITY
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <span className="px-3 py-1 rounded-full bg-primary/20 text-primary text-sm flex items-center gap-1">
          <Shield className="w-4 h-4" /> ضد DPI
        </span>
        <span className="px-3 py-1 rounded-full bg-success/20 text-success text-sm flex items-center gap-1">
          <Zap className="w-4 h-4" /> سرعت بالا
        </span>
        <span className="px-3 py-1 rounded-full bg-accent/20 text-accent text-sm flex items-center gap-1">
          <Lock className="w-4 h-4" /> رمزنگاری AES-256
        </span>
        <span className="px-3 py-1 rounded-full bg-secondary/20 text-secondary text-sm flex items-center gap-1">
          <Globe className="w-4 h-4" /> ۱۰+ کشور
        </span>
      </div>
    </motion.div>
  );
}

// Stats Dashboard
function StatsDashboard() {
  const { configs } = useStore();
  const validCount = configs.filter((c) => c.status === 'valid' || c.status === 'demo').length;
  const demoCount = configs.filter((c) => c.status === 'demo').length;
  const unconfiguredCount = configs.filter((c) => c.status === 'unconfigured').length;

  const stats = [
    { icon: Globe, label: 'کل کانفیگ‌ها', value: configs.length, color: 'from-primary to-indigo-600', change: `${demoCount} Demo` },
    { icon: Shield, label: 'کانفیگ‌های معتبر', value: validCount, color: 'from-success to-emerald-600', change: `${unconfiguredCount} بدون اطلاعات` },
    { icon: Users, label: 'کانال‌های پشتیبانی‌شده', value: configs.length, color: 'from-accent to-orange-600', change: '—' },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
      {stats.map((stat, i) => (
        <motion.div
          key={stat.label}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: i * 0.1 }}
          whileHover={{ scale: 1.05, y: -5 }}
          className="glass-card rounded-xl p-4 text-center cursor-pointer"
        >
          <div className={`w-12 h-12 mx-auto mb-2 rounded-lg bg-gradient-to-br ${stat.color} flex items-center justify-center`}>
            <stat.icon className="w-6 h-6 text-white" />
          </div>
          <p className="text-2xl font-bold">{stat.value.toLocaleString()}</p>
          <p className="text-xs text-text-muted mb-1">{stat.label}</p>
          <span className="text-xs text-success">{stat.change}</span>
        </motion.div>
      ))}
    </div>
  );
}

// Anti-DPI Features Section
function AntiDPIFeatures() {
  const features = [
    {
      title: 'REALITY Protocol',
      description: 'غیرقابل تشخیص توسط DPI',
      icon: Eye,
      color: 'text-purple-400',
      bg: 'bg-purple-400/10',
      level: 'پیشرفته',
    },
    {
      title: 'Fragment TLS',
      description: 'تکه‌تکه کردن handshake برای عبور از فایروال',
      icon: Cpu,
      color: 'text-cyan-400',
      bg: 'bg-cyan-400/10',
      level: 'حرفه‌ای',
    },
    {
      title: 'Fake SNI',
      description: 'استفاده از SNI جعلی سایت‌های معتبر',
      icon: Globe,
      color: 'text-green-400',
      bg: 'bg-green-400/10',
      level: 'استاندارد',
    },
    {
      title: 'WebSocket CDN',
      description: 'اتصال از طریق CDN با ترافیک وبسایت واقعی',
      icon: Wifi,
      color: 'text-blue-400',
      bg: 'bg-blue-400/10',
      level: 'پیشرفته',
    },
    {
      title: 'gRPC Tunnel',
      description: 'تونل gRPC با ظاهر ترافیک Google',
      icon: Radio,
      color: 'text-yellow-400',
      bg: 'bg-yellow-400/10',
      level: 'حرفه‌ای',
    },
    {
      title: 'Encryption AES-256',
      description: 'رمزنگاری نظامی ۲۵۶ بیتی غیرقابل شکستن',
      icon: Lock,
      color: 'text-red-400',
      bg: 'bg-red-400/10',
      level: 'نظامی',
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-8"
    >
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
        <Shield className="w-6 h-6 text-primary" />
        تکنولوژی‌های ضد DPI
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {features.map((feature, i) => (
          <motion.div
            key={feature.title}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1 }}
            whileHover={{ scale: 1.05 }}
            className="glass-card rounded-xl p-4 cursor-pointer"
          >
            <div className="flex items-start justify-between mb-3">
              <div className={`w-10 h-10 rounded-lg ${feature.bg} flex items-center justify-center`}>
                <feature.icon className={`w-5 h-5 ${feature.color}`} />
              </div>
              <span className="text-xs px-2 py-0.5 rounded-full bg-primary/20 text-primary">
                {feature.level}
              </span>
            </div>
            <h3 className="font-bold text-sm mb-1">{feature.title}</h3>
            <p className="text-xs text-text-muted">{feature.description}</p>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}

// Speed Test Component (no simulated / random speed or ping)
function SpeedTest() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-8"
    >
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
        <Zap className="w-6 h-6 text-accent" />
        تست سرعت
      </h2>
      <div className="glass-card rounded-xl p-6">
        <p className="text-sm text-text-muted mb-4">
          سرعت دانلود و پینگ فقط با دسترسی به سرور واقعی قابل اندازه‌گیری است.
          در حال حاضر بدون سرور واقعی، مقادیر ثابت و واقعی نمایش داده نمی‌شوند.
        </p>
        <div className="grid grid-cols-2 gap-4 text-center">
          <div className="bg-dark/50 rounded-lg p-4">
            <p className="text-2xl font-bold">—</p>
            <p className="text-xs text-text-muted">سرعت دانلود</p>
          </div>
          <div className="bg-dark/50 rounded-lg p-4">
            <p className="text-2xl font-bold">—</p>
            <p className="text-xs text-text-muted">پینگ</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// Helpers for export / download
const downloadFile = (filename: string, content: string, mime: string) => {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const configToJson = (config: ConfigItem): Record<string, unknown> => {
  const { id, name, protocol, ...rest } = config;
  return { id, name, protocol, ...rest };
};

const buildSubscription = (configs: ConfigItem[]): Record<string, unknown> => {
  const valid = configs.filter((c) => (c.status === 'valid' || c.status === 'demo') && c.outboundJson);
  return {
    type: 'subscription',
    configs: valid.map((c) => configToJson(c)),
    outbounds: valid.map((c) => c.outboundJson as Record<string, unknown>),
  };
};

// Config Card Component
function ConfigCard({ config, onSelect }: { config: ConfigItem; onSelect: (c: ConfigItem) => void }) {
  const [copied, setCopied] = useState(false);
  const isDemo = config.status === 'demo';
  const valid = (config.status === 'valid' || isDemo) && !!config.link;

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!valid || !config.link) return;
    navigator.clipboard.writeText(config.link as string);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      whileHover={{ scale: 1.02 }}
      onClick={() => onSelect(config)}
      className="config-item glass-card rounded-xl p-4 cursor-pointer"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-lg">{config.protocol.toUpperCase()}</span>
          <span className={`text-xs px-2 py-0.5 rounded-full bg-gradient-to-r ${
            isDemo
              ? 'from-accent to-orange-600'
              : valid
                ? 'from-success to-emerald-600'
                : 'from-danger to-red-600'
          } text-white font-bold`}>
            {isDemo ? 'Demo' : valid ? 'معتبر' : 'نا معتبر'}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {!valid && config.errors.length > 0 && (
            <span title="دلیل عدم اعتبار"><AlertTriangle className="w-4 h-4 text-danger" /></span>
          )}
        </div>
      </div>

      <h3 className="text-sm font-bold mb-2 truncate">{config.name}</h3>

      <div className="grid grid-cols-3 gap-2 text-xs mb-3">
        <div className="text-center">
          <p className="text-text-muted">سرور</p>
          <p className="font-bold truncate">{config.server || '—'}</p>
        </div>
        <div className="text-center">
          <p className="text-text-muted">پورت</p>
          <p className="font-bold">{config.port !== undefined ? String(config.port) : '—'}</p>
        </div>
        <div className="text-center">
          <p className="text-text-muted">وضعیت</p>
          <p className={isDemo ? 'text-accent font-bold' : valid ? 'text-success font-bold' : 'text-danger font-bold'}>
            {isDemo ? 'Demo' : valid ? 'معتبر' : 'نامعتبر'}
          </p>
        </div>
      </div>

      {isDemo && (
        <p className="text-xs text-accent mb-3">
          اطلاعات آزمایشی است و سرور واقعی نیست.
        </p>
      )}

      {config.errors.length > 0 && (
        <div className="mb-3 space-y-1">
          {config.errors.slice(0, 2).map((err, i) => (
            <p key={i} className="text-xs text-danger flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" /> {err}
            </p>
          ))}
          {config.errors.length > 2 && (
            <p className="text-xs text-text-muted">+{config.errors.length - 2} خطای دیگر</p>
          )}
        </div>
      )}

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1 text-xs text-text-muted">
          <Wifi className="w-3 h-3" />
          <span>{config.network || '—'}</span>
          <span>•</span>
          <Lock className="w-3 h-3" />
          <span>{config.tls || '—'}</span>
        </div>
        {valid && config.link ? (
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-primary/20 text-primary text-xs hover:bg-primary/30 transition-colors"
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copied ? 'کپی شد' : 'کپی'}
            </button>
            <span className="text-[10px] text-text-muted" title={config.link as string}>
              کد QR
            </span>
            <QRCodeSVG value={config.link as string} size={64} bgColor="#0f172a" fgColor="#6366f1" />
          </div>
        ) : (
          <button
            disabled
            title="کانفیگ معتبر نیست"
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-dark/50 text-text-muted text-xs cursor-not-allowed"
          >
            <Copy className="w-3 h-3" /> کپی
          </button>
        )}
      </div>
    </motion.div>
  );
}

// Config Detail Modal
function ConfigModal({ config, onClose }: { config: ConfigItem; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const isDemo = config.status === 'demo';
  const valid = (config.status === 'valid' || isDemo) && !!config.link;
  const { configs } = useStore();

  const handleCopy = () => {
    if (!valid || !config.link) return;
    navigator.clipboard.writeText(config.link as string);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const exportConfigJson = () => {
    if (!config.outboundJson) return;
    downloadFile(`${config.protocol}-config.json`, JSON.stringify(config.outboundJson, null, 2), 'application/json');
  };

  const exportSubscription = () => {
    downloadFile('subscription.json', JSON.stringify(buildSubscription(configs), null, 2), 'application/json');
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, y: 20 }}
        onClick={(e) => e.stopPropagation()}
        className="glass-card rounded-2xl p-6 w-full max-w-lg max-h-[80vh] overflow-y-auto"
      >
        {valid && config.link ? (
          <div className="flex justify-center mb-4">
            <QRCodeSVG value={config.link as string} size={96} bgColor="#0f172a" fgColor="#6366f1" />
          </div>
        ) : null}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{config.protocol.toUpperCase()}</span>
            <div>
              <h2 className="text-lg font-bold">{config.name}</h2>
              <p className="text-xs text-text-muted">وضعیت: {isDemo ? 'کانفیگ آزمایشی (Demo)' : valid ? 'کانفیگ معتبر' : 'کانفیگ نامعتبر'}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-white text-xl">✕</button>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-dark/50 rounded-lg p-3">
            <p className="text-xs text-text-muted">سرور</p>
            <p className="text-sm font-mono truncate">{config.server || '—'}</p>
          </div>
          <div className="bg-dark/50 rounded-lg p-3">
            <p className="text-xs text-text-muted">پورت</p>
            <p className="text-sm font-bold">{config.port !== undefined ? String(config.port) : '—'}</p>
          </div>
          <div className="bg-dark/50 rounded-lg p-3">
            <p className="text-xs text-text-muted">پروتکل</p>
            <p className="text-sm font-bold uppercase">{config.protocol}</p>
          </div>
          <div className="bg-dark/50 rounded-lg p-3">
            <p className="text-xs text-text-muted">شبکه</p>
            <p className="text-sm font-bold uppercase">{config.network || '—'}</p>
          </div>
          <div className="bg-dark/50 rounded-lg p-3">
            <p className="text-xs text-text-muted">رمزنگاری</p>
            <p className="text-sm font-bold">{config.encryption || '—'}</p>
          </div>
          <div className="bg-dark/50 rounded-lg p-3">
            <p className="text-xs text-text-muted">امنیت</p>
            <p className="text-sm font-bold uppercase">{config.tls || '—'}</p>
          </div>
        </div>

        {config.errors.length > 0 && (
          <div className="mb-4 space-y-1">
            <h3 className="text-sm font-bold flex items-center gap-1"><AlertTriangle className="w-4 h-4 text-danger" /> دلیل عدم اعتبار</h3>
            {config.errors.map((err, i) => (
              <p key={i} className="text-xs text-danger">{err}</p>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <button
            onClick={handleCopy}
            disabled={!valid}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-bold transition-opacity ${
              valid
                ? 'bg-gradient-to-r from-primary to-primary-dark text-white hover:opacity-90'
                : 'bg-dark/50 text-text-muted cursor-not-allowed'
            }`}
          >
            {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
            {copied ? 'کپی شد!' : 'کپی لینک اتصال'}
          </button>
          <button
            onClick={exportConfigJson}
            disabled={!config.outboundJson}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-secondary/20 text-secondary font-bold hover:bg-secondary/30 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Upload className="w-5 h-5" /> JSON
          </button>
          <button
            onClick={exportSubscription}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-accent/20 text-accent font-bold hover:bg-accent/30 transition-opacity"
          >
            <Download className="w-5 h-5" /> Subscription
          </button>
        </div>
        {!valid && (
          <p className="text-xs text-text-muted mt-2 text-center">
            لینک و JSON فقط برای کانفیگ‌های معتبر تولید می‌شوند.
          </p>
        )}
      </motion.div>
    </motion.div>
  );
}

// Server Status Panel
function ServerPanel() {
  const { servers } = useStore();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-8"
    >
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
        <Server className="w-6 h-6 text-secondary" />
        وضعیت سرورها
      </h2>
      {servers.length === 0 ? (
        <div className="glass-card rounded-xl p-6 text-center">
          <p className="text-sm text-text-muted">
            بدون سرور واقعی. وضعیت واقعی سرورها فقط پس از تست DNS/TCP توسط Backend قابل نمایش است.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {servers.map((server) => (
            <motion.div
              key={server.name}
              whileHover={{ scale: 1.02 }}
              className="glass-card rounded-xl p-4"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold text-sm">{server.name}</h3>
                <span className={`w-3 h-3 rounded-full ${
                  server.status === 'online' ? 'bg-success animate-pulse' :
                  server.status === 'maintenance' ? 'bg-accent animate-pulse' : 'bg-danger'
                }`} />
              </div>
              <p className="text-xs text-text-muted mb-2">{server.location || '—'}</p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <p className="text-text-muted">آپتایم</p>
                  <p className="font-bold text-success">{server.uptime !== null && server.uptime !== undefined ? `${server.uptime}%` : '—'}</p>
                </div>
                <div>
                  <p className="text-text-muted">پهنای باند</p>
                  <p className="font-bold">{server.bandwidth || '—'}</p>
                </div>
                <div>
                  <p className="text-text-muted">اتصالات</p>
                  <p className="font-bold">{server.connections !== null && server.connections !== undefined ? server.connections.toLocaleString() : '—'}</p>
                </div>
                <div>
                  <p className="text-text-muted">وضعیت</p>
                  <p className={`font-bold ${
                    server.status === 'online' ? 'text-success' :
                    server.status === 'maintenance' ? 'text-accent' : 'text-danger'
                  }`}>
                    {server.status === 'online' ? 'آنلاین' : server.status === 'maintenance' ? 'تعمیرات' : 'آفلاین'}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

// Subscription Panel
function SubscriptionPanel() {
  const [showSub, setShowSub] = useState(false);
  const { configs } = useStore();
  const validCount = configs.filter((c) => c.status === 'valid' || c.status === 'demo').length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-8"
    >
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
        <Download className="w-6 h-6 text-accent" />
        لینک اشتراک
      </h2>
      <div className="glass-card rounded-xl p-6">
        <p className="text-sm text-text-muted mb-4">
          لینک اشتراک از تنظیمات فعلی ساخته می‌شود و شامل {validCount} کانفیگ معتبر است.
          برای استفاده، JSON ساختاریافته را دانلود کنید.
        </p>

        <div className="flex flex-wrap items-center gap-2 mb-4">
          <button
            onClick={() => setShowSub(!showSub)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-accent to-orange-600 text-white font-bold hover:opacity-90 transition-opacity"
          >
            <Eye className="w-4 h-4" />
            {showSub ? 'مخفی کردن' : 'نمایش جزئیات'}
          </button>
          <button
            onClick={() => downloadFile('subscription.json', JSON.stringify(buildSubscription(configs), null, 2), 'application/json')}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary/20 text-primary text-sm hover:bg-primary/30 transition-colors"
          >
            <Download className="w-4 h-4" /> دانلود Subscription (JSON)
          </button>
        </div>

        {showSub && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            className="bg-dark/50 rounded-lg p-3 font-mono text-xs break-all"
          >
            <p className="text-primary">
              subscription.json — شامل {validCount} کانفیگ معتبر (outbounds با tag "proxy" برای Shadowsocks)
            </p>
          </motion.div>
        )}

        <div className="grid grid-cols-3 gap-4 mt-4 text-center">
          <div>
            <p className="text-2xl font-bold text-primary">{validCount}</p>
            <p className="text-xs text-text-muted">کانفیگ معتبر</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-success">{configs.length - validCount}</p>
            <p className="text-xs text-text-muted">کانفیگ نامعتبر</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-secondary">∞</p>
            <p className="text-xs text-text-muted">ترافیک</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// Main App
export default function App() {
  const {
    searchQuery, setSearchQuery, filterProtocol, setFilterProtocol,
    selectedConfig, setSelectedConfig, getFilteredConfigs
  } = useStore();

  const filteredConfigs = getFilteredConfigs().slice(0, 50);
  const totalFiltered = getFilteredConfigs().length;
  const protocols = ['all', 'vless', 'vmess', 'trojan', 'shadowsocks', 'reality'];

  return (
    <div className="gradient-bg min-h-screen">
      <Header />

      <main className="max-w-7xl mx-auto px-4 py-8">
        <HeroSection />
        <StatsDashboard />
        <AntiDPIFeatures />
        <SpeedTest />
        <SubscriptionPanel />
        <ServerPanel />

        {/* Configs Section */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Radio className="w-6 h-6 text-primary" />
            کانفیگ‌ها ({totalFiltered} نتیجه)
          </h2>

          {/* Filters */}
          <div className="glass-card rounded-xl p-4 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  type="text"
                  placeholder="جستجو..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-dark/50 border border-border rounded-lg py-2 pr-10 pl-3 text-sm focus:outline-none focus:border-primary"
                />
              </div>

              <select
                value={filterProtocol}
                onChange={(e) => setFilterProtocol(e.target.value)}
                className="bg-dark/50 border border-border rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-primary"
              >
                {protocols.map((p) => (
                  <option key={p} value={p}>{p === 'all' ? 'همه پروتکل‌ها' : p.toUpperCase()}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Config Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <AnimatePresence>
              {filteredConfigs.map((config) => (
                <ConfigCard
                  key={config.id}
                  config={config}
                  onSelect={setSelectedConfig}
                />
              ))}
            </AnimatePresence>
          </div>

          {totalFiltered > 50 && (
            <div className="text-center mt-6">
              <p className="text-text-muted text-sm">
                نمایش ۵۰ کانفیگ از {totalFiltered} کانفیگ. برای مشاهده بیشتر از فیلترها استفاده کنید.
              </p>
            </div>
          )}
        </motion.div>

        {/* Footer */}
        <footer className="mt-16 text-center text-text-muted text-sm border-t border-border pt-8">
          <p className="mb-2 font-bold">XRay Shield Pro v2.0 - سیستم ضد DPI نسل جدید</p>
          <p className="text-xs mb-4">
            تمامی کانفیگ‌ها از مدل داده واحد تولید می‌شوند و فقط برای کانفیگ‌های معتبر لینک و JSON تولید می‌شود
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <span className="flex items-center gap-1"><Lock className="w-3 h-3" /> رمزنگاری AES-256</span>
            <span className="flex items-center gap-1"><Shield className="w-3 h-3" /> ضد DPI</span>
            <span className="flex items-center gap-1"><Zap className="w-3 h-3" /> سرعت بالا</span>
          </div>
          <p className="text-xs mt-4 text-text-muted/50">
            © 2024 XRay Shield Pro. تمامی حقوق محفوظ است.
          </p>
        </footer>
      </main>

      {/* Config Detail Modal */}
      <AnimatePresence>
        {selectedConfig && (
          <ConfigModal config={selectedConfig} onClose={() => setSelectedConfig(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}
