import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FireplaceCanvas } from './components/FireplaceCanvas';
import { MorphingPill, PillTab } from './components/MorphingPill';
import { WhisperQueue } from './components/WhisperQueue';
import { FIREPLACE_PRESETS } from './data/presets';
import { useMusicController } from './hooks/useMusicController';
import { useWakeLock } from './hooks/useWakeLock';
import { extractAccentColor } from './lib/extractAccentColor';
import { handleSpotifyCallback, isSpotifyAuthenticated } from './lib/spotifyAuth';
import { AppMode, ResolvedStyle } from './types';

const IDLE_MS = 6000;
const DEFAULT_ACCENT = '#e89552';

export function App() {
  const [appMode, setAppMode] = useState<AppMode>(() =>
    isSpotifyAuthenticated() ? 'spotify' : 'demo'
  );

  const [youtubeId, setYoutubeId] = useState<string>(() => {
    return localStorage.getItem('hearth.youtubeId') || FIREPLACE_PRESETS[0].youtubeId;
  });

  const [isPillOpen, setIsPillOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<PillTab>('search');
  const [isIdle, setIsIdle] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [accentColor, setAccentColor] = useState<string>(DEFAULT_ACCENT);

  // Sleep timer state
  const [sleepEndsAt, setSleepEndsAt] = useState<number | null>(null);
  const [sleepFadeWindowSec, setSleepFadeWindowSec] = useState<number>(60);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [isSleeping, setIsSleeping] = useState<boolean>(false);
  const preFadeVolumeRef = useRef<number | null>(null);
  const lastFadeStepRef = useRef<number>(-1);

  // Keep iPad awake while active; release Wake Lock once Sleep Timer finishes!
  useWakeLock(!isSleeping);

  const idleTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const music = useMusicController(appMode);

  // Keep stable refs for the sleep timer interval so 500ms progress ticks never reset it
  const setVolumeRef = useRef(music.setVolume);
  const pausePlaybackRef = useRef(music.pausePlayback);
  const currentVolRef = useRef(music.state.volumePercent);
  setVolumeRef.current = music.setVolume;
  pausePlaybackRef.current = music.pausePlayback;
  currentVolRef.current = music.state.volumePercent;

  const showToast = useCallback((message: string, durationMs = 2000) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, durationMs);
  }, []);

  // Extract ambient glow accent color from live album art
  useEffect(() => {
    const track = music.state.currentTrack;
    if (!track) {
      setAccentColor(DEFAULT_ACCENT);
      return;
    }
    if (track.accentColor) {
      setAccentColor(track.accentColor);
      return;
    }

    let cancelled = false;
    extractAccentColor(track.albumArt).then((hex) => {
      if (!cancelled) {
        setAccentColor(hex);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [music.state.currentTrack?.id, music.state.currentTrack?.albumArt, music.state.currentTrack?.accentColor]);

  // Handle Spotify PKCE redirect callback on initial mount
  useEffect(() => {
    handleSpotifyCallback().then(({ connected, error }) => {
      if (connected) {
        setAppMode('spotify');
        showToast('Spotify connected', 3000);
      } else if (error) {
        showToast(error, 4500);
      }
    });
  }, [showToast]);

  useEffect(() => {
    localStorage.setItem('hearth.youtubeId', youtubeId);
  }, [youtubeId]);

  const handleSetSleepTimer = useCallback(
    (seconds: number | null) => {
      if (seconds === null) {
        setSleepEndsAt(null);
        setSleepRemainingSec(null);
        preFadeVolumeRef.current = null;
        lastFadeStepRef.current = -1;
        showToast('Sleep timer cancelled', 1800);
        return;
      }
      const endsAt = Date.now() + seconds * 1000;
      setIsSleeping(false);
      setSleepEndsAt(endsAt);
      setSleepFadeWindowSec(Math.min(60, seconds));
      setSleepRemainingSec(seconds);
      preFadeVolumeRef.current = music.state.volumePercent ?? 60;
      lastFadeStepRef.current = -1;
      const label = seconds < 60 ? `${seconds}s` : `${Math.round(seconds / 60)} min`;
      showToast(`Sleep timer · ${label}`, 2000);
    },
    [music.state.volumePercent, showToast]
  );

  const handleWakeFromSleep = useCallback(() => {
    setIsSleeping(false);
    setSleepEndsAt(null);
    setSleepRemainingSec(null);
    if (preFadeVolumeRef.current !== null && preFadeVolumeRef.current > 0) {
      setVolumeRef.current(preFadeVolumeRef.current);
    }
    preFadeVolumeRef.current = null;
    lastFadeStepRef.current = -1;
  }, []);

  // Sleep Timer countdown, final-fade volume & fire dim, then pause + release Wake Lock
  useEffect(() => {
    if (!sleepEndsAt) return;

    const runStep = () => {
      const remaining = Math.max(0, Math.ceil((sleepEndsAt - Date.now()) / 1000));
      setSleepRemainingSec(remaining);

      // Final fade window (up to 60s): smoothly step down Spotify volume
      if (remaining > 0 && remaining <= sleepFadeWindowSec) {
        const baseVol = preFadeVolumeRef.current ?? currentVolRef.current ?? 60;
        const stepSize = sleepFadeWindowSec <= 30 ? 3 : 5;
        const stepBucket = Math.floor(remaining / stepSize);
        if (stepBucket !== lastFadeStepRef.current) {
          lastFadeStepRef.current = stepBucket;
          const targetVol = Math.round(baseVol * (remaining / sleepFadeWindowSec));
          setVolumeRef.current(targetVol);
        }
      }

      if (remaining <= 0) {
        setSleepEndsAt(null);
        setSleepRemainingSec(null);
        setIsPillOpen(false);
        void pausePlaybackRef.current();
        setIsSleeping(true);
      }
    };

    runStep();
    const tick = window.setInterval(runStep, 1000);
    return () => window.clearInterval(tick);
  }, [sleepEndsAt, sleepFadeWindowSec]);

  // Adaptive idle dimming: Spatial Glass while active -> dissolves into Minimalist Mirror
  const wakeUp = useCallback(() => {
    setIsIdle(false);
    if (idleTimerRef.current) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      setIsIdle(true);
    }, IDLE_MS);
  }, []);

  useEffect(() => {
    wakeUp();
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'pointermove', 'keydown'];
    events.forEach((ev) => window.addEventListener(ev, wakeUp, { passive: true }));
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, wakeUp));
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    };
  }, [wakeUp]);

  const handleOpenPill = useCallback((tab: PillTab = 'search') => {
    setActiveTab(tab);
    setIsPillOpen(true);
  }, []);

  const handleClosePill = useCallback(() => {
    setIsPillOpen(false);
  }, []);

  const handleBackgroundTap = useCallback(() => {
    if (isPillOpen) {
      setIsPillOpen(false);
    } else {
      wakeUp();
    }
  }, [isPillOpen, wakeUp]);

  const effectiveIdle = isIdle && !isPillOpen;
  const resolvedStyle: ResolvedStyle = effectiveIdle ? 'mirror' : 'glass';

  // Gradual obsidian dim during final fade window of sleep timer
  const sleepVeilOpacity = isSleeping
    ? 1
    : sleepRemainingSec !== null && sleepRemainingSec <= sleepFadeWindowSec
      ? Math.min(0.92, (1 - sleepRemainingSec / sleepFadeWindowSec) * 0.92)
      : 0;

  return (
    <main className={`hearth-root style-${resolvedStyle}`}>
      <FireplaceCanvas youtubeId={youtubeId} onBackgroundTap={handleBackgroundTap} />

      {/* Top-right seamless Now Playing & Whisper Queue */}
      {!isSleeping && (
        <WhisperQueue
          playback={music.state}
          resolvedStyle={resolvedStyle}
          accentColor={accentColor}
          isIdle={effectiveIdle}
          lastQueuedId={music.lastQueuedId}
          onTap={() => handleOpenPill('queue')}
        />
      )}

      {/* Subtle floating feedback toast (gesture / OAuth) */}
      <AnimatePresence>
        {toast && !isSleeping && (
          <motion.div
            key={toast}
            className="floating-toast"
            role="status"
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.24 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom-center gesture-enabled morphing pill */}
      {!isSleeping && (
        <MorphingPill
          isOpen={isPillOpen}
          activeTab={activeTab}
          onOpen={handleOpenPill}
          onClose={handleClosePill}
          onChangeTab={setActiveTab}
          resolvedStyle={resolvedStyle}
          accentColor={accentColor}
          appMode={appMode}
          onChangeAppMode={setAppMode}
          playback={music.state}
          devices={music.devices}
          playlists={music.playlists}
          playlistsNeedReauth={music.playlistsNeedReauth}
          activePlaylistId={music.activePlaylistId}
          musicError={music.error}
          onSearchTracks={music.searchTracks}
          onQueueTrack={music.queueTrack}
          onTogglePlay={music.togglePlay}
          onSkip={music.skip}
          onChangeSpotifyVolume={music.setVolume}
          onRefreshDevices={music.refreshDevices}
          onTransferDevice={music.transferDevice}
          onPlayPlaylist={music.playPlaylist}
          youtubeId={youtubeId}
          onChangeYoutubeId={setYoutubeId}
          sleepRemainingSec={sleepRemainingSec}
          onSetSleepTimer={handleSetSleepTimer}
          isIdle={effectiveIdle}
          onGestureFeedback={(label) => showToast(label, 1400)}
        />
      )}

      {/* Gradual sleep fade veil + Goodnight tap-to-wake screen (Wake Lock released) */}
      {sleepVeilOpacity > 0 && (
        <div
          className={`sleep-veil ${isSleeping ? 'is-sleeping' : ''}`}
          style={{ opacity: sleepVeilOpacity }}
          onClick={isSleeping ? handleWakeFromSleep : undefined}
        >
          {isSleeping && (
            <div className="sleep-goodnight">
              <span>Goodnight</span>
              <small>Tap anywhere to wake Cozy</small>
            </div>
          )}
        </div>
      )}
    </main>
  );
}

export default App;
