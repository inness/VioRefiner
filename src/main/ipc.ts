import { existsSync, statSync } from 'node:fs';
import { basename, dirname, extname } from 'node:path';
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  nativeTheme,
  shell,
  type IpcMainInvokeEvent,
} from 'electron';
import type {
  ConversionJob,
  FfmpegStatus,
  LoadedVideo,
  ResolvedOutput,
  Result,
  Settings,
  VideoMeta,
} from '@shared/types';
import { IPC, SUPPORTED_INPUT_EXTENSIONS } from '@shared/types';
import { fail, ok } from '@shared/errors';
import { isEncodeOptions, normalizeOptions } from '@shared/presets';
import { locateFfmpeg, siblingProbe } from './ffmpeg/locate';
import { evaluate, inspect } from './ffmpeg/inspect';
import { probe } from './ffmpeg/probe';
import { Converter } from './ffmpeg/convert';
import { ensureWritableDir, nextFreeName, resolveOutputPath } from './output';
import type { SettingsStore } from './settings';
import type { MediaProtocol } from './protocol';

const MISSING: FfmpegStatus = {
  state: 'missing',
  ffmpegPath: null,
  ffprobePath: null,
  source: null,
  capabilities: null,
  issue: 'FFMPEG_NOT_FOUND',
};

const isSupportedInput = (p: string) =>
  (SUPPORTED_INPUT_EXTENSIONS as readonly string[]).includes(extname(p).toLowerCase());

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function validateJob(v: unknown): ConversionJob | null {
  if (!v || typeof v !== 'object') return null;
  const j = v as Record<string, unknown>;
  if (typeof j.input !== 'string' || !isNum(j.trimStart) || !isNum(j.trimEnd) || !isEncodeOptions(j.options))
    return null;
  const preset = j.preset;
  if (preset !== 'small' && preset !== 'balanced' && preset !== 'high' && preset !== 'custom') return null;
  const overwrite = j.overwrite === 'overwrite' || j.overwrite === 'keep-both' ? j.overwrite : undefined;
  return {
    input: j.input,
    trimStart: j.trimStart,
    trimEnd: j.trimEnd,
    options: j.options,
    preset,
    overwrite,
  };
}

export class IpcRouter {
  private status: FfmpegStatus | null = null;
  private readonly converter = new Converter();
  private readonly videos = new Map<string, VideoMeta>();
  private readonly outputs = new Set<string>();

  constructor(
    private readonly settings: SettingsStore,
    private readonly media: MediaProtocol,
    private readonly getWindow: () => BrowserWindow | null,
  ) {}

  /** FR-01 … FR-04 */
  async refreshStatus(): Promise<FfmpegStatus> {
    const found = locateFfmpeg(this.settings.get().ffmpegPath);
    if (!found) return (this.status = { ...MISSING });
    const ffprobePath = siblingProbe(found.ffmpegPath);
    const caps = await inspect(found.ffmpegPath, ffprobePath !== null);
    if (!caps) {
      return (this.status = {
        state: 'unsupported',
        ffmpegPath: found.ffmpegPath,
        ffprobePath,
        source: found.source,
        capabilities: null,
        issue: 'FFMPEG_INVALID',
      });
    }
    const issue = evaluate(caps);
    return (this.status = {
      state: issue ? 'unsupported' : 'ok',
      ffmpegPath: found.ffmpegPath,
      ffprobePath,
      source: found.source,
      capabilities: caps,
      issue,
    });
  }

  private async currentStatus(): Promise<FfmpegStatus> {
    return this.status ?? this.refreshStatus();
  }

  private handle<A extends unknown[], R>(channel: string, fn: (...args: A) => R | Promise<R>) {
    ipcMain.handle(channel, (_e: IpcMainInvokeEvent, ...args: unknown[]) => fn(...(args as A)));
  }

