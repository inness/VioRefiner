import { describe, expect, it } from 'vitest';
import {
  evaluate,
  hasAvifMuxer,
  hasLoopOption,
  parseEncoders,
  parseVersion,
} from '../../src/main/ffmpeg/inspect';
import type { Capabilities } from '../../src/shared/types';

const caps = (c: Partial<Capabilities> = {}): Capabilities => ({
  version: '7.1',
  major: 7,
  minor: 1,
  encoders: ['libsvtav1'],
  avifMuxer: true,
  loopOption: true,
  hasProbe: true,
  ...c,
});

describe('parseVersion', () => {
  it('UT-INS-01 handles release, n-prefixed and snapshot builds', () => {
    expect(parseVersion('ffmpeg version 7.1 Copyright (c) 2000-2024')).toEqual({
      version: '7.1',
      major: 7,
      minor: 1,
    });
    expect(parseVersion('ffmpeg version 6.0.1-essentials_build-www.gyan.dev')).toMatchObject({
      major: 6,
      minor: 0,
    });
    expect(parseVersion('ffmpeg version n7.1-12-gabc123 Copyright')).toMatchObject({ major: 7, minor: 1 });
    expect(parseVersion('ffmpeg version 2024-05-01-git-1234abcd-full_build')).toMatchObject({ major: 99 });
    expect(parseVersion('ffmpeg version N-113000-g0123456')).toMatchObject({ major: 99 });
    expect(parseVersion('ffmpeg version weird')).toMatchObject({ major: 0 });
    expect(parseVersion('not ffmpeg at all')).toBeNull();
  });
});

describe('parseEncoders', () => {
  it('UT-INS-02 extracts AV1 encoders in preference order', () => {
    const text = [
      'Encoders:',
      ' V..... = Video',
      ' ------',
      ' V....D libx264              libx264 H.264',
      ' V....D libaom-av1           libaom AV1',
      ' V....D librav1e             librav1e AV1',
      ' V....D libsvtav1            SVT-AV1',
      ' A....D aac                  AAC',
    ].join('\n');
    expect(parseEncoders(text)).toEqual(['libsvtav1', 'libaom-av1', 'librav1e']);
    expect(parseEncoders(' V....D libx264  x264')).toEqual([]);
  });
});

describe('muxer and option detection', () => {
  it('detects the avif muxer across flag layouts', () => {
    expect(hasAvifMuxer('  E 3g2   3GP2\n  E avif            AVIF\n')).toBe(true);
    expect(hasAvifMuxer(' DE avif   AVIF')).toBe(true);
    expect(hasAvifMuxer(' .E. avif  AVIF')).toBe(true);
    expect(hasAvifMuxer(' D  avif   AVIF demuxer only')).toBe(false);
    expect(hasAvifMuxer('  E mp4   MP4')).toBe(false);
  });
  it('detects the loop option', () => {
    expect(hasLoopOption('avif muxer AVOptions:\n  -loop   <int>  E... Number of times')).toBe(true);
    expect(hasLoopOption('avif muxer AVOptions:\n  -movie_timescale <int>')).toBe(false);
  });
});

describe('evaluate', () => {
  it('UT-INS-03 rejects FFmpeg older than 5.1', () => {
    expect(evaluate(caps({ major: 4, minor: 4 }))).toBe('FFMPEG_TOO_OLD');
    expect(evaluate(caps({ major: 5, minor: 0 }))).toBe('FFMPEG_TOO_OLD');
    expect(evaluate(caps({ major: 5, minor: 1 }))).toBeNull();
  });
  it('UT-INS-04 rejects builds without the avif muxer', () => {
    expect(evaluate(caps({ avifMuxer: false }))).toBe('NO_AVIF_MUXER');
  });
  it('UT-INS-05 rejects builds without AV1 encoders, accepts good builds', () => {
    expect(evaluate(caps({ encoders: [] }))).toBe('NO_AV1_ENCODER');
    expect(evaluate(caps())).toBeNull();
  });
});
