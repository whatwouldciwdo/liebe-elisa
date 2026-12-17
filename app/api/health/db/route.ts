import { NextResponse } from 'next/server';
import { ensureSchema, isDatabaseConfigured } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { configured: false, connected: false, error: 'DATABASE_URL belum diatur di .env.local.' },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    await ensureSchema();
    return NextResponse.json(
      { configured: true, connected: true },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal terhubung ke PostgreSQL.';
    return NextResponse.json(
      { configured: true, connected: false, error: message },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
