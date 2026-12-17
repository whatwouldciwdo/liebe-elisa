import { NextResponse } from 'next/server';
import { isDatabaseConfigured, query } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { data: [], error: 'DATABASE_URL belum dikonfigurasi di .env.local.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const result = await query('SELECT * FROM public.memories ORDER BY created_at ASC');
    return NextResponse.json(
      { data: result.rows },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal mengambil data memories dari PostgreSQL.';
    return NextResponse.json({ data: [], error: message }, { status: 500 });
  }
}
