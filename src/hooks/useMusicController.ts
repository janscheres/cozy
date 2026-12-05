import { useCallback, useEffect, useRef, useState } from 'react';
import { DEMO_CATALOG } from '../data/demoTracks';
import {
  addTrackToSpotifyQueue,
  fetchSpotifyDevices,
  fetchSpotifyState,
  fetchUserPlaylists,
  playSpotifyContext,
  searchSpotifyTracks,
  setSpotifyVolume,
  skipSpotifyTrack,
  toggleSpotifyPlayback,
  transferSpotifyPlayback,
} from '../lib/spotifyApi';
import { isSpotifyAuthenticated } from '../lib/spotifyAuth';
import { AppMode, PlaybackState, Playlist, SpotifyDevice, Track } from '../types';

const DEMO_PLAYLISTS: Playlist[] = [
  {
    id: 'demo-pl-1',
    uri: 'spotify:playlist:demo1',
    name: 'Midnight Hearth',
    image: DEMO_CATALOG[0].albumArt,
    trackCount: 38,
    owner: 'Cozy',
  },
  {
    id: 'demo-pl-2',
    uri: 'spotify:playlist:demo2',
    name: 'Rainy Evening Jazz',
    image: DEMO_CATALOG[3].albumArt,
    trackCount: 52,
    owner: 'Cozy',
  },
  {
    id: 'demo-pl-3',
    uri: 'spotify:playlist:demo3',
    name: 'Ambient Drift',
    image: DEMO_CATALOG[1].albumArt,
    trackCount: 29,
    owner: 'Cozy',
  },
  {
    id: 'demo-pl-4',
    uri: 'spotify:playlist:demo4',
    name: 'Acoustic Glow',
    image: DEMO_CATALOG[5].albumArt,
    trackCount: 44,
    owner: 'Cozy',
  },
];

const DEMO_DEVICES: SpotifyDevice[] = [
  {
    id: 'demo-living',
    name: 'Living Room Speakers',
    type: 'Speaker',
    isActive: true,
    volumePercent: 68,
  },
  {
    id: 'demo-ipad',
    name: 'iPad Pro',
    type: 'Tablet',
    isActive: false,
    volumePercent: 54,
  },
];

function makeInitialDemoState(): PlaybackState {
  return {
    isPlaying: true,
    currentTrack: DEMO_CATALOG[0],
    progressMs: 64000,
    deviceId: 'demo-living',
    deviceName: 'Living Room Speakers (Demo)',
    volumePercent: 68,
    queue: DEMO_CATALOG.slice(1, 5),
  };
}

