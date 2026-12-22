# Результаты тестирования — 20.12.2026

## Среда

Linux Mint 22.3, Node 24.13, установленный Google Chrome headless, Playwright. Браузерный preview на 127.0.0.1:14726. Native: Android 16 emulator NOVA_Test, JDK 21, Gradle 9.8.2, Media3 1.10.1. Проверки без физического Android. Sandbox сначала не видел локальный сервер/ADB/PulseAudio; необходимые локальные тестовые процессы запущены с разрешённым расширенным доступом.

## Выполнено

- `npm run build`: TypeScript + Vite + генерация PWA service worker успешны; лог `output/audit-build.log`.
- `node tests/domain.test.ts`: 8 тестов — очередь/repeat/shuffle, time formatting, AIFF samples, EQ presets, FFT/decay, system locale.
- Дополнительная финальная регрессия после настройки metadata scan: 10/10 browser-тестов (`output/audit-final-regression.log`).
- `node tests/i18n.test.ts`: 2 теста — ключи/параметры всех словарей и покрытие literal-ключей UI.
- Финальный Playwright набор: 29/29 успешно (2.0 мин), лог `output/audit-browser.log`; включает 60-секундный soak.
- Chrome playback: MP3, WAV, OGG, FLAC, M4A, AAC, OPUS, AIFF — импорт и advancing elapsed media time.
- Реальные WAV около 5/50/100/200/500 МБ — импорт, Play, seek к 70%, дальнейшее воспроизведение, контроль whole-file reads, один AudioContext, отзыв object URL.
- WAV/AIFF/MP3 около 232 МБ — seek к 1100 секундам, четыре секунды advancing time без новых waiting events, AIFF OPFS cleanup.
- Desktop: Play/Pause/seek, настоящий EQ, сохранение темы/позиции, offline PWA.
- Mobile browser: Now Playing, favourites, queue, MiniPlayer, смена трека, сворачивание; ширины 320/390/430 без горизонтального overflow.
- RU/EN/TR: выбор, немедленное обновление, сохранение после reload, System Default, ru-RU/tr-TR и неподдерживаемый de-DE → en.
- 1000 stored tracks: 80 начальных строк, 160 после Show more, поиск нужного трека.
- FFT: waveform меняется на реальном audio graph, плавно затухает на Pause/mute, возвращается после unmute, замирает при reduced motion.
- Android `:app:connectedDebugAndroidTest`: XML подтверждает 10 тестов, 0 failures/errors/skipped; 8 форматов, queue/controller reconnect, стандартная проверка context. Лог `output/audit-android-tests.log`, XML `android/app/build/outputs/androidTest-results/connected/debug/TEST-NOVA_Test(AVD) - 16.xml`. Первый запуск во время boot был повторён после sys.boot_completed=1.
- Linux real output monitor: 3 попытки с ненулевым аудиосигналом после Play, без baseline signal; offline impulse показал 288-сэмпловый вклад старого compressor. Подробнее AUDIO_ENGINE_REPORT.md.

## Ресурсы и измерения

40 переключений: `output/audit-metrics/soak.json` — 21 созданный URL, 21 отозванный, один AudioContext, 0 активных rAF после Pause/decay. Post-GC JS heap: 3,742,172 → 4,617,384 байт, +875,212 байт. Это короткий тест, не доказательство отсутствия всех утечек и не полная память процесса.

Время импорта/старта для каждого WAV: отдельные JSON `output/audit-metrics/*MB.json`. Снимки Desktop/Mobile/light/dark/локализаций: `output/screenshots/`. Playwright запускается со стандартным mute-audio; реальный PipeWire output проверен отдельным скриптом, убирающим этот флаг.

## Что не проверено / что остаётся

- Многочасовой playback, CPU/GPU/RAM на слабом физическом Android, Bluetooth, акустическая задержка динамика.
- Firefox, Safari, все комбинации форматов и размеров, native 500 МБ/>1 GiB, реальное исчерпание quota/диска и повреждения всех контейнеров.
- Полный сценарий Android document picker/UI локализаций: native instrumentation не является end-to-end проверкой WebView. Дополнительная UI-сессия прервалась из-за offline-эмулятора.
- Нативный FFT отсутствует в Media3-мосте; спектр улучшен в WebAudio. Радио не анализируется из-за CORS-изолированного маршрута.
- Внешняя редактура турецких переводов и точный pixel-perfect скриншотный diff не выполнены.

## Воспроизведение проверок

```sh
node scripts/audio-fixtures.mjs
node scripts/large-audio-fixtures.mjs
node scripts/audit-audio-fixtures.mjs
npm run build
node tests/domain.test.ts
node tests/i18n.test.ts
NOVA_CHROME=/opt/google/chrome/chrome npm run test:browser
# При уже запущенном preview и доступном PipeWire:
node scripts/audit-linux-audio.mjs
```

Для Android: `npx cap sync android`, затем в android/ `./gradlew :app:connectedDebugAndroidTest` при загруженном эмуляторе/подключённом устройстве. Большие fixtures находятся только в ignored output/ и не вшиваются в APK. Существующие release-архивы output/release-1.0.1 не являются новой сборкой и не перезаписывались.

## Следующее обновление: стили спектра и слайдер

Подробности: VISUALIZER_UPDATE.md. Полная регрессия 31/31 и финальные 9/9 targeted проверок touch/спектра/языков. Модульные тесты: 9 domain + 2 i18n. Логи output/visualizer-*.log. Android в этом обновлении не менялся.
