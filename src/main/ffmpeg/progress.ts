import type { ConversionProgress } from '@shared/types';

function parseClock(v: string): number | null {
  const m = /^(\d+):(\d+):(\d+(?:\.\d+)?)$/.exec(v.trim());
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

/**
 * Incremental parser for FFmpeg `-progress pipe:1` output (docs/SRS.md §6.4).
 * Feed raw stdout chunks; returns one ConversionProgress per completed block.
 */
export class ProgressParser {
  private buffer = '';
  private block = new Map<string, string>();

  constructor(
    private readonly duration: number,
    private readonly now: () => number = () => Date.now(),
    private readonly startedAt: number = now(),
  ) {}

  push(chunk: string): ConversionProgress[] {
    this.buffer += chunk;
    const lines = this.buffer.split(/\r?\n/);
    this.buffer = lines.pop() ?? '';
    const out: ConversionProgress[] = [];
    for (const raw of lines) {
      const line = raw.trim();
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      const value = line.slice(eq + 1).trim();
      this.block.set(key, value);
      if (key === 'progress') {
        out.push(this.toProgress(value === 'end'));
        this.block = new Map();
      }
    }
    return out;
  }

  private outTimeSec(): number {
    const us = Number(this.block.get('out_time_us'));
    if (Number.isFinite(us) && us >= 0 && this.block.has('out_time_us')) return us / 1e6;
    // FFmpeg's out_time_ms is (historically) also microseconds.
    const ms = Number(this.block.get('out_time_ms'));
    if (Number.isFinite(ms) && ms >= 0 && this.block.has('out_time_ms')) return ms / 1e6;
    const clock = this.block.get('out_time');
    return (clock && parseClock(clock)) || 0;
  }

  private toProgress(ended: boolean): ConversionProgress {
    const outTimeSec = Math.max(0, this.outTimeSec());
    const elapsedSec = Math.max(0, (this.now() - this.startedAt) / 1000);
    const raw = this.duration > 0 ? (outTimeSec / this.duration) * 100 : 0;
    const percent = ended ? 100 : Math.min(99.9, Math.max(0, raw));
    const fps = Number(this.block.get('fps')) || 0;
    const speed = Number.parseFloat(this.block.get('speed') ?? '') || 0;
    let etaSec: number | null = null;
    if (ended) etaSec = 0;
    else if (outTimeSec > 0 && elapsedSec > 0) {
      const rate = outTimeSec / elapsedSec;
      etaSec = Math.max(0, (this.duration - outTimeSec) / rate);
    }
    return { percent: Math.round(percent * 10) / 10, outTimeSec, fps, speed, elapsedSec, etaSec };
  }
}
