import { FireplacePreset } from '../types';

export const FIREPLACE_PRESETS: FireplacePreset[] = [
  {
    id: 'hearth-4k',
    title: 'Classic Hearth',
    subtitle: '4K warm crackling logs',
    youtubeId: 'L_LUpnjgPso',
  },
  {
    id: 'cabin-embers',
    title: 'Midnight Embers',
    subtitle: 'Deep amber slow burn',
    youtubeId: 'UgHKb_7884o',
  },
  {
    id: 'nordic-stove',
    title: 'Nordic Woodfire',
    subtitle: 'Crisp crackle & tall flames',
    youtubeId: 'eyU3bRy2x44',
  },
  {
    id: 'rain-hearth',
    title: 'Rain & Fireplace',
    subtitle: 'Cozy storm ambiance',
    youtubeId: '3sL0omwElxw',
  },
];

/**
 * Extracts an 11-character YouTube video ID from a URL or bare ID.
 */
export function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Bare 11-char ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = url.hostname.replace(/^www\./, '');

    if (host === 'youtu.be') {
      const id = url.pathname.slice(1).split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (host.endsWith('youtube.com')) {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;

      const segments = url.pathname.split('/').filter(Boolean);
      if (
        segments.length >= 2 &&
        (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live')
      ) {
        const id = segments[1];
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}
