/* eslint-disable */
// Deterministic FFmpeg test double — docs/TEST-PLAN.md §3.1
// Run by the app with ELECTRON_RUN_AS_NODE=1 (see src/main/ffmpeg/runner.ts).
const fs = require('node:fs');

const args = process.argv.slice(2);
const mode = process.env.FAKE_FFMPEG_MODE || 'ok';

if (process.env.FAKE_FFMPEG_LOG) {
  try {
    fs.appendFileSync(process.env.FAKE_FFMPEG_LOG, JSON.stringify(args) + '\n');
  } catch {}
}

const out = (s) => process.stdout.write(s);
const err = (s) => process.stderr.write(s);
const has = (a) => args.includes(a);
const after = (a) => {
  const i = args.indexOf(a);
  return i >= 0 ? args[i + 1] : undefined;
};

if (has('-version')) {
  const v = mode === 'old' ? '4.4.2' : '7.1';
  out(
    `ffmpeg version ${v} Copyright (c) 2000-2025 the FFmpeg developers\nbuilt with fake-gcc\nconfiguration: --enable-fake\n`,
  );
  process.exit(0);
}

if (has('-encoders')) {
  out('Encoders:\n V..... = Video\n A..... = Audio\n ------\n');
  out(' V....D libx264              libx264 H.264 / AVC\n');
  if (mode !== 'no-av1') {
    out(' V....D libaom-av1           libaom AV1 (codec av1)\n');
    out(' V....D libsvtav1            SVT-AV1(Scalable Video Technology for AV1) encoder (codec av1)\n');
  }
  out(' A....D aac                  AAC (Advanced Audio Coding)\n');
  process.exit(0);
}

if (has('-muxers')) {
  out('File formats:\n D. = Demuxing supported\n .E = Muxing supported\n --\n');
  out('  E 3g2             3GP2 (3GPP2 file format)\n');
  if (mode !== 'old') out('  E avif            AVIF\n');
  out(' DE matroska        Matroska\n  E mp4             MP4 (MPEG-4 Part 14)\n');
  process.exit(0);
}

if (has('-h')) {
  if (mode === 'old') {
    err("Unknown format 'avif'.\n");
    process.exit(1);
  }
  out(
    'Muxer avif [AVIF]:\n    Common extensions: avif.\n    Default video codec: av1.\navif muxer AVOptions:\n  -movie_timescale   <int>  E.......... set movie timescale (from 1 to INT_MAX) (default 1000)\n  -loop              <int>  E.......... Number of times to loop animated AVIF: 0 - infinite loop (from 0 to INT_MAX) (default 0)\n',
  );
  process.exit(0);
}

// Probe fallback: `ffmpeg -hide_banner -i file` (no output) prints info and exits 1.
if (!has('-progress')) {
  const d = Number(process.env.FAKE_PROBE_DURATION || 12.5);
  const s =
    String(Math.floor(d % 60)).padStart(2, '0') + '.' + String(Math.round((d % 1) * 100)).padStart(2, '0');
  err(
    `Input #0, mov,mp4,m4a,3gp,3g2,mj2, from '${after('-i')}':\n  Duration: 00:00:${s}, start: 0.000000, bitrate: 8000 kb/s\n  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1920x1080, 7900 kb/s, 30 fps, 30 tbr, 15360 tbn (default)\nAt least one output file must be specified\n`,
  );
  process.exit(1);
}

// ---- Conversion ----
const output = args[args.length - 1];
const duration = Number(after('-t') || process.env.FAKE_PROBE_DURATION || 12.5);
const steps = mode === 'slow' ? 120 : 20;
const interval = 50;
let i = 0;

err("Input #0, mov,mp4 …\nOutput #0, avif, to '" + output + "':\n");

const timer = setInterval(() => {
  i++;
  const t = Math.min(duration, (duration * i) / steps);
  const us = Math.round(t * 1e6);
  out(
    `frame=${i * 3}\nfps=${(24 + (i % 5)).toFixed(2)}\nstream_0_0_q=0.0\nbitrate=N/A\ntotal_size=${i * 1000}\nout_time_us=${us}\nout_time_ms=${us}\nout_time=00:00:${t.toFixed(6).padStart(9, '0')}\ndup_frames=0\ndrop_frames=0\nspeed=${(1.2 + (i % 3) / 10).toFixed(2)}x\n`,
  );
  if (mode === 'fail' && i === 3) {
    clearInterval(timer);
    err(
      '[libsvtav1 @ 0x55d] Svt[error]: Instance 1: Source Width must be even for YUV_420\nError initializing output stream 0:0 -- Error while opening encoder\nConversion failed!\n',
    );
    process.exit(1);
  }
  if (i >= steps) {
    clearInterval(timer);
    out('progress=end\n');
    // Minimal AVIF: ftyp box with brand "avis", padded to a realistic small size.
    const ftyp = Buffer.from([
      0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x73, 0x00, 0x00, 0x00, 0x00, 0x61,
      0x76, 0x69, 0x73, 0x6d, 0x69, 0x66, 0x31, 0x6d, 0x69, 0x61, 0x66,
    ]);
    fs.writeFileSync(output, Buffer.concat([ftyp, Buffer.alloc(24000, 0x42)]));
    process.exit(0);
  } else {
    out('progress=continue\n');
  }
}, interval);

process.on('SIGTERM', () => process.exit(255));
