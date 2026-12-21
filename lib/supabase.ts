export interface DbSong {
  id: string;
  created_at?: string;
  title: string;
  artist: string;
  album?: string;
  year?: string;
  duration: number; // in seconds
  playlist_key: string; // '123', 'A', 'B', etc.
  audio_url: string;
  artwork_url?: string;
  lyrics?: string;
  links?: {
    spotify?: string;
    apple_music?: string;
    youtube?: string;
    [key: string]: string | undefined;
  };
  sort_order?: number | null;
}

// Kept for backward compatibility; live status is checked via /api/health/db.
export const isSupabaseConfigured = true;

async function uploadMediaFile(
  bucket: 'songs-audio' | 'songs-covers',
  file: File
): Promise<{ url: string; path: string; error?: string }> {
  const form = new FormData();
  form.set('bucket', bucket);
  form.set('file', file);

  try {
    const response = await fetch('/api/uploads', { method: 'POST', body: form });
    const result = await response.json().catch(() => ({ error: 'Upload failed. Check server upload limits.' }));
    if (!response.ok) {
      return { url: '', path: '', error: result.error || 'Upload failed.' };
    }
    return { url: String(result.url || ''), path: String(result.path || '') };
  } catch (err) {
    return {
      url: '',
      path: '',
      error: err instanceof Error ? err.message : 'Network error while uploading file.',
    };
  }
}

/**
 * Upload an audio file (.mp3, .wav, .m4a, .mp4a, etc.) to local server storage
 */
export async function uploadAudioFile(file: File): Promise<{ url: string; path: string; error?: string }> {
  return uploadMediaFile('songs-audio', file);
}

/**
 * Upload cover artwork (.jpg, .png, .webp, etc.) to local server storage
 */
export async function uploadCoverFile(file: File): Promise<{ url: string; path: string; error?: string }> {
  try {
    const bytes = await file.arrayBuffer();
    if (!bytes.byteLength) {
      return { url: '', path: '', error: 'The cover image is empty.' };
    }
    const snapshot = new File([bytes], file.name, { type: file.type });
    return uploadMediaFile('songs-covers', snapshot);
  } catch {
    return {
      url: '',
      path: '',
      error: 'Cannot read the cover file. Select the image again before uploading.',
    };
  }
}

/**
 * Insert a new song record into PostgreSQL via /api/songs
 */
export async function insertSong(
  song: Omit<DbSong, 'id' | 'created_at'>
): Promise<{ data?: DbSong; error?: string }> {
  try {
    const response = await fetch('/api/songs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: song.title,
        artist: song.artist,
        album: song.album || '',
        year: song.year || '',
        duration: song.duration || 0,
        playlist_key: song.playlist_key || '123',
        audio_url: song.audio_url,
        artwork_url: song.artwork_url || '',
        lyrics: song.lyrics || '',
        links: song.links || {},
      }),
    });
    const result = await response.json().catch(() => ({ error: 'Failed to save song.' }));
    if (!response.ok) {
      return { error: result.error || 'Failed to save song.' };
    }
    return { data: result.data as DbSong };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Network error saving song.' };
  }
}

/**
 * Fetch all uploaded songs from PostgreSQL via /api/songs
 */
export async function fetchSongs(playlistKey?: string): Promise<{ data: DbSong[]; error?: string }> {
  try {
    const params = new URLSearchParams();
    if (playlistKey && playlistKey !== 'ALL') {
      params.set('playlist_key', playlistKey);
    }
    const qs = params.toString();
    const response = await fetch(`/api/songs${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
    const result = await response.json().catch(() => ({ data: [], error: 'Failed to load songs.' }));
    if (!response.ok) {
      return { data: [], error: result.error || 'Failed to load songs.' };
    }
    return { data: Array.isArray(result.data) ? (result.data as DbSong[]) : [] };
  } catch (err) {
    return { data: [], error: err instanceof Error ? err.message : 'Network error loading songs.' };
  }
}

/**
 * Update an existing song record in PostgreSQL via PUT /api/songs/[id]
 */
export async function updateSong(
  id: string,
  song: Omit<DbSong, 'id' | 'created_at'>
): Promise<{ data?: DbSong; error?: string }> {
  try {
    const response = await fetch(`/api/songs/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: song.title,
        artist: song.artist,
        album: song.album || '',
        year: song.year || '',
        duration: song.duration || 0,
        playlist_key: song.playlist_key || '123',
        audio_url: song.audio_url,
        artwork_url: song.artwork_url || '',
        lyrics: song.lyrics || '',
        links: song.links || {},
      }),
    });
    const result = await response.json().catch(() => ({ error: 'Failed to update song.' }));
    if (!response.ok) {
      return { error: result.error || 'Failed to update song.' };
    }
    return { data: result.data as DbSong };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Network error updating song.' };
  }
}

/**
 * Save custom track ordering for a single playlist via PUT /api/songs/reorder
 */
export async function reorderSongs(
  playlistKey: string,
  orderedIds: string[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetch('/api/songs/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playlist_key: playlistKey,
        ordered_ids: orderedIds,
      }),
    });
    const result = await response.json().catch(() => ({ error: 'Failed to reorder songs.' }));
    if (!response.ok) {
      return { success: false, error: result.error || 'Failed to reorder songs.' };
    }
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Network error reordering songs.',
    };
  }
}

/**
 * Delete a song record from PostgreSQL via /api/songs/[id]
 */
export async function deleteSong(
  id: string,
  _audioUrl?: string,
  _artworkUrl?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetch(`/api/songs/${encodeURIComponent(id)}`, { method: 'DELETE' });
    const result = await response.json().catch(() => ({ success: false, error: 'Failed to delete song.' }));
    if (!response.ok) {
      return { success: false, error: result.error || 'Failed to delete song.' };
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Network error deleting song.' };
  }
}
