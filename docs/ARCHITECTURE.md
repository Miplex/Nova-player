# NOVA PLAYER architecture

Local-first. React renders shared playback state in separate desktop and mobile layouts. Geometry is sampled from the two user-supplied images; existing ui/ is read-only. No server, analytics, or account registration. The profile is device-local. Desktop: 19% sidebar, centre and a narrower history column, full-width fixed transport. Mobile: independent full-height Now Playing/Queue with a glass disc and a floating nav. CSS breakpoint 850 px. Dark, light and system share geometry.

- Domain: Track, Playlist and a queue reducer independent of UI. Capability-oriented playback adapters, one store.
- Web: HTMLMediaElement for streaming decoded PCM into Web Audio; persistent blobs in IndexedDB; one worker extracts tags; AIFF signed PCM can be rewrapped as WAV when WebView/browser can't decode it. No codec claimed merely because an extension is accepted.
- Android: Storage Access Framework, app-owned files, Media3 ExoPlayer and MediaSessionService; Android system controls and unattended track transitions stay native. Browser-only paths do not read device files.
- PWA shell uses revisioned, generated cache; imported files are stored by the library rather than the service worker. Offline radio is intentionally unavailable.

References: [Capacitor Android](https://capacitorjs.com/docs/android), [Media3 background playback](https://developer.android.com/media/media3/session/background-playback), [Web Audio biquads](https://developer.mozilla.org/en-US/docs/Web/API/BiquadFilterNode).
