import { create } from 'zustand';

export interface Config {
  id: string;
  name: string;
  protocol: 'vless' | 'vmess' | 'trojan' | 'shadowsocks' | 'reality';
  server: string;
  port: number;
  uuid: string;
  encryption: string;
  network: string;
  tls: string;
  sni: string;
  speed: number;
  ping: number;
  status: 'active' | 'inactive' | 'testing';
  country: string;
  flag: string;
  lastUpdate: string;
  antiDPI: boolean;
  fragment: boolean;
  realityOpts?: {
    publicKey: string;
    shortId: string;
    spiderX: string;
    fingerprint: string;
  };
}

export interface ServerInfo {
  name: string;
  location: string;
  status: 'online' | 'offline' | 'maintenance';
  uptime: number;
  bandwidth: string;
  connections: number;
}

interface AppState {
  configs: Config[];
  servers: ServerInfo[];
  selectedConfig: Config | null;
  searchQuery: string;
  filterProtocol: string;
  filterCountry: string;
  sortBy: string;
  isAutoUpdate: boolean;
  lastSync: string;
  totalBandwidth: string;
  activeConnections: number;
  setSelectedConfig: (config: Config | null) => void;
  setSearchQuery: (query: string) => void;
  setFilterProtocol: (protocol: string) => void;
  setFilterCountry: (country: string) => void;
  setSortBy: (sort: string) => void;
  toggleAutoUpdate: () => void;
  getFilteredConfigs: () => Config[];
}

const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const countries = [
  { name: 'آمریکا', flag: '🇺🇸' },
  { name: 'آلمان', flag: '🇩🇪' },
  { name: 'هلند', flag: '🇳🇱' },
  { name: 'انگلستان', flag: '🇬🇧' },
  { name: 'فرانسه', flag: '🇫🇷' },
  { name: 'کانادا', flag: '🇨🇦' },
  { name: 'ژاپن', flag: '🇯🇵' },
  { name: 'سنگاپور', flag: '🇸🇬' },
  { name: 'سوئد', flag: '🇸🇪' },
  { name: 'فنلاند', flag: '🇫🇮' },
];

const protocols: ('vless' | 'vmess' | 'trojan' | 'shadowsocks' | 'reality')[] = [
  'vless', 'vmess', 'trojan', 'shadowsocks', 'reality'
];

const networks = ['tcp', 'ws', 'grpc', 'httpupgrade', 'splithttp'];
const tlsTypes = ['tls', 'reality', 'none'];
const fingerprints = ['chrome', 'firefox', 'safari', 'edge', 'ios'];
const encryptions = ['none', 'aes-256-gcm', 'chacha20-poly1305', 'auto'];

const generateConfigs = (): Config[] => {
  const configs: Config[] = [];
  for (let i = 0; i < 700; i++) {
    const country = countries[Math.floor(Math.random() * countries.length)];
    const protocol = protocols[Math.floor(Math.random() * protocols.length)];
    const network = networks[Math.floor(Math.random() * networks.length)];
    const tls = tlsTypes[Math.floor(Math.random() * tlsTypes.length)];
    const encryption = encryptions[Math.floor(Math.random() * encryptions.length)];
    const fingerprint = fingerprints[Math.floor(Math.random() * fingerprints.length)];
    
    configs.push({
      id: `config-${i + 1}`,
      name: `${country.flag} ${country.name} - ${protocol.toUpperCase()} #${i + 1}`,
      protocol,
      server: `${protocol}-${country.name.toLowerCase().replace(/\s/g, '')}-${i + 1}.node.ir`,
      port: [443, 8443, 2053, 2083, 2096, 8080, 8880][Math.floor(Math.random() * 7)],
      uuid: generateUUID(),
      encryption,
      network,
      tls,
      sni: `www.${['google', 'cloudflare', 'aws', 'microsoft', 'apple'][Math.floor(Math.random() * 5)]}.com`,
      speed: Math.floor(Math.random() * 900) + 100,
      ping: Math.floor(Math.random() * 150) + 10,
      status: Math.random() > 0.1 ? 'active' : 'inactive',
      country: country.name,
      flag: country.flag,
      lastUpdate: new Date(Date.now() - Math.random() * 86400000).toISOString(),
      antiDPI: Math.random() > 0.2,
      fragment: Math.random() > 0.3,
      realityOpts: tls === 'reality' ? {
        publicKey: btoa(Array.from({ length: 32 }, () => String.fromCharCode(Math.floor(Math.random() * 256))).join('')),
        shortId: Math.random().toString(16).slice(2, 10),
        spiderX: '/',
        fingerprint,
      } : undefined,
    });
  }
  return configs;
};

export const useStore = create<AppState>((set, get) => ({
  configs: generateConfigs(),
  servers: [
    { name: 'US-East-1', location: 'نیویورک', status: 'online', uptime: 99.9, bandwidth: '10 Gbps', connections: 1250 },
    { name: 'US-West-1', location: 'لس‌آنجلس', status: 'online', uptime: 99.8, bandwidth: '10 Gbps', connections: 980 },
    { name: 'DE-Frankfurt', location: 'فرانکفورت', status: 'online', uptime: 99.7, bandwidth: '5 Gbps', connections: 750 },
    { name: 'NL-Amsterdam', location: 'آمستردام', status: 'online', uptime: 99.9, bandwidth: '5 Gbps', connections: 620 },
    { name: 'UK-London', location: 'لندن', status: 'maintenance', uptime: 98.5, bandwidth: '5 Gbps', connections: 0 },
  ],
  selectedConfig: null,
  searchQuery: '',
  filterProtocol: 'all',
  filterCountry: 'all',
  sortBy: 'speed',
  isAutoUpdate: true,
  lastSync: new Date().toISOString(),
  totalBandwidth: '2.4 TB',
  activeConnections: 3600,
  setSelectedConfig: (config) => set({ selectedConfig: config }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setFilterProtocol: (protocol) => set({ filterProtocol: protocol }),
  setFilterCountry: (country) => set({ filterCountry: country }),
  setSortBy: (sort) => set({ sortBy: sort }),
  toggleAutoUpdate: () => set((state) => ({ isAutoUpdate: !state.isAutoUpdate })),
  getFilteredConfigs: () => {
    const { configs, searchQuery, filterProtocol, filterCountry, sortBy } = get();
    let filtered = [...configs];
    
    if (searchQuery) {
      filtered = filtered.filter(c => 
        c.name.includes(searchQuery) || 
        c.server.includes(searchQuery) ||
        c.country.includes(searchQuery)
      );
    }
    if (filterProtocol !== 'all') {
      filtered = filtered.filter(c => c.protocol === filterProtocol);
    }
    if (filterCountry !== 'all') {
      filtered = filtered.filter(c => c.country === filterCountry);
    }
    
    switch (sortBy) {
      case 'speed':
        filtered.sort((a, b) => b.speed - a.speed);
        break;
      case 'ping':
        filtered.sort((a, b) => a.ping - b.ping);
        break;
      case 'name':
        filtered.sort((a, b) => a.name.localeCompare(b.name));
        break;
    }
    
    return filtered;
  },
}));
