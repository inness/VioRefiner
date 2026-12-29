import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  DEFAULT_OPTIONS,
  PRESETS,
  applyPreset,
  detectPreset,
  isEncodeOptions,
  normalizeOptions,
  preferredEncoder,
} from '../../src/shared/presets';
import {
  codecLabel,
  formatBytes,
  formatClock,
  formatDuration,
  formatFps,
  formatTime,
  savedPercent,
} from '../../src/shared/format';
import { appError, fail, ok } from '../../src/shared/errors';
import { isSupportedInput, outputFileName, sanitize } from '../../src/shared/filename';
import { nextFreeName, resolveOutputPath } from '../../src/main/output';
import { DEFAULT_SETTINGS, SettingsStore, sanitizeSettings } from '../../src/main/settings';
import type { Capabilities } from '../../src/shared/types';

const caps = (c: Partial<Capabilities> = {}): Capabilities => ({
  version: '7.1',
  major: 7,
  minor: 1,
  encoders: ['libsvtav1', 'libaom-av1'],
  avifMuxer: true,
  loopOption: true,
  hasProbe: true,
  ...c,
});

describe('presets', () => {
  it('UT-PRE-01 maps presets to the SRS §6.3 values', () => {
    expect(PRESETS).toEqual({
      small: { crf: 42, speed: 7, fps: 15, maxWidth: 720 },
      balanced: { crf: 32, speed: 6, fps: 24, maxWidth: 1280 },
      high: { crf: 24, speed: 4, fps: null, maxWidth: null },
    });
    const high = applyPreset({ ...DEFAULT_OPTIONS, encoder: 'libaom-av1', loop: 'once' }, 'high');
    expect(high).toMatchObject({ crf: 24, fps: null, encoder: 'libaom-av1', loop: 'once' });
  });

  it('UT-PRE-02 detects presets and custom', () => {
    expect(detectPreset(DEFAULT_OPTIONS)).toBe('balanced');
    expect(detectPreset(applyPreset(DEFAULT_OPTIONS, 'small'))).toBe('small');
    expect(detectPreset({ ...DEFAULT_OPTIONS, crf: 33 })).toBe('custom');
  });

  it('normalizes options against capabilities', () => {
    expect(preferredEncoder(['librav1e', 'libaom-av1'])).toBe('libaom-av1');
    expect(preferredEncoder([])).toBeNull();
    expect(normalizeOptions({ ...DEFAULT_OPTIONS, crf: 80, speed: -1 }, null)).toMatchObject({
      crf: 63,
      speed: 0,
    });
    expect(normalizeOptions({ ...DEFAULT_OPTIONS, encoder: 'librav1e' }, caps()).encoder).toBe('libsvtav1');
    expect(normalizeOptions({ ...DEFAULT_OPTIONS, loop: 'once' }, caps({ loopOption: false })).loop).toBe(
      'infinite',
    );
    expect(normalizeOptions({ ...DEFAULT_OPTIONS, pixelFormat: 'yuv444p' }, caps()).pixelFormat).toBe(
      'yuv420p',
    );
    expect(
      normalizeOptions({ ...DEFAULT_OPTIONS, encoder: 'libaom-av1', pixelFormat: 'yuv444p' }, caps())
        .pixelFormat,
    ).toBe('yuv444p');
  });

  it('validates untrusted option objects', () => {
    expect(isEncodeOptions(DEFAULT_OPTIONS)).toBe(true);
    expect(isEncodeOptions({ ...DEFAULT_OPTIONS, encoder: 'libx264' })).toBe(false);
    expect(isEncodeOptions({ ...DEFAULT_OPTIONS, fps: '24' })).toBe(false);
    expect(isEncodeOptions(null)).toBe(false);
  });
});

describe('format', () => {
  it('UT-FMT-01 formats bytes, times and durations', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(13_002_342)).toBe('12.4 MB');
    expect(formatBytes(150 * 1024 * 1024)).toBe('150 MB');
    expect(formatBytes(-1)).toBe('—');
    expect(formatTime(0)).toBe('00:00.0');
    expect(formatTime(6.84)).toBe('00:06.8');
    expect(formatTime(75.25)).toBe('01:15.3');
    expect(formatTime(3725)).toBe('1:02:05.0');
    expect(formatClock(17.4)).toBe('00:17');
    expect(formatClock(3725)).toBe('1:02:05');
    expect(formatDuration(18.2)).toBe('18 s');
    expect(formatDuration(125)).toBe('2 min 5 s');
    expect(formatDuration(120)).toBe('2 min');
    expect(savedPercent(12_400_000, 1_800_000)).toBe(85);
    expect(savedPercent(0, 10)).toBe(0);
    expect(formatFps(29.97)).toBe('29.97');
    expect(formatFps(30)).toBe('30');
    expect(formatFps(0)).toBe('—');
    expect(codecLabel('h264')).toBe('H.264');
    expect(codecLabel('prores')).toBe('PRORES');
  });

  it('builds results and errors', () => {
    expect(ok(1)).toEqual({ ok: true, value: 1 });
    expect(fail('BUSY')).toEqual({
      ok: false,
      error: { code: 'BUSY', message: 'A conversion is already running.' },
    });
    expect(appError('CONVERSION_FAILED', 'log')).toMatchObject({ log: 'log' });
  });
});

