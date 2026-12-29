import { test, expect } from '@playwright/test';
import { launchApp, type Launched } from './support/app';

let l: Launched;
test.afterEach(async () => l?.close());

test('E2E-01 launches with title bar, drop zone and secure window settings', async () => {
  l = await launchApp();
  const { page, app } = l;

  await expect(page).toHaveTitle('VioRefiner');
  await expect(page.getByTestId('titlebar')).toContainText('VioRefiner');
  await expect(page.getByTestId('drop-zone')).toBeVisible();
  await expect(page.getByTestId('options-panel')).toBeVisible();
  await expect(page.getByTestId('ffmpeg-banner')).toHaveCount(0);
  await expect(page.getByTestId('convert-button')).toBeDisabled();

  const prefs = await app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0]!;
    // Undocumented but stable runtime API; not in the public typings.
    const wc = w.webContents as unknown as { getLastWebPreferences(): Record<string, unknown> | null };
    const p = wc.getLastWebPreferences();
    return {
      contextIsolation: p?.contextIsolation,
      nodeIntegration: p?.nodeIntegration,
      sandbox: p?.sandbox,
    };
  });
  expect(prefs).toEqual({ contextIsolation: true, nodeIntegration: false, sandbox: true });

  // Renderer has no Node access, only the typed bridge.
  type Win = { require?: unknown; vt: { convert: { start: unknown } } };
  expect(await page.evaluate(() => typeof (globalThis as unknown as Win).require)).toBe('undefined');
  expect(await page.evaluate(() => typeof (globalThis as unknown as Win).vt.convert.start)).toBe('function');

  expect(l.consoleErrors).toEqual([]);

  // The CSP from index.html is active: injected inline scripts do not run.
  const injected = await page.evaluate(`(() => {
    const s = document.createElement('script');
    s.textContent = 'window.__injected = true';
    document.head.append(s);
    return window.__injected === true;
  })()`);
  expect(injected).toBe(false);
});
