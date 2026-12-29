import { existsSync, statSync } from 'node:fs';
import { basename, dirname, join, delimiter } from 'node:path';
import type { LocateSource } from '@shared/types';

export interface LocateResult {
  ffmpegPath: string;
  source: LocateSource;
}

export interface LocateDeps {
  env: NodeJS.ProcessEnv;
  platform: NodeJS.Platform;
  isFile: (p: string) => boolean;
}

export const defaultDeps = (): LocateDeps => ({
  env: process.env,
  platform: process.platform,
  isFile: (p) => {
    try {
      return existsSync(p) && statSync(p).isFile();
    } catch {
      return false;
    }
  },
});

const exeName = (platform: NodeJS.Platform) => (platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');

export function commonDirs(env: NodeJS.ProcessEnv, platform: NodeJS.Platform): string[] {
  if (platform === 'win32') {
    const dirs = ['C:\\ffmpeg\\bin'];
    if (env.ProgramFiles) dirs.push(join(env.ProgramFiles, 'ffmpeg', 'bin'));
    if (env.LOCALAPPDATA) dirs.push(join(env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links'));
    if (env.ChocolateyInstall) dirs.push(join(env.ChocolateyInstall, 'bin'));
    if (env.USERPROFILE) dirs.push(join(env.USERPROFILE, 'scoop', 'shims'));
    return dirs;
  }
  return ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/snap/bin'];
}

export function fromPathEnv(deps: LocateDeps): string | null {
  const pathVar = deps.env.PATH ?? deps.env.Path ?? '';
  const name = exeName(deps.platform);
  for (const dir of pathVar.split(delimiter)) {
    if (!dir) continue;
    const candidate = join(dir.replace(/^"|"$/g, ''), name);
    if (deps.isFile(candidate)) return candidate;
  }
  return null;
}

/** FR-01: settings → VT_FFMPEG_PATH → PATH → common install folders. */
export function locateFfmpeg(
  customPath: string | null,
  deps: LocateDeps = defaultDeps(),
): LocateResult | null {
  if (customPath && deps.isFile(customPath)) return { ffmpegPath: customPath, source: 'settings' };
  const envPath = deps.env.VT_FFMPEG_PATH;
  if (envPath) {
    // An explicit env override is authoritative (used by tests): do not fall back further.
    return deps.isFile(envPath) ? { ffmpegPath: envPath, source: 'env' } : null;
  }
  const onPath = fromPathEnv(deps);
  if (onPath) return { ffmpegPath: onPath, source: 'path' };
  const name = exeName(deps.platform);
  for (const dir of commonDirs(deps.env, deps.platform)) {
    const candidate = join(dir, name);
    if (deps.isFile(candidate)) return { ffmpegPath: candidate, source: 'common' };
  }
  return null;
}

/** ffprobe next to ffmpeg, keeping the extension (ffmpeg.exe → ffprobe.exe, ffmpeg.js → ffprobe.js). */
export function siblingProbeName(ffmpegPath: string): string {
  const base = basename(ffmpegPath);
  const probeBase = /ffmpeg/i.test(base)
    ? base.replace(/ffmpeg/i, 'ffprobe')
    : `ffprobe${base.match(/\.[^.]+$/)?.[0] ?? ''}`;
  return join(dirname(ffmpegPath), probeBase);
}

export function siblingProbe(ffmpegPath: string, deps: LocateDeps = defaultDeps()): string | null {
  const p = siblingProbeName(ffmpegPath);
  return deps.isFile(p) ? p : null;
}
