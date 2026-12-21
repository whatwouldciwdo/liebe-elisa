import { NextRequest, NextResponse } from 'next/server';
import { isDatabaseConfigured, query } from '@/lib/db';

export const runtime = 'nodejs';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PUT(request: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: 'DATABASE_URL belum dikonfigurasi di .env.local.' },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const playlistKey =
      typeof body?.playlist_key === 'string' ? body.playlist_key.trim() : '';
    const rawIds: unknown = body?.ordered_ids;

    if (!playlistKey) {
      return NextResponse.json({ error: 'playlist_key wajib diisi.' }, { status: 400 });
    }

    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      return NextResponse.json(
        { error: 'ordered_ids wajib berupa array ID lagu.' },
        { status: 400 }
      );
    }

    const orderedIds: string[] = [];
    const seen = new Set<string>();
    for (const item of rawIds) {
      if (typeof item !== 'string' || !UUID_REGEX.test(item)) {
        return NextResponse.json(
          { error: 'Terdapat ID lagu tidak valid pada ordered_ids.' },
          { status: 400 }
        );
      }
      if (!seen.has(item)) {
        seen.add(item);
        orderedIds.push(item);
      }
    }

    await query(
      `UPDATE public.songs AS s
       SET sort_order = ordered.pos - 1
       FROM unnest($1::uuid[]) WITH ORDINALITY AS ordered(id, pos)
       WHERE s.id = ordered.id AND s.playlist_key = $2`,
      [orderedIds, playlistKey]
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Gagal menyimpan urutan lagu ke PostgreSQL.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
