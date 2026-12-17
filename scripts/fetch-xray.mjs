#!/usr/bin/env node
// Downloads the pinned Xray-core v26.11.9 binary for local/CI verification
// or for the Render backend build. Verifies the official SHA2-256 digest.
//
// Usage: node scripts/fetch-xray.mjs [targetDir]
//   XRAY_VERSION   default: 26.11.9
//   XRAY_PLATFORM  optional override: linux-64 | windows-64 | macos-64 | ...
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

export const XRAY_VERSION = process.env.XRAY_VERSION ?? '26.11.9';

// SHA2-256 digests published alongside the official XTLS/Xray-core release.
// Add more platforms here only together with their official digest.
const RELEASES = {
  'linux-64': {
    asset: 'Xray-linux-64.zip',
    sha256: 'b651f7e1d9966ee2c1b1ee1bf8b52c72771824d3065dce96bbc8bcc19ed95f82',
    binary: 'xray',
  },
  'linux-arm64': {
    asset: 'Xray-linux-arm64-v8a.zip',
    sha256: '64ed6858982a7f5eb85d88b811089063bd4f17561f4c8f44e0f1dc8e6f6430be',
    binary: 'xray',
  },
  'windows-64': {
    asset: 'Xray-windows-64.zip',
    sha256: '1262522266337b824f07beb8e1375786b437683b3890105469088f8e17e0a69d',
    binary: 'xray.exe',
  },
  'macos-64': {
    asset: 'Xray-macos-64.zip',
    sha256: '488963e676e06f5e48547f9dd38116aaca8de4234959b4272ae8f284e658dfd0',
    binary: 'xray',
  },
  'macos-arm64': {
    asset: 'Xray-macos-arm64-v8a.zip',
    sha256: '233f0c66681cd0726f81a6b2b6ed6a5710869e312047b522e46ed53035bebd26',
    binary: 'xray',
  },
};

export function detectPlatform() {
  if (process.env.XRAY_PLATFORM) return process.env.XRAY_PLATFORM;
  if (process.platform === 'linux' && process.arch === 'x64') return 'linux-64';
  if (process.platform === 'linux' && process.arch === 'arm64') return 'linux-arm64';
  if (process.platform === 'win32' && process.arch === 'x64') return 'windows-64';
  if (process.platform === 'darwin' && process.arch === 'arm64') return 'macos-arm64';
  if (process.platform === 'darwin' && process.arch === 'x64') return 'macos-64';
  throw new Error(`Unsupported platform for Xray download: ${process.platform}/${process.arch}`);
}

export function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

async function download(url, dest) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`Download failed (HTTP ${res.status}): ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(dest, buf);
}

/**
 * Minimal pure-Node extractor for a single file from a ZIP archive
 * (supports stored and deflate entries). Avoids depending on system unzip.
 */
export function extractZipEntry(zipPath, entryName, destPath) {
  const buf = readFileSync(zipPath);
  // Find End of Central Directory record (signature 0x06054b50).
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Invalid ZIP: end of central directory not found');
  const entryCount = buf.readUInt16LE(eocd + 10);
  let ptr = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < entryCount; i += 1) {
    if (buf.readUInt32LE(ptr) !== 0x02014b50) throw new Error('Invalid ZIP central directory');
    const method = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localOffset = buf.readUInt32LE(ptr + 42);
    const name = buf.subarray(ptr + 46, ptr + 46 + nameLen).toString('utf8');
    ptr += 46 + nameLen + extraLen + commentLen;
    if (name !== entryName && !name.endsWith(`/${entryName}`)) continue;
    if (buf.readUInt32LE(localOffset) !== 0x04034b50) throw new Error('Invalid ZIP local header');
    const localNameLen = buf.readUInt16LE(localOffset + 26);
    const localExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const compressed = buf.subarray(dataStart, dataStart + compSize);
    let data;
    if (method === 0) data = compressed;
    else if (method === 8) data = inflateRawSync(compressed);
    else throw new Error(`Unsupported ZIP compression method: ${method}`);
    writeFileSync(destPath, data);
    return;
  }
  throw new Error(`Entry ${entryName} not found in ${zipPath}`);
}

export async function fetchXray({ targetDir, platform = detectPlatform(), version = XRAY_VERSION, quiet = false } = {}) {
  const spec = RELEASES[platform];
  if (!spec) throw new Error(`No download recipe for platform ${platform}`);
  if (!spec.sha256) throw new Error(`No pinned SHA2-256 digest configured for platform ${platform}`);
  const outDir = resolve(targetDir ?? 'bin');
  const binaryPath = join(outDir, spec.binary);
  const log = (...a) => { if (!quiet) console.log(...a); };

  if (existsSync(binaryPath)) {
    const check = spawnSync(binaryPath, ['version'], { encoding: 'utf8', timeout: 10000 });
    const out = `${check.stdout ?? ''}\n${check.stderr ?? ''}`;
    if (check.status === 0 && out.includes(`Xray ${version}`)) {
      log(`Xray ${version} already present at ${binaryPath}`);
      return binaryPath;
    }
  }

  mkdirSync(outDir, { recursive: true });
  const work = join(tmpdir(), `xray-download-${Date.now()}`);
  mkdirSync(work, { recursive: true });
  const zipPath = join(work, spec.asset);
  const url = `https://github.com/XTLS/Xray-core/releases/download/v${version}/${spec.asset}`;
  log(`Downloading ${url}`);
  try {
    await download(url, zipPath);
    const actual = sha256File(zipPath);
    if (actual !== spec.sha256) {
      throw new Error(`SHA2-256 mismatch for ${spec.asset}: expected ${spec.sha256}, got ${actual}`);
    }
    log(`SHA2-256 verified: ${actual}`);
    // Extract only the xray binary with a tiny pure-Node ZIP reader so the
    // script works on Render, GitHub Actions and Windows without unzip/tar.
    extractZipEntry(zipPath, spec.binary, binaryPath);
    if (!existsSync(binaryPath)) throw new Error(`Expected binary not found after extraction: ${binaryPath}`);
    if (process.platform !== 'win32') chmodSync(binaryPath, 0o755);
    log(`Installed Xray ${version} at ${binaryPath}`);
    return binaryPath;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  fetchXray({ targetDir: process.argv[2] }).catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
