import { Pool, type PoolConfig, type QueryResult, type QueryResultRow } from 'pg';

const globalForDb = globalThis as unknown as {
  __liebePgPool?: Pool;
  __liebePgSchemaReady?: Promise<void>;
};

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Parse DATABASE_URL safely, including passwords containing unencoded `#` or `!`
 * (e.g. postgresql://admin:pass!word#@127.0.0.1:5432/app_db).
 */
export function parseDatabaseUrl(rawUrl: string): PoolConfig {
  const trimmed = rawUrl.trim().replace(/^['"]|['"]$/g, '');
  const match = /^postgres(?:ql)?:\/\/(.*)$/i.exec(trimmed);
  if (!match) {
    throw new Error('DATABASE_URL harus diawali dengan postgresql:// atau postgres://');
  }

  const rest = match[1];
  const atIndex = rest.lastIndexOf('@');
  if (atIndex === -1) {
    throw new Error('DATABASE_URL tidak valid (format: postgresql://user:password@host:port/database).');
  }

  const authPart = rest.slice(0, atIndex);
  const hostAndPath = rest.slice(atIndex + 1);

  const colonIndex = authPart.indexOf(':');
  const user = safeDecode(colonIndex === -1 ? authPart : authPart.slice(0, colonIndex));
  const password = colonIndex === -1 ? undefined : safeDecode(authPart.slice(colonIndex + 1));

  const slashIndex = hostAndPath.indexOf('/');
  const hostPortPart = slashIndex === -1 ? hostAndPath : hostAndPath.slice(0, slashIndex);
  const dbAndQuery = slashIndex === -1 ? '' : hostAndPath.slice(slashIndex + 1);

  const qIndex = dbAndQuery.indexOf('?');
  const database = safeDecode(qIndex === -1 ? dbAndQuery : dbAndQuery.slice(0, qIndex));
  const queryPart = qIndex === -1 ? '' : dbAndQuery.slice(qIndex + 1);

  let host = hostPortPart;
  let port = 5432;
  if (hostPortPart.startsWith('[')) {
    const closeBracket = hostPortPart.indexOf(']');
    host = hostPortPart.slice(1, closeBracket);
    const portStr = hostPortPart.slice(closeBracket + 2);
    if (portStr) port = Number(portStr);
  } else {
    const hostColon = hostPortPart.lastIndexOf(':');
    if (hostColon !== -1) {
      host = hostPortPart.slice(0, hostColon);
      port = Number(hostPortPart.slice(hostColon + 1));
    }
  }

  if (!host || !database || !Number.isFinite(port)) {
    throw new Error('DATABASE_URL tidak lengkap (periksa host, port, dan nama database).');
  }

  const params = new URLSearchParams(queryPart);
  const sslMode = params.get('sslmode')?.toLowerCase();
  const ssl =
    sslMode === 'require' || sslMode === 'verify-ca' || sslMode === 'verify-full'
      ? { rejectUnauthorized: sslMode !== 'require' }
      : false;

  return {
    host,
    port,
    user: user || undefined,
    password,
    database,
    ssl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  };
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getPool(): Pool {
  if (!globalForDb.__liebePgPool) {
    const raw = process.env.DATABASE_URL;
    if (!raw?.trim()) {
      throw new Error('DATABASE_URL belum diatur di environment server (.env.local).');
    }
    globalForDb.__liebePgPool = new Pool(parseDatabaseUrl(raw));
  }
  return globalForDb.__liebePgPool;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS public.songs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  album TEXT NOT NULL DEFAULT '',
  year TEXT NOT NULL DEFAULT '',
  duration INTEGER NOT NULL DEFAULT 0,
  playlist_key TEXT NOT NULL DEFAULT '123',
  audio_url TEXT NOT NULL,
  artwork_url TEXT NOT NULL DEFAULT '',
  lyrics TEXT NOT NULL DEFAULT '',
  links JSONB NOT NULL DEFAULT '{}'::jsonb,
  sort_order INTEGER
);

ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS sort_order INTEGER;

CREATE INDEX IF NOT EXISTS songs_playlist_created_idx
  ON public.songs (playlist_key, created_at DESC);

CREATE INDEX IF NOT EXISTS songs_playlist_sort_idx
  ON public.songs (playlist_key, sort_order ASC NULLS FIRST, created_at DESC);

CREATE TABLE IF NOT EXISTS public.memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  month TEXT NOT NULL CHECK (month ~ '^202[567]-(0[1-9]|1[0-2])$' AND month >= '2025-12' AND month <= '2027-01'),
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 120),
  caption TEXT NOT NULL DEFAULT '' CHECK (length(caption) <= 1000),
  image_url TEXT NOT NULL,
  storage_path TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS memories_month_idx
  ON public.memories (month, created_at);
`;

export async function ensureSchema(): Promise<void> {
  if (!globalForDb.__liebePgSchemaReady) {
    const pool = getPool();
    globalForDb.__liebePgSchemaReady = pool.query(SCHEMA_SQL).then(() => undefined).catch((err) => {
      globalForDb.__liebePgSchemaReady = undefined;
      throw err;
    });
  }
  return globalForDb.__liebePgSchemaReady;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  await ensureSchema();
  return getPool().query<T>(text, params);
}
