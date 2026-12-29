import type { Capabilities, Encoder, ErrorCode } from '@shared/types';
import { ENCODERS } from '@shared/types';
import { runTool } from './runner';

export interface Version {
  version: string;
  major: number;
  minor: number;
}

/**
 * Parses the first line of `ffmpeg -version`.
 * Handles release builds ("7.1", "6.0.1", "n7.1-12-gabc") and git snapshots
 * ("2024-05-01-git-abc", "N-113000-g…"), which are treated as modern (99.0).
 */
export function parseVersion(text: string): Version | null {
  const m = /ffmpeg version (\S+)/i.exec(text);
  if (!m?.[1]) return null;
  const version = m[1];
  const rel = /^n?(\d+)\.(\d+)/.exec(version);
  if (rel) return { version, major: Number(rel[1]), minor: Number(rel[2]) };
  if (/^(\d{4}-\d{2}-\d{2}|N-\d+)/.test(version) || /git/i.test(version))
    return { version, major: 99, minor: 0 };
  return { version, major: 0, minor: 0 };
}

/** Extracts AV1 encoders from `ffmpeg -encoders` output (lines like " V....D libsvtav1  SVT-AV1…"). */
export function parseEncoders(text: string): Encoder[] {
  const found = new Set<Encoder>();
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*V[.A-Z]{5}\s+(\S+)/.exec(line);
    const name = m?.[1];
    if (name && (ENCODERS as readonly string[]).includes(name)) found.add(name as Encoder);
  }
  return ENCODERS.filter((e) => found.has(e));
}

/** True when `ffmpeg -muxers` lists the avif muxer (" E avif  AVIF"). */
export function hasAvifMuxer(text: string): boolean {
  // Flag column differs between versions: "  E avif", " DE avif", " .E. avif"…
  return text.split(/\r?\n/).some((line) => {
    const m = /^\s*([A-Za-z.]{1,4})\s+([\w,]+)\s/.exec(line + ' ');
    return !!m && m[1]!.includes('E') && m[2]!.split(',').includes('avif');
  });
}

/** True when `ffmpeg -h muxer=avif` documents a "loop" option. */
export function hasLoopOption(text: string): boolean {
  return /^\s*-loop\b/m.test(text);
}

/** FR-04: decides whether the build can be used. */
export function evaluate(caps: Capabilities): ErrorCode | null {
  if (caps.major < 5 || (caps.major === 5 && caps.minor < 1)) return 'FFMPEG_TOO_OLD';
  if (!caps.avifMuxer) return 'NO_AVIF_MUXER';
  if (caps.encoders.length === 0) return 'NO_AV1_ENCODER';
  return null;
}

/** FR-02: runs the four introspection commands. Returns null if the binary does not behave like FFmpeg. */
export async function inspect(ffmpegPath: string, hasProbe: boolean): Promise<Capabilities | null> {
  const ver = await runTool(ffmpegPath, ['-hide_banner', '-version']);
  const parsed = parseVersion(ver.stdout + ver.stderr);
  if (ver.code !== 0 || !parsed) return null;
  const [enc, mux, help] = await Promise.all([
    runTool(ffmpegPath, ['-hide_banner', '-encoders']),
    runTool(ffmpegPath, ['-hide_banner', '-muxers']),
    runTool(ffmpegPath, ['-hide_banner', '-h', 'muxer=avif']),
  ]);
  return {
    ...parsed,
    encoders: parseEncoders(enc.stdout),
    avifMuxer: hasAvifMuxer(mux.stdout),
    loopOption: hasLoopOption(help.stdout),
    hasProbe,
  };
}
