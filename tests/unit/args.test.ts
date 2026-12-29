import { describe, expect, it } from 'vitest';
import {
  buildArgs,
  effectiveDuration,
  encoderArgs,
  filterGraph,
  outputWidth,
  rav1eTiles,
} from '../../src/main/ffmpeg/args';
import { DEFAULT_OPTIONS } from '../../src/shared/presets';
import type { ConversionJob, EncodeOptions } from '../../src/shared/types';

const meta = { duration: 12.5, fps: 30, width: 1920 };
const caps = { loopOption: true };
const job = (o: Partial<EncodeOptions> = {}, j: Partial<ConversionJob> = {}): ConversionJob => ({
  input: 'C:\\Videos\\clip.mp4',
  trimStart: 0,
  trimEnd: 12.5,
  options: { ...DEFAULT_OPTIONS, ...o },
  preset: 'balanced',
  ...j,
});
const after = (args: string[], flag: string) => args[args.indexOf(flag) + 1];

describe('encoderArgs', () => {
  it('UT-ARG-01 maps SVT-AV1 crf and preset', () => {
    expect(encoderArgs({ ...DEFAULT_OPTIONS, encoder: 'libsvtav1', crf: 32, speed: 6 })).toEqual([
      '-c:v',
      'libsvtav1',
      '-crf',
      '32',
      '-preset',
      '7',
    ]);
    expect(after(encoderArgs({ ...DEFAULT_OPTIONS, speed: 10 }), '-preset')).toBe('12');
    expect(after(encoderArgs({ ...DEFAULT_OPTIONS, speed: 0 }), '-preset')).toBe('0');
  });

  it('UT-ARG-02 maps libaom with cpu-used, b:v 0 and row-mt', () => {
    const a = encoderArgs({ ...DEFAULT_OPTIONS, encoder: 'libaom-av1', crf: 30, speed: 6 });
    expect(a).toEqual(['-c:v', 'libaom-av1', '-crf', '30', '-b:v', '0', '-cpu-used', '5', '-row-mt', '1']);
    expect(after(encoderArgs({ ...DEFAULT_OPTIONS, encoder: 'libaom-av1', speed: 10 }), '-cpu-used')).toBe(
      '8',
    );
  });

  it('UT-ARG-03 maps rav1e qp from crf and speed', () => {
    const a = encoderArgs({ ...DEFAULT_OPTIONS, encoder: 'librav1e', crf: 63, speed: 4 });
    expect(a).toEqual(['-c:v', 'librav1e', '-qp', '255', '-speed', '6', '-tiles', '8']);
    expect(after(encoderArgs({ ...DEFAULT_OPTIONS, encoder: 'librav1e' }, 720), '-tiles')).toBe('4');
    expect(after(encoderArgs({ ...DEFAULT_OPTIONS, encoder: 'librav1e' }, 320), '-tiles')).toBe('2');
    expect(after(encoderArgs({ ...DEFAULT_OPTIONS, encoder: 'librav1e', speed: 0 }), '-speed')).toBe('4');
    expect(after(encoderArgs({ ...DEFAULT_OPTIONS, encoder: 'librav1e', speed: 10 }), '-speed')).toBe('10');
    expect(after(encoderArgs({ ...DEFAULT_OPTIONS, encoder: 'librav1e', crf: 0 }), '-qp')).toBe('0');
  });

  it('clamps out-of-range values', () => {
    expect(after(encoderArgs({ ...DEFAULT_OPTIONS, crf: 99 }), '-crf')).toBe('63');
    expect(after(encoderArgs({ ...DEFAULT_OPTIONS, crf: -5 }), '-crf')).toBe('0');
  });
});

