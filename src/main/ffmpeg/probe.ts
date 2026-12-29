import { statSync } from 'node:fs';
import type { VideoMeta } from '@shared/types';
import { runTool } from './runner';

function parseRate(rate: unknown): number {
  if (typeof rate !== 'string') return 0;
  const [n, d] = rate.split('/').map(Number);
  if (!n || !Number.isFinite(n)) return 0;
  const v = d ? n / d : n;
  return Math.round(v * 100) / 100;
}

/** Parses `ffprobe -print_format json -show_format -show_streams` output. */
export function parseFfprobeJson(json: string, fileSize = 0): VideoMeta | null {
  let data: { streams?: Record<string, unknown>[]; format?: Record<string, unknown> };
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  const v = data.streams?.find((s) => s.codec_type === 'video');
  if (!v) return null;
  const duration = Number(data.format?.duration ?? v.duration ?? 0);
  const size = Number(data.format?.size ?? fileSize) || fileSize;
  const fps = parseRate(v.avg_frame_rate) || parseRate(v.r_frame_rate);
  const width = Number(v.width);
  const height = Number(v.height);
  if (!width || !height) return null;
  return {
    width,
    height,
    fps,
    duration: Number.isFinite(duration) ? duration : 0,
    codec: String(v.codec_name ?? 'unknown'),
    size,
  };
}

/** Fallback when ffprobe is absent: parse `ffmpeg -i <file>` stderr. */
export function parseFfmpegInfo(stderr: string, fileSize = 0): VideoMeta | null {
  const dur = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(stderr);
  const line = stderr.split(/\r?\n/).find((l) => /Stream #.*Video:/.test(l));
  if (!line) return null;
  const codec = /Video:\s*(\w+)/.exec(line)?.[1] ?? 'unknown';
  const res = /\b(\d{2,5})x(\d{2,5})\b/.exec(line);
  if (!res) return null;
  const fpsMatch = /([\d.]+)\s*fps/.exec(line) ?? /([\d.]+)\s*tbr/.exec(line);
  const duration = dur ? Number(dur[1]) * 3600 + Number(dur[2]) * 60 + Number(dur[3]) : 0;
  return {
    codec,
    width: Number(res[1]),
    height: Number(res[2]),
    fps: fpsMatch ? Number(fpsMatch[1]) : 0,
    duration,
    size: fileSize,
  };
}

export interface ProbeTools {
  ffmpegPath: string;
  ffprobePath: string | null;
}

export async function probe(file: string, tools: ProbeTools): Promise<VideoMeta | null> {
  let size: number;
  try {
    size = statSync(file).size;
  } catch {
    return null;
  }
  if (tools.ffprobePath) {
    const r = await runTool(tools.ffprobePath, [
      '-v',
      'error',
      '-print_format',
      'json',
      '-show_format',
      '-show_streams',
      file,
    ]);
    if (r.code === 0) {
      const meta = parseFfprobeJson(r.stdout, size);
      if (meta) return meta;
    }
  }
  const r = await runTool(tools.ffmpegPath, ['-hide_banner', '-i', file]);
  return parseFfmpegInfo(r.stderr, size);
}
