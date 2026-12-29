import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchApp, type Launched } from './support/app';

let l: Launched;
test.afterEach(async () => l?.close());

test('E2E-13 system theme is followed; title-bar toggle switches and persists', async () => {
  l = await launchApp({ colorScheme: 'dark' });
  const html = l.page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(html).toHaveAttribute('data-theme-mode', 'system');

  await l.page.getByTestId('theme-toggle').click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await l.page.getByTestId('theme-toggle').click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(html).toHaveAttribute('data-theme-mode', 'dark');
  const saved = JSON.parse(readFileSync(join(l.dirs.userData, 'settings.json'), 'utf8'));
  expect(saved.theme).toBe('dark');
});

test('E2E-13b light system scheme renders the light theme', async () => {
  l = await launchApp({ colorScheme: 'light' });
  await expect(l.page.locator('html')).toHaveAttribute('data-theme', 'light');
});
