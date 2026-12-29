import { test, expect } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, openSync, readSync, closeSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { importVideo, launchApp, type Launched } from './support/app';

const hasFfmpeg = spawnSync('ffmpeg', ['-hide_banner', '-version'], { encoding: 'utf8' }).status === 0;

let l: Launched;
test.afterEach(async () => l?.close());

test('INT-01 real FFmpeg produces a valid animated AVIF @real', async () => {
  test.skip(!hasFfmpeg, 'FFmpeg is not on PATH');
  test.setTimeout(180_000);

  const dir = mkdtempSync(join(tmpdir(), 'viorefiner-real-'));
  const input = join(dir, 'testsrc.mp4');
  const gen = spawnSync('ffmpeg', [
    '-hide_banner',
    '-y',
    '-f',
    'lavfi',
    '-i',
    'testsrc=duration=2:size=320x240:rate=24',
    '-pix_fmt',
    'yuv420p',
    '-c:v',
    'libx264',
    input,
  ]);
  expect(gen.status, String(gen.stderr)).toBe(0);

  l = await launchApp({ ffmpegPath: null });
  const { page } = l;
  await expect(page.getByTestId('ffmpeg-banner')).toHaveCount(0);
  await importVideo(page, input);
  await page.getByTestId('preset-small').click();
  await page.getByTestId('convert-button').click();
  await expect(page.getByTestId('result-view')).toBeVisible({ timeout: 150_000 });

  const output = join(dir, 'testsrc.avif');
  expect(statSync(output).size).toBeGreaterThan(0);
  const fd = openSync(output, 'r');
  const head = Buffer.alloc(12);
  readSync(fd, head, 0, 12, 0);
  closeSync(fd);
  expect(head.subarray(4, 8).toString('ascii')).toBe('ftyp');
  expect(head.subarray(8, 12).toString('ascii')).toBe('avis');

  // Animated AVIF = still cover image + an AV1 image sequence. The sequence must hold all frames:
  // 2 s source at 24 fps, Small preset → 15 fps → ~30 frames.
  const probe = spawnSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-count_frames',
      '-show_entries',
      'stream=codec_name,nb_read_frames,avg_frame_rate',
      '-of',
      'json',
      output,
    ],
    { encoding: 'utf8' },
  );
  const streams = (JSON.parse(probe.stdout).streams ?? []) as {
    codec_name: string;
    nb_read_frames: string;
    avg_frame_rate: string;
  }[];
  const sequence = streams.find((s) => Number(s.nb_read_frames) > 1);
  expect(sequence, probe.stdout).toBeDefined();
  expect(sequence!.codec_name).toBe('av1');
  expect(sequence!.avg_frame_rate).toBe('15/1');
  expect(Number(sequence!.nb_read_frames)).toBeGreaterThanOrEqual(28);

  // The in-app preview actually decodes the image.
  const preview = page.getByTestId('result-preview');
  await expect(preview).toBeVisible();
  await expect
    .poll(() => preview.evaluate((img) => (img as unknown as { naturalWidth: number }).naturalWidth))
    .toBeGreaterThan(0);
});
