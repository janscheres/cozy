const STORAGE_KEYS = {
  clientId: 'hearth.spotify.clientId',
  accessToken: 'hearth.spotify.accessToken',
  refreshToken: 'hearth.spotify.refreshToken',
  expiresAt: 'hearth.spotify.expiresAt',
  codeVerifier: 'hearth.spotify.codeVerifier',
  oauthState: 'hearth.spotify.oauthState',
};

const SCOPES = [
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  'playlist-read-private',
  'playlist-read-collaborative',
].join(' ');

export function getRedirectUri(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

export function getStoredClientId(): string {
  return localStorage.getItem(STORAGE_KEYS.clientId) || '';
}

export function setStoredClientId(clientId: string): void {
  const trimmed = clientId.trim();
  if (trimmed) {
    localStorage.setItem(STORAGE_KEYS.clientId, trimmed);
  } else {
    localStorage.removeItem(STORAGE_KEYS.clientId);
  }
}

export function isSpotifyAuthenticated(): boolean {
  const token = localStorage.getItem(STORAGE_KEYS.accessToken);
  const refresh = localStorage.getItem(STORAGE_KEYS.refreshToken);
  return Boolean(token || refresh);
}

export function logoutSpotify(): void {
  localStorage.removeItem(STORAGE_KEYS.accessToken);
  localStorage.removeItem(STORAGE_KEYS.refreshToken);
  localStorage.removeItem(STORAGE_KEYS.expiresAt);
  localStorage.removeItem(STORAGE_KEYS.codeVerifier);
  localStorage.removeItem(STORAGE_KEYS.oauthState);
}

function generateRandomString(length: number): string {
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const values = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values, (x) => possible[x % possible.length]).join('');
}

async function sha256(plain: string): Promise<ArrayBuffer> {
  const encoder = new TextEncoder();
  return crypto.subtle.digest('SHA-256', encoder.encode(plain));
}

function base64UrlEncode(input: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(input)))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export async function startSpotifyLogin(clientId: string): Promise<void> {
  const trimmed = clientId.trim();
  if (!trimmed) {
    throw new Error('Please enter a Spotify Client ID first.');
  }
  if (!window.crypto?.subtle) {
    throw new Error(
      'Spotify PKCE login requires a secure context (HTTPS or localhost/127.0.0.1).'
    );
  }

  setStoredClientId(trimmed);
  const codeVerifier = generateRandomString(64);
  const oauthState = generateRandomString(32);
  const hashed = await sha256(codeVerifier);
  const codeChallenge = base64UrlEncode(hashed);

  localStorage.setItem(STORAGE_KEYS.codeVerifier, codeVerifier);
  localStorage.setItem(STORAGE_KEYS.oauthState, oauthState);

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: trimmed,
    scope: SCOPES,
    code_challenge_method: 'S256',
    code_challenge: codeChallenge,
    state: oauthState,
    redirect_uri: getRedirectUri(),
  });

  window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
}

export async function handleSpotifyCallback(): Promise<{
  connected: boolean;
  error?: string;
}> {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  const returnedState = url.searchParams.get('state');
  const authError = url.searchParams.get('error');

  if (!code && !authError) {
    return { connected: false };
  }

  // Clean OAuth params from URL immediately
  url.searchParams.delete('code');
  url.searchParams.delete('state');
  url.searchParams.delete('error');
  window.history.replaceState({}, document.title, url.toString());

  if (authError) {
    localStorage.removeItem(STORAGE_KEYS.oauthState);
    localStorage.removeItem(STORAGE_KEYS.codeVerifier);
    return { connected: false, error: `Spotify auth cancelled: ${authError}` };
  }

  const expectedState = localStorage.getItem(STORAGE_KEYS.oauthState);
  localStorage.removeItem(STORAGE_KEYS.oauthState);
  if (!expectedState || returnedState !== expectedState) {
    localStorage.removeItem(STORAGE_KEYS.codeVerifier);
    return { connected: false, error: 'Security check failed (OAuth state mismatch). Please try again.' };
  }

  const clientId = getStoredClientId();
  const codeVerifier = localStorage.getItem(STORAGE_KEYS.codeVerifier);

  if (!clientId || !codeVerifier || !code) {
    return { connected: false, error: 'Missing PKCE verifier or Client ID.' };
  }

  try {
    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: 'authorization_code',
        code,
        redirect_uri: getRedirectUri(),
        code_verifier: codeVerifier,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      return { connected: false, error: `Token exchange failed (${response.status}): ${detail}` };
    }

    const data = await response.json();
    saveTokens(data.access_token, data.refresh_token, data.expires_in);
    localStorage.removeItem(STORAGE_KEYS.codeVerifier);
    return { connected: true };
  } catch (err) {
    return {
      connected: false,
      error: err instanceof Error ? err.message : 'Network error during Spotify login',
    };
  }
}

function saveTokens(accessToken: string, refreshToken: string | undefined, expiresInSec: number) {
  localStorage.setItem(STORAGE_KEYS.accessToken, accessToken);
  if (refreshToken) {
    localStorage.setItem(STORAGE_KEYS.refreshToken, refreshToken);
  }
  const expiresAt = Date.now() + Math.max(expiresInSec - 60, 60) * 1000;
  localStorage.setItem(STORAGE_KEYS.expiresAt, String(expiresAt));
}

export async function getValidAccessToken(): Promise<string | null> {
  const accessToken = localStorage.getItem(STORAGE_KEYS.accessToken);
  const expiresAt = Number(localStorage.getItem(STORAGE_KEYS.expiresAt) || '0');

  if (accessToken && Date.now() < expiresAt) {
    return accessToken;
  }

  const refreshToken = localStorage.getItem(STORAGE_KEYS.refreshToken);
  const clientId = getStoredClientId();
  if (!refreshToken || !clientId) {
    return null;
  }

  try {
    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
    });

    if (!response.ok) {
      logoutSpotify();
      return null;
    }

    const data = await response.json();
    saveTokens(data.access_token, data.refresh_token || refreshToken, data.expires_in);
    return data.access_token as string;
  } catch {
    return null;
  }
}
