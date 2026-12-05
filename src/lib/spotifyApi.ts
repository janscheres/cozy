import { PlaybackState, Playlist, SpotifyDevice, Track } from '../types';
import { getValidAccessToken } from './spotifyAuth';

const API_BASE = 'https://api.spotify.com/v1';

interface SpotifyRawTrack {
  id?: string;
  uri?: string;
  name?: string;
  duration_ms?: number;
  artists?: Array<{ name: string }>;
  album?: {
    name?: string;
    images?: Array<{ url: string; width?: number }>;
  };
}

interface SpotifyRawDevice {
  id?: string | null;
  name?: string;
  type?: string;
  is_active?: boolean;
  volume_percent?: number | null;
}

function mapTrack(raw: SpotifyRawTrack | null | undefined): Track | null {
  if (!raw || !raw.id || !raw.name) return null;
  const images = raw.album?.images ?? [];
  const art = images[1]?.url || images[0]?.url;
  return {
    id: raw.id,
    uri: raw.uri || `spotify:track:${raw.id}`,
    name: raw.name,
    artist: raw.artists?.map((a) => a.name).join(', ') || 'Unknown Artist',
    album: raw.album?.name || '',
    durationMs: raw.duration_ms || 0,
    albumArt: art,
  };
}

async function spotifyFetch(path: string, init?: RequestInit): Promise<Response> {
  const token = await getValidAccessToken();
  if (!token) {
    throw new Error('NOT_AUTHENTICATED');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new Error('NOT_AUTHENTICATED');
  }
  if (res.status === 404) {
    throw new Error('NO_ACTIVE_DEVICE');
  }
  if (res.status === 403) {
    throw new Error('PREMIUM_REQUIRED');
  }

  return res;
}

export async function fetchSpotifyState(): Promise<PlaybackState> {
  const [playerRes, queueRes] = await Promise.all([
    spotifyFetch('/me/player'),
    spotifyFetch('/me/player/queue'),
  ]);

  let isPlaying = false;
  let progressMs = 0;
  let deviceId: string | null = null;
  let deviceName: string | null = null;
  let volumePercent: number | null = null;
  let currentTrack: Track | null = null;

  if (playerRes.status === 200) {
    const playerData = await playerRes.json();
    isPlaying = Boolean(playerData.is_playing);
    progressMs = playerData.progress_ms || 0;
    deviceId = playerData.device?.id || null;
    deviceName = playerData.device?.name || null;
    volumePercent =
      typeof playerData.device?.volume_percent === 'number'
        ? playerData.device.volume_percent
        : null;
    currentTrack = mapTrack(playerData.item);
  }

  let queue: Track[] = [];
  if (queueRes.status === 200) {
    const queueData = await queueRes.json();
    if (!currentTrack && queueData.currently_playing) {
      currentTrack = mapTrack(queueData.currently_playing);
    }
    const rawQueue: SpotifyRawTrack[] = Array.isArray(queueData.queue) ? queueData.queue : [];
    const mapped = rawQueue
      .map(mapTrack)
      .filter((t): t is Track => Boolean(t));
    queue = mapped.slice(0, 8);
  }

  return {
    isPlaying,
    currentTrack,
    progressMs,
    deviceId,
    deviceName,
    volumePercent,
    queue,
  };
}

export async function fetchSpotifyDevices(): Promise<SpotifyDevice[]> {
  const res = await spotifyFetch('/me/player/devices');
  if (!res.ok) return [];
  const data = await res.json();
  const raw: SpotifyRawDevice[] = Array.isArray(data.devices) ? data.devices : [];
  return raw
    .filter((d): d is SpotifyRawDevice & { id: string; name: string } =>
      Boolean(d.id && d.name)
    )
    .map((d) => ({
      id: d.id,
      name: d.name,
      type: d.type || 'Speaker',
      isActive: Boolean(d.is_active),
      volumePercent: typeof d.volume_percent === 'number' ? d.volume_percent : null,
    }));
}

export async function transferSpotifyPlayback(deviceId: string): Promise<void> {
  const res = await spotifyFetch('/me/player', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ device_ids: [deviceId], play: true }),
  });
  if (!res.ok && res.status !== 204) {
    throw new Error('Could not switch Spotify speaker.');
  }
}

export async function setSpotifyVolume(volumePercent: number): Promise<void> {
  const clamped = Math.max(0, Math.min(100, Math.round(volumePercent)));
  const res = await spotifyFetch(`/me/player/volume?volume_percent=${clamped}`, {
    method: 'PUT',
  });
  if (!res.ok && res.status !== 204) {
    throw new Error('This device does not support remote volume control.');
  }
}

export async function searchSpotifyTracks(query: string): Promise<Track[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const params = new URLSearchParams({
    q: trimmed,
    type: 'track',
    limit: '8',
  });

  const res = await spotifyFetch(`/search?${params.toString()}`);
  if (!res.ok) return [];
  const data = await res.json();
  const items: SpotifyRawTrack[] = data.tracks?.items || [];
  return items.map(mapTrack).filter((t): t is Track => Boolean(t));
}

export async function addTrackToSpotifyQueue(uri: string): Promise<void> {
  const params = new URLSearchParams({ uri });
  const res = await spotifyFetch(`/me/player/queue?${params.toString()}`, {
    method: 'POST',
  });
  if (!res.ok && res.status !== 204) {
    throw new Error('Could not queue track. Make sure a Spotify device is active.');
  }
}

export async function toggleSpotifyPlayback(currentlyPlaying: boolean): Promise<void> {
  const endpoint = currentlyPlaying ? '/me/player/pause' : '/me/player/play';
  const res = await spotifyFetch(endpoint, { method: 'PUT' });
  if (!res.ok && res.status !== 204) {
    throw new Error('Could not toggle playback on active device.');
  }
}

export async function skipSpotifyTrack(direction: 'next' | 'previous'): Promise<void> {
  const endpoint = direction === 'next' ? '/me/player/next' : '/me/player/previous';
  const res = await spotifyFetch(endpoint, { method: 'POST' });
  if (!res.ok && res.status !== 204) {
    throw new Error('Could not skip track on active device.');
  }
}

interface SpotifyRawPlaylist {
  id?: string;
  uri?: string;
  name?: string;
  images?: Array<{ url: string }>;
  tracks?: { total?: number };
  owner?: { display_name?: string };
}

export async function fetchUserPlaylists(): Promise<Playlist[]> {
  const res = await spotifyFetch('/me/playlists?limit=24');
  if (res.status === 403) {
    throw new Error('NEEDS_PLAYLIST_SCOPE');
  }
  if (!res.ok) {
    throw new Error('Could not load playlists.');
  }
  const data = await res.json();
  const items: SpotifyRawPlaylist[] = Array.isArray(data.items) ? data.items : [];
  return items
    .filter((p): p is SpotifyRawPlaylist & { id: string; uri: string; name: string } =>
      Boolean(p && p.id && p.uri && p.name)
    )
    .map((p) => ({
      id: p.id,
      uri: p.uri,
      name: p.name,
      image: p.images?.[0]?.url,
      trackCount: p.tracks?.total ?? 0,
      owner: p.owner?.display_name || 'Spotify',
    }));
}

export async function playSpotifyContext(contextUri: string): Promise<void> {
  const res = await spotifyFetch('/me/player/play', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ context_uri: contextUri }),
  });
  if (!res.ok && res.status !== 204) {
    throw new Error('Could not start playlist. Make sure a Spotify device is active.');
  }
}
