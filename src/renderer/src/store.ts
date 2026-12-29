import { create } from 'zustand';
import type {
  AppError,
  AppInfo,
  ConversionJob,
  ConversionProgress,
  ConversionResult,
  EncodeOptions,
  FfmpegStatus,
  LoadedVideo,
  PresetId,
  Settings,
} from '@shared/types';
import { SUPPORTED_INPUT_EXTENSIONS } from '@shared/types';
import { DEFAULT_OPTIONS, applyPreset, detectPreset, normalizeOptions } from '@shared/presets';
import { ERROR_MESSAGES } from '@shared/errors';
import { t } from './i18n/en';

/** Renderer state machine — docs/SRS.md §6.6, docs/uml/08-state-machine.drawio */
export type Phase = 'empty' | 'loading' | 'loaded' | 'converting' | 'done' | 'error';

export interface Toast {
  id: number;
  kind: 'info' | 'success' | 'error';
  text: string;
}

type OverwriteChoice = 'overwrite' | 'keep-both' | undefined;

interface State {
  phase: Phase;
  status: FfmpegStatus | null;
  settings: Settings | null;
  appInfo: AppInfo | null;
  video: LoadedVideo | null;
  duration: number;
  trim: { start: number; end: number };
  options: EncodeOptions;
  preset: PresetId;
  outputPath: string | null;
  progress: ConversionProgress | null;
  result: ConversionResult | null;
  error: AppError | null;
  toasts: Toast[];
  settingsOpen: boolean;
  confirmPath: string | null;
  lastChoice: OverwriteChoice;
}

interface Actions {
  init(): Promise<void>;
  recheck(): Promise<void>;
  locateFfmpeg(): Promise<void>;
  setFfmpegPath(path: string | null): Promise<void>;
  pickFile(): Promise<void>;
  importPath(path: string): Promise<void>;
  setDuration(d: number): void;
  setTrim(start: number, end: number): void;
  setPreset(p: Exclude<PresetId, 'custom'>): void;
  setOption<K extends keyof EncodeOptions>(key: K, value: EncodeOptions[K]): void;
  refreshOutput(): Promise<void>;
  requestConvert(): Promise<void>;
  confirm(choice: 'overwrite' | 'keep-both' | null): Promise<void>;
  startConversion(choice: OverwriteChoice): Promise<void>;
  cancel(): Promise<void>;
  backToLoaded(): void;
  reset(): void;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  setSettingsOpen(open: boolean): void;
  toast(text: string, kind?: Toast['kind']): void;
  dismissToast(id: number): void;
}

let toastId = 0;

export const isSupportedFile = (path: string) =>
  (SUPPORTED_INPUT_EXTENSIONS as readonly string[]).some((ext) => path.toLowerCase().endsWith(ext));

