import { test, expect } from '@playwright/test';
import { launchApp, makeVideo, stubOpenDialog, type Launched } from './support/app';

let l: Launched;
test.afterEach(async () => l?.close());

test('E2E-14 keyboard shortcuts: Ctrl+O, Ctrl+, Ctrl+Enter, Esc', async () => {
  l = await launchApp({ mode: 'slow' });
  const { page, app } = l;

  await stubOpenDialog(app, makeVideo(l.dirs.videos));
  await page.keyboard.press('Control+o');
  await expect(page.getByTestId('video-name')).toHaveText('sample.mp4');

  await page.keyboard.press('Control+,');
  await expect(page.getByTestId('settings-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('settings-dialog')).toBeHidden();

  await page.keyboard.press('Control+Enter');
  await expect(page.getByTestId('progress-view')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('app')).toHaveAttribute('data-phase', 'loaded');
});
