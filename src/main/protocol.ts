import { createReadStream, statSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { protocol } from 'electron';

export const MEDIA_SCHEME = 'vt-media';

const MIME: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.avif': 'image/avif',
};

/** Must run before app 'ready'. */
export function registerMediaScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: MEDIA_SCHEME,
      privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true },
    },
  ]);
}

const norm = (p: string) => {
  const r = resolve(p);
  return process.platform === 'win32' ? r.toLowerCase() : r;
};

export function parseRange(header: string | null, size: number): { start: number; end: number } | null {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m) return null;
  let start: number;
  let end: number;
  if (m[1] === '' && m[2] !== '') {
    const suffix = Number(m[2]);
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  }
  if (!Number.isFinite(start) || start > end || start >= size) return null;
  return { start, end };
}

/**
 * NFR-03: serves only files explicitly allowed in this session (imported videos and produced AVIFs).
 * URLs look like vt-media://local/<encodeURIComponent(path)>?v=<nonce>.
 */
export class MediaProtocol {
  private readonly allowed = new Set<string>();

  allow(path: string): string {
    this.allowed.add(norm(path));
    return `${MEDIA_SCHEME}://local/${encodeURIComponent(path)}?v=${Date.now().toString(36)}`;
  }

  install(): void {
    protocol.handle(MEDIA_SCHEME, (req) => this.handle(req));
  }

  async handle(req: Request): Promise<Response> {
    let path: string;
    try {
      const url = new URL(req.url);
      path = decodeURIComponent(url.pathname.replace(/^\//, ''));
    } catch {
      return new Response('Bad request', { status: 400 });
    }
    if (!this.allowed.has(norm(path))) return new Response('Forbidden', { status: 403 });
    let size: number;
    try {
      size = statSync(path).size;
    } catch {
      return new Response('Not found', { status: 404 });
    }
    const type = MIME[extname(path).toLowerCase()] ?? 'application/octet-stream';
    const range = parseRange(req.headers.get('range'), size);
    const stream = (start: number, end: number) =>
      Readable.toWeb(createReadStream(path, { start, end })) as unknown as ReadableStream;
    if (range) {
      return new Response(stream(range.start, range.end), {
        status: 206,
        headers: {
          'Content-Type': type,
          'Content-Length': String(range.end - range.start + 1),
          'Content-Range': `bytes ${range.start}-${range.end}/${size}`,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-store',
        },
      });
    }
    return new Response(size > 0 ? stream(0, size - 1) : '', {
      status: 200,
      headers: {
        'Content-Type': type,
        'Content-Length': String(size),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store',
      },
    });
  }
}
