import { describe, expect, it, vi } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MediaProtocol, parseRange } from '../../src/main/protocol';

vi.mock('electron', () => ({ protocol: {} }));

describe('parseRange', () => {
  it('UT-MED-01 parses full, open-ended, suffix and oversized ranges', () => {
    expect(parseRange('bytes=0-9', 100)).toEqual({ start: 0, end: 9 });
    expect(parseRange('bytes=90-', 100)).toEqual({ start: 90, end: 99 });
    expect(parseRange('bytes=-10', 100)).toEqual({ start: 90, end: 99 });
    expect(parseRange('bytes=-500', 100)).toEqual({ start: 0, end: 99 });
    expect(parseRange('bytes=50-500', 100)).toEqual({ start: 50, end: 99 });
  });

  it('rejects missing, malformed and unsatisfiable ranges', () => {
    for (const h of [null, '', 'items=0-1', 'bytes=a-b', 'bytes=9-1', 'bytes=100-', 'bytes=0-1,3-4'])
      expect(parseRange(h, 100)).toBeNull();
  });
});

describe('MediaProtocol', () => {
  it('UT-MED-02 serves only files that were explicitly allowed', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'vt-media-'));
    const file = join(dir, 'a clip.mp4');
    writeFileSync(file, '0123456789');
    const media = new MediaProtocol();
    const url = media.allow(file);

    const full = await media.handle(new Request(url));
    expect(full.status).toBe(200);
    expect(full.headers.get('content-type')).toBe('video/mp4');
    expect(await full.text()).toBe('0123456789');

    const part = await media.handle(new Request(url, { headers: { range: 'bytes=2-4' } }));
    expect(part.status).toBe(206);
    expect(part.headers.get('content-range')).toBe('bytes 2-4/10');
    expect(await part.text()).toBe('234');

    const other = `vt-media://local/${encodeURIComponent(join(dir, 'secret.txt'))}`;
    expect((await media.handle(new Request(other))).status).toBe(403);
    expect((await media.handle(new Request('vt-media://local/%E0%A4%A'))).status).toBe(400);
    const gone = media.allow(join(dir, 'gone.mp4'));
    expect((await media.handle(new Request(gone))).status).toBe(404);
  });
});
