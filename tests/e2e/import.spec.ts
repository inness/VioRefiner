import { test, expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { importVideo, launchApp, makeVideo, stubOpenDialog, type Launched } from './support/app';

let l: Launched;
test.afterEach(async () => l?.close());

test('E2E-04 import via open dialog (Ctrl+O) shows player, metadata and trim range', async () => {
  l = await launchApp();
  const { page, app } = l;
  const video = makeVideo(l.dirs.videos, 'product demo.mp4');
  await stubOpenDialog(app, video);

  await page.keyboard.press('Control+o');

  await expect(page.getByTestId('video-name')).toHaveText('product demo.mp4');
  await expect(page.getByTestId('video-player')).toBeVisible();
  await expect(page.getByTestId('chip-resolution')).toHaveText('1920×1080');
  await expect(page.getByTestId('chip-fps')).toHaveText('30 fps');
  await expect(page.getByTestId('chip-duration')).toHaveText('00:12.5');
  await expect(page.getByTestId('chip-size')).toHaveText('512 KB');
  await expect(page.getByTestId('chip-codec')).toHaveText('H.264');
  await expect(page.getByTestId('trim-start-label')).toHaveText('00:00.0');
  await expect(page.getByTestId('trim-end-label')).toHaveText('00:12.5');
  await expect(page.getByTestId('output-path')).toHaveText(join(l.dirs.videos, 'product demo.avif'));
  await expect(page.getByTestId('convert-button')).toBeEnabled();
  await expect(page.getByTestId('toast').filter({ hasText: 'Video loaded' })).toBeVisible();
});

test('E2E-05 drop/file input accepts MP4 and rejects other files', async () => {
  l = await launchApp();
  const { page } = l;
  await importVideo(page, makeVideo(l.dirs.videos));
  await expect(page.getByTestId('video-name')).toHaveText('sample.mp4');

  const txt = join(l.dirs.videos, 'notes.txt');
  writeFileSync(txt, 'hello');
  await page.getByTestId('file-input').setInputFiles(txt);

  await expect(page.getByTestId('toast').filter({ hasText: 'Only MP4 videos are supported.' })).toBeVisible();
  await expect(page.getByTestId('video-name')).toHaveText('sample.mp4');
});
