const colorCache = new Map<string, string>();

const FALLBACK_EMBER = '#e89552';

/**
 * Extracts a rich, warm-balanced accent hex color from an album cover URL.
 * Works with Spotify CDN images (i.scdn.co supports CORS) and data URIs.
 */
export async function extractAccentColor(imageUrl: string | undefined): Promise<string> {
  if (!imageUrl) return FALLBACK_EMBER;

  const cached = colorCache.get(imageUrl);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const size = 16;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(FALLBACK_EMBER);
          return;
        }

        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 128) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const sat = max === 0 ? 0 : (max - min) / max;
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

          // Prefer vibrant, mid-bright tones over pure black/white
          if (lum < 0.08 || lum > 0.94) continue;
          const weight = 0.25 + sat * 2.2;

          rSum += r * weight;
          gSum += g * weight;
          bSum += b * weight;
          weightSum += weight;
        }

        if (weightSum === 0) {
          resolve(FALLBACK_EMBER);
          return;
        }

        let r = Math.round(rSum / weightSum);
        let g = Math.round(gSum / weightSum);
        let b = Math.round(bSum / weightSum);

        // Gently lift dark colors so the glass ambient halo is always luminous
        const maxChan = Math.max(r, g, b, 1);
        if (maxChan < 175) {
          const boost = 175 / maxChan;
          r = Math.min(255, Math.round(r * boost));
          g = Math.min(255, Math.round(g * boost));
          b = Math.min(255, Math.round(b * boost));
        }

        const hex = `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
        colorCache.set(imageUrl, hex);
        resolve(hex);
      } catch {
        resolve(FALLBACK_EMBER);
      }
    };

    img.onerror = () => resolve(FALLBACK_EMBER);
    img.src = imageUrl;
  });
}
