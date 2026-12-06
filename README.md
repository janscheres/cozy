# Cozy — Ambient Smart-Mirror Fireplace & Spotify Queue

A minimalist, futuristic smart-mirror fireplace web app built for iPad (landscape-first, with graceful portrait fallback, Screen Wake Lock, and fullscreen PWA support).

**Live:** [janscheres.github.io/cozy](https://janscheres.github.io/cozy/)

## Features
- **Full-Bleed 4K YouTube Fireplace**: Edge-to-edge aspect-cover video with zero black bars or YouTube chrome, 4 curated presets, and custom YouTube URL support (cleanly muted so it never interferes with Spotify).
- **Adaptive Smart-Mirror Aesthetic (`Glass → Mirror`)**: Wakes into frosted obsidian **Spatial Glass** with live album-art ambient glow while interacting, then smoothly dissolves into weightless **Minimalist Mirror** typography floating over the firelight after 6 seconds of calm.
- **Seamless Top-Right Whisper Queue**: Shows **Now Playing** with a luminous accent progress filament and the next 4 upcoming tracks softly fading into the firelight.
- **Gesture-Enabled Morphing Pill**:
  - **Swipe left / right** on the collapsed pill to skip next / previous track
  - **Tap the left orb** for instant Play / Pause
  - **Tap or swipe up** to open the floating console (swipe down to close)
  - **Queue**: Unified search bar + adaptive list (shows your live numbered **Up Next** queue by default, switches to Spotify search results while typing) + playback controls, Spotify Connect speaker picker, and Spotify volume slider
  - **Playlists**: 2-column cover-art grid of your Spotify playlists — tap any playlist to start playing immediately
  - **Fire**: Curated 4K fireplace presets, custom YouTube URL loader, and a **Sleep Timer** (`30s / 15m / 30m / 60m`) that gently fades out Spotify volume, dims the fire to obsidian black, pauses playback, and releases the iPad Screen Wake Lock so your iPad can sleep
  - **Spotify**: Demo Preview vs. live Spotify Connect (PKCE OAuth), plus a 1-tap **Reload Cozy** button for refreshing iPad Home Screen PWA builds
- **Screen Wake Lock**: Keeps your iPad awake on its stand while Cozy is active, and automatically releases the lock when the Sleep Timer finishes.

## Security & Privacy
- **Zero backend & zero secrets**: Uses Spotify's official **OAuth 2.0 Authorization Code with PKCE (`S256`)** and cryptographic **`state` CSRF verification**.
- Your Client ID and OAuth tokens are stored strictly in your own browser's `localStorage` and communicate directly over HTTPS with Spotify's APIs.

## Connecting Spotify
1. Create an app at [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) (select **Web API**).
2. Add your Cozy URL (e.g., `https://janscheres.github.io/cozy/`) as a **Redirect URI** in your Spotify app settings.
3. Open Cozy, tap **Cozy · Queue → Spotify**, paste your **Client ID**, and tap **Connect**.
4. *(iPad fullscreen tip)*: In Safari, tap **Share → Add to Home Screen** to launch Cozy without browser chrome.

## Local Development
```bash
npm install
npm run dev
```

## Deployment
Pushing to `main` automatically builds and deploys to GitHub Pages via [.github/workflows/deploy.yml](.github/workflows/deploy.yml).
