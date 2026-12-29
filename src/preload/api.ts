import type {
  AppInfo,
  ConversionJob,
  ConversionProgress,
  ConversionResult,
  FfmpegStatus,
  LoadedVideo,
  ResolvedOutput,
  Result,
  Settings,
} from '../shared/types';

/** `window.vt` — the only bridge between renderer and main (IVtApi in the component diagram). */
export interface VtApi {
  ffmpeg: {
    status(): Promise<FfmpegStatus>;
    recheck(): Promise<FfmpegStatus>;
    pickPath(): Promise<FfmpegStatus | null>;
    setPath(path: string | null): Promise<FfmpegStatus>;
  };
  file: {
    pick(): Promise<string | null>;
    pathForFile(file: File): string;
    load(path: string): Promise<Result<LoadedVideo>>;
  };
  convert: {
    resolveOutput(job: ConversionJob): Promise<Result<ResolvedOutput>>;
    start(job: ConversionJob): Promise<Result<ConversionResult>>;
    cancel(): Promise<void>;
    onProgress(cb: (p: ConversionProgress) => void): () => void;
  };
  settings: {
    get(): Promise<Settings>;
    set(patch: Partial<Settings>): Promise<Settings>;
  };
  dialog: {
    pickOutputDir(): Promise<string | null>;
  };
  shell: {
    showInFolder(path: string): Promise<void>;
    open(path: string): Promise<void>;
  };
  win: {
    minimize(): Promise<void>;
    toggleMaximize(): Promise<void>;
    close(): Promise<void>;
  };
  app: {
    info(): Promise<AppInfo>;
  };
  clipboard: {
    write(text: string): Promise<void>;
  };
}
