-- PostgreSQL 17 setup for Liebe (songs + memories)
-- Tables are also auto-created by lib/db.ts on first request.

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
