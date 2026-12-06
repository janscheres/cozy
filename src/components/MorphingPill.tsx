import { AnimatePresence, motion, PanInfo, useMotionValue, useTransform } from 'framer-motion';
import {
  Check,
  ChevronDown,
  Copy,
  Disc3,
  Flame,
  ListMusic,
  LogOut,
  Moon,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  SkipBack,
  SkipForward,
  Speaker,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { extractYouTubeId, FIREPLACE_PRESETS } from '../data/presets';
import {
  getRedirectUri,
  getStoredClientId,
  isSpotifyAuthenticated,
  logoutSpotify,
  setStoredClientId,
  startSpotifyLogin,
} from '../lib/spotifyAuth';
import { AppMode, PlaybackState, Playlist, ResolvedStyle, SpotifyDevice, Track } from '../types';

export type PillTab = 'search' | 'queue' | 'playlists' | 'fire' | 'spotify';

interface MorphingPillProps {
  isOpen: boolean;
  activeTab: PillTab;
  onOpen: (tab?: PillTab) => void;
  onClose: () => void;
  onChangeTab: (tab: PillTab) => void;
  resolvedStyle: ResolvedStyle;
  accentColor: string;
  appMode: AppMode;
  onChangeAppMode: (mode: AppMode) => void;
  playback: PlaybackState;
  devices: SpotifyDevice[];
  playlists: Playlist[];
  playlistsNeedReauth: boolean;
  activePlaylistId: string | null;
  musicError: string | null;
  onSearchTracks: (query: string) => Promise<Track[]>;
  onQueueTrack: (track: Track) => Promise<void>;
  onTogglePlay: () => Promise<void>;
  onSkip: (dir: 'next' | 'previous') => Promise<void>;
  onChangeSpotifyVolume: (vol: number) => void;
  onRefreshDevices: () => Promise<void>;
  onTransferDevice: (device: SpotifyDevice) => Promise<void>;
  onPlayPlaylist: (playlist: Playlist) => Promise<void>;
  youtubeId: string;
  onChangeYoutubeId: (id: string) => void;
  sleepRemainingSec: number | null;
  onSetSleepTimer: (seconds: number | null) => void;
  isIdle: boolean;
  onGestureFeedback: (label: string) => void;
}

const COZY_EASE = [0.32, 0.08, 0.24, 1] as const;

const PANEL_OPEN_TRANSITION = {
  duration: 0.85,
  ease: COZY_EASE,
};

const PANEL_CLOSE_TRANSITION = {
  duration: 0.72,
  ease: COZY_EASE,
};

export function MorphingPill({
  isOpen,
  activeTab,
  onOpen,
  onClose,
  onChangeTab,
  resolvedStyle,
  accentColor,
  appMode,
  onChangeAppMode,
  playback,
  devices,
  playlists,
  playlistsNeedReauth,
  activePlaylistId,
  musicError,
  onSearchTracks,
  onQueueTrack,
  onTogglePlay,
  onSkip,
  onChangeSpotifyVolume,
  onRefreshDevices,
  onTransferDevice,
  onPlayPlaylist,
  youtubeId,
  onChangeYoutubeId,
  sleepRemainingSec,
  onSetSleepTimer,
  isIdle,
  onGestureFeedback,
}: MorphingPillProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Track[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [justQueued, setJustQueued] = useState<Record<string, boolean>>({});
  const [showDevices, setShowDevices] = useState(false);

  const [customUrl, setCustomUrl] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);

  const [clientId, setClientId] = useState(getStoredClientId);
  const [authError, setAuthError] = useState<string | null>(null);
  const [copiedUri, setCopiedUri] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const tabContentRef = useRef<HTMLDivElement | null>(null);
  const [tabHeight, setTabHeight] = useState<number | 'auto'>('auto');
  const didDragRef = useRef(false);
  const lastNonZeroVolRef = useRef<number>(60);

  // Measure active tab content height smoothly via ResizeObserver for liquid height transitions
  useEffect(() => {
    if (!isOpen) {
      setTabHeight('auto');
      return;
    }
    const el = tabContentRef.current;
    if (!el) return;

    const update = () => {
      const next = el.offsetHeight;
      if (next > 0) setTabHeight(next);
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen, activeTab, showDevices, playlistsNeedReauth, results.length]);

  const dragX = useMotionValue(0);
  const prevHintOpacity = useTransform(dragX, [14, 54], [0, 0.95]);
  const nextHintOpacity = useTransform(dragX, [-54, -14], [0.95, 0]);

  const authed = isSpotifyAuthenticated();
  const redirectUri = getRedirectUri();
  const currentVol = playback.volumePercent ?? 60;

  useEffect(() => {
    if (playback.volumePercent && playback.volumePercent > 0) {
      lastNonZeroVolRef.current = playback.volumePercent;
    }
  }, [playback.volumePercent]);

  // Debounced search
  useEffect(() => {
    if (!isOpen || activeTab !== 'search') return;
    let cancelled = false;

    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      const found = await onSearchTracks(query);
      if (!cancelled) {
        setResults(found);
        setIsSearching(false);
      }
    }, query.trim() ? 220 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, isOpen, activeTab, appMode, onSearchTracks]);

  const handlePillDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const absX = Math.abs(info.offset.x);
    const absY = Math.abs(info.offset.y);

    if (absX > 10 || absY > 10) {
      didDragRef.current = true;
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 220);
    }

    // Horizontal swipe -> skip next / previous
    if (absX > absY && absX > 46) {
      if (info.offset.x < 0) {
        void onSkip('next');
        onGestureFeedback('Next track');
      } else {
        void onSkip('previous');
        onGestureFeedback('Previous track');
      }
      return;
    }

    // Swipe up -> expand console to Search
    if (info.offset.y < -36 && absY > absX) {
      onOpen('search');
    }
  };

  const handleConsoleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 54) {
      onClose();
    }
  };

  const handleQueue = async (track: Track) => {
    await onQueueTrack(track);
    setJustQueued((prev) => ({ ...prev, [track.id]: true }));
    window.setTimeout(() => {
      setJustQueued((prev) => {
        const copy = { ...prev };
        delete copy[track.id];
        return copy;
      });
    }, 1800);
  };

  const handleApplyYoutube = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = extractYouTubeId(customUrl);
    if (!parsed) {
      setUrlError('Paste a valid YouTube link or 11-character video ID.');
      return;
    }
    setUrlError(null);
    onChangeYoutubeId(parsed);
    setCustomUrl('');
  };

  const handleConnectSpotify = async () => {
    setAuthError(null);
    try {
      setStoredClientId(clientId);
      await startSpotifyLogin(clientId);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to start Spotify login.');
    }
  };

  const handleDisconnectSpotify = () => {
    logoutSpotify();
    onChangeAppMode('demo');
  };

  const handleCopyRedirect = async () => {
    try {
      await navigator.clipboard.writeText(redirectUri);
      setCopiedUri(true);
      window.setTimeout(() => setCopiedUri(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleToggleDevices = () => {
    const next = !showDevices;
    setShowDevices(next);
    if (next) {
      void onRefreshDevices();
    }
  };

  const handleQuickPlayPause = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (didDragRef.current) return;
    void onTogglePlay();
    onGestureFeedback(playback.isPlaying ? 'Paused' : 'Playing');
  };

  const handleMuteSpotifyToggle = () => {
    if (currentVol > 0) {
      lastNonZeroVolRef.current = currentVol;
      onChangeSpotifyVolume(0);
    } else {
      onChangeSpotifyVolume(lastNonZeroVolRef.current || 55);
    }
  };

  return (
    <div className="pill-anchor" onClick={(e) => e.stopPropagation()}>
      <AnimatePresence initial={false}>
        {!isOpen ? (
          <motion.div
            key="collapsed-pill"
            className="pill-collapsed-container"
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96, transition: { duration: 0.52, ease: COZY_EASE } }}
            transition={{ duration: 0.75, ease: COZY_EASE }}
          >
            {/* Subtle swipe-gesture directional hints flanking the collapsed pill */}
            <motion.div
              className="pill-gesture-hint is-left"
              style={{ opacity: prevHintOpacity }}
              aria-hidden="true"
            >
              <SkipBack size={15} />
            </motion.div>
            <motion.div
              className="pill-gesture-hint is-right"
              style={{ opacity: nextHintOpacity }}
              aria-hidden="true"
            >
              <SkipForward size={15} />
            </motion.div>

            <motion.div
              drag
              dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
              dragElastic={{ left: 0.28, right: 0.28, top: 0.22, bottom: 0.06 }}
              style={{ x: dragX }}
              onDragEnd={handlePillDragEnd}
              className={`morph-shell style-${resolvedStyle} is-collapsed ${
                isIdle ? 'is-idle' : ''
              }`}
            >
              {resolvedStyle === 'glass' && (
                <div
                  className="pill-accent-glow"
                  style={{ background: accentColor }}
                  aria-hidden="true"
                />
              )}

              <div className="pill-trigger-wrap">
                <button
                  type="button"
                  className="pill-play-orb"
                  onClick={handleQuickPlayPause}
                  aria-label={playback.isPlaying ? 'Pause music' : 'Play music'}
                >
                  {playback.isPlaying ? <Pause size={12} /> : <Play size={12} />}
                </button>

                <button
                  type="button"
                  className="pill-trigger"
                  onClick={() => {
                    if (didDragRef.current) return;
                    onOpen('search');
                  }}
                  aria-label="Open search and controls"
                >
                  <span className="pill-trigger-label">Cozy · Queue</span>
                  {sleepRemainingSec !== null && (
                    <span className="pill-sleep-badge" aria-label="Sleep timer active">
                      <Moon size={11} />
                      <span>
                        {Math.floor(sleepRemainingSec / 60)}:
                        {String(sleepRemainingSec % 60).padStart(2, '0')}
                      </span>
                    </span>
                  )}
                  <span className="pill-trigger-divider" aria-hidden="true" />
                  <Search size={14} className="pill-trigger-icon" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : (
          <motion.div
            key="expanded-console"
            initial={{ opacity: 0, y: 26, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 22, scale: 0.96, transition: PANEL_CLOSE_TRANSITION }}
            transition={PANEL_OPEN_TRANSITION}
            className={`morph-shell style-${resolvedStyle} is-open`}
          >
            <div
              className="pill-accent-glow"
              style={{ background: accentColor }}
              aria-hidden="true"
            />
            <div className="pill-console">
              {/* Swipe-down handle & Header */}
              <motion.div
                className="console-header"
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.05, bottom: 0.45 }}
                onDragEnd={handleConsoleDragEnd}
              >
                <div className="console-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'search'}
                    className={`console-tab ${activeTab === 'search' ? 'is-active' : ''}`}
                    onClick={() => onChangeTab('search')}
                  >
                    <Search size={14} />
                    <span>Search</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'queue'}
                    className={`console-tab ${activeTab === 'queue' ? 'is-active' : ''}`}
                    onClick={() => onChangeTab('queue')}
                  >
                    <ListMusic size={14} />
                    <span>Queue</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'playlists'}
                    className={`console-tab ${activeTab === 'playlists' ? 'is-active' : ''}`}
                    onClick={() => onChangeTab('playlists')}
                  >
                    <Disc3 size={14} />
                    <span>Playlists</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'fire'}
                    className={`console-tab ${activeTab === 'fire' ? 'is-active' : ''}`}
                    onClick={() => onChangeTab('fire')}
                  >
                    <Flame size={14} />
                    <span>Fire</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'spotify'}
                    className={`console-tab ${activeTab === 'spotify' ? 'is-active' : ''}`}
                    onClick={() => onChangeTab('spotify')}
                  >
                    <Radio size={14} />
                    <span>Spotify</span>
                  </button>
                </div>

                <button
                  type="button"
                  className="console-close"
                  onClick={onClose}
                  aria-label="Close controls"
                >
                  <X size={16} />
                </button>
              </motion.div>

              {/* Smooth height-animated tab stage */}
              <motion.div
                className="console-tab-stage"
                animate={{ height: tabHeight }}
                transition={{ duration: 0.46, ease: COZY_EASE }}
              >
                <div ref={tabContentRef} className="console-tab-stage-inner">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={activeTab}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: COZY_EASE }}
                    >
              {/* TAB 1: SEARCH & ADD TO QUEUE */}
              {activeTab === 'search' && (
                <div className="console-body">
                  <div className="search-field">
                    <Search size={16} className="search-icon" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={
                        appMode === 'demo'
                          ? 'Search cozy demo tracks to queue…'
                          : 'Search Spotify to add to queue…'
                      }
                      className="search-input"
                      autoComplete="off"
                      spellCheck={false}
                    />
                    {query && (
                      <button
                        type="button"
                        className="search-clear"
                        onClick={() => setQuery('')}
                        aria-label="Clear search"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  {musicError && <div className="inline-notice">{musicError}</div>}

                  <div className="results-list">
                    {isSearching ? (
                      <div className="results-empty">Searching…</div>
                    ) : results.length === 0 ? (
                      <div className="results-empty">
                        {appMode === 'spotify' && !query.trim()
                          ? 'Type a song or artist to queue on your active Spotify device.'
                          : 'No matching tracks found.'}
                      </div>
                    ) : (
                      results.map((track) => {
                        const queued = Boolean(justQueued[track.id]);
                        return (
                          <button
                            key={track.id}
                            type="button"
                            className={`track-row ${queued ? 'is-queued' : ''}`}
                            onClick={() => handleQueue(track)}
                          >
                            {track.albumArt ? (
                              <img
                                src={track.albumArt}
                                alt=""
                                className="track-row-art"
                                draggable={false}
                              />
                            ) : (
                              <div className="track-row-art is-placeholder" />
                            )}
                            <div className="track-row-meta">
                              <span className="track-row-name">{track.name}</span>
                              <span className="track-row-artist">{track.artist}</span>
                            </div>
                            <span className={`track-row-action ${queued ? 'is-done' : ''}`}>
                              {queued ? (
                                <>
                                  <Check size={14} />
                                  <span>Queued</span>
                                </>
                              ) : (
                                <>
                                  <Plus size={14} />
                                  <span>Queue</span>
                                </>
                              )}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: QUEUE & PLAYBACK CONTROLS */}
              {activeTab === 'queue' && (
                <div className="console-body">
                  {musicError && <div className="inline-notice">{musicError}</div>}

                  {/* Playback & Device Controls */}
                  <div className="playback-block is-top">
                    <div className="playback-strip">
                      <button
                        type="button"
                        className={`playback-device-btn ${showDevices ? 'is-open' : ''}`}
                        onClick={handleToggleDevices}
                      >
                        <span className="device-dot" />
                        <span className="device-label">
                          {playback.deviceName ||
                            (appMode === 'demo' ? 'Demo Speaker' : 'Select speaker')}
                        </span>
                        <ChevronDown size={13} className="device-chevron" />
                      </button>

                      <div className="playback-buttons">
                        <button
                          type="button"
                          className="ctrl-btn"
                          onClick={() => onSkip('previous')}
                          aria-label="Previous track"
                        >
                          <SkipBack size={16} />
                        </button>
                        <button
                          type="button"
                          className="ctrl-btn is-primary"
                          onClick={onTogglePlay}
                          aria-label={playback.isPlaying ? 'Pause' : 'Play'}
                        >
                          {playback.isPlaying ? <Pause size={17} /> : <Play size={17} />}
                        </button>
                        <button
                          type="button"
                          className="ctrl-btn"
                          onClick={() => onSkip('next')}
                          aria-label="Next track"
                        >
                          <SkipForward size={16} />
                        </button>
                      </div>
                    </div>

                    <AnimatePresence>
                      {showDevices && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="device-picker"
                        >
                          {devices.length === 0 ? (
                            <div className="device-empty">
                              No Spotify devices awake right now. Open Spotify on a speaker or phone.
                            </div>
                          ) : (
                            devices.map((dev) => (
                              <button
                                key={dev.id}
                                type="button"
                                className={`device-option ${
                                  dev.id === playback.deviceId || dev.isActive ? 'is-active' : ''
                                }`}
                                onClick={() => {
                                  void onTransferDevice(dev);
                                  setShowDevices(false);
                                }}
                              >
                                <Speaker size={14} />
                                <span className="device-option-name">{dev.name}</span>
                                {(dev.id === playback.deviceId || dev.isActive) && (
                                  <Check size={14} className="device-check" />
                                )}
                              </button>
                            ))
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div className="spotify-volume-row">
                      <button
                        type="button"
                        className="vol-icon-btn"
                        onClick={handleMuteSpotifyToggle}
                        aria-label={currentVol === 0 ? 'Unmute Spotify' : 'Mute Spotify'}
                      >
                        {currentVol === 0 ? (
                          <VolumeX size={15} />
                        ) : currentVol < 50 ? (
                          <Volume1 size={15} />
                        ) : (
                          <Volume2 size={15} />
                        )}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={currentVol}
                        onChange={(e) => onChangeSpotifyVolume(Number(e.target.value))}
                        className="volume-slider"
                        aria-label="Spotify volume"
                      />
                      <span className="vol-pct">{currentVol}%</span>
                    </div>
                  </div>

                  {/* Full Upcoming Queue List */}
                  <div className="section-label">
                    <span>Up Next</span>
                  </div>
                  <div className="queue-full-list">
                    {playback.queue.length === 0 ? (
                      <div className="results-empty">
                        Queue is empty — search tracks in the Search tab to add some.
                      </div>
                    ) : (
                      playback.queue.map((track, idx) => (
                        <div key={`${track.id}-${idx}`} className="queue-full-row">
                          <span className="queue-index">{idx + 1}</span>
                          {track.albumArt ? (
                            <img
                              src={track.albumArt}
                              alt=""
                              className="track-row-art"
                              draggable={false}
                            />
                          ) : (
                            <div className="track-row-art is-placeholder" />
                          )}
                          <div className="track-row-meta">
                            <span className="track-row-name">{track.name}</span>
                            <span className="track-row-artist">{track.artist}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: PLAYLISTS */}
              {activeTab === 'playlists' && (
                <div className="console-body">
                  {playlistsNeedReauth ? (
                    <div className="playlists-reauth">
                      <p className="playlists-reauth-text">
                        Reconnect Spotify once to grant permission to view your playlists.
                      </p>
                      <button
                        type="button"
                        className="action-btn is-accent"
                        onClick={handleConnectSpotify}
                      >
                        Reconnect Spotify
                      </button>
                    </div>
                  ) : playlists.length === 0 ? (
                    <div className="results-empty" style={{ height: 220 }}>
                      {appMode === 'spotify' && !authed
                        ? 'Connect Spotify to browse and play your playlists.'
                        : 'No playlists found on this account.'}
                    </div>
                  ) : (
                    <div className="playlist-grid">
                      {playlists.map((pl) => {
                        const isActive = pl.id === activePlaylistId;
                        return (
                          <button
                            key={pl.id}
                            type="button"
                            className={`playlist-card ${isActive ? 'is-active' : ''}`}
                            onClick={() => {
                              void onPlayPlaylist(pl);
                              onGestureFeedback(`Playing ${pl.name}`);
                            }}
                          >
                            {pl.image ? (
                              <img
                                src={pl.image}
                                alt=""
                                className="playlist-cover"
                                draggable={false}
                              />
                            ) : (
                              <div className="playlist-cover is-placeholder">
                                <Disc3 size={18} />
                              </div>
                            )}
                            <div className="playlist-meta">
                              <span className="playlist-name">{pl.name}</span>
                              <span className="playlist-sub">{pl.trackCount} tracks</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: FIREPLACE PRESETS */}
              {activeTab === 'fire' && (
                <div className="console-body">
                  <div className="preset-grid">
                    {FIREPLACE_PRESETS.map((preset) => {
                      const active = preset.youtubeId === youtubeId;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          className={`preset-card ${active ? 'is-active' : ''}`}
                          onClick={() => onChangeYoutubeId(preset.youtubeId)}
                        >
                          <span className="preset-title">{preset.title}</span>
                          <span className="preset-sub">{preset.subtitle}</span>
                        </button>
                      );
                    })}
                  </div>

                  <form className="custom-yt-form" onSubmit={handleApplyYoutube}>
                    <input
                      type="text"
                      value={customUrl}
                      onChange={(e) => {
                        setCustomUrl(e.target.value);
                        setUrlError(null);
                      }}
                      placeholder="Paste any YouTube fireplace URL or ID…"
                      className="text-input"
                    />
                    <button type="submit" className="action-btn">
                      Load
                    </button>
                  </form>
                  {urlError && <div className="inline-notice">{urlError}</div>}

                  {/* Sleep Timer */}
                  <div className="sleep-timer-block">
                    <div className="sleep-timer-header">
                      <span className="section-label">
                        <Moon size={12} />
                        <span>Sleep Timer</span>
                      </span>
                      {sleepRemainingSec !== null && (
                        <span className="sleep-countdown">
                          {Math.floor(sleepRemainingSec / 60)}:
                          {String(sleepRemainingSec % 60).padStart(2, '0')} · fades out &amp; sleeps iPad
                        </span>
                      )}
                    </div>
                    <div className="sleep-chips">
                      {[
                        { label: '30s', seconds: 30 },
                        { label: '15m', seconds: 15 * 60 },
                        { label: '30m', seconds: 30 * 60 },
                        { label: '60m', seconds: 60 * 60 },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          className="sleep-chip"
                          onClick={() => onSetSleepTimer(opt.seconds)}
                        >
                          {opt.label}
                        </button>
                      ))}
                      {sleepRemainingSec !== null && (
                        <button
                          type="button"
                          className="sleep-chip is-cancel"
                          onClick={() => onSetSleepTimer(null)}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: SPOTIFY CONNECT */}
              {activeTab === 'spotify' && (
                <div className="console-body">
                  <div className="section-label">
                    <span>Music Source</span>
                  </div>
                  <div className="mode-toggle-row">
                    <button
                      type="button"
                      className={`mode-btn ${appMode === 'demo' ? 'is-active' : ''}`}
                      onClick={() => onChangeAppMode('demo')}
                    >
                      Demo Preview
                    </button>
                    <button
                      type="button"
                      className={`mode-btn ${appMode === 'spotify' ? 'is-active' : ''}`}
                      onClick={() => onChangeAppMode('spotify')}
                    >
                      Spotify Connect
                    </button>
                  </div>

                  <div className="spotify-setup">
                    {authed ? (
                      <div className="spotify-connected-row">
                        <div>
                          <div className="spotify-status-title">Spotify Connected</div>
                          <div className="spotify-status-sub">
                            Controlling your active Spotify Connect device
                          </div>
                        </div>
                        <button
                          type="button"
                          className="action-btn is-subtle"
                          onClick={handleDisconnectSpotify}
                        >
                          <LogOut size={14} />
                          <span>Sign out</span>
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="spotify-input-row">
                          <input
                            type="text"
                            value={clientId}
                            onChange={(e) => setClientId(e.target.value)}
                            placeholder="Spotify Developer Client ID"
                            className="text-input"
                            autoComplete="off"
                            spellCheck={false}
                          />
                          <button
                            type="button"
                            className="action-btn is-accent"
                            onClick={handleConnectSpotify}
                          >
                            Connect
                          </button>
                        </div>

                        <div className="redirect-hint">
                          <span className="redirect-text">Redirect URI: {redirectUri}</span>
                          <button
                            type="button"
                            className="copy-btn"
                            onClick={handleCopyRedirect}
                            aria-label="Copy Redirect URI"
                          >
                            {copiedUri ? <Check size={13} /> : <Copy size={13} />}
                          </button>
                        </div>
                        {authError && <div className="inline-notice">{authError}</div>}
                      </>
                    )}
                  </div>
                </div>
              )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
