import { spawn, type ChildProcess } from 'node:child_process';

export interface ToolOutput {
  code: number | null;
  stdout: string;
  stderr: string;
}

let scriptToolsAllowed = true;

/** Packaged builds call this: only real executables may be used as FFmpeg. */
export function disallowScriptTools(): void {
  scriptToolsAllowed = false;
}

/**
 * Spawns an FFmpeg-like tool without a shell.
 * Test seam (NFR-11): a `.js`/`.cjs`/`.mjs` path is executed with Electron's bundled Node
 * (ELECTRON_RUN_AS_NODE=1), so Playwright tests can use a deterministic fake FFmpeg.
 * Packaged builds turn this off with disallowScriptTools().
 */
export function spawnTool(bin: string, args: string[], extraEnv: NodeJS.ProcessEnv = {}): ChildProcess {
  const env = { ...process.env, ...extraEnv };
  if (/\.(c|m)?js$/i.test(bin)) {
    if (!scriptToolsAllowed) throw new Error('Scripts cannot be used as FFmpeg.');
    return spawn(process.execPath, [bin, ...args], {
      env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  }
  return spawn(bin, args, { env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
}

/** Runs a tool to completion and collects its output. Never rejects; spawn errors yield code null. */
export function runTool(bin: string, args: string[], timeoutMs = 15000): Promise<ToolOutput> {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let settled = false;
    let child: ChildProcess;
    const done = (code: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    };
    try {
      child = spawnTool(bin, args);
    } catch (e) {
      stderr = String(e);
      resolve({ code: null, stdout, stderr });
      return;
    }
    const timer = setTimeout(() => {
      child.kill();
      stderr += '\n[timeout]';
      done(null);
    }, timeoutMs);
    child.stdout?.setEncoding('utf8').on('data', (d: string) => (stdout += d));
    child.stderr?.setEncoding('utf8').on('data', (d: string) => (stderr += d));
    child.on('error', (e) => {
      stderr += String(e);
      done(null);
    });
    child.on('close', (code) => done(code));
  });
}
