import { test, expect } from '@playwright/test';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { importVideo, launchApp, makeVideo, type Launched } from './support/app';

let l: Launched;
test.afterEach(async () => l?.close());

const partFiles = (dir: string) => readdirSync(dir).filter((f) => f.endsWith('.part'));

test('E2E-08 happy path: progress, result screen and output file', async () => {
  l = await launchApp();
  const { page } = l;
  await importVideo(page, makeVideo(l.dirs.videos));

  await page.getByTestId('convert-button').click();
  await expect(page.getByTestId('progress-view')).toBeVisible();
  await expect(page.getByTestId('cancel-button')).toBeVisible();

  await expect(page.getByTestId('result-view')).toBeVisible();
  await expect(page.getByTestId('result-input-size')).toHaveText('512 KB');
  await expect(page.getByTestId('result-output-size')).toHaveText('23.5 KB');
  await expect(page.getByTestId('result-saved')).toHaveText('−95%');

  const output = join(l.dirs.videos, 'sample.avif');
  expect(existsSync(output)).toBe(true);
  expect(partFiles(l.dirs.videos)).toEqual([]);

  const args = l.lastConversionArgs()!;
  expect(args).toEqual(expect.arrayContaining(['-c:v', 'libsvtav1', '-crf', '32', '-an', '-f', 'avif']));
  expect(args[args.length - 1]).toBe(`${output}.part`);

  await page.getByTestId('convert-another').click();
  await expect(page.getByTestId('drop-zone')).toBeVisible();
});

test('E2E-08b progress percentage increases while converting', async () => {
  l = await launchApp({ mode: 'slow' });
  const { page } = l;
  await importVideo(page, makeVideo(l.dirs.videos));
  await page.getByTestId('convert-button').click();
  const pct = page.getByTestId('progress-percent');
  await expect.poll(async () => parseInt((await pct.textContent()) ?? '0', 10)).toBeGreaterThan(10);
  const first = parseInt((await pct.textContent()) ?? '0', 10);
  await expect.poll(async () => parseInt((await pct.textContent()) ?? '0', 10)).toBeGreaterThan(first);
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', /\d+/);
  await page.getByTestId('cancel-button').click();
});

test('E2E-09 cancel (Esc) stops FFmpeg and leaves no files', async () => {
  l = await launchApp({ mode: 'slow' });
  const { page } = l;
  await importVideo(page, makeVideo(l.dirs.videos));
  await page.getByTestId('convert-button').click();
  await expect
    .poll(async () => parseInt((await page.getByTestId('progress-percent').textContent()) ?? '0', 10))
    .toBeGreaterThan(5);

  await page.keyboard.press('Escape');

  await expect(page.getByTestId('app')).toHaveAttribute('data-phase', 'loaded');
  await expect(page.getByTestId('toast').filter({ hasText: 'Conversion cancelled' })).toBeVisible();
  await expect.poll(() => existsSync(join(l.dirs.videos, 'sample.avif'))).toBe(false);
  expect(partFiles(l.dirs.videos)).toEqual([]);
});

test('E2E-10 FFmpeg failure shows error view with log', async () => {
  l = await launchApp({ mode: 'fail' });
  const { page } = l;
  await importVideo(page, makeVideo(l.dirs.videos));
  await page.getByTestId('convert-button').click();

  await expect(page.getByTestId('error-view')).toHaveAttribute('data-code', 'CONVERSION_FAILED');
  await expect(page.getByTestId('error-message')).toHaveText('FFmpeg could not convert this video.');
  await page.getByTestId('toggle-log').click();
  await expect(page.getByTestId('error-log')).toContainText('Conversion failed!');
  // Capture clipboard writes in main instead of touching the real system clipboard.
  await l.app.evaluate(({ clipboard }) => {
    const g = globalThis as unknown as { __copied: string };
    g.__copied = '';
    clipboard.writeText = async (text: string) => {
      g.__copied = text;
    };
  });
  await page.getByTestId('copy-log').click();
  await expect(page.getByTestId('toast').filter({ hasText: 'Log copied' })).toBeVisible();
  expect(await l.app.evaluate(() => (globalThis as unknown as { __copied: string }).__copied)).toContain(
    'Error while opening encoder',
  );

  expect(existsSync(join(l.dirs.videos, 'sample.avif'))).toBe(false);
  expect(partFiles(l.dirs.videos)).toEqual([]);

  await page.getByTestId('error-back').click();
  await expect(page.getByTestId('app')).toHaveAttribute('data-phase', 'loaded');
});

test('E2E-19 closing the window during a conversion removes the partial file', async () => {
  l = await launchApp({ mode: 'slow' });
  const { page, app } = l;
  await importVideo(page, makeVideo(l.dirs.videos));
  // The fake FFmpeg writes its output only at the end, so stand in for the partial file.
  writeFileSync(join(l.dirs.videos, 'sample.avif.part'), 'partial');
  await page.getByTestId('convert-button').click();
  await expect
    .poll(async () => parseInt((await page.getByTestId('progress-percent').textContent()) ?? '0', 10))
    .toBeGreaterThan(5);

  const closed = app.waitForEvent('close');
  await app.evaluate(({ BrowserWindow }) => {
    setTimeout(() => BrowserWindow.getAllWindows()[0]?.close(), 50);
  });
  await closed;
  expect(readdirSync(l.dirs.videos)).toEqual(['sample.mp4']);
});
