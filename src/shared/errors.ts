import type { AppError, ErrorCode, Result } from './types';

/** User-facing messages — docs/SRS.md §6.5 */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  FFMPEG_NOT_FOUND: 'FFmpeg was not found on this computer.',
  FFMPEG_TOO_OLD: 'Your FFmpeg is too old. Version 5.1 or newer is required for AVIF.',
  NO_AVIF_MUXER: 'This FFmpeg build cannot write AVIF files.',
  NO_AV1_ENCODER: 'This FFmpeg build has no AV1 encoder (SVT-AV1, libaom or rav1e).',
  FFMPEG_INVALID: 'The selected file is not a working FFmpeg executable.',
  INPUT_NOT_FOUND: 'The selected video no longer exists.',
  INPUT_UNSUPPORTED: 'Only MP4 videos are supported.',
  PROBE_FAILED: 'Could not read this video. It may be damaged.',
  OUTPUT_DIR_NOT_WRITABLE: 'Cannot write to the output folder.',
  BUSY: 'A conversion is already running.',
  CONVERSION_FAILED: 'FFmpeg could not convert this video.',
  CONVERSION_CANCELLED: 'Conversion cancelled.',
};

export function appError(code: ErrorCode, log?: string): AppError {
  return log ? { code, message: ERROR_MESSAGES[code], log } : { code, message: ERROR_MESSAGES[code] };
}

export function fail<T>(code: ErrorCode, log?: string): Result<T> {
  return { ok: false, error: appError(code, log) };
}

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}
