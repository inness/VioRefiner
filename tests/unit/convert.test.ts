import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Converter, type ConvertContext } from '../../src/main/ffmpeg/convert';
import { DEFAULT_OPTIONS } from '../../src/shared/presets';
import type { ConversionJob, ConversionProgress } from '../../src/shared/types';

vi.mock('node:fs', async (original) => {
  const actual = await original<typeof import('node:fs')>();
  return { ...actual, renameSync: vi.fn(actual.renameSync) };
});

const FAKE = resolve(__dirname, '../fixtures/fake-ffmpeg/ffmpeg.js');

let dir: string;
let output: string;
let job: ConversionJob;
let ctx: ConvertContext;

beforeEach(() => {
  dir = fs.mkdtempSync(join(tmpdir(), 'vt-convert-'));
  output = join(dir, 'clip.avif');
  job = {
    input: join(dir, 'clip.mp4'),
    trimStart: 0,
    trimEnd: 12.5,
    options: DEFAULT_OPTIONS,
    preset: 'balanced',
  };
  ctx = {
    ffmpegPath: FAKE,
    caps: {
      version: '7.1',
      major: 7,
      minor: 1,
      encoders: ['libsvtav1'],
      avifMuxer: true,
      loopOption: true,
      hasProbe: true,
    },
    meta: { width: 1920, height: 1080, fps: 30, duration: 12.5, codec: 'h264', size: 500_000 },
    output,
    toUrl: (p) => `url:${p}`,
  };
});

afterEach(() => {
  delete process.env.FAKE_FFMPEG_MODE;
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('Converter', () => {
  it('UT-CNV-01 replaces an existing file and reports progress up to 100 %', async () => {
    fs.writeFileSync(output, 'old');
    const progress: ConversionProgress[] = [];
    const r = await new Converter().start(job, ctx, (p) => progress.push(p));
    expect(r).toMatchObject({ ok: true, value: { output, url: `url:${output}`, inputSize: 500_000 } });
    expect(fs.statSync(output).size).toBeGreaterThan(1000);
    expect(fs.readdirSync(dir)).toEqual(['clip.avif']);
    expect(progress.at(-1)?.percent).toBe(100);
  });

  it('UT-CNV-02 keeps the existing file when the new one cannot be moved into place', async () => {
    fs.writeFileSync(output, 'old');
    vi.mocked(fs.renameSync).mockImplementationOnce(() => {
      throw new Error('EPERM: locked');
    });
    const r = await new Converter().start(job, ctx, () => undefined);
    expect(r).toMatchObject({ ok: false, error: { code: 'CONVERSION_FAILED' } });
    expect(fs.readFileSync(output, 'utf8')).toBe('old');
    expect(fs.readdirSync(dir)).toEqual(['clip.avif']);
  });

  it('UT-CNV-03 stop() cancels, waits and removes the partial file', async () => {
    process.env.FAKE_FFMPEG_MODE = 'slow';
    fs.writeFileSync(`${output}.part`, 'partial');
    const converter = new Converter();
    const run = converter.start(job, ctx, () => undefined);
    expect(converter.isBusy()).toBe(true);
    expect(await converter.start(job, ctx, () => undefined)).toMatchObject({ error: { code: 'BUSY' } });
    await converter.stop();
    expect(converter.isBusy()).toBe(false);
    expect(fs.readdirSync(dir)).toEqual([]);
    expect(await run).toMatchObject({ ok: false, error: { code: 'CONVERSION_CANCELLED' } });
  });

  it('UT-CNV-04 returns the FFmpeg log on failure', async () => {
    process.env.FAKE_FFMPEG_MODE = 'fail';
    const r = await new Converter().start(job, ctx, () => undefined);
    expect(!r.ok && r.error.log).toContain('Conversion failed!');
    expect(fs.readdirSync(dir)).toEqual([]);
  });

  it('stop() does nothing when idle', async () => {
    await expect(new Converter().stop()).resolves.toBeUndefined();
  });
});
