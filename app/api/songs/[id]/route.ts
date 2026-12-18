import { NextRequest, NextResponse } from 'next/server';
import { isDatabaseConfigured, query } from '@/lib/db';

export const runtime = 'nodejs';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: 'DATABASE_URL belum dikonfigurasi di .env.local.' },
      { status: 503 }
    );
  }

  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: 'ID lagu tidak valid.' }, { status: 400 });
  }

  try {
    const body = await request.json();
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    const artist = typeof body?.artist === 'string' ? body.artist.trim() : '';
    const audioUrl = typeof body?.audio_url === 'string' ? body.audio_url.trim() : '';

    if (!title || !artist || !audioUrl) {
      return NextResponse.json(
        { error: 'Title, artist, dan audio_url wajib diisi.' },
        { status: 400 }
      );
    }

    const album = typeof body?.album === 'string' ? body.album.trim() : '';
    const year = typeof body?.year === 'string' ? body.year.trim() : '';
    const duration = Number.isFinite(Number(body?.duration))
      ? Math.max(0, Math.round(Number(body.duration)))
      : 0;
    const playlistKey =
      typeof body?.playlist_key === 'string' && body.playlist_key.trim()
        ? body.playlist_key.trim()
        : '123';
    const artworkUrl = typeof body?.artwork_url === 'string' ? body.artwork_url.trim() : '';
    const lyrics = typeof body?.lyrics === 'string' ? body.lyrics : '';
    const links =
      body?.links && typeof body.links === 'object' && !Array.isArray(body.links)
        ? body.links
        : {};

    const result = await query(
      `UPDATE public.songs
       SET title = $1,
           artist = $2,
           album = $3,
           year = $4,
           duration = $5,
           playlist_key = $6,
           audio_url = $7,
           artwork_url = $8,
           lyrics = $9,
           links = $10::jsonb
       WHERE id = $11
       RETURNING *`,
      [
        title,
        artist,
        album,
        year,
        duration,
        playlistKey,
        audioUrl,
        artworkUrl,
        lyrics,
        JSON.stringify(links),
        id,
      ]
    );

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Lagu tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ data: result.rows[0] });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memperbarui lagu di PostgreSQL.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { success: false, error: 'DATABASE_URL belum dikonfigurasi di .env.local.' },
      { status: 503 }
    );
  }

  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ success: false, error: 'ID lagu tidak valid.' }, { status: 400 });
  }

  try {
    await query('DELETE FROM public.songs WHERE id = $1', [id]);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menghapus lagu dari PostgreSQL.';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
