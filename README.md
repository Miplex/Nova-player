# NOVA PLAYER 1.0.1

Offline-first music player for desktop browsers, installed PWA and Android. Local music, queue, favourites, playlists, searchable library and a genuine 7-band equalizer. No accounts, analytics, cloud sync or audio uploads. Eight original short instrumental demos are included; import your own audio for normal use.

## Open the Web/PWA build

Unzip **NOVA-PLAYER-1.0.1-Web-PWA.zip**. Serve the folder that contains `index.html`, rather than opening the file directly:

- Linux: `python3 -m http.server 14726 --bind 127.0.0.1`
- Windows: `py -m http.server 14726 --bind 127.0.0.1`

Open **http://127.0.0.1:14726/** in Chrome or Edge. Use the browser's **Install app** action if available. For a hosted PWA use HTTPS. The first visit must finish caching the app before going offline. Use the same browser, profile and origin (including port) to keep your library. Browser storage can be cleared or evicted; keep original music files separately.

## Develop from source

Requires Node.js ≥22.12 (24 LTS tested), npm and a modern browser.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

The production build is `dist/`. To generate real codec fixtures, install FFmpeg and run `node scripts/audio-fixtures.mjs`. Run `npm run test:browser` after building; use `npx playwright install chromium` or set `NOVA_CHROME` to an installed Chrome executable. Screenshots and browser artifacts go to `output/`. To regenerate original art and demo audio, use Python with Pillow and FFmpeg: `python3 scripts/create-original-media.py`. The source archive already includes the generated art, icon PNGs and audio.

## Android

The included standalone preview APK uses the local debug certificate, not a store release key. Package `app.nova.player`, 1.0.1 (2), Android 8.0+; target API 37. If installing manually, open the APK and allow installation from that source when Android asks. Do not uninstall an existing app to bypass a signature mismatch; that clears local data.

To rebuild, install Java 21, the Android SDK for the Capacitor project (API 37), and Gradle via the included wrapper. Set `ANDROID_HOME` and build:
```sh
npm ci
npm run android:apk
```
The generated file is `android/app/build/outputs/apk/debug/app-debug.apk`. Alternatively `npm run android:sync` and open `android/` in Android Studio. To run instrumentation on a chosen device, generate the fixtures, point `ANDROID_SERIAL` at the test device, then run `node scripts/test-android.mjs`.

On Android use **Home → Music Library → Import files** to open the system file picker. Multi-select is supported. The app copies chosen files to app-owned storage and leaves originals untouched. Media3 manages playback and exposes a system media session outside the WebView. In the web build, folder selection uses the browser directory picker when available.

## What to use

- **Music Library:** import, search, sort, Albums, Artists and Favourites. Track menus add to queue or a playlist.
- **Now Playing:** use transport or tap the ring to seek. **Queue** exposes track actions. **Settings** changes Dark, Light, System Default and Reduced Motion.
- **Desktop Home:** two spectral curves animate when playing, using frequency bands from Web Audio. When paused they return to the reference-style resting shape. Streams that bypass Web Audio keep a static wave instead of simulating data.
- **Radio FM:** save an HTTPS internet audio-stream URL; not an FM hardware tuner. Local media and original demos need no network. On Web, EQ cannot act on cross-origin radio audio.
- **Equalizer:** 7 bands, bass/treble and 8 presets. Android maps requested bands to the audio output's available EQ bands; supported devices/output routes vary.

See [architecture](docs/ARCHITECTURE.md), [verification](docs/TESTING.md), [visual comparison](docs/DESIGN.md) and [asset notices](docs/ASSETS.md).

## Audit and localization (2026-12-20)

RU / EN / TR can be selected under Settings → Language, including System Default. Local file playback stays on the existing media-element / Media3 architecture. See [AUDIT_REPORT.md](AUDIT_REPORT.md), [TEST_REPORT.md](TEST_REPORT.md) and [CHANGELOG.md](CHANGELOG.md) for verified changes, test evidence and remaining platform limitations.

Additional generated fixtures: `node scripts/audit-audio-fixtures.mjs` (5–500 MB WAV). Browser tests include actual imports/playback; `scripts/audit-linux-audio.mjs` checks PipeWire output-monitor signal on Linux with Chrome and a running preview server.
