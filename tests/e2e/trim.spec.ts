import { test, expect } from '@playwright/test';
import { importVideo, launchApp, makeVideo, type Launched } from './support/app';

let l: Launched;
test.afterEach(async () => l?.close());

test('E2E-07 trim handles update labels and are passed to FFmpeg', async () => {
  l = await launchApp();
  const { page } = l;
  await importVideo(page, makeVideo(l.dirs.videos));

  await page.getByTestId('trim-start-handle').focus();
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('trim-start-label')).toHaveText('00:01.0');

  await page.getByTestId('trim-end-handle').focus();
  for (let i = 0; i < 50; i++) await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('trim-end-label')).toHaveText('00:07.5');
  await expect(page.getByTestId('trim-length')).toHaveText('6.5 s');

  await page.getByTestId('convert-button').click();
  await expect(page.getByTestId('result-view')).toBeVisible();
  const args = l.lastConversionArgs()!;
  const after = (f: string) => args[args.indexOf(f) + 1];
  expect(after('-ss')).toBe('1');
  expect(after('-t')).toBe('6.5');
  expect(args.indexOf('-ss')).toBeLessThan(args.indexOf('-i'));
});
