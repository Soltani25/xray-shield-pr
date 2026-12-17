import { buildLink, type RawConfig } from '../src/utils/configValidator';

export interface RegisteredNode {
  id: string;
  name: string;
  config: RawConfig;
}

export interface PublicNode {
  id: string;
  name: string;
  protocol: string;
  server: string;
  port: number;
  ready: boolean;
  errors?: string[];
}

/**
 * Render environment variable XRAY_NODES_JSON is the source of truth.
 * Render Free has an ephemeral filesystem, so this intentionally does not
 * pretend that in-memory registrations are durable.
 */
export function readRegisteredNodes(raw = process.env.XRAY_NODES_JSON ?? ''): RegisteredNode[] {
  if (!raw.trim()) return [];
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error('XRAY_NODES_JSON must be valid JSON');
  }
  if (!Array.isArray(value) || value.length > 100) {
    throw new Error('XRAY_NODES_JSON must be an array with at most 100 nodes');
  }
  return value.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(`Node ${index + 1} must be an object`);
    }
    const row = item as Record<string, unknown>;
    if (typeof row.id !== 'string' || !/^[a-zA-Z0-9_-]{1,48}$/.test(row.id)) {
      throw new Error(`Node ${index + 1} has an invalid id`);
    }
    if (typeof row.name !== 'string' || !row.name.trim() || row.name.length > 80) {
      throw new Error(`Node ${index + 1} has an invalid name`);
    }
    if (!row.config || typeof row.config !== 'object' || Array.isArray(row.config)) {
      throw new Error(`Node ${index + 1} must include a config object`);
    }
    return { id: row.id, name: row.name.trim(), config: row.config as RawConfig };
  });
}

export function describeNodes(nodes: RegisteredNode[]): PublicNode[] {
  return nodes.map((node) => {
    const built = buildLink(node.config);
    return {
      id: node.id,
      name: node.name,
      protocol: String(node.config.protocol ?? 'unknown'),
      server: String(node.config.server ?? ''),
      port: Number(node.config.server_port ?? node.config.port ?? 0),
      ready: built.ok && Boolean(built.link),
      ...(built.ok ? {} : { errors: built.errors ?? ['Invalid node configuration'] }),
    };
  });
}

export function buildSubscription(nodes: RegisteredNode[]) {
  return nodes.flatMap((node) => {
    const built = buildLink({ ...node.config, name: node.name });
    return built.ok && built.link
      ? [{ id: node.id, name: node.name, protocol: node.config.protocol, link: built.link }]
      : [];
  });
}