export const useApp = create<State & Actions>((set, get) => ({
  phase: 'empty',
  status: null,
  settings: null,
  appInfo: null,
  video: null,
  duration: 0,
  trim: { start: 0, end: 0 },
  options: DEFAULT_OPTIONS,
  preset: 'balanced',
  outputPath: null,
  progress: null,
  result: null,
  error: null,
  toasts: [],
  settingsOpen: false,
  confirmPath: null,
  lastChoice: undefined,

  async init() {
    const [settings, status, appInfo] = await Promise.all([
      window.vt.settings.get(),
      window.vt.ffmpeg.status(),
      window.vt.app.info(),
    ]);
    const options = normalizeOptions(settings.lastOptions ?? DEFAULT_OPTIONS, status.capabilities);
    set({
      settings,
      status,
      appInfo,
      options,
      preset: settings.lastOptions ? detectPreset(options) : settings.lastPreset,
    });
    window.vt.convert.onProgress((progress) => {
      if (get().phase === 'converting') set({ progress });
    });
  },

  async recheck() {
    const status = await window.vt.ffmpeg.recheck();
    set({ status, options: normalizeOptions(get().options, status.capabilities) });
    if (status.state === 'ok') get().toast(t.ffmpeg.found, 'success');
  },

  async locateFfmpeg() {
    const status = await window.vt.ffmpeg.pickPath();
    if (!status) return;
    const settings = await window.vt.settings.get();
    set({ status, settings, options: normalizeOptions(get().options, status.capabilities) });
    if (status.state === 'ok') get().toast(t.ffmpeg.found, 'success');
  },

  async setFfmpegPath(path) {
    const status = await window.vt.ffmpeg.setPath(path);
    const settings = await window.vt.settings.get();
    set({ status, settings, options: normalizeOptions(get().options, status.capabilities) });
  },

  async pickFile() {
    if (get().phase === 'converting') return;
    const path = await window.vt.file.pick();
    if (path) await get().importPath(path);
  },

  async importPath(path) {
    if (get().phase === 'converting') return;
    if (!isSupportedFile(path)) {
      get().toast(ERROR_MESSAGES.INPUT_UNSUPPORTED, 'error');
      return;
    }
    const previous = get().phase;
    set({ phase: 'loading' });
    const r = await window.vt.file.load(path);
    if (!r.ok) {
      set({ phase: previous === 'loading' ? 'empty' : previous });
      get().toast(r.error.message, 'error');
      return;
    }
    const video = r.value;
    const d = video.meta.duration;
    set({
      video,
      duration: d,
      trim: { start: 0, end: d },
      phase: 'loaded',
      result: null,
      error: null,
      progress: null,
    });
    get().toast(t.loaded.loadedToast(video.name), 'success');
    void get().refreshOutput();
  },

  setDuration(d) {
    if (!(d > 0) || get().duration > 0) return;
    set({ duration: d, trim: { start: 0, end: d } });
  },

  setTrim(start, end) {
    const d = get().duration;
    const s = Math.max(0, Math.min(start, d));
    const e = Math.max(s + 0.1, Math.min(end, d));
    set({ trim: { start: Math.round(s * 10) / 10, end: Math.round(Math.min(e, d) * 10) / 10 } });
  },

  setPreset(p) {
    const options = applyPreset(get().options, p);
    set({ options, preset: p });
    void window.vt.settings.set({ lastPreset: p, lastOptions: options });
    void get().refreshOutput();
  },

  setOption(key, value) {
    const options = normalizeOptions({ ...get().options, [key]: value }, get().status?.capabilities ?? null);
    const preset = detectPreset(options);
    set({ options, preset });
    void window.vt.settings.set({ lastPreset: preset, lastOptions: options });
    void get().refreshOutput();
  },

  async refreshOutput() {
    const job = buildJob(get());
    if (!job) return set({ outputPath: null });
    const r = await window.vt.convert.resolveOutput(job);
    set({ outputPath: r.ok ? r.value.path : null });
  },

  async requestConvert() {
    const s = get();
    if (!canConvert(s)) return;
    const job = buildJob(s);
    if (!job) return;
    const r = await window.vt.convert.resolveOutput(job);
    if (!r.ok) return get().toast(r.error.message, 'error');
    const handling = s.settings?.overwrite ?? 'ask';
    if (r.value.exists && handling === 'ask') {
      set({ confirmPath: r.value.path });
      return;
    }
    await get().startConversion(handling === 'ask' ? undefined : handling);
  },

  async confirm(choice) {
    set({ confirmPath: null });
    if (choice) await get().startConversion(choice);
  },

  async startConversion(choice) {
    const job = buildJob(get());
    if (!job || get().phase === 'converting') return;
    set({ phase: 'converting', progress: null, error: null, result: null, lastChoice: choice });
    const r = await window.vt.convert.start({ ...job, overwrite: choice });
    if (r.ok) {
      set({ phase: 'done', result: r.value });
    } else if (r.error.code === 'CONVERSION_CANCELLED') {
      set({ phase: 'loaded', progress: null });
      get().toast(t.toasts.cancelled, 'info');
    } else {
      set({ phase: 'error', error: r.error });
    }
    void get().refreshOutput();
  },

  async cancel() {
    if (get().phase === 'converting') await window.vt.convert.cancel();
  },

  backToLoaded() {
    set({ phase: get().video ? 'loaded' : 'empty', error: null, result: null, progress: null });
    void get().refreshOutput();
  },

  reset() {
    set({
      phase: 'empty',
      video: null,
      duration: 0,
      trim: { start: 0, end: 0 },
      result: null,
      error: null,
      progress: null,
      outputPath: null,
    });
  },

  async updateSettings(patch) {
    const settings = await window.vt.settings.set(patch);
    set({ settings });
    void get().refreshOutput();
  },

  setSettingsOpen(open) {
    set({ settingsOpen: open });
  },

  toast(text, kind = 'info') {
    const id = ++toastId;
    set({ toasts: [...get().toasts.slice(-2), { id, kind, text }] });
    setTimeout(() => get().dismissToast(id), 4000);
  },

  dismissToast(id) {
    set({ toasts: get().toasts.filter((x) => x.id !== id) });
  },
}));

export function buildJob(s: Pick<State, 'video' | 'trim' | 'options' | 'preset'>): ConversionJob | null {
  if (!s.video) return null;
  return {
    input: s.video.path,
    trimStart: s.trim.start,
    trimEnd: s.trim.end,
    options: s.options,
    preset: s.preset,
  };
}

export function canConvert(s: Pick<State, 'phase' | 'status' | 'video'>): boolean {
  return (
    s.status?.state === 'ok' &&
    !!s.video &&
    (s.phase === 'loaded' || s.phase === 'error' || s.phase === 'done')
  );
}
