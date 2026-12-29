import { test, expect } from '@playwright/test';
import { importVideo, launchApp, makeVideo, type Launched } from './support/app';

let l: Launched;
test.afterEach(async () => l?.close());

test('E2E-06 presets set advanced values; editing switches to Custom', async () => {
  l = await launchApp();
  const { page } = l;
  await importVideo(page, makeVideo(l.dirs.videos));
  const crf = page.getByTestId('opt-crf');

  await expect(page.getByTestId('preset-balanced')).toHaveAttribute('aria-checked', 'true');
  await expect(crf).toHaveAttribute('aria-valuenow', '32');

  await page.getByTestId('preset-small').click();
  await expect(page.getByTestId('opt-fps')).toHaveValue('15');
  await expect(page.getByTestId('opt-width')).toHaveValue('720');
  await expect(crf).toHaveAttribute('aria-valuenow', '42');
  await expect(page.getByTestId('opt-speed')).toHaveAttribute('aria-valuenow', '7');

  await page.getByTestId('preset-high').click();
  await expect(page.getByTestId('opt-fps')).toHaveValue('null');
  await expect(page.getByTestId('opt-width')).toHaveValue('null');
  await expect(crf).toHaveAttribute('aria-valuenow', '24');

  await crf.focus();
  await page.keyboard.press('ArrowRight');
  await expect(crf).toHaveAttribute('aria-valuenow', '25');
  await expect(page.getByTestId('preset-hint')).toHaveAttribute('data-preset', 'custom');
  await expect(page.locator('[role="radio"][aria-checked="true"]')).toHaveCount(0);

  // 4:4:4 is unavailable with SVT-AV1 but available with libaom; rav1e is not in the fake build.
  await expect(page.locator('[data-testid="opt-pixfmt"] option[value="yuv444p"]')).toBeDisabled();
  await page.getByTestId('opt-encoder').selectOption('libaom-av1');
  await expect(page.locator('[data-testid="opt-pixfmt"] option[value="yuv444p"]')).toBeEnabled();
  await expect(page.locator('[data-testid="opt-encoder"] option[value="librav1e"]')).toBeDisabled();

  await page.getByTestId('convert-button').click();
  await expect(page.getByTestId('result-view')).toBeVisible();
  const args = l.lastConversionArgs()!;
  expect(args).toEqual(expect.arrayContaining(['-c:v', 'libaom-av1', '-crf', '25']));
});
