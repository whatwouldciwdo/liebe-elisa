import fs from 'node:fs/promises';
import path from 'node:path';

export type MediaBucket = 'songs-audio' | 'songs-covers' | 'memories';

const ALLOWED_BUCKETS = new Set<string>(['songs-audio', 'songs-covers', 'memories']);

export function getUploadRoot(): string {
  const configured = process.env.UPLOAD_DIR?.trim();
  if (configured) {
    return path.resolve(/*turbopackIgnore: true*/ configured);
  }
  return path.join(/*turbopackIgnore: true*/ process.cwd(), 'uploads');
}

function sanitizeSegments(segments: string[]): string[] | null {
  if (!segments.length) return null;
  const cleaned: string[] = [];
  for (const raw of segments) {
    const seg = raw.trim();
    if (!seg || seg === '.' || seg === '..' || seg.includes('\0') || seg.includes('/') || seg.includes('\\')) {
      return null;
    }
    cleaned.push(seg);
  }
  return cleaned;
}

export function resolveMediaPath(segments: string[]): string | null {
  const cleaned = sanitizeSegments(segments);
  if (!cleaned || cleaned.length < 2) return null;
  if (!ALLOWED_BUCKETS.has(cleaned[0])) return null;

  const root = getUploadRoot();
  const target = path.resolve(root, ...cleaned);
  if (target !== root && !target.startsWith(root + path.sep)) {
    return null;
  }
  return target;
}

export async function saveUploadedMedia(
  bucket: MediaBucket,
  relativeSegments: string[],
  bytes: Buffer
): Promise<{ storagePath: string; publicUrl: string }> {
  const cleaned = sanitizeSegments([bucket, ...relativeSegments]);
  if (!cleaned) {
    throw new Error('Path file upload tidak valid.');
  }

  const target = resolveMediaPath(cleaned);
  if (!target) {
    throw new Error('Lokasi penyimpanan upload tidak diizinkan.');
  }

  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, bytes);

  const storagePath = cleaned.join('/');
  const publicUrl = `/api/media/${cleaned.map(encodeURIComponent).join('/')}`;
  return { storagePath, publicUrl };
}

export async function removeUploadedMedia(storagePath: string): Promise<void> {
  const segments = storagePath.split('/').filter(Boolean);
  const target = resolveMediaPath(segments);
  if (!target) return;
  try {
    await fs.unlink(target);
  } catch {
    // Ignore if already removed
  }
}

export function inferMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase().replace(/^\./, '');
  switch (ext) {
    case 'mp3':
      return 'audio/mpeg';
    case 'm4a':
    case 'mp4a':
    case 'mp4':
      return 'audio/mp4';
    case 'wav':
      return 'audio/wav';
    case 'ogg':
      return 'audio/ogg';
    case 'aac':
      return 'audio/aac';
    case 'flac':
      return 'audio/flac';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    default:
      return 'application/octet-stream';
  }
}
