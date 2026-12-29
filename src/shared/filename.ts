import type { PresetId } from './types';
import { SUPPORTED_INPUT_EXTENSIONS } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

export const isSupportedInput = (path: string) =>
  SUPPORTED_INPUT_EXTENSIONS.some((ext) => path.toLowerCase().endsWith(ext));

/** Replaces characters that are invalid in Windows/macOS/Linux file names. */
export function sanitize(name: string): string {
  const cleaned = name
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/[. ]+$/g, '')
    .trim();
  return cleaned || 'output';
}

/**
 * FR-14: filename pattern ({name} {preset} {date} {time}) + ".avif".
 * Tokens are replaced in a single pass, so "$&" or "{date}" inside the video's own name stay as they are.
 */
export function outputFileName(
  pattern: string,
  name: string,
  preset: PresetId,
  now: Date = new Date(),
): string {
  const tokens: Record<string, string> = {
    name,
    preset,
    date: `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`,
    time: `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`,
  };
  const file = (pattern.trim() || '{name}')
    .replace(/\{(name|preset|date|time)\}/g, (_match, token: string) => tokens[token]!)
    .replace(/\.avif$/i, '');
  return `${sanitize(file)}.avif`;
}
