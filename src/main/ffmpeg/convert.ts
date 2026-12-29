import type { ChildProcess } from 'node:child_process';
import { existsSync, renameSync, statSync, unlinkSync } from 'node:fs';
import type {
  Capabilities,
  ConversionJob,
  ConversionProgress,
  ConversionResult,
  Result,
  VideoMeta,
} from '@shared/types';
import { fail, ok } from '@shared/errors';
import { buildArgs, effectiveDuration } from './args';
import { ProgressParser } from './progress';
import { spawnTool } from './runner';

export interface ConvertContext {
  ffmpegPath: string;
  caps: Capabilities;
  meta: VideoMeta;
  output: string;
  /** Maps the final output path to a URL the renderer can display. */
  toUrl: (path: string) => string;
}

const MAX_LOG_LINES = 200;
const PROGRESS_INTERVAL_MS = 100; // NFR-02: ≤ 10 events/s

const removeQuietly = (p: string) => {
  try {
    if (existsSync(p)) unlinkSync(p);
  } catch {
    /* ignore */
  }
};

/** Runs one FFmpeg conversion at a time (FR-16 … FR-18). */
export class Converter {
  private proc: ChildProcess | null = null;
  private running: Promise<unknown> | null = null;
  private cancelled = false;

  isBusy(): boolean {
    return this.proc !== null;
  }

  cancel(): void {
    if (!this.proc) return;
    this.cancelled = true;
    this.proc.kill();
  }

  /** Cancels a running conversion and waits until its partial file is cleaned up. */
  async stop(): Promise<void> {
    this.cancel();
    await this.running;
  }

  start(
    job: ConversionJob,
    ctx: ConvertContext,
    onProgress: (p: ConversionProgress) => void,
  ): Promise<Result<ConversionResult>> {
    if (this.proc) return Promise.resolve(fail('BUSY'));
    const part = `${ctx.output}.part`;
    const args = buildArgs(job, ctx.meta, ctx.caps, part);
    const started = Date.now();
    const parser = new ProgressParser(effectiveDuration(job, ctx.meta.duration), Date.now, started);
    const log: string[] = [];
    let pendingLine = '';
    let lastEmit = 0;
    let lastProgress: ConversionProgress | null = null;
    this.cancelled = false;

    const run = new Promise<Result<ConversionResult>>((resolve) => {
      let child: ChildProcess;
      try {
        child = spawnTool(ctx.ffmpegPath, args);
      } catch (e) {
        resolve(fail('CONVERSION_FAILED', String(e)));
        return;
      }
      this.proc = child;

      child.stdout?.setEncoding('utf8').on('data', (chunk: string) => {
        for (const p of parser.push(chunk)) {
          lastProgress = p;
          const now = Date.now();
          if (now - lastEmit >= PROGRESS_INTERVAL_MS || p.percent >= 100) {
            lastEmit = now;
            onProgress(p);
          }
        }
      });
      child.stderr?.setEncoding('utf8').on('data', (chunk: string) => {
        const lines = (pendingLine + chunk).split(/\r?\n/);
        pendingLine = lines.pop() ?? '';
        log.push(...lines.filter(Boolean));
        if (log.length > MAX_LOG_LINES) log.splice(0, log.length - MAX_LOG_LINES);
      });

      let finished = false;
      const finish = (code: number | null, err?: Error) => {
        if (finished) return;
        finished = true;
        this.proc = null;
        if (pendingLine) log.push(pendingLine);
        const logText = log.slice(-MAX_LOG_LINES).join('\n') + (err ? `\n${err.message}` : '');

        if (this.cancelled) {
          removeQuietly(part);
          resolve(fail('CONVERSION_CANCELLED'));
          return;
        }
        if (code !== 0 || !existsSync(part)) {
          removeQuietly(part);
          resolve(fail('CONVERSION_FAILED', logText || `FFmpeg exited with code ${code}`));
          return;
        }
        try {
          // Replaces an existing file in one step: if it fails, the old file is still there.
          renameSync(part, ctx.output);
          const outputSize = statSync(ctx.output).size;
          const elapsedSec = (Date.now() - started) / 1000;
          if (lastProgress && (lastProgress as ConversionProgress).percent < 100)
            onProgress({ ...(lastProgress as ConversionProgress), percent: 100, etaSec: 0, elapsedSec });
          resolve(
            ok({
              output: ctx.output,
              url: ctx.toUrl(ctx.output),
              inputSize: ctx.meta.size,
              outputSize,
              elapsedSec,
            }),
          );
        } catch (e) {
          removeQuietly(part);
          resolve(fail('CONVERSION_FAILED', `${logText}\n${String(e)}`));
        }
      };
      child.on('error', (e) => finish(null, e));
      child.on('close', (code) => finish(code));
    });
    this.running = run;
    return run;
  }
}