describe('buildArgs', () => {
  it('UT-ARG-04 emits -ss/-t before -i only when trimmed', () => {
    const full = buildArgs(job(), meta, caps, 'out.avif.part');
    expect(full).not.toContain('-ss');
    expect(full).not.toContain('-t');

    const trimmed = buildArgs(job({}, { trimStart: 1, trimEnd: 6.6 }), meta, caps, 'out.avif.part');
    expect(after(trimmed, '-ss')).toBe('1');
    expect(after(trimmed, '-t')).toBe('5.6');
    expect(trimmed.indexOf('-ss')).toBeLessThan(trimmed.indexOf('-i'));
    expect(trimmed.indexOf('-t')).toBeLessThan(trimmed.indexOf('-i'));

    const endOnly = buildArgs(job({}, { trimStart: 0, trimEnd: 4 }), meta, caps, 'o');
    expect(endOnly).not.toContain('-ss');
    expect(after(endOnly, '-t')).toBe('4');
  });

  it('UT-ARG-06 adds -loop 1 only when supported, ends with -f avif <output>', () => {
    const once = buildArgs(job({ loop: 'once' }), meta, caps, 'out.part');
    expect(after(once, '-loop')).toBe('1');
    expect(buildArgs(job({ loop: 'once' }), meta, { loopOption: false }, 'o')).not.toContain('-loop');
    expect(buildArgs(job({ loop: 'infinite' }), meta, caps, 'o')).not.toContain('-loop');
    expect(once.slice(-3)).toEqual(['-f', 'avif', 'out.part']);
    expect(once.slice(0, 5)).toEqual(['-hide_banner', '-nostats', '-y', '-progress', 'pipe:1']);
    expect(once).toContain('-an');
    expect(after(once, '-pix_fmt')).toBe('yuv420p');
  });

  it('UT-ARG-07 keeps paths with spaces and unicode as single arguments', () => {
    const input = 'D:\\Мои видео\\demo clip (1).mp4';
    const output = 'D:\\Мои видео\\demo clip (1).avif.part';
    const a = buildArgs(job({}, { input }), meta, caps, output);
    expect(after(a, '-i')).toBe(input);
    expect(a[a.length - 1]).toBe(output);
  });
});

describe('filterGraph', () => {
  it('UT-ARG-05 builds fps and scale filters', () => {
    expect(filterGraph({ ...DEFAULT_OPTIONS, fps: 24, maxWidth: 1280 }, meta)).toBe(
      "fps=24,scale='min(1280,iw)':-2:flags=lanczos",
    );
    expect(filterGraph({ ...DEFAULT_OPTIONS, fps: null, maxWidth: 720 }, meta)).toBe(
      "scale='min(720,iw)':-2:flags=lanczos",
    );
    // No fps change and no downscale → only the even-dimension guard.
    expect(filterGraph({ ...DEFAULT_OPTIONS, fps: null, maxWidth: null }, meta)).toBe(
      'scale=trunc(iw/2)*2:trunc(ih/2)*2',
    );
  });

  it('skips filters that would not change the source', () => {
    expect(filterGraph({ ...DEFAULT_OPTIONS, fps: 30, maxWidth: 1920 }, meta)).toBe(
      'scale=trunc(iw/2)*2:trunc(ih/2)*2',
    );
    expect(filterGraph({ ...DEFAULT_OPTIONS, fps: 60, maxWidth: null }, { fps: 30, width: 640 })).toBe(
      'scale=trunc(iw/2)*2:trunc(ih/2)*2',
    );
  });
});

describe('outputWidth / rav1eTiles', () => {
  it('derives the encoded width and tile count', () => {
    expect(outputWidth({ maxWidth: 1280 }, 1920)).toBe(1280);
    expect(outputWidth({ maxWidth: 1280 }, 640)).toBe(640);
    expect(outputWidth({ maxWidth: null }, 1920)).toBe(1920);
    expect(outputWidth({ maxWidth: null }, 0)).toBe(1280);
    expect([rav1eTiles(1920), rav1eTiles(720), rav1eTiles(480)]).toEqual([8, 4, 2]);
  });
  it('passes the downscaled width to rav1e', () => {
    const a = buildArgs(job({ encoder: 'librav1e', maxWidth: 720 }), meta, caps, 'o');
    expect(after(a, '-tiles')).toBe('4');
  });
});

describe('effectiveDuration', () => {
  it('returns the trimmed length, never below 0.1 s', () => {
    expect(effectiveDuration({ trimStart: 1, trimEnd: 6 }, 12.5)).toBe(5);
    expect(effectiveDuration({ trimStart: 0, trimEnd: 99 }, 12.5)).toBe(12.5);
    expect(effectiveDuration({ trimStart: 5, trimEnd: 5 }, 12.5)).toBe(0.1);
  });
});
