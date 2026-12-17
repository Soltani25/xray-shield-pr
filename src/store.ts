// src/store.ts
//
// Minimal in-memory Zustand store. Configs live only in the current browser
// tab (no localStorage/IndexedDB/server persistence), so secrets disappear on
// refresh. Every item is normalized and validated, then a full Xray client
// config is built and structurally checked before any link/JSON is exposed.

import { create } from 'zustand';
import {
  PROTOCOLS,
  buildXrayConfig,
  normalizeConfig,
  validateConfig,
  type Protocol,
  type RawConfig,
} from './utils/configValidator';
import { demoConfigs, initialConfigs } from './configs';

export interface ConfigItem {
  id: string;
  /** Normalized config (canonical server_port, security, network...). */
  raw: RawConfig;
  name: string;
  protocol: Protocol;
  demo: boolean;
  ok: boolean;
  errors: string[];
  link?: string;
  outboundJson?: Record<string, unknown>;
  xrayConfig?: Record<string, unknown>;
}

let idCounter = 0;
const newId = (): string => {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    // Fall through to counter-based id (never used as a credential).
  }
  idCounter += 1;
  return `cfg-${Date.now()}-${idCounter}`;
};

export function buildConfigItem(input: RawConfig, opts: { id?: string; demo?: boolean } = {}): ConfigItem {
  const protocolValid = PROTOCOLS.includes(input.protocol as Protocol);
  const protocol: Protocol = protocolValid ? (input.protocol as Protocol) : 'vless';
  const normalized = normalizeConfig({ ...input, protocol });
  const base: ConfigItem = {
    id: opts.id ?? (typeof input.id === 'string' && input.id ? input.id : newId()),
    raw: normalized,
    name: normalized.name || protocol,
    protocol,
    demo: Boolean(opts.demo ?? input.demo),
    ok: false,
    errors: [],
  };
  if (!protocolValid) {
    return { ...base, errors: [`Unknown protocol: ${String(input.protocol)}`] };
  }
  const validation = validateConfig(normalized);
  const normalizedCfg = validation.config ?? normalized;
  if (!validation.ok) {
    return { ...base, raw: normalizedCfg, name: normalizedCfg.name || base.name, errors: validation.errors };
  }
  // buildXrayConfig runs validateXrayConfig on the final full client config
  // before we expose any output in the UI.
  const built = buildXrayConfig(normalizedCfg);
  if (!built.ok || !built.xrayConfig || !built.outbound || !built.link) {
    return {
      ...base,
      raw: normalizedCfg,
      name: normalizedCfg.name || base.name,
      errors: built.errors ?? ['ساخت خروجی Xray ناموفق بود.'],
    };
  }
  return {
    ...base,
    raw: built.config ?? normalizedCfg,
    name: (built.config ?? normalizedCfg).name || base.name,
    ok: true,
    errors: [],
    link: built.link,
    outboundJson: built.outbound,
    xrayConfig: built.xrayConfig,
  };
}

interface AppState {
  configs: ConfigItem[];
  addConfig: (raw: RawConfig, opts?: { id?: string; demo?: boolean }) => ConfigItem;
  updateConfig: (id: string, raw: RawConfig) => ConfigItem;
  removeConfig: (id: string) => void;
  loadDemoConfigs: () => number;
  clearConfigs: () => void;
}

const initialItems = initialConfigs.map((raw) => buildConfigItem(raw));

export const useStore = create<AppState>((set, get) => ({
  configs: initialItems,
  addConfig: (raw, opts) => {
    const item = buildConfigItem(raw, opts);
    set((state) => ({ configs: [item, ...state.configs] }));
    return item;
  },
  updateConfig: (id, raw) => {
    // Editing a demo example turns it into a normal user config.
    const item = buildConfigItem(raw, { id, demo: false });
    set((state) => ({
      configs: state.configs.map((c) => (c.id === id ? item : c)),
    }));
    return item;
  },
  removeConfig: (id) => {
    set((state) => ({ configs: state.configs.filter((c) => c.id !== id) }));
  },
  loadDemoConfigs: () => {
    const existing = new Set(get().configs.map((c) => c.id));
    const toAdd = demoConfigs
      .filter((d) => !existing.has(d.id))
      .map(({ id, ...raw }) => buildConfigItem(raw, { id, demo: true }));
    if (toAdd.length > 0) set((state) => ({ configs: [...state.configs, ...toAdd] }));
    return toAdd.length;
  },
  clearConfigs: () => set({ configs: [] }),
}));
