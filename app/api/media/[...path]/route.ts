import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import { Readable } from 'node:stream';
import { NextRequest, NextResponse } from 'next/server';
import { inferMimeType, resolveMediaPath } from '@/lib/localMedia';

export const runtime = 'nodejs';

function buildHeaders(contentType: string, contentLength: number, extra?: Record<string, string>) {
  return {
    'Content-Type': contentType,
    'Content-Length': String(contentLength),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    ...extra,
  };
}

export async function HEAD(
  _request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;
  const target = resolveMediaPath(segments);
  if (!target) return new NextResponse(null, { status: 404 });

  try {
    const stat = await fsPromises.stat(target);
    if (!stat.isFile()) return new NextResponse(null, { status: 404 });
    return new NextResponse(null, {
      status: 200,
      headers: buildHeaders(inferMimeType(target), stat.size),
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;
  const target = resolveMediaPath(segments);
  if (!target) return NextResponse.json({ error: 'File tidak ditemukan.' }, { status: 404 });

  let stat: fs.Stats;
  try {
    stat = await fsPromises.stat(target);
    if (!stat.isFile()) return NextResponse.json({ error: 'File tidak ditemukan.' }, { status: 404 });
  } catch {
    return NextResponse.json({ error: 'File tidak ditemukan.' }, { status: 404 });
  }

  const totalSize = stat.size;
  const contentType = inferMimeType(target);
  const rangeHeader = request.headers.get('range');

  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
    if (!match) {
      return new NextResponse(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${totalSize}` },
      });
    }

    let start = match[1] ? Number(match[1]) : 0;
    let end = match[2] ? Number(match[2]) : totalSize - 1;

    if (!match[1] && match[2]) {
      const suffixLength = Number(match[2]);
      start = Math.max(0, totalSize - suffixLength);
      end = totalSize - 1;
    }

    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= totalSize) {
      return new NextResponse(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${totalSize}` },
      });
    }

    end = Math.min(end, totalSize - 1);
    const chunkSize = end - start + 1;
    const nodeStream = fs.createReadStream(target, { start, end });
    const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;

    return new NextResponse(webStream, {
      status: 206,
      headers: buildHeaders(contentType, chunkSize, {
        'Content-Range': `bytes ${start}-${end}/${totalSize}`,
      }),
    });
  }

  const nodeStream = fs.createReadStream(target);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
  return new NextResponse(webStream, {
    status: 200,
    headers: buildHeaders(contentType, totalSize),
  });
}
