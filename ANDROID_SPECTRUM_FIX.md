# Android spectrum + XM, version 1.0.2

The Android player uses Media3, while the old visualizer only read a browser AnalyserNode. Consequently there were no FFT samples in the APK. This is now fixed with a read-only Media3 PCM processor, a Capacitor spectrum() bridge and a shared foreground polling subscription in the renderer.

NativeSpectrum analyzes 2048-frame Hann windows with an in-place FFT, aggregates 32 logarithmic frequency bands and RMS, and keeps at most 128 frames. Frames are matched to the Media3 timeline. Seek and media-item discontinuities reset the analysis epoch and origin; StreamMetadata.positionOffsetUs alone did not give the correct media position after seek. Empty input buffers are explicitly ignored. Each AudioSink has its own processor state. Output PCM passes through unchanged.

The bridge scales data for player volume and silences it on Pause/mute. It does not capture the microphone and introduces no microphone permission. The native equalizer is an output-device effect downstream of the PCM tap, so its exact frequency response is not reflected in these pre-effect bins. Device acoustic latency has not been measured.

WebView requests samples about every 40 ms only while a visualizer is visible; subscription cleanup handles hidden screens, background state, reduced motion and unmount. The native analysis lease expires after 600 ms without requests. Rendered animation uses the same smoothing and four existing styles as the web player. The large-disc Now Playing screen remains free of a spectrum, as requested.

XM support remains bundled: libopenmpt WASM, offline worker rendering, OPFS/IndexedDB handling on web, native document import and chunked WAV transfer to Media3 on Android. Local licenses are included. VersionCode is raised to 3, versionName to 1.0.2.

Validation:
- 11 Android instrumentation tests passed, zero errors/failures: eight formats, queue/session continuity, real Media3 PCM spectrum, seek, pause/mute. output/android-spectrum-tests.log and Android connected-test XML.
- The APK was installed in the Android 16 emulator; scripts/android-spectrum-smoke.mjs verified changing SVG geometry in the actual Capacitor WebView for all four styles, seek, pause decay and mute/unmute. output/android-spectrum-ui.log.
- 5 browser regressions passed: all spectrum styles, disc swipes/touchCancel, XM playback/seek/reload, corrupt XM, offline XM first import and cleanup. output/android-spectrum-browser.log.
- Complete Android XM document-picker end-to-end was attempted but the emulator stopped before the picker could be inspected. The browser XM decoder tests passed; no physical Android device was tested.
- Final build log: output/android-spectrum-final-build.log. APK assets checked against dist and debug signature verified.

Media3 integration was checked against installed 1.10.1 APIs and the [Android audio processor reference](https://developer.android.com/reference/androidx/media3/common/audio/BaseAudioProcessor).
