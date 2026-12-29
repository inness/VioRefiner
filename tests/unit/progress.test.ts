import { describe, expect, it } from 'vitest';
import { ProgressParser } from '../../src/main/ffmpeg/progress';

const block = (us: number, end = false) =>
  `frame=10\nfps=25.00\nout_time_us=${us}\nout_time_ms=${us}\nout_time=00:00:0${us / 1e6}\nspeed=1.5x\nprogress=${end ? 'end' : 'continue'}\n`;

function parser(duration = 10) {
  let now = 0;
  const p = new ProgressParser(duration, () => now, 0);
  return { p, tick: (ms: number) => (now += ms) };
}

describe('ProgressParser', () => {
  it('UT-PRG-01 parses a full block', () => {
    const { p, tick } = parser(10);
    tick(2000);
    const [r] = p.push(block(2_500_000));
    expect(r).toMatchObject({ percent: 25, outTimeSec: 2.5, fps: 25, speed: 1.5, elapsedSec: 2 });
    // rate = 2.5s/2s → remaining 7.5s / 1.25 = 6s
    expect(r!.etaSec).toBeCloseTo(6);
  });

  it('UT-PRG-02 handles blocks split across chunks', () => {
    const { p, tick } = parser(10);
    tick(1000);
    const text = block(5_000_000);
    expect(p.push(text.slice(0, 17))).toEqual([]);
    expect(p.push(text.slice(17, 40))).toEqual([]);
    const out = p.push(text.slice(40));
    expect(out).toHaveLength(1);
    expect(out[0]!.percent).toBe(50);
  });

  it('UT-PRG-03 falls back to out_time_ms and out_time', () => {
    const { p, tick } = parser(10);
    tick(1000);
    expect(p.push('out_time_ms=3000000\nprogress=continue\n')[0]!.outTimeSec).toBe(3);
    expect(p.push('out_time=00:00:04.500000\nprogress=continue\n')[0]!.outTimeSec).toBe(4.5);
    expect(p.push('out_time=N/A\nprogress=continue\n')[0]!.outTimeSec).toBe(0);
  });

  it('UT-PRG-04 clamps percent, null ETA before progress, 100 at end', () => {
    const { p, tick } = parser(10);
    const [first] = p.push('out_time_us=0\nprogress=continue\n');
    expect(first!.percent).toBe(0);
    expect(first!.etaSec).toBeNull();
    tick(1000);
    expect(p.push(block(50_000_000))[0]!.percent).toBe(99.9);
    const [end] = p.push(block(9_000_000, true));
    expect(end!.percent).toBe(100);
    expect(end!.etaSec).toBe(0);
  });

  it('handles CRLF and ignores junk lines', () => {
    const { p, tick } = parser(4);
    tick(500);
    const out = p.push('garbage\r\nout_time_us=1000000\r\n=x\r\nprogress=continue\r\n');
    expect(out[0]!.percent).toBe(25);
  });
});
