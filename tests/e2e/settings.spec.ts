import { test, expect } from '@playwright/test';
import { launchApp, type Launched } from './support/app';

let l: Launched | undefined;
test.afterEach(async () => l?.close());

test('E2E-12 settings persist across restarts', async () => {
  l = await launchApp();
  let page = l.page;
  const userData = l.dirs.userData;

  await page.getByTestId('preset-small').click();
  await page.keyboard.press('Control+,');
  const dialog = page.getByTestId('settings-dialog');
  await dialog.getByTestId('settings-theme-light').click();
  await dialog.getByTestId('settings-pattern').fill('{name}-x');
  await dialog.getByTestId('settings-overwrite').selectOption('keep-both');
  await dialog.getByTestId('settings-done').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await l.close();

  l = await launchApp({ userData });
  page = l.page;
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByTestId('preset-small')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('settings-button').click();
  await expect(page.getByTestId('settings-pattern')).toHaveValue('{name}-x');
  await expect(page.getByTestId('settings-overwrite')).toHaveValue('keep-both');
  await expect(page.getByTestId('settings-theme-light')).toHaveAttribute('aria-checked', 'true');
});
