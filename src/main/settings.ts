import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Settings } from '@shared/types';
import { isEncodeOptions } from '@shared/presets';

export const DEFAULT_SETTINGS: Settings = {
  ffmpegPath: null,
  outputDir: null,
  filenamePattern: '{name}',
  overwrite: 'ask',
  theme: 'system',
  lastPreset: 'balanced',
  lastOptions: null,
};

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);

/** Validates an untrusted object into a Settings patch, dropping unknown/invalid keys. */
export function sanitizeSettings(input: unknown): Partial<Settings> {
  if (!input || typeof input !== 'object') return {};
  const o = input as Record<string, unknown>;
  const out: Partial<Settings> = {};
  if ('ffmpegPath' in o) out.ffmpegPath = str(o.ffmpegPath);
  if ('outputDir' in o) out.outputDir = str(o.outputDir);
  if (typeof o.filenamePattern === 'string')
    out.filenamePattern = o.filenamePattern.slice(0, 200) || '{name}';
  if (o.overwrite === 'ask' || o.overwrite === 'overwrite' || o.overwrite === 'keep-both')
    out.overwrite = o.overwrite;
  if (o.theme === 'system' || o.theme === 'light' || o.theme === 'dark') out.theme = o.theme;
  if (
    o.lastPreset === 'small' ||
    o.lastPreset === 'balanced' ||
    o.lastPreset === 'high' ||
    o.lastPreset === 'custom'
  )
    out.lastPreset = o.lastPreset;
  if ('lastOptions' in o) out.lastOptions = isEncodeOptions(o.lastOptions) ? o.lastOptions : null;
  return out;
}

/** FR-21: JSON settings file in the user-data folder. */
export class SettingsStore {
  private cache: Settings;

  constructor(private readonly file: string) {
    this.cache = this.load();
  }

  get(): Settings {
    return { ...this.cache };
  }

  set(patch: unknown): Settings {
    this.cache = { ...this.cache, ...sanitizeSettings(patch) };
    this.save();
    return this.get();
  }

  private load(): Settings {
    try {
      const raw = JSON.parse(readFileSync(this.file, 'utf8'));
      return { ...DEFAULT_SETTINGS, ...sanitizeSettings(raw) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private save(): void {
    try {
      mkdirSync(dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      writeFileSync(tmp, JSON.stringify(this.cache, null, 2), 'utf8');
      renameSync(tmp, this.file);
    } catch (e) {
      console.error('[settings] save failed', e);
    }
  }
}
