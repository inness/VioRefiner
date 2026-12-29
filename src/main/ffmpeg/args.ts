import type { Capabilities, ConversionJob, EncodeOptions, VideoMeta } from '@shared/types';

/** Trim differences below this (seconds) are ignored. */
const TRIM_EPSILON = 0.05;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(v)));
const num = (v: number) => String(Math.round(v * 1000) / 1000);

/** rav1e only parallelises across tiles: more tiles for wider frames (measured ~2.4× faster, +<1 % size). */
export function rav1eTiles(outWidth: number): number {
  if (outWidth >= 1280) return 8;
  if (outWidth >= 640) return 4;
  return 2;
}

/** Output width after the optional downscale. */
export function outputWidth(o: Pick<EncodeOptions, 'maxWidth'>, sourceWidth: number): number {
  if (!sourceWidth) return o.maxWidth ?? 1280;
  return o.maxWidth ? Math.min(o.maxWidth, sourceWidth) : sourceWidth;
}

/** Encoder-specific arguments — docs/SRS.md §6.2. */
export function encoderArgs(o: EncodeOptions, outWidth = 1280): string[] {
  const crf = clamp(o.crf, 0, 63);
  const speed = clamp(o.speed, 0, 10);
  switch (o.encoder) {
    case 'libsvtav1':
      return ['-c:v', 'libsvtav1', '-crf', String(crf), '-preset', String(clamp(speed * 1.2, 0, 12))];
    case 'libaom-av1':
      return [
        '-c:v',
        'libaom-av1',
        '-crf',
        String(crf),
        '-b:v',
        '0',
        '-cpu-used',
        String(clamp(speed * 0.8, 0, 8)),
        '-row-mt',
        '1',
      ];
    case 'librav1e':
      // rav1e is far slower than SVT-AV1/libaom at equal settings: map into its faster half (4…10).
      return [
        '-c:v',
        'librav1e',
        '-qp',
        String(clamp((crf * 255) / 63, 0, 255)),
        '-speed',
        String(clamp(4 + speed * 0.6, 0, 10)),
        '-tiles',
        String(rav1eTiles(outWidth)),
      ];
  }
}

/** Video filter graph (fps + downscale). Returns null when nothing needs filtering. */
export function filterGraph(o: EncodeOptions, meta?: Pick<VideoMeta, 'fps' | 'width'>): string | null {
  const filters: string[] = [];
  if (o.fps && !(meta && meta.fps > 0 && o.fps >= meta.fps)) filters.push(`fps=${o.fps}`);
  if (o.maxWidth && !(meta && meta.width > 0 && meta.width <= o.maxWidth))
    filters.push(`scale='min(${o.maxWidth},iw)':-2:flags=lanczos`);
  // AV1 4:2:0 needs even dimensions; guarantee it when not scaling.
  if (!filters.some((f) => f.startsWith('scale'))) filters.push('scale=trunc(iw/2)*2:trunc(ih/2)*2');
  return filters.join(',');
}

/** Builds the complete FFmpeg argument vector. Output path must be the last argument. */
export function buildArgs(
  job: ConversionJob,
  meta: Pick<VideoMeta, 'duration' | 'fps' | 'width'>,
  caps: Pick<Capabilities, 'loopOption'>,
  output: string,
): string[] {
  const args = ['-hide_banner', '-nostats', '-y', '-progress', 'pipe:1'];
  const start = Math.max(0, job.trimStart);
  const end = Math.min(meta.duration || job.trimEnd, job.trimEnd);
  const trimmed = start > TRIM_EPSILON || (meta.duration > 0 && meta.duration - end > TRIM_EPSILON);
  if (trimmed) {
    if (start > TRIM_EPSILON) args.push('-ss', num(start));
    args.push('-t', num(Math.max(0.1, end - start)));
  }
  args.push('-i', job.input);
  const vf = filterGraph(job.options, meta);
  if (vf) args.push('-vf', vf);
  args.push(
    '-an',
    ...encoderArgs(job.options, outputWidth(job.options, meta.width)),
    '-pix_fmt',
    job.options.pixelFormat,
  );
  if (job.options.loop === 'once' && caps.loopOption) args.push('-loop', '1');
  args.push('-f', 'avif', output);
  return args;
}

/** Duration of the encoded range in seconds (used for progress). */
export function effectiveDuration(
  job: Pick<ConversionJob, 'trimStart' | 'trimEnd'>,
  duration: number,
): number {
  const end = duration > 0 ? Math.min(duration, job.trimEnd) : job.trimEnd;
  return Math.max(0.1, end - Math.max(0, job.trimStart));
}