describe('output naming', () => {
  const now = new Date(2026, 10, 26, 9, 5, 7);
  const input = join('D:', 'Videos', 'clip.mp4');

  it('UT-OUT-01 substitutes tokens', () => {
    const p = resolveOutputPath(
      input,
      { outputDir: null, filenamePattern: '{name}-{preset}-{date}-{time}' },
      'small',
      now,
    );
    expect(p).toBe(join('D:', 'Videos', 'clip-small-20261126-090507.avif'));
    expect(resolveOutputPath(input, { outputDir: null, filenamePattern: '' }, 'high', now)).toBe(
      join('D:', 'Videos', 'clip.avif'),
    );
    expect(resolveOutputPath(input, { outputDir: null, filenamePattern: '{name}.avif' }, 'high', now)).toBe(
      join('D:', 'Videos', 'clip.avif'),
    );
  });

  it('UT-OUT-02 uses the source folder or a custom folder', () => {
    const out = join('E:', 'Out');
    expect(resolveOutputPath(input, { outputDir: out, filenamePattern: '{name}' }, 'balanced', now)).toBe(
      join(out, 'clip.avif'),
    );
  });

  it('UT-OUT-03 sanitizes invalid characters', () => {
    expect(sanitize('a<b>c:d"e/f\\g|h?i*j')).toBe('a_b_c_d_e_f_g_h_i_j');
    expect(sanitize('name. . ')).toBe('name');
    expect(sanitize('   ')).toBe('output');
  });

  it('UT-OUT-06 keeps $ sequences and {tokens} from the video name as they are', () => {
    for (const name of ['a$$b', 'cash $& more', "x$'y", 'take {date}', '{preset}'])
      expect(outputFileName('{name}', name, 'small', now)).toBe(`${name}.avif`);
  });

  it('recognises supported inputs regardless of case', () => {
    expect(isSupportedInput('D:/a.MP4')).toBe(true);
    expect(isSupportedInput('D:/a.m4v')).toBe(true);
    expect(isSupportedInput('D:/a.mp4.exe')).toBe(false);
  });

  it('UT-OUT-04 finds the next free "keep both" name', () => {
    const taken = new Set(['/o/clip.avif', '/o/clip (1).avif']);
    expect(nextFreeName('/o/clip.avif', (p) => taken.has(p))).toBe('/o/clip (2).avif');
    expect(nextFreeName('/o/new.avif', (p) => taken.has(p))).toBe('/o/new.avif');
  });
});

describe('settings', () => {
  it('UT-SET-01 falls back to defaults for missing or corrupt files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'vt-set-'));
    expect(new SettingsStore(join(dir, 'missing.json')).get()).toEqual(DEFAULT_SETTINGS);
    const bad = join(dir, 'bad.json');
    writeFileSync(bad, '{not json');
    expect(new SettingsStore(bad).get()).toEqual(DEFAULT_SETTINGS);
  });

  it('UT-SET-02 merges valid patches, drops unknown keys and persists', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'vt-set-')), 'nested', 'settings.json');
    const store = new SettingsStore(file);
    store.set({ theme: 'light', overwrite: 'keep-both', evil: 1, filenamePattern: '{name}-{preset}' });
    store.set({ theme: 'purple', lastOptions: { nope: true } });
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    expect(saved).toEqual({
      ...DEFAULT_SETTINGS,
      theme: 'light',
      overwrite: 'keep-both',
      filenamePattern: '{name}-{preset}',
    });
    expect(new SettingsStore(file).get().theme).toBe('light');
    expect(sanitizeSettings('x')).toEqual({});
    expect(sanitizeSettings({ ffmpegPath: '  ', outputDir: 'D:/o', lastPreset: 'high' })).toEqual({
      ffmpegPath: null,
      outputDir: 'D:/o',
      lastPreset: 'high',
    });
  });
});
