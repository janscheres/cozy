import { useEffect, useRef } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
}

/**
 * Keeps the iPad / device screen awake while `enabled` is true.
 * Releases the lock immediately when `enabled` becomes false (e.g. after Sleep Timer).
 */
export function useWakeLock(enabled: boolean) {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    const nav = navigator as Navigator & {
      wakeLock?: {
        request: (type: 'screen') => Promise<WakeLockSentinelLike>;
      };
    };

    const releaseCurrent = () => {
      if (sentinelRef.current && !sentinelRef.current.released) {
        void sentinelRef.current.release().catch(() => {});
      }
      sentinelRef.current = null;
    };

    if (!enabled || !nav.wakeLock) {
      releaseCurrent();
      return;
    }

    let active = true;

    const acquire = async () => {
      if (!active || document.visibilityState !== 'visible') return;
      if (sentinelRef.current && !sentinelRef.current.released) return;
      try {
        sentinelRef.current = await nav.wakeLock!.request('screen');
      } catch {
        // Browser may require a user gesture first; pointerdown listener will retry
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };

    const handleGesture = () => {
      void acquire();
    };

    void acquire();
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pointerdown', handleGesture, { passive: true });

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pointerdown', handleGesture);
      releaseCurrent();
    };
  }, [enabled]);
}
