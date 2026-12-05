import { AnimatePresence, motion } from 'framer-motion';
import { PlaybackState, ResolvedStyle } from '../types';

interface WhisperQueueProps {
  playback: PlaybackState;
  resolvedStyle: ResolvedStyle;
  accentColor: string;
  isIdle: boolean;
  lastQueuedId: string | null;
  onTap: () => void;
}

const QUEUE_OPACITIES = [0.76, 0.52, 0.32, 0.16];

export function WhisperQueue({
  playback,
  resolvedStyle,
  accentColor,
  isIdle,
  lastQueuedId,
  onTap,
}: WhisperQueueProps) {
  const { currentTrack, isPlaying, progressMs, queue, deviceName } = playback;
  const visibleQueue = queue.slice(0, 4);
  const progressPct =
    currentTrack && currentTrack.durationMs > 0
      ? Math.min(100, Math.max(0, (progressMs / currentTrack.durationMs) * 100))
      : 0;

  return (
    <motion.aside
      className={`whisper-queue style-${resolvedStyle} ${isIdle ? 'is-idle' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        onTap();
      }}
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Now playing and upcoming queue"
    >
      {/* Dedicated glass plate layer that dissolves smoothly into Mirror mode with zero layout shift */}
      <div className="whisper-glass-plate" aria-hidden="true">
        <div className="whisper-ambient-tint" style={{ background: accentColor }} />
      </div>

      {/* Subtle ambient glow behind album art even in Mirror mode */}
      <div
        className="whisper-art-halo"
        style={{ background: accentColor }}
        aria-hidden="true"
      />

      <div className="whisper-content">
        <div className="whisper-now">
          <div className="whisper-now-meta">
            <div className="whisper-status-row">
              <span className={`live-bars ${isPlaying ? 'is-playing' : ''}`} aria-hidden="true">
                <i style={{ background: accentColor }} />
                <i style={{ background: accentColor }} />
                <i style={{ background: accentColor }} />
              </span>
              <span className="whisper-eyebrow">
                {isPlaying ? 'Now Playing' : 'Paused'}
                {deviceName ? ` · ${deviceName.replace(/\s*\(Demo\)/, '')}` : ''}
              </span>
            </div>

            <AnimatePresence mode="wait">
              {currentTrack ? (
                <motion.div
                  key={currentTrack.id}
                  initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -6, filter: 'blur(4px)' }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="whisper-now-text"
                >
                  <div className="whisper-title">{currentTrack.name}</div>
                  <div className="whisper-artist">{currentTrack.artist}</div>
                </motion.div>
              ) : (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="whisper-now-text"
                >
                  <div className="whisper-title is-muted">Nothing playing</div>
                  <div className="whisper-artist">Tap below to queue a track</div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {currentTrack?.albumArt && (
            <motion.div
              key={currentTrack.albumArt}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="whisper-art-wrap"
              style={{
                boxShadow: `0 8px 26px rgba(0, 0, 0, 0.55), 0 0 26px ${accentColor}55`,
              }}
            >
              <img
                src={currentTrack.albumArt}
                alt=""
                className="whisper-art"
                draggable={false}
              />
            </motion.div>
          )}
        </div>

        {/* Razor-thin progress filament */}
        <div className="whisper-progress-track" aria-hidden="true">
          <motion.div
            className="whisper-progress-fill"
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.45, ease: 'linear' }}
            style={{
              background:
                resolvedStyle === 'glass'
                  ? `linear-gradient(90deg, ${accentColor}, #fff0dd)`
                  : `linear-gradient(90deg, ${accentColor}77, rgba(255, 248, 238, 0.94))`,
              boxShadow: `0 0 12px ${accentColor}77`,
            }}
          />
        </div>

        {/* Upcoming Whisper Queue */}
        {visibleQueue.length > 0 && (
          <div className="whisper-upnext">
            <div className="whisper-upnext-label">Up Next</div>
            <ul className="whisper-list">
              <AnimatePresence initial={false}>
                {visibleQueue.map((track, idx) => {
                  const isFresh = track.id === lastQueuedId;
                  const baseOpacity = QUEUE_OPACITIES[idx] ?? 0.14;
                  return (
                    <motion.li
                      key={`${track.id}-${idx}`}
                      layout
                      initial={{ opacity: 0, x: 18, filter: 'blur(4px)' }}
                      animate={{
                        opacity: isFresh ? 1 : baseOpacity,
                        x: 0,
                        filter: 'blur(0px)',
                      }}
                      exit={{ opacity: 0, x: -12, height: 0 }}
                      transition={{
                        type: 'spring',
                        stiffness: 320,
                        damping: 30,
                      }}
                      className={`whisper-item ${isFresh ? 'is-fresh' : ''}`}
                    >
                      <span className="whisper-item-name">{track.name}</span>
                      <span className="whisper-item-artist">{track.artist}</span>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          </div>
        )}
      </div>
    </motion.aside>
  );
}
