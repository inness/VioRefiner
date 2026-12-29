import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { importVideo, launchApp, makeVideo, type Launched } from './support/app';

let l: Launched;
test.afterEach(async () => l?.close());

async function seriousViolations(page: Page) {
  await page.waitForTimeout(450); // let entry animations settle
  const results = await new AxeBuilder({ page })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

for (const scheme of ['dark', 'light'] as const) {
  test(`E2E-15 no serious accessibility violations (${scheme})`, async () => {
    l = await launchApp({ colorScheme: scheme, mode: 'slow' });
    const { page } = l;
    expect(await seriousViolations(page), 'empty').toEqual([]);

    await importVideo(page, makeVideo(l.dirs.videos));
    expect(await seriousViolations(page), 'loaded').toEqual([]);

    await page.getByTestId('settings-button').click();
    expect(await seriousViolations(page), 'settings').toEqual([]);
    await page.keyboard.press('Escape');

    await page.getByTestId('convert-button').click();
    await expect(page.getByTestId('progress-view')).toBeVisible();
    expect(await seriousViolations(page), 'converting').toEqual([]);
    await page.getByTestId('cancel-button').click();
  });
}

test('E2E-15b result and error views have no serious violations', async () => {
  l = await launchApp();
  await importVideo(l.page, makeVideo(l.dirs.videos));
  await l.page.getByTestId('convert-button').click();
  await expect(l.page.getByTestId('result-view')).toBeVisible();
  expect(await seriousViolations(l.page), 'done').toEqual([]);
  await l.close();

  l = await launchApp({ mode: 'fail', colorScheme: 'light' });
  await importVideo(l.page, makeVideo(l.dirs.videos));
  await l.page.getByTestId('convert-button').click();
  await expect(l.page.getByTestId('error-view')).toBeVisible();
  await l.page.getByTestId('toggle-log').click();
  expect(await seriousViolations(l.page), 'error').toEqual([]);
});
