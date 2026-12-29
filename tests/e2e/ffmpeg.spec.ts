import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FAKE_FFMPEG, importVideo, launchApp, makeVideo, stubOpenDialog, type Launched } from './support/app';

let l: Launched;
test.afterEach(async () => l?.close());

test('E2E-02 missing FFmpeg shows onboarding; locating it fixes the state', async () => {
  l = await launchApp({ ffmpegPath: join(__dirname, 'no-such-dir', 'ffmpeg.exe') });
  const { page, app } = l;

  await expect(page.getByTestId('ffmpeg-banner')).toHaveAttribute('data-issue', 'FFMPEG_NOT_FOUND');
  await expect(page.getByTestId('ffmpeg-missing')).toBeVisible();
  await expect(page.getByTestId('convert-button')).toBeDisabled();

  await stubOpenDialog(app, FAKE_FFMPEG);
  await page.getByTestId('locate-ffmpeg').click();

  await expect(page.getByTestId('ffmpeg-banner')).toHaveCount(0);
  await expect(page.getByTestId('drop-zone')).toBeVisible();
  await expect(page.getByTestId('toast').filter({ hasText: 'FFmpeg is ready' })).toBeVisible();
  const saved = JSON.parse(readFileSync(join(l.dirs.userData, 'settings.json'), 'utf8'));
  expect(saved.ffmpegPath).toBe(FAKE_FFMPEG);
});

const UNSUPPORTED = [
  { mode: 'old', issue: 'FFMPEG_TOO_OLD', text: 'Version 5.1 or newer' },
  { mode: 'no-av1', issue: 'NO_AV1_ENCODER', text: 'no AV1 encoder' },
] as const;

for (const { mode, issue, text } of UNSUPPORTED) {
  test(`E2E-03 unsupported build (${mode}) shows ${issue} and disables Convert`, async () => {
    l = await launchApp({ mode });
    const { page } = l;
    await expect(page.getByTestId('ffmpeg-banner')).toHaveAttribute('data-issue', issue);
    await expect(page.getByTestId('ffmpeg-banner-text')).toContainText(text);
    await importVideo(page, makeVideo(l.dirs.videos));
    await expect(page.getByTestId('convert-button')).toBeDisabled();
    await page.getByRole('button', { name: 'Open settings' }).click();
    await expect(page.getByTestId('settings-ffmpeg-status')).toContainText(issue);
  });
}
