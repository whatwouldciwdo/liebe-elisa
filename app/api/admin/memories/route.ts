import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { isAdmin, sameOrigin } from '@/lib/adminSession';
import { isDatabaseConfigured, query } from '@/lib/db';
import { removeUploadedMedia, saveUploadedMedia } from '@/lib/localMedia';
import { MEMORY_MONTHS } from '@/lib/memories';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Origin tidak diizinkan.' }, { status: 403 });
  if (!isAdmin(request)) return NextResponse.json({ error: 'Sesi habis. Login admin terlebih dahulu.' }, { status: 401 });
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Isi DATABASE_URL di environment server lalu restart aplikasi.' }, { status: 503 });
  }
  const limit = 11 * 1024 * 1024;
  if (Number(request.headers.get('content-length')) > limit) return NextResponse.json({ error: 'Foto maksimal 10 MB.' }, { status: 413 });
  try {
    // Bound streamed bodies too; Content-Length is not always provided by clients.
    const reader = request.body?.getReader();
    if (!reader) return NextResponse.json({ error: 'Data upload kosong.' }, { status: 400 });
    const chunks: Uint8Array[] = [];
    let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) { await reader.cancel(); return NextResponse.json({ error: 'Foto maksimal 10 MB.' }, { status: 413 }); }
      chunks.push(value);
    }
    const bytes = Buffer.concat(chunks);
    const form = await new Response(bytes, { headers: { 'Content-Type': request.headers.get('content-type') || '' } }).formData();
    const file = form.get('file');
    const month = String(form.get('month') || '');
    const title = String(form.get('title') || '').trim();
    const caption = String(form.get('caption') || '').trim();
    const types: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
    if (!(file instanceof File) || !types[file.type] || !file.size || file.size > 10 * 1024 * 1024 ||
      !MEMORY_MONTHS.some(item => item.key === month) || !title || title.length > 120 || caption.length > 1000) {
      return NextResponse.json({ error: 'Periksa bulan, judul, caption, dan foto JPG/PNG/WebP maksimal 10 MB.' }, { status: 400 });
    }
    const image = Buffer.from(await file.arrayBuffer());
    const valid = file.type === 'image/jpeg' ? image.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
      : file.type === 'image/png' ? image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : image.toString('ascii', 0, 4) === 'RIFF' && image.toString('ascii', 8, 12) === 'WEBP';
    if (!valid) return NextResponse.json({ error: 'Isi file tidak sesuai format foto.' }, { status: 400 });

    const filename = `${randomUUID()}.${types[file.type]}`;
    const { storagePath, publicUrl } = await saveUploadedMedia('memories', ['admin', month, filename], image);

    try {
      const result = await query(
        `INSERT INTO public.memories (month, title, caption, image_url, storage_path)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [month, title, caption, publicUrl, storagePath]
      );
      return NextResponse.json({ data: result.rows[0] }, { status: 201 });
    } catch (dbErr) {
      await removeUploadedMedia(storagePath);
      const message = dbErr instanceof Error ? dbErr.message : 'Database error';
      return NextResponse.json({ error: `Simpan memories gagal: ${message}` }, { status: 502 });
    }
  } catch {
    return NextResponse.json({ error: 'Upload gagal. Periksa format file, konfigurasi server, dan koneksi PostgreSQL.' }, { status: 400 });
  }
}
