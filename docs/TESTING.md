# NOVA PLAYER 1.0.1 verification on master-U

- 7 domain tests passed, including measured FFT band isolation and smooth decay.
- 18 Playwright tests passed in Google Chrome 159: original 15 checks plus three real large-file cases.
- 10 Android instrumentation tests passed on Android 16 (API 36.1) x86_64 emulator. Debug APK 1.0.1 (versionCode 2) installed in place. Verified existing covers, online-independent local playback, EQ available, and progress while the activity was backgrounded.
- A 233,297,561-byte MP3 was selected with the Android Storage Access Framework, copied into the app, and decoded by Media3. After seeking to 18:20, the playback clock advanced 4.056 s over a 4 s observation window.
- Chrome fixture sizes (bytes): WAV 232,320,078; AIFF 232,320,054; MP3 233,297,561. All imported and played, and all could seek to 18:20. The three test intervals after seeking reported zero additional buffering events over 4 s. Main-thread instrumentation saw no audio Blob reads over 2 MiB. The AIFF temporary WAV was created on disk and removed on switching tracks.
- Chrome screenshots reviewed on desktop and mobile. Android installed APK smoke check separately. No physical Android, Windows or extended soak test in this release.

## Implementation notes

Large local WAV/MP3 and other browser-native formats play from an object URL without decoding the entire track in JavaScript. Large imports no longer request expensive full scans solely to calculate audio duration; duration is filled by the media engine if not already known. AIFF PCM conversion runs in a worker in roughly 1 MiB blocks and uses browser-private on-disk storage for large files. The previous 220 MB guard was removed. Large AIFF needs browser support for that storage and enough space for the temporary PCM output. Compressed AIFF-C is not supported.

Playback position updates no longer re-render the whole application. The desktop visualizer uses eight frequency ranges, steady attack and slower release, no random displacement, and does not fake a spectrum when a stream does not expose its audio samples. It stops when paused, offscreen, in a background tab or with Reduced Motion. Mobile animation affects the Now Playing panel, cover, ring reflection, track selection and Mini Player; it does not alter audio timing.

The previous 1.0.0 deliverables and existing reference directory ui/ were kept. No release signing key was introduced.
