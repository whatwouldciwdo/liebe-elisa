import { NextRequest, NextResponse } from 'next/server';
import { isDatabaseConfigured, query } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { data: [], error: 'DATABASE_URL belum dikonfigurasi di .env.local.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const playlistKey = request.nextUrl.searchParams.get('playlist_key')?.trim();

  try {
    const result =
      playlistKey && playlistKey !== 'ALL'
        ? await query(
            'SELECT * FROM public.songs WHERE playlist_key = $1 ORDER BY sort_order ASC NULLS FIRST, created_at DESC',
            [playlistKey]
          )
        : await query(
            'SELECT * FROM public.songs ORDER BY sort_order ASC NULLS FIRST, created_at DESC'
          );

    return NextResponse.json(
      { data: result.rows },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal mengambil daftar lagu dari PostgreSQL.';
    return NextResponse.json({ data: [], error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: 'DATABASE_URL belum dikonfigurasi di .env.local.' },
      { status: 503 }
    );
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
    const duration = Number.isFinite(Number(body?.duration)) ? Math.max(0, Math.round(Number(body.duration))) : 0;
    const playlistKey = typeof body?.playlist_key === 'string' && body.playlist_key.trim() ? body.playlist_key.trim() : '123';
    const artworkUrl = typeof body?.artwork_url === 'string' ? body.artwork_url.trim() : '';
    const lyrics = typeof body?.lyrics === 'string' ? body.lyrics : '';
    const links = body?.links && typeof body.links === 'object' && !Array.isArray(body.links) ? body.links : {};

    const result = await query(
      `INSERT INTO public.songs
        (title, artist, album, year, duration, playlist_key, audio_url, artwork_url, lyrics, links)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
       RETURNING *`,
      [title, artist, album, year, duration, playlistKey, audioUrl, artworkUrl, lyrics, JSON.stringify(links)]
    );

    return NextResponse.json({ data: result.rows[0] }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menyimpan lagu ke PostgreSQL.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
