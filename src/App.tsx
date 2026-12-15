import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Shield, Zap, Globe, Server, RefreshCw, Search, Filter, 
  Copy, Check, Lock, Eye, EyeOff, ChevronDown, Activity,
  Wifi, Clock, Download, Upload, AlertTriangle, Settings,
  Radio, Cpu, HardDrive, BarChart3, Users, TrendingUp
} from 'lucide-react';
import { useStore, Config } from './store';

// Header Component
function Header() {
  const { isAutoUpdate, toggleAutoUpdate, lastSync, activeConnections } = useStore();
  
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
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center"
          >
            <Shield className="w-7 h-7 text-white" />
          </motion.div>
          <div>
            <h1 className="text-xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
              XRay Shield Pro
            </h1>
            <p className="text-xs text-text-muted">سیستم ضد DPI نسل جدید</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-2 text-sm">
            <Activity className="w-4 h-4 text-success" />
            <span className="text-success">{activeConnections.toLocaleString()}</span>
            <span className="text-text-muted">اتصال فعال</span>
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
            {isAutoUpdate ? 'بروزرسانی خودکار فعال' : 'غیرفعال'}
          </button>
        </div>
      </div>
    </motion.header>
  );
}

// Stats Dashboard
function StatsDashboard() {
  const { configs, servers, totalBandwidth, activeConnections } = useStore();
  const activeConfigs = configs.filter(c => c.status === 'active').length;
  const antiDPICount = configs.filter(c => c.antiDPI).length;
  
  const stats = [
    { icon: Globe, label: 'کل کانفیگ‌ها', value: configs.length, color: 'from-primary to-indigo-600' },
    { icon: Shield, label: 'ضد DPI', value: antiDPICount, color: 'from-success to-emerald-600' },
    { icon: Zap, label: 'سرور آنلاین', value: servers.filter(s => s.status === 'online').length, color: 'from-secondary to-cyan-600' },
    { icon: Users, label: 'اتصالات فعال', value: activeConnections, color: 'from-accent to-orange-600' },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
      {stats.map((stat, i) => (
        <motion.div
          key={stat.label}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: i * 0.1 }}
          className="glass-card rounded-xl p-4 text-center"
        >
          <div className={`w-10 h-10 mx-auto mb-2 rounded-lg bg-gradient-to-br ${stat.color} flex items-center justify-center`}>
            <stat.icon className="w-5 h-5 text-white" />
          </div>
          <p className="text-2xl font-bold">{stat.value.toLocaleString()}</p>
          <p className="text-xs text-text-muted">{stat.label}</p>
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
      description: 'پروتکل واقعیت - غیرقابل تشخیص توسط DPI',
      icon: Eye,
      color: 'text-purple-400',
      bg: 'bg-purple-400/10',
    },
    {
      title: 'Fragment TLS',
      description: 'تکه‌تکه کردن handshake برای عبور از فایروال',
      icon: Cpu,
      color: 'text-cyan-400',
      bg: 'bg-cyan-400/10',
    },
    {
      title: 'Fake SNI',
      description: 'استفاده از SNI جعلی سایت‌های معتبر',
      icon: Globe,
      color: 'text-green-400',
      bg: 'bg-green-400/10',
    },
    {
      title: 'WebSocket CDN',
      description: 'اتصال از طریق CDN با ترافیک وبسایت واقعی',
      icon: Wifi,
      color: 'text-blue-400',
      bg: 'bg-blue-400/10',
    },
    {
      title: 'gRPC Tunnel',
      description: 'تونل gRPC با ظاهر ترافیک Google',
      icon: Radio,
      color: 'text-yellow-400',
      bg: 'bg-yellow-400/10',
    },
    {
      title: 'Encryption AES-256',
      description: 'رمزنگاری نظامی ۲۵۶ بیتی غیرقابل شکستن',
      icon: Lock,
      color: 'text-red-400',
      bg: 'bg-red-400/10',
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
            className="glass-card rounded-xl p-4 hover:scale-105 transition-transform cursor-pointer"
          >
            <div className={`w-10 h-10 rounded-lg ${feature.bg} flex items-center justify-center mb-3`}>
              <feature.icon className={`w-5 h-5 ${feature.color}`} />
            </div>
            <h3 className="font-bold text-sm mb-1">{feature.title}</h3>
            <p className="text-xs text-text-muted">{feature.description}</p>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}

// Config Card Component
function ConfigCard({ config, onSelect }: { config: Config; onSelect: (c: Config) => void }) {
  const [copied, setCopied] = useState(false);
  
  const protocolColors: Record<string, string> = {
    vless: 'from-blue-500 to-indigo-600',
    vmess: 'from-green-500 to-emerald-600',
    trojan: 'from-red-500 to-rose-600',
    shadowsocks: 'from-yellow-500 to-orange-600',
    reality: 'from-purple-500 to-violet-600',
  };

  const generateLink = () => {
    if (config.protocol === 'vless') {
      return `vless://${config.uuid}@${config.server}:${config.port}?encryption=${config.encryption}&type=${config.network}&security=${config.tls}&sni=${config.sni}&fp=${config.realityOpts?.fingerprint || 'chrome'}#XRay-Shield-${config.id}`;
    }
    if (config.protocol === 'vmess') {
      const vmessObj = {
        v: '2', ps: config.name, add: config.server, port: config.port,
        id: config.uuid, aid: 0, net: config.network, tls: config.tls, sni: config.sni
      };
      return `vmess://${btoa(JSON.stringify(vmessObj))}`;
    }
    if (config.protocol === 'trojan') {
      return `trojan://${config.uuid}@${config.server}:${config.port}?security=tls&sni=${config.sni}&type=${config.network}#XRay-Shield-${config.id}`;
    }
    if (config.protocol === 'shadowsocks') {
      const ssStr = btoa(`${config.encryption}:${config.uuid}`);
      return `ss://${ssStr}@${config.server}:${config.port}#XRay-Shield-${config.id}`;
    }
    return `vless://${config.uuid}@${config.server}:${config.port}?encryption=none&type=${config.network}&security=reality&sni=${config.sni}&fp=${config.realityOpts?.fingerprint || 'chrome'}&pbk=${config.realityOpts?.publicKey || ''}&sid=${config.realityOpts?.shortId || ''}#XRay-Shield-${config.id}`;
  };

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(generateLink());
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
          <span className="text-lg">{config.flag}</span>
          <span className={`text-xs px-2 py-0.5 rounded-full bg-gradient-to-r ${protocolColors[config.protocol]} text-white font-bold`}>
            {config.protocol.toUpperCase()}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {config.antiDPI && (
            <span title="ضد DPI"><Shield className="w-4 h-4 text-success" /></span>
          )}
          {config.fragment && (
            <span title="Fragment"><Cpu className="w-4 h-4 text-cyan-400" /></span>
          )}
        </div>
      </div>
      
      <h3 className="text-sm font-bold mb-2 truncate">{config.name}</h3>
      
      <div className="grid grid-cols-3 gap-2 text-xs mb-3">
        <div className="text-center">
          <p className="text-text-muted">سرعت</p>
          <p className="text-success font-bold">{config.speed} Mbps</p>
        </div>
        <div className="text-center">
          <p className="text-text-muted">پینگ</p>
          <p className={`${config.ping < 50 ? 'text-success' : config.ping < 100 ? 'text-accent' : 'text-danger'} font-bold`}>
            {config.ping} ms
          </p>
        </div>
        <div className="text-center">
          <p className="text-text-muted">وضعیت</p>
          <p className={`${config.status === 'active' ? 'text-success' : 'text-danger'} font-bold`}>
            {config.status === 'active' ? 'فعال' : 'غیرفعال'}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1 text-xs text-text-muted">
          <Wifi className="w-3 h-3" />
          <span>{config.network}</span>
          <span>•</span>
          <Lock className="w-3 h-3" />
          <span>{config.tls}</span>
        </div>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 px-2 py-1 rounded-md bg-primary/20 text-primary text-xs hover:bg-primary/30 transition-colors"
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          {copied ? 'کپی شد' : 'کپی لینک'}
        </button>
      </div>
    </motion.div>
  );
}

// Config Detail Modal
function ConfigModal({ config, onClose }: { config: Config; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const generateLink = () => {
    if (config.protocol === 'vless') {
      return `vless://${config.uuid}@${config.server}:${config.port}?encryption=${config.encryption}&type=${config.network}&security=${config.tls}&sni=${config.sni}&fp=${config.realityOpts?.fingerprint || 'chrome'}#XRay-Shield-${config.id}`;
    }
    if (config.protocol === 'vmess') {
      const vmessObj = {
        v: '2', ps: config.name, add: config.server, port: config.port,
        id: config.uuid, aid: 0, net: config.network, tls: config.tls, sni: config.sni
      };
      return `vmess://${btoa(JSON.stringify(vmessObj))}`;
    }
    if (config.protocol === 'trojan') {
      return `trojan://${config.uuid}@${config.server}:${config.port}?security=tls&sni=${config.sni}&type=${config.network}#XRay-Shield-${config.id}`;
    }
    if (config.protocol === 'shadowsocks') {
      const ssStr = btoa(`${config.encryption}:${config.uuid}`);
      return `ss://${ssStr}@${config.server}:${config.port}#XRay-Shield-${config.id}`;
    }
    return `vless://${config.uuid}@${config.server}:${config.port}?encryption=none&type=${config.network}&security=reality&sni=${config.sni}&fp=${config.realityOpts?.fingerprint || 'chrome'}&pbk=${config.realityOpts?.publicKey || ''}&sid=${config.realityOpts?.shortId || ''}#XRay-Shield-${config.id}`;
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generateLink());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{config.flag}</span>
            <div>
              <h2 className="text-lg font-bold">{config.name}</h2>
              <p className="text-xs text-text-muted">آخرین بروزرسانی: {new Date(config.lastUpdate).toLocaleString('fa-IR')}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-white">✕</button>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-dark/50 rounded-lg p-3">
            <p className="text-xs text-text-muted">سرور</p>
            <p className="text-sm font-mono truncate">{config.server}</p>
          </div>
          <div className="bg-dark/50 rounded-lg p-3">
            <p className="text-xs text-text-muted">پورت</p>
            <p className="text-sm font-bold">{config.port}</p>
          </div>
          <div className="bg-dark/50 rounded-lg p-3">
            <p className="text-xs text-text-muted">پروتکل</p>
            <p className="text-sm font-bold uppercase">{config.protocol}</p>
          </div>
          <div className="bg-dark/50 rounded-lg p-3">
            <p className="text-xs text-text-muted">شبکه</p>
            <p className="text-sm font-bold uppercase">{config.network}</p>
          </div>
          <div className="bg-dark/50 rounded-lg p-3">
            <p className="text-xs text-text-muted">رمزنگاری</p>
            <p className="text-sm font-bold">{config.encryption}</p>
          </div>
          <div className="bg-dark/50 rounded-lg p-3">
            <p className="text-xs text-text-muted">امنیت</p>
            <p className="text-sm font-bold uppercase">{config.tls}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-4">
          <div className="flex-1">
            <div className="flex justify-between text-xs mb-1">
              <span>سرعت</span>
              <span className="text-success">{config.speed} Mbps</span>
            </div>
            <div className="h-2 bg-dark rounded-full overflow-hidden">
              <div className="speed-bar h-full" style={{ width: `${(config.speed / 1000) * 100}%` }} />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-4">
          {config.antiDPI && (
            <span className="px-2 py-1 rounded-md bg-success/20 text-success text-xs flex items-center gap-1">
              <Shield className="w-3 h-3" /> ضد DPI
            </span>
          )}
          {config.fragment && (
            <span className="px-2 py-1 rounded-md bg-cyan-500/20 text-cyan-400 text-xs flex items-center gap-1">
              <Cpu className="w-3 h-3" /> Fragment
            </span>
          )}
          {config.tls === 'reality' && (
            <span className="px-2 py-1 rounded-md bg-purple-500/20 text-purple-400 text-xs flex items-center gap-1">
              <Eye className="w-3 h-3" /> REALITY
            </span>
          )}
        </div>

        <button
          onClick={() => setShowDetails(!showDetails)}
          className="flex items-center gap-2 text-sm text-text-muted hover:text-white mb-3"
        >
          <ChevronDown className={`w-4 h-4 transition-transform ${showDetails ? 'rotate-180' : ''}`} />
          {showDetails ? 'مخفی کردن جزئیات' : 'نمایش جزئیات کامل'}
        </button>

        {showDetails && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            className="bg-dark/50 rounded-lg p-3 mb-4 text-xs font-mono space-y-1 overflow-x-auto"
          >
            <p><span className="text-text-muted">UUID:</span> {config.uuid}</p>
            <p><span className="text-text-muted">SNI:</span> {config.sni}</p>
            {config.realityOpts && (
              <>
                <p><span className="text-text-muted">Public Key:</span> {config.realityOpts.publicKey.slice(0, 30)}...</p>
                <p><span className="text-text-muted">Short ID:</span> {config.realityOpts.shortId}</p>
                <p><span className="text-text-muted">Fingerprint:</span> {config.realityOpts.fingerprint}</p>
              </>
            )}
          </motion.div>
        )}

        <div className="flex gap-2">
          <button
            onClick={handleCopy}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-primary to-primary-dark text-white font-bold hover:opacity-90 transition-opacity"
          >
            {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
            {copied ? 'کپی شد!' : 'کپی لینک اتصال'}
          </button>
        </div>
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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {servers.map((server) => (
          <div key={server.name} className="glass-card rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold text-sm">{server.name}</h3>
              <span className={`w-3 h-3 rounded-full ${
                server.status === 'online' ? 'bg-success animate-pulse' : 
                server.status === 'maintenance' ? 'bg-accent animate-pulse' : 'bg-danger'
              }`} />
            </div>
            <p className="text-xs text-text-muted mb-2">{server.location}</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <p className="text-text-muted">آپتایم</p>
                <p className="font-bold text-success">{server.uptime}%</p>
              </div>
              <div>
                <p className="text-text-muted">پهنای باند</p>
                <p className="font-bold">{server.bandwidth}</p>
              </div>
              <div>
                <p className="text-text-muted">اتصالات</p>
                <p className="font-bold">{server.connections}</p>
              </div>
              <div>
                <p className="text-text-muted">وضعیت</p>
                <p className={`font-bold ${
                  server.status === 'online' ? 'text-success' : 
                  server.status === 'maintenance' ? 'text-accent' : 'text-danger'
                }`}>
                  {server.status === 'online' ? 'آنلاین' : 
                   server.status === 'maintenance' ? 'تعمیرات' : 'آفلاین'}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

// Subscription Link Generator
function SubscriptionPanel() {
  const [showSub, setShowSub] = useState(false);
  const { configs } = useStore();
  
  const activeConfigs = configs.filter(c => c.status === 'active');
  const subLink = `https://xray-shield-pro.ir/sub/${btoa('user-' + Date.now()).slice(0, 16)}`;
  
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
          لینک اشتراک شامل {activeConfigs.length} کانفیگ فعال و بروزرسانی شده است. 
          این لینک به صورت هوشمند هر ۲۴ ساعت بروزرسانی می‌شود.
        </p>
        
        <button
          onClick={() => setShowSub(!showSub)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-accent to-orange-600 text-white font-bold mb-4 hover:opacity-90 transition-opacity"
        >
          <Eye className="w-4 h-4" />
          {showSub ? 'مخفی کردن' : 'نمایش لینک اشتراک'}
        </button>
        
        {showSub && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            className="bg-dark/50 rounded-lg p-3 font-mono text-xs break-all"
          >
            <p className="text-primary">{subLink}</p>
            <button
              onClick={() => navigator.clipboard.writeText(subLink)}
              className="mt-2 flex items-center gap-1 text-xs text-text-muted hover:text-white"
            >
              <Copy className="w-3 h-3" /> کپی لینک
            </button>
          </motion.div>
        )}
        
        <div className="grid grid-cols-3 gap-4 mt-4 text-center">
          <div>
            <p className="text-2xl font-bold text-primary">{activeConfigs.length}</p>
            <p className="text-xs text-text-muted">کانفیگ فعال</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-success">24h</p>
            <p className="text-xs text-text-muted">بروزرسانی</p>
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
    filterCountry, setFilterCountry, sortBy, setSortBy,
    selectedConfig, setSelectedConfig, getFilteredConfigs
  } = useStore();
  
  const filteredConfigs = getFilteredConfigs().slice(0, 50); // Show first 50 for performance
  const totalFiltered = getFilteredConfigs().length;
  const countries = ['all', 'آمریکا', 'آلمان', 'هلند', 'انگلستان', 'فرانسه', 'کانادا', 'ژاپن', 'سنگاپور', 'سوئد', 'فنلاند'];
  const protocols = ['all', 'vless', 'vmess', 'trojan', 'shadowsocks', 'reality'];

  return (
    <div className="gradient-bg min-h-screen">
      <Header />
      
      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Hero Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 3, repeat: Infinity }}
            className="inline-block mb-4"
          >
            <Shield className="w-16 h-16 text-primary shield-icon" />
          </motion.div>
          <h1 className="text-3xl md:text-4xl font-bold mb-2">
            <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
              XRay Shield Pro
            </span>
          </h1>
          <p className="text-text-muted max-w-xl mx-auto">
            سیستم پیشرفته ضد DPI با ۷۰۰ کانفیگ رمزنگاری شده | پروتکل‌های VLESS, VMESS, Trojan, Shadowsocks, REALITY
          </p>
        </motion.div>

        {/* Stats */}
        <StatsDashboard />

        {/* Anti-DPI Features */}
        <AntiDPIFeatures />

        {/* Subscription */}
        <SubscriptionPanel />

        {/* Server Status */}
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
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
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
                {protocols.map(p => (
                  <option key={p} value={p}>{p === 'all' ? 'همه پروتکل‌ها' : p.toUpperCase()}</option>
                ))}
              </select>
              
              <select
                value={filterCountry}
                onChange={(e) => setFilterCountry(e.target.value)}
                className="bg-dark/50 border border-border rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-primary"
              >
                {countries.map(c => (
                  <option key={c} value={c}>{c === 'all' ? 'همه کشورها' : c}</option>
                ))}
              </select>
              
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-dark/50 border border-border rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-primary"
              >
                <option value="speed">مرتب‌سازی: سرعت</option>
                <option value="ping">مرتب‌سازی: پینگ</option>
                <option value="name">مرتب‌سازی: نام</option>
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
          <p className="mb-2">XRay Shield Pro - سیستم ضد DPI نسل جدید</p>
          <p className="text-xs">
            تمامی کانفیگ‌ها رمزنگاری شده و دارای تکنولوژی ضد DPI هستند
          </p>
          <div className="flex items-center justify-center gap-4 mt-4">
            <span className="flex items-center gap-1"><Lock className="w-3 h-3" /> رمزنگاری AES-256</span>
            <span className="flex items-center gap-1"><Shield className="w-3 h-3" /> ضد DPI</span>
            <span className="flex items-center gap-1"><Zap className="w-3 h-3" /> سرعت بالا</span>
          </div>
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
