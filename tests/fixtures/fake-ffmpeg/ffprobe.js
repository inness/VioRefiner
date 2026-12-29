/* eslint-disable */
// Deterministic ffprobe test double — docs/TEST-PLAN.md §3.1
const fs = require('node:fs');

const args = process.argv.slice(2);
const file = args[args.length - 1];
let size = 0;
try {
  size = fs.statSync(file).size;
} catch {
  process.stderr.write(`${file}: No such file or directory\n`);
  process.exit(1);
}
if (process.env.FAKE_FFMPEG_LOG) {
  try {
    fs.appendFileSync(process.env.FAKE_FFMPEG_LOG, JSON.stringify(['ffprobe', ...args]) + '\n');
  } catch {}
}
const duration = process.env.FAKE_PROBE_DURATION || '12.500000';
process.stdout.write(
  JSON.stringify({
    streams: [
      {
        index: 0,
        codec_name: 'h264',
        codec_type: 'video',
        width: 1920,
        height: 1080,
        r_frame_rate: '30/1',
        avg_frame_rate: '30/1',
        duration,
      },
      { index: 1, codec_name: 'aac', codec_type: 'audio' },
    ],
    format: { filename: file, duration, size: String(size), format_name: 'mov,mp4,m4a,3gp,3g2,mj2' },
  }),
);
