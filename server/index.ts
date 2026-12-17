// Entry point for the free Render Web Service (and local runs).
// Start command: node server/dist/index.js
import { existsSync } from 'node:fs';
import { createApp, DEFAULT_CORS_ORIGINS } from './app';
import { DEFAULT_XRAY_VERSION, resolveXrayPath } from './xray';

const port = Number(process.env.PORT ?? 10000);
const host = process.env.HOST ?? '0.0.0.0';
const corsOrigins = (process.env.CORS_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const xrayPath = resolveXrayPath();
const xrayVersion = process.env.XRAY_VERSION ?? DEFAULT_XRAY_VERSION;

const server = createApp({
  xrayPath,
  xrayVersion,
  corsOrigins: corsOrigins.length > 0 ? corsOrigins : DEFAULT_CORS_ORIGINS,
});

server.listen(port, host, () => {
  console.log(`[xray-shield-api] listening on http://${host}:${port}`);
  console.log(`[xray-shield-api] Xray ${xrayVersion} binary: ${existsSync(xrayPath) ? 'found' : 'MISSING'} (${xrayPath})`);
  console.log(`[xray-shield-api] allowed CORS origins: ${(corsOrigins.length > 0 ? corsOrigins : DEFAULT_CORS_ORIGINS).join(', ')}`);
});

const shutdown = (signal: string) => {
  console.log(`[xray-shield-api] ${signal} received, closing server`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
