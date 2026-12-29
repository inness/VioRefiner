import { test, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { importVideo, launchApp, makeVideo, stubOpenDialog, type Launched } from './support/app';

let l: Launched;
test.afterEach(async () => l?.close());

test('E2E-11 custom folder, filename pattern and overwrite confirmation', async () => {
  l = await launchApp();
  const { page, app } = l;
  await importVideo(page, makeVideo(l.dirs.videos));

  await page.getByTestId('settings-button').click();
  const dialog = page.getByTestId('settings-dialog');
  await expect(dialog).toBeVisible();
  await stubOpenDialog(app, l.dirs.out);
  await dialog.getByTestId('settings-output-custom').check();
  await expect(dialog.getByTestId('settings-output-dir')).toHaveText(l.dirs.out);
  await dialog.getByTestId('settings-pattern').fill('{name}.avif');
  await expect(dialog.getByTestId('settings-example')).toHaveText('sample.avif');
  await dialog.getByTestId('settings-pattern').fill('{name}-{preset}');
  await expect(dialog.getByTestId('settings-example')).toHaveText('sample-balanced.avif');
  await dialog.getByTestId('settings-done').click();
  await expect(dialog).toBeHidden();

  const first = join(l.dirs.out, 'sample-balanced.avif');
  await expect(page.getByTestId('output-path')).toHaveText(first);

  await page.getByTestId('convert-button').click();
  await expect(page.getByTestId('result-view')).toBeVisible();
  expect(existsSync(first)).toBe(true);

  // Second run: the file exists and existing file handling is "Ask".
  await page.getByTestId('back-to-settings').click();
  await page.getByTestId('convert-button').click();
  const confirm = page.getByTestId('confirm-dialog');
  await expect(confirm).toContainText('sample-balanced.avif');
  await confirm.getByTestId('confirm-keep-both').click();
  await expect(page.getByTestId('result-view')).toBeVisible();
  expect(existsSync(join(l.dirs.out, 'sample-balanced (1).avif'))).toBe(true);

  // Third run: Overwrite keeps the file count unchanged.
  await page.getByTestId('back-to-settings').click();
  await page.getByTestId('convert-button').click();
  await page.getByTestId('confirm-overwrite').click();
  await expect(page.getByTestId('result-view')).toBeVisible();
  expect(existsSync(join(l.dirs.out, 'sample-balanced (2).avif'))).toBe(false);

  // Cancel in the dialog does nothing.
  await page.getByTestId('back-to-settings').click();
  await page.getByTestId('convert-button').click();
  await page.getByTestId('confirm-cancel').click();
  await expect(page.getByTestId('app')).toHaveAttribute('data-phase', 'loaded');
});
