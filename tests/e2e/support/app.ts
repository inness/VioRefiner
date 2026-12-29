import { _electron as electron, expect, type ElectronApplication, type Page } from '@playwright/test';
import { mkdtempSync, mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const ROOT = resolve(__dirname, '../../..');
export const FAKE_FFMPEG = join(ROOT, 'tests/fixtures/fake-ffmpeg/ffmpeg.js');

export type FakeMode = 'ok' | 'slow' | 'fail' | 'old' | 'no-av1';

export interface LaunchOptions {
  /** Fake FFmpeg behaviour. Ignored when ffmpegPath is set. */
  mode?: FakeMode;
  /** Override the FFmpeg path (e.g. a missing file); null = use the real system FFmpeg. */
  ffmpegPath?: string | null;
  /** Reuse a user-data folder (settings persistence tests). */
  userData?: string;
  /** Pre-seeded settings.json content. */
  settings?: Record<string, unknown>;
  colorScheme?: 'light' | 'dark';
}

export interface Launched {
  app: ElectronApplication;
  page: Page;
  dirs: { root: string; userData: string; videos: string; out: string; log: string };
  consoleErrors: string[];
  /** All argv lists the fake FFmpeg was called with. */
  ffmpegCalls(): string[][];
  /** The argv of the last conversion call (the one containing -progress). */
  lastConversionArgs(): string[] | undefined;
  close(): Promise<void>;
}

/** Creates a placeholder MP4 (content is irrelevant to the fake ffprobe). */
export function makeVideo(dir: string, name = 'sample.mp4', bytes = 512 * 1024): string {
  mkdirSync(dir, { recursive: true });
  const ftyp = Buffer.from([
    0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 2, 0, 0x69, 0x73, 0x6f, 0x6d, 0x6d,
    0x70, 0x34, 0x31,
  ]);
  const p = join(dir, name);
  writeFileSync(p, Buffer.concat([ftyp, Buffer.alloc(bytes - ftyp.length, 0)]));
  return p;
}

export async function launchApp(opts: LaunchOptions = {}): Promise<Launched> {
  const root = mkdtempSync(join(tmpdir(), 'viorefiner-e2e-'));
  const userData = opts.userData ?? join(root, 'user-data');
  const videos = join(root, 'videos');
  const out = join(root, 'out');
  const log = join(root, 'ffmpeg-calls.log');
  mkdirSync(userData, { recursive: true });
  mkdirSync(videos, { recursive: true });
  mkdirSync(out, { recursive: true });
  if (opts.settings) writeFileSync(join(userData, 'settings.json'), JSON.stringify(opts.settings));

  const env: Record<string, string> = {
    ...(process.env as Record<string, string>),
    VT_USER_DATA: userData,
    FAKE_FFMPEG_MODE: opts.mode ?? 'ok',
    FAKE_FFMPEG_LOG: log,
  };
  delete env.ELECTRON_RUN_AS_NODE;
  if (opts.ffmpegPath === null) delete env.VT_FFMPEG_PATH;
  else env.VT_FFMPEG_PATH = opts.ffmpegPath ?? FAKE_FFMPEG;

  const app = await electron.launch({ args: [ROOT], env, colorScheme: opts.colorScheme ?? 'dark' });
  const page = await app.firstWindow();
  const consoleErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => consoleErrors.push(String(e)));
  await expect(page.getByTestId('app')).toHaveAttribute('data-ready', 'true');

  const ffmpegCalls = () =>
    existsSync(log)
      ? readFileSync(log, 'utf8')
          .split('\n')
          .filter(Boolean)
          .map((l) => JSON.parse(l) as string[])
      : [];

  return {
    app,
    page,
    dirs: { root, userData, videos, out, log },
    consoleErrors,
    ffmpegCalls,
    lastConversionArgs: () =>
      ffmpegCalls()
        .filter((a) => a.includes('-progress'))
        .pop(),
    close: () => app.close(),
  };
}

/** Makes the next native open dialog(s) return the given path. */
export async function stubOpenDialog(app: ElectronApplication, filePath: string | null): Promise<void> {
  await app.evaluate(({ dialog }, p) => {
    const result = p ? { canceled: false, filePaths: [p] } : { canceled: true, filePaths: [] };
    dialog.showOpenDialog = (async () => result) as typeof dialog.showOpenDialog;
  }, filePath);
}

/** Imports a video through the hidden file input (same path as drag & drop). */
export async function importVideo(page: Page, path: string): Promise<void> {
  await page.getByTestId('file-input').setInputFiles(path);
  await expect(page.getByTestId('video-name')).toBeVisible();
}

export async function convert(page: Page): Promise<void> {
  await page.getByTestId('convert-button').click();
}
