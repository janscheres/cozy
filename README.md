# Cozy — Ambient Smart-Mirror Fireplace & Spotify Queue

A minimalist, futuristic smart-mirror fireplace web app designed for iPad (landscape-first, with graceful portrait fallback and PWA fullscreen support).

## Features
- **Full-Bleed 4K YouTube Fireplace**: Edge-to-edge aspect-cover video with zero black bars or YouTube chrome, 4 curated presets, custom YouTube URL support, and an independent crackle volume slider.
- **Live Aesthetic POC Switcher**: Flip instantly between **Minimalist Mirror** (weightless luminous typography floating directly over the fire) and **Spatial Glass HUD** (frosted obsidian glass with warm firelight rim highlights).
- **Seamless Top-Right Whisper Queue**: Displays Now Playing + the next 4 upcoming tracks gently fading into the firelight.
- **Morphing Floating Trigger Pill**: A whisper-quiet translucent pill at the bottom-center that morphs with spring physics into search/queue, fireplace presets, and aesthetic/Spotify controls.
- **Zero-Backend Spotify Connect (PKCE OAuth)** + **Built-in Demo Mode**: Test every interaction immediately in Demo Mode, then connect your Spotify Developer Client ID to control and queue tracks on your active Spotify device.

## Running Locally
```bash
npm install
npm run dev
```
The dev server binds to `--host` so you can open the printed Network URL directly on your iPad (for fullscreen smart-mirror mode on iPad Safari, tap **Share → Add to Home Screen**).

## Connecting Spotify (PKCE)
1. Create an app at [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard).
2. Copy the **Redirect URI** shown inside Cozy under **Spotify** and add it to your Spotify app settings.
3. Paste your **Client ID** directly in Cozy (saved only in your browser's `localStorage`) and tap **Connect**.
