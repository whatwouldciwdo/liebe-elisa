#!/usr/bin/env node
/**
 * One-time migration script: Supabase (songs + memories + optional storage files) -> PostgreSQL + UPLOAD_DIR.
 *
 * Usage (on VPS or locally, with .env.local containing DATABASE_URL and old NEXT_PUBLIC_SUPABASE_URL/KEY):
 *   node scripts/migrate-supabase-to-pg.mjs
 *   node scripts/migrate-supabase-to-pg.mjs --download-media   # also downloads Supabase Storage files into UPLOAD_DIR
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';

const { Pool } = pg;

async function loadEnvFile(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore missing env file
  }
}

function safeDecode(v) {
  try { return decodeURIComponent(v); } catch { return v; }
}

function parseDatabaseUrl(rawUrl) {
  const trimmed = rawUrl.trim().replace(/^['"]|['"]$/g, '');
  const match = /^postgres(?:ql)?:\/\/(.*)$/i.exec(trimmed);
  if (!match) throw new Error('Invalid DATABASE_URL');
  const rest = match[1];
  const atIndex = rest.lastIndexOf('@');
  const auth = rest.slice(0, atIndex);
  const hostPath = rest.slice(atIndex + 1);
  const colon = auth.indexOf(':');
  const user = safeDecode(colon === -1 ? auth : auth.slice(0, colon));
  const password = colon === -1 ? undefined : safeDecode(auth.slice(colon + 1));
  const slash = hostPath.indexOf('/');
  const hostPort = slash === -1 ? hostPath : hostPath.slice(0, slash);
  const dbQuery = slash === -1 ? '' : hostPath.slice(slash + 1);
  const q = dbQuery.indexOf('?');
  const database = safeDecode(q === -1 ? dbQuery : dbQuery.slice(0, q));
  const hc = hostPort.lastIndexOf(':');
  const host = hc === -1 ? hostPort : hostPort.slice(0, hc);
  const port = hc === -1 ? 5432 : Number(hostPort.slice(hc + 1));
  return { host, port, user, password, database };
}

async function maybeDownloadMedia(url, bucket, uploadRoot, downloadMedia) {
  if (!downloadMedia || !url || !/^https?:\/\//i.test(url)) return url;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return url;
  const relPath = decodeURIComponent(url.slice(idx + marker.length).split('?')[0]);
  const segments = relPath.split('/').filter(Boolean);
  if (!segments.length || segments.some((s) => s === '.' || s === '..')) return url;

  const target = path.resolve(uploadRoot, bucket, ...segments);
  if (!target.startsWith(uploadRoot + path.sep)) return url;

  const res = await fetch(url);
  if (!res.ok) {
    console.warn(`  ! Failed to download ${url} (${res.status}), keeping original URL`);
    return url;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, buf);
  return `/api/media/${[bucket, ...segments].map(encodeURIComponent).join('/')}`;
}

async function main() {
  await loadEnvFile(path.resolve(process.cwd(), '.env.local'));
  await loadEnvFile(path.resolve(process.cwd(), '.env'));

  const downloadMedia = process.argv.includes('--download-media');
  const dbUrl = process.env.DATABASE_URL;
  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const uploadRoot = path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'));

  if (!dbUrl) throw new Error('DATABASE_URL is missing in environment / .env.local');
  if (!sbUrl || !sbKey) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE key are required to read legacy data');

  const supabase = createClient(sbUrl, sbKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const pool = new Pool(parseDatabaseUrl(dbUrl));

  try {
    const schemaSql = await fs.readFile(path.resolve(process.cwd(), 'public/data/postgres-setup.sql'), 'utf8');
    await pool.query(schemaSql);
    console.log('✓ PostgreSQL schema ready');

    // 1. Migrate songs
    const { data: songs, error: songsErr } = await supabase.from('songs').select('*');
    if (songsErr) {
      console.warn('! Could not read songs from Supabase:', songsErr.message);
    } else {
      let count = 0;
      for (const s of songs || []) {
        const audioUrl = await maybeDownloadMedia(s.audio_url, 'songs-audio', uploadRoot, downloadMedia);
        const artworkUrl = await maybeDownloadMedia(s.artwork_url, 'songs-covers', uploadRoot, downloadMedia);
        await pool.query(
          `INSERT INTO public.songs
            (id, created_at, title, artist, album, year, duration, playlist_key, audio_url, artwork_url, lyrics, links)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)
           ON CONFLICT (id) DO NOTHING`,
          [
            s.id,
            s.created_at || new Date().toISOString(),
            s.title,
            s.artist,
            s.album || '',
            s.year || '',
            s.duration || 0,
            s.playlist_key || '123',
            audioUrl,
            artworkUrl || '',
            s.lyrics || '',
            JSON.stringify(s.links || {}),
          ]
        );
        count++;
      }
      console.log(`✓ Migrated ${count} songs`);
    }

    // 2. Migrate memories
    const { data: memories, error: memErr } = await supabase.from('memories').select('*');
    if (memErr) {
      console.warn('! Could not read memories from Supabase:', memErr.message);
    } else {
      let count = 0;
      for (const m of memories || []) {
        const imageUrl = await maybeDownloadMedia(m.image_url, 'memories', uploadRoot, downloadMedia);
        const storagePath = imageUrl.startsWith('/api/media/')
          ? decodeURIComponent(imageUrl.slice('/api/media/'.length))
          : m.storage_path;
        await pool.query(
          `INSERT INTO public.memories
            (id, month, title, caption, image_url, storage_path, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (id) DO NOTHING`,
          [
            m.id,
            m.month,
            m.title,
            m.caption || '',
            imageUrl,
            storagePath,
            m.created_at || new Date().toISOString(),
          ]
        );
        count++;
      }
      console.log(`✓ Migrated ${count} memories`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