export function useMusicController(mode: AppMode) {
  const [state, setState] = useState<PlaybackState>(makeInitialDemoState);
  const [devices, setDevices] = useState<SpotifyDevice[]>(DEMO_DEVICES);
  const [playlists, setPlaylists] = useState<Playlist[]>(DEMO_PLAYLISTS);
  const [playlistsNeedReauth, setPlaylistsNeedReauth] = useState(false);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastQueuedId, setLastQueuedId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const historyRef = useRef<Track[]>([]);
  const demoStateRef = useRef<PlaybackState>(makeInitialDemoState());
  const volumeTimerRef = useRef<number | null>(null);

  const refreshSpotify = useCallback(async () => {
    if (!isSpotifyAuthenticated()) {
      setError('Connect Spotify in the Spotify tab to control your active device.');
      return;
    }
    try {
      setIsSyncing(true);
      const next = await fetchSpotifyState();
      setState(next);
      setError(null);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'NO_ACTIVE_DEVICE') {
        setError('Open Spotify on your phone, Mac, or speakers to wake playback.');
      } else if (code === 'PREMIUM_REQUIRED') {
        setError('Spotify Premium is required for remote playback & queue control.');
      } else if (code === 'NOT_AUTHENTICATED') {
        setError('Spotify session expired. Reconnect in the Spotify tab.');
      } else {
        setError('Unable to reach Spotify right now.');
      }
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const refreshDevices = useCallback(async () => {
    if (mode === 'demo') {
      setDevices(DEMO_DEVICES);
      return;
    }
    if (!isSpotifyAuthenticated()) return;
    try {
      const list = await fetchSpotifyDevices();
      setDevices(list);
    } catch {
      // ignore transient device lookup failures
    }
  }, [mode]);

  const refreshPlaylists = useCallback(async () => {
    if (mode === 'demo') {
      setPlaylists(DEMO_PLAYLISTS);
      setPlaylistsNeedReauth(false);
      return;
    }
    if (!isSpotifyAuthenticated()) {
      setPlaylists([]);
      return;
    }
    try {
      const list = await fetchUserPlaylists();
      setPlaylists(list);
      setPlaylistsNeedReauth(false);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'PREMIUM_REQUIRED' || code === 'NEEDS_PLAYLIST_SCOPE') {
        setPlaylistsNeedReauth(true);
      }
    }
  }, [mode]);

  useEffect(() => {
    setError(null);
    if (mode === 'demo') {
      setState(demoStateRef.current);
      setDevices(DEMO_DEVICES);
      setPlaylists(DEMO_PLAYLISTS);
      setPlaylistsNeedReauth(false);
      return;
    }

    refreshSpotify();
    refreshDevices();
    refreshPlaylists();
    const poll = window.setInterval(refreshSpotify, 4500);
    return () => window.clearInterval(poll);
  }, [mode, refreshSpotify, refreshDevices, refreshPlaylists]);

  // Smooth progress interpolation (ticks every 500ms)
  useEffect(() => {
    const tick = window.setInterval(() => {
      setState((prev) => {
        if (!prev.isPlaying || !prev.currentTrack) return prev;
        const nextProgress = prev.progressMs + 500;

        if (mode === 'demo' && nextProgress >= prev.currentTrack.durationMs) {
          const [nextTrack, ...restQueue] = prev.queue;
          if (nextTrack) {
            historyRef.current = [...historyRef.current, prev.currentTrack].slice(-12);
            const fallback =
              restQueue.length < 3
                ? DEMO_CATALOG.filter(
                    (t) =>
                      t.id !== nextTrack.id &&
                      !restQueue.some((q) => q.id === t.id)
                  ).slice(0, 1)
                : [];
            const updated: PlaybackState = {
              ...prev,
              currentTrack: nextTrack,
              progressMs: 0,
              queue: [...restQueue, ...fallback],
            };
            demoStateRef.current = updated;
            return updated;
          }
          const restarted = { ...prev, progressMs: 0 };
          demoStateRef.current = restarted;
          return restarted;
        }

        const clamped = Math.min(nextProgress, prev.currentTrack.durationMs);
        const updated = { ...prev, progressMs: clamped };
        if (mode === 'demo') {
          demoStateRef.current = updated;
        }
        return updated;
      });
    }, 500);

    return () => window.clearInterval(tick);
  }, [mode]);

  const searchTracks = useCallback(
    async (query: string): Promise<Track[]> => {
      const q = query.trim().toLowerCase();
      if (mode === 'demo') {
        if (!q) return DEMO_CATALOG.slice(0, 8);
        return DEMO_CATALOG.filter(
          (t) =>
            t.name.toLowerCase().includes(q) ||
            t.artist.toLowerCase().includes(q) ||
            t.album.toLowerCase().includes(q)
        );
      }

      if (!q) return [];
      try {
        return await searchSpotifyTracks(query);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Search failed');
        return [];
      }
    },
    [mode]
  );

  const queueTrack = useCallback(
    async (track: Track) => {
      setError(null);
      if (mode === 'demo') {
        const queuedItem: Track = {
          ...track,
          id: `${track.id}-${Date.now()}`,
        };
        setState((prev) => {
          const updated = { ...prev, queue: [queuedItem, ...prev.queue] };
          demoStateRef.current = updated;
          return updated;
        });
        setLastQueuedId(queuedItem.id);
        window.setTimeout(() => setLastQueuedId(null), 2200);
        return;
      }

      try {
        await addTrackToSpotifyQueue(track.uri);
        setLastQueuedId(track.id);
        window.setTimeout(() => setLastQueuedId(null), 2200);
        window.setTimeout(refreshSpotify, 650);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not queue track');
      }
    },
    [mode, refreshSpotify]
  );

  const togglePlay = useCallback(async () => {
    setError(null);
    if (mode === 'demo') {
      setState((prev) => {
        const updated = { ...prev, isPlaying: !prev.isPlaying };
        demoStateRef.current = updated;
        return updated;
      });
      return;
    }

    try {
      await toggleSpotifyPlayback(state.isPlaying);
      setState((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
      window.setTimeout(refreshSpotify, 550);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Playback control failed');
    }
  }, [mode, state.isPlaying, refreshSpotify]);

  const pausePlayback = useCallback(async () => {
    if (mode === 'demo') {
      setState((prev) => {
        const updated = { ...prev, isPlaying: false };
        demoStateRef.current = updated;
        return updated;
      });
      return;
    }

    try {
      await toggleSpotifyPlayback(true);
      setState((prev) => ({ ...prev, isPlaying: false }));
    } catch {
      // ignore if already paused or no active device
    }
  }, [mode]);

  const skip = useCallback(
    async (direction: 'next' | 'previous') => {
      setError(null);
      if (mode === 'demo') {
        setState((prev) => {
          if (direction === 'next') {
            const [nextTrack, ...rest] = prev.queue;
            if (!nextTrack) return { ...prev, progressMs: 0 };
            if (prev.currentTrack) {
              historyRef.current = [...historyRef.current, prev.currentTrack].slice(-12);
            }
            const refill =
              rest.length < 3
                ? DEMO_CATALOG.filter(
                    (t) =>
                      t.name !== nextTrack.name && !rest.some((r) => r.name === t.name)
                  ).slice(0, 1)
                : [];
            const updated: PlaybackState = {
              ...prev,
              isPlaying: true,
              currentTrack: nextTrack,
              progressMs: 0,
              queue: [...rest, ...refill],
            };
            demoStateRef.current = updated;
            return updated;
          } else {
            if (prev.progressMs > 4000 || historyRef.current.length === 0) {
              const restarted = { ...prev, progressMs: 0 };
              demoStateRef.current = restarted;
              return restarted;
            }
            const previousTrack = historyRef.current[historyRef.current.length - 1];
            historyRef.current = historyRef.current.slice(0, -1);
            const updated: PlaybackState = {
              ...prev,
              isPlaying: true,
              currentTrack: previousTrack,
              progressMs: 0,
              queue: prev.currentTrack ? [prev.currentTrack, ...prev.queue] : prev.queue,
            };
            demoStateRef.current = updated;
            return updated;
          }
        });
        return;
      }

      try {
        await skipSpotifyTrack(direction);
        window.setTimeout(refreshSpotify, 650);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Skip failed');
      }
    },
    [mode, refreshSpotify]
  );

  const setVolume = useCallback(
    (nextVol: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(nextVol)));
      setState((prev) => {
        const updated = { ...prev, volumePercent: clamped };
        if (mode === 'demo') {
          demoStateRef.current = updated;
        }
        return updated;
      });

      if (mode === 'demo') return;

      if (volumeTimerRef.current) {
        window.clearTimeout(volumeTimerRef.current);
      }
      volumeTimerRef.current = window.setTimeout(async () => {
        try {
          await setSpotifyVolume(clamped);
          setError(null);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Volume control unavailable on this device');
        }
      }, 140);
    },
    [mode]
  );

  const transferDevice = useCallback(
    async (device: SpotifyDevice) => {
      setError(null);
      if (mode === 'demo') {
        setDevices((prev) => prev.map((d) => ({ ...d, isActive: d.id === device.id })));
        setState((prev) => {
          const updated = {
            ...prev,
            deviceId: device.id,
            deviceName: `${device.name} (Demo)`,
            volumePercent: device.volumePercent ?? prev.volumePercent,
          };
          demoStateRef.current = updated;
          return updated;
        });
        return;
      }

      try {
        await transferSpotifyPlayback(device.id);
        setState((prev) => ({
          ...prev,
          deviceId: device.id,
          deviceName: device.name,
          volumePercent: device.volumePercent ?? prev.volumePercent,
        }));
        window.setTimeout(() => {
          refreshSpotify();
          refreshDevices();
        }, 650);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not switch speaker');
      }
    },
    [mode, refreshSpotify, refreshDevices]
  );

  const playPlaylist = useCallback(
    async (playlist: Playlist) => {
      setError(null);
      setActivePlaylistId(playlist.id);

      if (mode === 'demo') {
        const shuffled = [...DEMO_CATALOG].sort(() => Math.random() - 0.5);
        setState((prev) => {
          const updated: PlaybackState = {
            ...prev,
            isPlaying: true,
            currentTrack: shuffled[0],
            progressMs: 0,
            queue: shuffled.slice(1, 5),
          };
          demoStateRef.current = updated;
          return updated;
        });
        return;
      }

      try {
        await playSpotifyContext(playlist.uri);
        window.setTimeout(refreshSpotify, 750);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not start playlist');
      }
    },
    [mode, refreshSpotify]
  );

  return {
    state,
    devices,
    playlists,
    playlistsNeedReauth,
    activePlaylistId,
    error,
    isSyncing,
    lastQueuedId,
    searchTracks,
    queueTrack,
    togglePlay,
    pausePlayback,
    skip,
    setVolume,
    refreshDevices,
    refreshPlaylists,
    transferDevice,
    playPlaylist,
    refreshSpotify,
  };
}
