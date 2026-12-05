import { useEffect, useRef, useState } from 'react';

interface YTPlayer {
  loadVideoById: (videoId: string) => void;
  mute: () => void;
  playVideo: () => void;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        config: {
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (event: { target: YTPlayer }) => void;
            onStateChange?: (event: { data: number; target: YTPlayer }) => void;
          };
        }
      ) => YTPlayer;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeAPI(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    document.head.appendChild(tag);
  });

  return ytApiPromise;
}

interface FireplaceCanvasProps {
  youtubeId: string;
  onBackgroundTap: () => void;
}

export function FireplaceCanvas({ youtubeId, onBackgroundTap }: FireplaceCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const initialVideoRef = useRef(youtubeId);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    loadYouTubeAPI().then(() => {
      if (cancelled || !containerRef.current || !window.YT?.Player) return;

      const mountEl = document.createElement('div');
      containerRef.current.innerHTML = '';
      containerRef.current.appendChild(mountEl);

      const player = new window.YT.Player(mountEl, {
        videoId: initialVideoRef.current,
        playerVars: {
          autoplay: 1,
          mute: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          loop: 1,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          playlist: initialVideoRef.current,
          origin: window.location.origin,
        },
        events: {
          onReady: ({ target }) => {
            if (cancelled) return;
            target.mute();
            target.playVideo();
            setIsReady(true);
          },
          onStateChange: ({ data, target }) => {
            if (data === 0) {
              target.playVideo();
            }
          },
        },
      });

      playerRef.current = player;
    });

    return () => {
      cancelled = true;
      try {
        playerRef.current?.destroy();
      } catch {
        // ignore cleanup errors
      }
      playerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isReady || !playerRef.current) return;
    if (youtubeId === initialVideoRef.current) return;
    initialVideoRef.current = youtubeId;
    try {
      playerRef.current.loadVideoById(youtubeId);
      playerRef.current.mute();
    } catch {
      // ignore
    }
  }, [youtubeId, isReady]);

  return (
    <div className="fireplace-stage" onClick={onBackgroundTap}>
      <div className="ember-fallback" aria-hidden="true">
        <div className="ember-glow ember-glow-a" />
        <div className="ember-glow ember-glow-b" />
      </div>

      <div className={`youtube-cover ${isReady ? 'is-ready' : ''}`} aria-hidden="true">
        <div ref={containerRef} className="youtube-mount" />
      </div>

      <div className="fireplace-vignette" aria-hidden="true" />
      <div className="fireplace-queue-scrim" aria-hidden="true" />
    </div>
  );
}
