import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { inspect } from '../../src/main/ffmpeg/inspect';
import { probe } from '../../src/main/ffmpeg/probe';
import { disallowScriptTools, runTool } from '../../src/main/ffmpeg/runner';

const FAKE = resolve(__dirname, '../fixtures/fake-ffmpeg/ffmpeg.js');
const FAKE_PROBE = resolve(__dirname, '../fixtures/fake-ffmpeg/ffprobe.js');

afterEach(() => {
  delete process.env.FAKE_FFMPEG_MODE;
});

describe('inspect() against the fake FFmpeg', () => {
  it('reports capabilities of a modern build', async () => {
    expect(await inspect(FAKE, true)).toEqual({
      version: '7.1',
      major: 7,
      minor: 1,
      encoders: ['libsvtav1', 'libaom-av1'],
      avifMuxer: true,
      loopOption: true,
      hasProbe: true,
    });
  });

  it('reports an old build', async () => {
    process.env.FAKE_FFMPEG_MODE = 'old';
    expect(await inspect(FAKE, false)).toMatchObject({ major: 4, avifMuxer: false, loopOption: false });
  });

  it('returns null for something that is not FFmpeg', async () => {
    expect(await inspect(join(tmpdir(), 'definitely-missing-ffmpeg.exe'), false)).toBeNull();
  });
});

describe('probe()', () => {
  const video = () => {
    const p = join(mkdtempSync(join(tmpdir(), 'vt-probe-')), 'clip.mp4');
    writeFileSync(p, Buffer.alloc(4096));
    return p;
  };

  it('uses ffprobe JSON when available', async () => {
    expect(await probe(video(), { ffmpegPath: FAKE, ffprobePath: FAKE_PROBE })).toEqual({
      width: 1920,
      height: 1080,
      fps: 30,
      duration: 12.5,
      codec: 'h264',
      size: 4096,
    });
  });

  it('falls back to parsing ffmpeg -i output', async () => {
    expect(await probe(video(), { ffmpegPath: FAKE, ffprobePath: null })).toMatchObject({
      width: 1920,
      height: 1080,
      fps: 30,
      duration: 12.5,
      size: 4096,
    });
  });

  it('returns null for a missing file', async () => {
    expect(await probe(join(tmpdir(), 'nope.mp4'), { ffmpegPath: FAKE, ffprobePath: FAKE_PROBE })).toBeNull();
  });
});

describe('runTool()', () => {
  it('never rejects when the binary cannot be spawned', async () => {
    const r = await runTool(join(tmpdir(), 'missing-binary.exe'), ['-version']);
    expect(r.code).toBeNull();
  });

  // Keep last: the switch cannot be turned back on.
  it('UT-RUN-01 refuses scripts once disallowed (packaged builds)', async () => {
    expect((await runTool(FAKE, ['-version'])).code).toBe(0);
    disallowScriptTools();
    expect((await runTool(FAKE, ['-version'])).code).toBeNull();
    expect(await inspect(FAKE, true)).toBeNull();
  });
});
