import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { parseFfmpegInfo, parseFfprobeJson } from '../../src/main/ffmpeg/probe';
import { locateFfmpeg, siblingProbeName, type LocateDeps } from '../../src/main/ffmpeg/locate';

describe('parseFfprobeJson', () => {
  it('UT-PRB-01 reads dimensions, fractional fps, duration, codec and size', () => {
    const json = JSON.stringify({
      streams: [
        { codec_type: 'audio', codec_name: 'aac' },
        {
          codec_type: 'video',
          codec_name: 'h264',
          width: 1920,
          height: 1080,
          avg_frame_rate: '30000/1001',
          r_frame_rate: '30000/1001',
        },
      ],
      format: { duration: '12.480000', size: '13000000' },
    });
    expect(parseFfprobeJson(json)).toEqual({
      width: 1920,
      height: 1080,
      fps: 29.97,
      duration: 12.48,
      codec: 'h264',
      size: 13000000,
    });
  });

  it('falls back to r_frame_rate and file size; rejects bad input', () => {
    const json = JSON.stringify({
      streams: [
        {
          codec_type: 'video',
          codec_name: 'hevc',
          width: 640,
          height: 360,
          avg_frame_rate: '0/0',
          r_frame_rate: '25/1',
          duration: '3.0',
        },
      ],
      format: {},
    });
    expect(parseFfprobeJson(json, 999)).toMatchObject({ fps: 25, duration: 3, size: 999, codec: 'hevc' });
    expect(parseFfprobeJson('{oops')).toBeNull();
    expect(parseFfprobeJson(JSON.stringify({ streams: [{ codec_type: 'audio' }] }))).toBeNull();
  });
});

describe('parseFfmpegInfo', () => {
  it('UT-PRB-02 parses Duration and the video stream line', () => {
    const stderr = `Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'a.mp4':
  Duration: 00:01:02.50, start: 0.000000, bitrate: 8000 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1280x720 [SAR 1:1 DAR 16:9], 4000 kb/s, 29.97 fps, 29.97 tbr, 30k tbn (default)
  Stream #0:1[0x2](und): Audio: aac (LC), 48000 Hz, stereo, fltp, 128 kb/s`;
    expect(parseFfmpegInfo(stderr, 42)).toEqual({
      codec: 'h264',
      width: 1280,
      height: 720,
      fps: 29.97,
      duration: 62.5,
      size: 42,
    });
    expect(parseFfmpegInfo('no streams here')).toBeNull();
  });
});

describe('locateFfmpeg', () => {
  const deps = (
    files: string[],
    env: NodeJS.ProcessEnv = {},
    platform: NodeJS.Platform = 'linux',
  ): LocateDeps => ({
    env,
    platform,
    isFile: (p) => files.includes(p),
  });

  it('UT-LOC-01 prefers settings, then env, then PATH, then common dirs', () => {
    const pathDir = '/home/u/bin';
    const onPath = join(pathDir, 'ffmpeg');
    const common = join('/usr/bin', 'ffmpeg');
    const all = ['/custom/ffmpeg', '/env/ffmpeg', onPath, common];
    const env = { VT_FFMPEG_PATH: '/env/ffmpeg', PATH: pathDir };
    expect(locateFfmpeg('/custom/ffmpeg', deps(all, env))).toEqual({
      ffmpegPath: '/custom/ffmpeg',
      source: 'settings',
    });
    expect(locateFfmpeg(null, deps(all, env))).toEqual({ ffmpegPath: '/env/ffmpeg', source: 'env' });
    expect(locateFfmpeg(null, deps(all, { PATH: pathDir }))).toEqual({ ffmpegPath: onPath, source: 'path' });
    expect(locateFfmpeg(null, deps(all, { PATH: '' }))).toEqual({ ffmpegPath: common, source: 'common' });
  });

  it('treats a missing VT_FFMPEG_PATH as authoritative and ignores a missing custom path', () => {
    const common = join('/usr/bin', 'ffmpeg');
    expect(locateFfmpeg(null, deps([common], { VT_FFMPEG_PATH: '/nope' }))).toBeNull();
    expect(locateFfmpeg('/gone', deps([common], { PATH: '' }))).toMatchObject({ source: 'common' });
  });

  it('finds winget links on Windows', () => {
    const p = join('C:\\Users\\u\\AppData\\Local', 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe');
    expect(
      locateFfmpeg(null, deps([p], { LOCALAPPDATA: 'C:\\Users\\u\\AppData\\Local', PATH: '' }, 'win32')),
    ).toEqual({
      ffmpegPath: p,
      source: 'common',
    });
  });

  it('UT-LOC-03 returns null when nothing exists', () => {
    expect(locateFfmpeg(null, deps([], { PATH: '/a' }))).toBeNull();
  });

  it('UT-LOC-02 derives the ffprobe sibling name', () => {
    expect(siblingProbeName(join('C:', 'ff', 'bin', 'ffmpeg.exe'))).toBe(
      join('C:', 'ff', 'bin', 'ffprobe.exe'),
    );
    expect(siblingProbeName(join('/t', 'ffmpeg.js'))).toBe(join('/t', 'ffprobe.js'));
    expect(siblingProbeName(join('/usr', 'bin', 'ffmpeg'))).toBe(join('/usr', 'bin', 'ffprobe'));
    expect(siblingProbeName(join('/opt', 'my-encoder.exe'))).toBe(join('/opt', 'ffprobe.exe'));
  });
});
