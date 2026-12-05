export type ResolvedStyle = 'mirror' | 'glass';

export type AppMode = 'demo' | 'spotify';

export interface Track {
  id: string;
  uri: string;
  name: string;
  artist: string;
  album: string;
  durationMs: number;
  albumArt?: string;
  accentColor?: string;
}

export interface Playlist {
  id: string;
  uri: string;
  name: string;
  image?: string;
  trackCount: number;
  owner: string;
}

export interface SpotifyDevice {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
  volumePercent: number | null;
}

export interface PlaybackState {
  isPlaying: boolean;
  currentTrack: Track | null;
  progressMs: number;
  deviceId: string | null;
  deviceName: string | null;
  volumePercent: number | null;
  queue: Track[];
}

export interface FireplacePreset {
  id: string;
  title: string;
  subtitle: string;
  youtubeId: string;
}
