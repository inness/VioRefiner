import { describe, expect, it, vi } from 'vitest';
import { existsSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ensureWritableDir, type DirFs } from '../../src/main/output';

const eperm = () =>
  Object.assign(new Error("EPERM: operation not permitted, mkdir 'D:\\'"), { code: 'EPERM' });

describe('ensureWritableDir', () => {
  it('UT-OUT-05 accepts an existing Windows drive root even though mkdir on it fails with EPERM', () => {
    const fsx: DirFs = {
      isDir: () => true,
      mkdir: vi.fn(() => {
        throw eperm();
      }),
      writeProbe: vi.fn(),
    };
    expect(ensureWritableDir('D:\\', fsx)).toEqual({ ok: true });
    expect(fsx.mkdir).not.toHaveBeenCalled();
    expect(fsx.writeProbe).toHaveBeenCalledWith('D:\\');
  });

  it('creates missing folders before probing', () => {
    const fsx: DirFs = { isDir: () => false, mkdir: vi.fn(), writeProbe: vi.fn() };
    expect(ensureWritableDir('E:\\out\\new', fsx)).toEqual({ ok: true });
    expect(fsx.mkdir).toHaveBeenCalledWith('E:\\out\\new');
  });

  it('reports the folder and the error code when the probe write fails', () => {
    const fsx: DirFs = {
      isDir: () => true,
      mkdir: vi.fn(),
      writeProbe: () => {
        throw Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' });
      },
    };
    const r = ensureWritableDir('C:\\Protected', fsx);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toBe('C:\\Protected\nEACCES: EACCES: permission denied');
  });

  it('works against the real file system and leaves no probe file behind', () => {
    const base = mkdtempSync(join(tmpdir(), 'vt-dir-'));
    const nested = join(base, 'a', 'b');
    expect(ensureWritableDir(base)).toEqual({ ok: true });
    expect(readdirSync(base)).toEqual([]);
    expect(ensureWritableDir(nested)).toEqual({ ok: true });
    expect(existsSync(nested)).toBe(true);
    expect(readdirSync(nested)).toEqual([]);

    const file = join(base, 'not-a-folder.txt');
    writeFileSync(file, 'x');
    const r = ensureWritableDir(file);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason.startsWith(file)).toBe(true);
  });
});
