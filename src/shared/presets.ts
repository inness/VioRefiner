import type { Capabilities, EncodeOptions, Encoder, PresetId } from './types';
import { ENCODERS } from './types';
import { clampInt } from './math';

/** Preset values — docs/SRS.md §6.3 */
export const PRESETS: Record<
  Exclude<PresetId, 'custom'>,
  Pick<EncodeOptions, 'crf' | 'speed' | 'fps' | 'maxWidth'>
> = {
  small: { crf: 42, speed: 7, fps: 15, maxWidth: 720 },
  balanced: { crf: 32, speed: 6, fps: 24, maxWidth: 1280 },
  high: { crf: 24, speed: 4, fps: null, maxWidth: null },
};

export const PRESET_ORDER: Exclude<PresetId, 'custom'>[] = ['small', 'balanced', 'high'];

export const isPresetId = (v: unknown): v is PresetId =>
  v === 'custom' || (PRESET_ORDER as unknown[]).includes(v);

export const FPS_CHOICES: (number | null)[] = [null, 30, 24, 15, 10];
export const WIDTH_CHOICES: (number | null)[] = [null, 1920, 1280, 720, 480];

export const DEFAULT_OPTIONS: EncodeOptions = {
  encoder: 'libsvtav1',
  ...PRESETS.balanced,
  loop: 'infinite',
  pixelFormat: 'yuv420p',
};

export function applyPreset(options: EncodeOptions, preset: Exclude<PresetId, 'custom'>): EncodeOptions {
  return { ...options, ...PRESETS[preset] };
}

export function detectPreset(options: EncodeOptions): PresetId {
  for (const id of PRESET_ORDER) {
    const p = PRESETS[id];
    if (
      p.crf === options.crf &&
      p.speed === options.speed &&
      p.fps === options.fps &&
      p.maxWidth === options.maxWidth
    )
      return id;
  }
  return 'custom';
}

/** Preferred encoder among the available ones: SVT-AV1 → libaom → rav1e. */
export function preferredEncoder(available: readonly Encoder[]): Encoder | null {
  return ENCODERS.find((e) => available.includes(e)) ?? null;
}

/** Normalises options against value ranges and the detected FFmpeg capabilities. */
export function normalizeOptions(options: EncodeOptions, caps: Capabilities | null): EncodeOptions {
  const o: EncodeOptions = {
    ...options,
    crf: clampInt(options.crf, 0, 63),
    speed: clampInt(options.speed, 0, 10),
  };
  if (caps) {
    if (!caps.encoders.includes(o.encoder)) o.encoder = preferredEncoder(caps.encoders) ?? o.encoder;
    if (!caps.loopOption) o.loop = 'infinite';
  }
  // SVT-AV1 only supports 4:2:0 in FFmpeg's avif path.
  if (o.encoder === 'libsvtav1') o.pixelFormat = 'yuv420p';
  return o;
}

export function isEncodeOptions(v: unknown): v is EncodeOptions {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.encoder === 'string' &&
    (ENCODERS as readonly string[]).includes(o.encoder) &&
    typeof o.crf === 'number' &&
    typeof o.speed === 'number' &&
    (o.fps === null || typeof o.fps === 'number') &&
    (o.maxWidth === null || typeof o.maxWidth === 'number') &&
    (o.loop === 'infinite' || o.loop === 'once') &&
    (o.pixelFormat === 'yuv420p' || o.pixelFormat === 'yuv444p')
  );
}
