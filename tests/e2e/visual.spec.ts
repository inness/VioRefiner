import { test, expect } from '@playwright/test';
import { importVideo, launchApp, makeVideo, type Launched } from './support/app';

// Baselines are per-platform (font rendering differs); maintained on Windows.
test.skip(process.platform !== 'win32', 'visual baselines are maintained on Windows only');

let l: Launched;
test.afterEach(async () => l?.close());

for (const scheme of ['dark', 'light'] as const) {
  test(`E2E-16 visual: empty and loaded (${scheme})`, async () => {
    l = await launchApp({ colorScheme: scheme });
    const { page } = l;
    await page.setViewportSize({ width: 1100, height: 720 });
    await page.waitForTimeout(500);
    await expect(page).toHaveScreenshot(`empty-${scheme}.png`);

    await importVideo(page, makeVideo(l.dirs.videos));
    await page.getByTestId('toast').first().waitFor({ state: 'detached', timeout: 8000 });
    await page.waitForTimeout(300);
    await expect(page).toHaveScreenshot(`loaded-${scheme}.png`, { mask: [page.getByTestId('output-path')] });
  });
}
