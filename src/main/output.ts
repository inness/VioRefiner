import { mkdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import type { PresetId, Settings } from '@shared/types';

export interface DirFs {
  isDir(p: string): boolean;
  mkdir(p: string): void;
  /** Creates and removes a small file inside `dir`; throws if that is not possible. */
  writeProbe(dir: string): void;
}

export const nodeDirFs: DirFs = {
  isDir: (p) => {
    try {
      return statSync(p).isDirectory();
    } catch {
      return false;
    }
  },
  mkdir: (p) => mkdirSync(p, { recursive: true }),
  writeProbe: (dir) => {
    const probe = join(dir, `.viorefiner-write-test-${process.pid}-${Date.now()}`);
    writeFileSync(probe, '');
    unlinkSync(probe);
  },
};

/**
 * Makes sure the output folder exists and can be written to.
 * - mkdir runs only for missing folders: Node's recursive mkdir fails with EPERM on an existing
 *   Windows drive root such as "D:\", although the drive is writable.
 * - Writability is proven with a real probe file. fs.access(W_OK) on Windows only checks the
 *   read-only attribute and ignores ACLs and Controlled Folder Access.
 */
export function ensureWritableDir(
  dir: string,
  fsx: DirFs = nodeDirFs,
): { ok: true } | { ok: false; reason: string } {
  try {
    if (!fsx.isDir(dir)) fsx.mkdir(dir);
    fsx.writeProbe(dir);
    return { ok: true };
  } catch (e) {
    const err = e as NodeJS.ErrnoException;
    return { ok: false, reason: `${dir}\n${err.code ?? 'ERROR'}: ${err.message ?? String(e)}` };
  }
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** Replaces characters that are invalid in Windows/macOS/Linux file names. */
export function sanitize(name: string): string {
  // eslint-disable-next-line no-control-regex
  const cleaned = name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/[. ]+$/g, '')
    .trim();
  return cleaned || 'output';
}

/** FR-14: output folder + filename pattern ({name} {preset} {date} {time}) + ".avif". */
export function resolveOutputPath(
  input: string,
  settings: Pick<Settings, 'outputDir' | 'filenamePattern'>,
  preset: PresetId,
  now: Date = new Date(),
): string {
  const name = basename(input, extname(input));
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const pattern = settings.filenamePattern?.trim() || '{name}';
  const file = pattern
    .replace(/\{name\}/g, name)
    .replace(/\{preset\}/g, preset)
    .replace(/\{date\}/g, date)
    .replace(/\{time\}/g, time)
    .replace(/\.avif$/i, '');
  const dir = settings.outputDir || dirname(input);
  return join(dir, `${sanitize(file)}.avif`);
}

/** FR-15 "keep both": clip.avif → clip (1).avif → clip (2).avif … */
export function nextFreeName(path: string, exists: (p: string) => boolean): string {
  if (!exists(path)) return path;
  const ext = extname(path);
  const stem = path.slice(0, path.length - ext.length);
  for (let i = 1; i < 10000; i++) {
    const candidate = `${stem} (${i})${ext}`;
    if (!exists(candidate)) return candidate;
  }
  return `${stem} (${Date.now()})${ext}`;
}
