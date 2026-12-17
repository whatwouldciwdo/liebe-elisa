import { NextRequest, NextResponse } from 'next/server';
import { saveUploadedMedia, type MediaBucket } from '@/lib/localMedia';

export const runtime = 'nodejs';

const MAX_AUDIO_BYTES = 50 * 1024 * 1024;
const MAX_COVER_BYTES = 10 * 1024 * 1024;

const ALLOWED_AUDIO_EXT = new Set(['mp3', 'wav', 'm4a', 'mp4a', 'mp4', 'ogg', 'aac', 'flac']);
const ALLOWED_COVER_EXT = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const bucketRaw = String(form.get('bucket') || '').trim();
    const file = form.get('file');

    if (bucketRaw !== 'songs-audio' && bucketRaw !== 'songs-covers') {
      return NextResponse.json({ error: 'Bucket upload tidak valid.' }, { status: 400 });
    }
    const bucket: MediaBucket = bucketRaw;

    if (!(file instanceof File) || !file.size) {
      return NextResponse.json({ error: 'File upload kosong atau tidak valid.' }, { status: 400 });
    }

    const maxBytes = bucket === 'songs-audio' ? MAX_AUDIO_BYTES : MAX_COVER_BYTES;
    if (file.size > maxBytes) {
      return NextResponse.json(
        { error: `Ukuran file terlalu besar (maksimal ${Math.round(maxBytes / (1024 * 1024))} MB).` },
        { status: 413 }
      );
    }

    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'file';
    const ext = cleanName.split('.').pop()?.toLowerCase() || '';

    if (bucket === 'songs-audio' && !ALLOWED_AUDIO_EXT.has(ext) && !file.type.startsWith('audio/')) {
      return NextResponse.json({ error: 'Format file audio tidak didukung.' }, { status: 400 });
    }
    if (bucket === 'songs-covers' && !ALLOWED_COVER_EXT.has(ext) && !file.type.startsWith('image/')) {
      return NextResponse.json({ error: 'Format file cover tidak didukung.' }, { status: 400 });
    }

    const prefix = bucket === 'songs-audio' ? 'audio' : 'cover';
    const filename = `${prefix}_${Date.now()}_${cleanName}`;
    const bytes = Buffer.from(await file.arrayBuffer());
    if (!bytes.byteLength) {
      return NextResponse.json({ error: 'File kosong.' }, { status: 400 });
    }

    const { storagePath, publicUrl } = await saveUploadedMedia(bucket, [filename], bytes);
    return NextResponse.json({ url: publicUrl, path: storagePath }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upload file gagal.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
