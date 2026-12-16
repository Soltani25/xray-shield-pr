// src/store.ts
//
// Zustand store for XRay Shield Pro.
//
// Configs come from a single source (src/configs/index.ts). Each config is
// validated immediately; invalid/unconfigured configs are kept in the list
// so the UI can show the exact error, but no link, outbound JSON or fake
// server status is produced for them.

import { create } from 'zustand';
import { RawConfig, ValidationResult, buildOutbound, validateConfig } from './utils/configValidator';
import { sourceConfigs } from './configs';

export type ConfigStatus = 'unconfigured' | 'demo' | 'valid';

export interface ConfigItem extends RawConfig {
  id: string;
  name: string;
  status: ConfigStatus;
  errors: string[];
  validation: ValidationResult;
  outboundJson?: Record<string, unknown>;
  link?: string;
}

export interface ServerInfo {
  name: string;
  location?: string;
  status: 'online' | 'offline' | 'maintenance' | 'unconfigured';
  uptime?: number | null;
  bandwidth?: string | null;
  connections?: number | null;
}

interface AppState {
  configs: ConfigItem[];
  servers: ServerInfo[];
  selectedConfig: ConfigItem | null;
  searchQuery: string;
  filterProtocol: string;
  sortBy: string;
  isAutoUpdate: boolean;
  lastSync: string;
  activeConnections: number;
  setSelectedConfig: (config: ConfigItem | null) => void;
  setSearchQuery: (query: string) => void;
  setFilterProtocol: (protocol: string) => void;
  setSortBy: (sort: string) => void;
  toggleAutoUpdate: () => void;
  getFilteredConfigs: () => ConfigItem[];
}

const toConfigItem = (raw: RawConfig): ConfigItem => {
  const validation = validateConfig(raw);
  const item: ConfigItem = {
    ...raw,
    id: raw.id || raw.name || raw.protocol,
    name: raw.name || raw.protocol,
    status: validation.ok ? (raw.demo ? 'demo' : 'valid') : 'unconfigured',
    errors: validation.errors,
    validation,
  };
  if (validation.ok && validation.config) {
    const built = buildOutbound(validation.config);
    if (built.ok) {
      item.outboundJson = built.outbound;
      item.link = built.link;
    }
  }
  return item;
};

export const useStore = create<AppState>((set, get) => ({
  configs: sourceConfigs.map(toConfigItem),
  servers: [],
  selectedConfig: null,
  searchQuery: '',
  filterProtocol: 'all',
  sortBy: 'name',
  isAutoUpdate: true,
  lastSync: new Date().toISOString(),
  activeConnections: 0,
  setSelectedConfig: (config) => set({ selectedConfig: config }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setFilterProtocol: (protocol) => set({ filterProtocol: protocol }),
  setSortBy: (sort) => set({ sortBy: sort }),
  toggleAutoUpdate: () => set((state) => ({ isAutoUpdate: !state.isAutoUpdate })),
  getFilteredConfigs: () => {
    const { configs, searchQuery, filterProtocol, sortBy } = get();
    let filtered = [...configs];

    if (searchQuery) {
      filtered = filtered.filter((c) =>
        c.name.includes(searchQuery) ||
        c.id.includes(searchQuery) ||
        (c.server || '').includes(searchQuery) ||
        (c.uuid || '').includes(searchQuery)
      );
    }
    if (filterProtocol !== 'all') {
      filtered = filtered.filter((c) => c.protocol === filterProtocol);
    }
    if (sortBy === 'name') {
      filtered.sort((a, b) => a.name.localeCompare(b.name));
    }

    return filtered;
  },
}));
