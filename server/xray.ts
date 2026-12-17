// Server-side execution of `xray run -test` against engine-generated configs.
//
// Security notes:
//  * The binary is spawned with shell:false and a fixed argument list.
//  * Only the canonical config built by src/utils/configValidator.ts is ever
//    written to disk, never the raw request body.
//  * Each check uses a fresh mkdtemp directory that is removed in `finally`.
//  * Output is bounded, stripped of temporary paths, and never logged here.
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const DEFAULT_XRAY_VERSION = '26.11.9';
export const DEFAULT_TIMEOUT_MS = 8000;
const MAX_OUTPUT_BYTES = 32_000;
const MAX_OUTPUT_CHARS = 3000;

export interface XrayTestResult {
  ok: boolean;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
  output: string;
  errors: string[];
}

export type XrayRunner = (xrayConfig: Record<string, unknown>) => Promise<XrayTestResult>;

export function resolveXrayPath(env: NodeJS.ProcessEnv = process.env): string {
  if (env.XRAY_BIN && env.XRAY_BIN.trim()) return resolve(env.XRAY_BIN.trim());
  const binary = process.platform === 'win32' ? 'xray.exe' : 'xray';
  return resolve(process.cwd(), 'bin', binary);
}

function sanitizeOutput(raw: string, tempDir: string, configPath: string): string {
  let text = raw.replace(/\r\n/g, '\n').split('\u0000').join('');
  text = text.split(configPath).join('<config>');
  text = text.split(tempDir).join('<tmp>');
  // Strip any temporary directory path rendered with Windows backslashes too.
  text = text.replace(/[A-Za-z]:\\[^\s"']*xray-shield-[^\s"']*/g, '<tmp>');
  text = text.replace(/\/[^\s"']*xray-shield-[^\s"']*/g, '<tmp>');
  if (text.length > MAX_OUTPUT_CHARS) text = text.slice(-MAX_OUTPUT_CHARS);
  return text.trim();
}

function extractErrors(output: string, exitCode: number | null, timedOut: boolean, spawnError: Error | null): string[] {
  if (timedOut) return ['Xray validation timed out'];
  if (spawnError) {
    const code = (spawnError as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') return ['Xray binary is not installed on the API server'];
    return ['Failed to start the Xray binary'];
  }
  const errors = output
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /\[Error\]|failed to|panic:|invalid|unknown|unsupported|please add/i.test(line))
    .slice(-6);
  if (errors.length > 0) return errors;
  return [`xray run -test exited with code ${exitCode ?? 'unknown'}`];
}

export async function runXrayTest(
  xrayConfig: Record<string, unknown>,
  options: { xrayPath?: string; timeoutMs?: number } = {},
): Promise<XrayTestResult> {
  const xrayPath = options.xrayPath ?? resolveXrayPath();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const started = Date.now();
  const tempDir = await mkdtemp(join(tmpdir(), 'xray-shield-'));
  const configPath = join(tempDir, 'config.json');
  let output = '';
  let outputBytes = 0;
  let exitCode: number | null = null;
  let timedOut = false;
  let spawnError: Error | null = null;

  try {
    await writeFile(configPath, JSON.stringify(xrayConfig), { encoding: 'utf8', mode: 0o600 });

    const childEnv: Record<string, string> = {};
    for (const key of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'WINDIR', 'LANG', 'LC_ALL']) {
      const value = process.env[key];
      if (value !== undefined) childEnv[key] = value;
    }
    childEnv.HOME = tempDir;
    childEnv.TMPDIR = tempDir;
    childEnv.TMP = tempDir;
    childEnv.TEMP = tempDir;

    const child = spawn(xrayPath, ['run', '-test', '-config', configPath], {
      cwd: tempDir,
      shell: false,
      windowsHide: true,
      env: childEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const collect = (chunk: Buffer) => {
      if (outputBytes >= MAX_OUTPUT_BYTES) return;
      const remaining = MAX_OUTPUT_BYTES - outputBytes;
      const slice = chunk.length > remaining ? chunk.subarray(0, remaining) : chunk;
      outputBytes += slice.length;
      output += slice.toString('utf8');
    };
    child.stdout?.on('data', collect);
    child.stderr?.on('data', collect);

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGKILL');
      } catch {
        // Process may already have exited.
      }
    }, timeoutMs);

    await new Promise<void>((resolveDone) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolveDone();
      };
      child.once('error', (err) => {
        spawnError = err;
        finish();
      });
      child.once('close', (code) => {
        exitCode = code;
        finish();
      });
    });
    clearTimeout(timer);
  } finally {
    await rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
  }

  const cleanOutput = sanitizeOutput(output, tempDir, configPath);
  const ok = !spawnError && !timedOut && exitCode === 0 && cleanOutput.includes('Configuration OK.');
  return {
    ok,
    exitCode,
    timedOut,
    durationMs: Date.now() - started,
    output: cleanOutput,
    errors: ok ? [] : extractErrors(cleanOutput, exitCode, timedOut, spawnError),
  };
}
