import { Track } from '../types';

function makeArt(c1: string, c2: string, c3: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="55%" stop-color="${c2}"/>
        <stop offset="100%" stop-color="${c3}"/>
      </linearGradient>
      <radialGradient id="r" cx="72%" cy="28%" r="55%">
        <stop offset="0%" stop-color="#fff3dc" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="#000" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="120" height="120" fill="url(#g)"/>
    <rect width="120" height="120" fill="url(#r)"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const DEMO_CATALOG: Track[] = [
  {
    id: 'demo-1',
    uri: 'spotify:track:demo1',
    name: 'White Gloves',
    artist: 'Khruangbin',
    album: 'The Universe Smiles Upon You',
    durationMs: 218000,
    albumArt: makeArt('#3d2218', '#8c4a27', '#1a0e0a'),
    accentColor: '#d98a4e',
  },
  {
    id: 'demo-2',
    uri: 'spotify:track:demo2',
    name: 'Says',
    artist: 'Nils Frahm',
    album: 'Spaces',
    durationMs: 498000,
    albumArt: makeArt('#1d242e', '#465466', '#10141a'),
    accentColor: '#9ab4cf',
  },
  {
    id: 'demo-3',
    uri: 'spotify:track:demo3',
    name: 'Kerala',
    artist: 'Bonobo',
    album: 'Migration',
    durationMs: 237000,
    albumArt: makeArt('#2a1d19', '#7d4e38', '#140d0b'),
    accentColor: '#e0a070',
  },
  {
    id: 'demo-4',
    uri: 'spotify:track:demo4',
    name: 'Peace Piece',
    artist: 'Bill Evans',
    album: 'Everybody Digs Bill Evans',
    durationMs: 402000,
    albumArt: makeArt('#2b261d', '#73654a', '#14120e'),
    accentColor: '#d4c094',
  },
  {
    id: 'demo-5',
    uri: 'spotify:track:demo5',
    name: 'Apocalypse',
    artist: 'Cigarettes After Sex',
    album: 'Cigarettes After Sex',
    durationMs: 290000,
    albumArt: makeArt('#1c1c1e', '#48484f', '#0a0a0c'),
    accentColor: '#c7c7d1',
  },
  {
    id: 'demo-6',
    uri: 'spotify:track:demo6',
    name: 'Holocene',
    artist: 'Bon Iver',
    album: 'Bon Iver, Bon Iver',
    durationMs: 336000,
    albumArt: makeArt('#232d29', '#5a7368', '#0f1412'),
    accentColor: '#9fc4b4',
  },
  {
    id: 'demo-7',
    uri: 'spotify:track:demo7',
    name: 'Nara',
    artist: 'Alt-J',
    album: 'This Is All Yours',
    durationMs: 296000,
    albumArt: makeArt('#331f24', '#854555', '#170d10'),
    accentColor: '#db8ea0',
  },
  {
    id: 'demo-8',
    uri: 'spotify:track:demo8',
    name: 'Kiara',
    artist: 'Bonobo',
    album: 'Black Sands',
    durationMs: 230000,
    albumArt: makeArt('#2d1e15', '#915b31', '#140c08'),
    accentColor: '#e8a86b',
  },
  {
    id: 'demo-9',
    uri: 'spotify:track:demo9',
    name: 'Avril 14th',
    artist: 'Aphex Twin',
    album: 'Drukqs',
    durationMs: 125000,
    albumArt: makeArt('#24222b', '#5d5773', '#111014'),
    accentColor: '#b5aed1',
  },
  {
    id: 'demo-10',
    uri: 'spotify:track:demo10',
    name: 'Sunset Lover',
    artist: 'Petit Biscuit',
    album: 'Presence',
    durationMs: 237000,
    albumArt: makeArt('#422014', '#b55c2e', '#1a0c07'),
    accentColor: '#f29e61',
  },
  {
    id: 'demo-11',
    uri: 'spotify:track:demo11',
    name: 'Warm Foothills',
    artist: 'Alt-J',
    album: 'This Is All Yours',
    durationMs: 225000,
    albumArt: makeArt('#382819', '#946a3e', '#17100a'),
    accentColor: '#deb27c',
  },
  {
    id: 'demo-12',
    uri: 'spotify:track:demo12',
    name: 'Daydreaming',
    artist: 'Radiohead',
    album: 'A Moon Shaped Pool',
    durationMs: 384000,
    albumArt: makeArt('#25272b', '#636873', '#101114'),
    accentColor: '#b8c0cf',
  },
];