  register(): void {
    this.handle(IPC.ffmpegStatus, () => this.currentStatus());
    this.handle(IPC.ffmpegRecheck, () => this.refreshStatus());
    this.handle(IPC.ffmpegPick, async () => {
      const win = this.getWindow();
      const opts: Electron.OpenDialogOptions = {
        title: 'Locate FFmpeg',
        properties: ['openFile'],
        filters: process.platform === 'win32' ? [{ name: 'FFmpeg', extensions: ['exe'] }] : [],
      };
      const r = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
      if (r.canceled || !r.filePaths[0]) return null;
      this.settings.set({ ffmpegPath: r.filePaths[0] });
      return this.refreshStatus();
    });
    this.handle(IPC.ffmpegSetPath, (p: unknown) => {
      this.settings.set({ ffmpegPath: typeof p === 'string' ? p : null });
      return this.refreshStatus();
    });

    this.handle(IPC.filePick, async () => {
      const win = this.getWindow();
      const opts: Electron.OpenDialogOptions = {
        title: 'Open video',
        properties: ['openFile'],
        filters: [{ name: 'MP4 video', extensions: ['mp4', 'm4v'] }],
      };
      const r = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
      return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
    });
    this.handle(IPC.fileLoad, (p: unknown) => this.loadFile(p));

    this.handle(IPC.resolveOutput, (j: unknown) => this.resolveOutput(j));
    this.handle(IPC.convertStart, (j: unknown) => this.startConversion(j));
    this.handle(IPC.convertCancel, () => this.converter.cancel());

    this.handle(IPC.settingsGet, () => this.settings.get());
    this.handle(IPC.settingsSet, (patch: unknown) => {
      const s = this.settings.set(patch);
      nativeTheme.themeSource = s.theme;
      return s;
    });
    this.handle(IPC.pickDir, async () => {
      const win = this.getWindow();
      const opts: Electron.OpenDialogOptions = {
        title: 'Choose output folder',
        properties: ['openDirectory', 'createDirectory'],
      };
      const r = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
      return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
    });

    this.handle(IPC.showInFolder, (p: unknown) => {
      if (typeof p === 'string' && this.outputs.has(p)) shell.showItemInFolder(p);
    });
    this.handle(IPC.openPath, async (p: unknown) => {
      if (typeof p === 'string' && this.outputs.has(p)) await shell.openPath(p);
    });

    this.handle(IPC.winMinimize, () => this.getWindow()?.minimize());
    this.handle(IPC.winToggleMaximize, () => {
      const w = this.getWindow();
      if (!w) return;
      if (w.isMaximized()) w.unmaximize();
      else w.maximize();
    });
    this.handle(IPC.winClose, () => this.getWindow()?.close());
    this.handle(IPC.appInfo, () => ({ version: app.getVersion(), platform: process.platform }));
    this.handle(IPC.clipboardWrite, async (text: unknown) => {
      if (typeof text === 'string') await clipboard.writeText(text.slice(0, 1_000_000));
    });
  }

  /** FR-06 … FR-09 */
  async loadFile(p: unknown): Promise<Result<LoadedVideo>> {
    if (typeof p !== 'string' || !p) return fail('INPUT_NOT_FOUND');
    if (!isSupportedInput(p)) return fail('INPUT_UNSUPPORTED');
    if (!existsSync(p) || !statSync(p).isFile()) return fail('INPUT_NOT_FOUND');
    const status = await this.currentStatus();
    if (!status.ffmpegPath) return fail('FFMPEG_NOT_FOUND');
    const meta = await probe(p, { ffmpegPath: status.ffmpegPath, ffprobePath: status.ffprobePath });
    if (!meta) return fail('PROBE_FAILED');
    this.videos.set(p, meta);
    return ok({ path: p, name: basename(p), meta, url: this.media.allow(p) });
  }

  private targetPath(job: ConversionJob, s: Settings): string {
    return resolveOutputPath(job.input, s, job.preset);
  }

  resolveOutput(j: unknown): Result<ResolvedOutput> {
    const job = validateJob(j);
    if (!job) return fail('INPUT_NOT_FOUND');
    const path = this.targetPath(job, this.settings.get());
    return ok({ path, exists: existsSync(path) });
  }

  /** FR-14 … FR-19 */
  async startConversion(j: unknown) {
    if (this.converter.isBusy()) return fail('BUSY');
    const job = validateJob(j);
    if (!job) return fail('INPUT_NOT_FOUND');
    const status = await this.currentStatus();
    if (status.state !== 'ok' || !status.ffmpegPath || !status.capabilities)
      return fail(status.issue ?? 'FFMPEG_NOT_FOUND');
    if (!existsSync(job.input)) return fail('INPUT_NOT_FOUND');

    let meta = this.videos.get(job.input);
    if (!meta) {
      const probed = await probe(job.input, {
        ffmpegPath: status.ffmpegPath,
        ffprobePath: status.ffprobePath,
      });
      if (!probed) return fail('PROBE_FAILED');
      meta = probed;
      this.videos.set(job.input, meta);
    }

    const settings = this.settings.get();
    let output = this.targetPath(job, settings);
    const handling = job.overwrite ?? (settings.overwrite === 'ask' ? 'keep-both' : settings.overwrite);
    if (handling === 'keep-both') output = nextFreeName(output, existsSync);

    const writable = ensureWritableDir(dirname(output));
    if (!writable.ok) return fail('OUTPUT_DIR_NOT_WRITABLE', writable.reason);

    const options = normalizeOptions(job.options, status.capabilities);
    this.settings.set({ lastOptions: options, lastPreset: job.preset });

    const result = await this.converter.start(
      { ...job, options },
      {
        ffmpegPath: status.ffmpegPath,
        caps: status.capabilities,
        meta,
        output,
        toUrl: (p) => this.media.allow(p),
      },
      (progress) => this.getWindow()?.webContents.send(IPC.convertProgress, progress),
    );
    if (result.ok) this.outputs.add(result.value.output);
    return result;
  }
}
