/** Shared domain model — see docs/SRS.md §6.1 and docs/uml/03-class-domain.drawio */

export type Encoder = 'libsvtav1' | 'libaom-av1' | 'librav1e';
export type PresetId = 'small' | 'balanced' | 'high' | 'custom';
export type ThemeMode = 'system' | 'light' | 'dark';
export type ExistingFileHandling = 'ask' | 'overwrite' | 'keep-both';
export type LoopMode = 'infinite' | 'once';
export type PixelFormat = 'yuv420p' | 'yuv444p';
export type LocateSource = 'settings' | 'env' | 'path' | 'common';

export const ENCODERS: readonly Encoder[] = ['libsvtav1', 'libaom-av1', 'librav1e'];

export const ERROR_CODES = [
  'FFMPEG_NOT_FOUND',
  'FFMPEG_TOO_OLD',
  'NO_AVIF_MUXER',
  'NO_AV1_ENCODER',
  'FFMPEG_INVALID',
  'INPUT_NOT_FOUND',
  'INPUT_UNSUPPORTED',
  'PROBE_FAILED',
  'OUTPUT_DIR_NOT_WRITABLE',
  'BUSY',
  'CONVERSION_FAILED',
  'CONVERSION_CANCELLED',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export interface EncodeOptions {
  encoder: Encoder;
  /** Unified quality, 0 (best) … 63 (smallest). */
  crf: number;
  /** Unified speed, 0 (slowest/smallest) … 10 (fastest). */
  speed: number;
  /** Output frame rate; null keeps the source rate. */
  fps: number | null;
  /** Maximum output width; null keeps the source width. */
  maxWidth: number | null;
  loop: LoopMode;
  pixelFormat: PixelFormat;
}

export interface Capabilities {
  version: string;
  major: number;
  minor: number;
  encoders: Encoder[];
  avifMuxer: boolean;
  loopOption: boolean;
  hasProbe: boolean;
}

export interface FfmpegStatus {
  state: 'ok' | 'missing' | 'unsupported';
  ffmpegPath: string | null;
  ffprobePath: string | null;
  source: LocateSource | null;
  capabilities: Capabilities | null;
  issue: ErrorCode | null;
}

export interface VideoMeta {
  width: number;
  height: number;
  fps: number;
  /** Seconds. */
  duration: number;
  codec: string;
  /** Bytes. */
  size: number;
}

export interface LoadedVideo {
  path: string;
  name: string;
  meta: VideoMeta;
  /** vt-media:// URL usable by <video>. */
  url: string;
}

export interface ConversionJob {
  input: string;
  trimStart: number;
  trimEnd: number;
  options: EncodeOptions;
  preset: PresetId;
  overwrite?: 'overwrite' | 'keep-both';
}

export interface ConversionProgress {
  percent: number;
  outTimeSec: number;
  fps: number;
  speed: number;
  elapsedSec: number;
  etaSec: number | null;
}

export interface ConversionResult {
  output: string;
  url: string;
  inputSize: number;
  outputSize: number;
  elapsedSec: number;
}

export interface Settings {
  ffmpegPath: string | null;
  /** null = same folder as the source video. */
  outputDir: string | null;
  filenamePattern: string;
  overwrite: ExistingFileHandling;
  theme: ThemeMode;
  lastPreset: PresetId;
  lastOptions: EncodeOptions | null;
}

export interface AppError {
  code: ErrorCode;
  message: string;
  log?: string;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: AppError };

export interface ResolvedOutput {
  path: string;
  exists: boolean;
}

export interface AppInfo {
  version: string;
  platform: string;
}

/** IPC channel names — single source of truth for main and preload. */
export const IPC = {
  ffmpegStatus: 'ffmpeg:status',
  ffmpegRecheck: 'ffmpeg:recheck',
  ffmpegPick: 'ffmpeg:pick',
  ffmpegSetPath: 'ffmpeg:set-path',
  filePick: 'file:pick',
  fileLoad: 'file:load',
  resolveOutput: 'convert:resolve-output',
  convertStart: 'convert:start',
  convertCancel: 'convert:cancel',
  convertProgress: 'convert:progress',
  settingsGet: 'settings:get',
  settingsSet: 'settings:set',
  pickDir: 'dialog:pick-dir',
  showInFolder: 'shell:show',
  openPath: 'shell:open',
  winMinimize: 'win:minimize',
  winToggleMaximize: 'win:toggle-maximize',
  winClose: 'win:close',
  appInfo: 'app:info',
  clipboardWrite: 'clipboard:write',
} as const;

export const SUPPORTED_INPUT_EXTENSIONS = ['.mp4', '.m4v'] as const;
