import { test, expect } from '@playwright/test';
import { existsSync, mkdtempSync, readdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, parse } from 'node:path';
import { importVideo, launchApp, makeVideo, type Launched } from './support/app';

let l: Launched | undefined;
test.afterEach(async () => {
  await l?.close();
  l = undefined;
});

/** First drive root this user can actually create files in (C:\ usually needs admin rights). */
function writableDriveRoot(): string | null {
  if (process.platform !== 'win32') return null;
  const candidates = [parse(tmpdir()).root, ...'DEFGH'.split('').map((d) => `${d}:\\`)];
  for (const root of candidates) {
    const probe = join(root, `.vr-e2e-probe-${process.pid}`);
    try {
      writeFileSync(probe, '');
      unlinkSync(probe);
      return root;
    } catch {
      /* not writable or not present */
    }
  }
  return null;
}

test('E2E-17 converting into a drive root (e.g. D:\\) works', async () => {
  const root = writableDriveRoot();
  test.skip(!root, 'no drive root writable by this user');
  const name = `vr-e2e-${process.pid}-${Date.now()}`;
  const output = join(root!, `${name}.avif`);
  try {
    l = await launchApp({ settings: { outputDir: root, filenamePattern: name } });
    const { page } = l;
    await importVideo(page, makeVideo(l.dirs.videos));
    await expect(page.getByTestId('output-path')).toHaveText(output);

    await page.getByTestId('convert-button').click();

    await expect(page.getByTestId('result-view')).toBeVisible();
    expect(existsSync(output)).toBe(true);
    expect(readdirSync(root!).filter((f) => f.startsWith('.viorefiner-write-test'))).toEqual([]);
  } finally {
    rmSync(output, { force: true });
  }
});

test('E2E-18 an unwritable output folder explains the problem and offers Settings', async () => {
  // A file where a folder is expected can never be written into, on any OS.
  const base = mkdtempSync(join(tmpdir(), 'vr-e2e-blocked-'));
  const blocked = join(base, 'not-a-folder');
  writeFileSync(blocked, 'x');

  l = await launchApp({ settings: { outputDir: blocked } });
  const { page } = l;
  await importVideo(page, makeVideo(l.dirs.videos));
  await page.getByTestId('convert-button').click();

  const view = page.getByTestId('error-view');
  await expect(view).toHaveAttribute('data-code', 'OUTPUT_DIR_NOT_WRITABLE');
  await expect(page.getByTestId('error-message')).toHaveText('Cannot write to the output folder.');
  await expect(page.getByTestId('error-explanation')).toContainText(
    'Choose another output folder in Settings',
  );
  await page.getByTestId('toggle-log').click();
  await expect(page.getByTestId('error-log')).toContainText(blocked);

  await page.getByTestId('error-open-settings').click();
  await expect(page.getByTestId('settings-dialog')).toBeVisible();
  await page.getByTestId('settings-output-same').check();
  await page.getByTestId('settings-done').click();

  await page.getByTestId('try-again').click();
  await expect(page.getByTestId('result-view')).toBeVisible();
  expect(existsSync(join(l.dirs.videos, 'sample.avif'))).toBe(true);
});
