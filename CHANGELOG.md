# Изменения — 20.12.2026

- Проведён аудит пути файла от импорта до вывода и FFT, web/PWA/Capacitor/Android.
- Удалён постоянный компрессор: измеренный дополнительный сдвиг 288 сэмплов при 48 кГц.
- Защищены асинхронные Play/select результаты, добавлены loading и отмена ожидающего Play через Pause.
- Громкость web перенесена в gain перед analyser; сохранены shelf/7-band EQ и запас усиления.
- FFT: RMS/peak агрегация, временное/частотное сглаживание, синхронный glow, плавная остановка и один rAF.
- Добавлены централизованные RU/EN/TR, fallback, параметры сообщений, выбор и сохранение языка, html lang.
- Добавлены состояния мобильных строк, плавное закрытие Now Playing, реакции transport и reduced motion.
- Импорт показывает текущий файл/общее количество; отмена между файлами; thumbnail web-artwork в worker.
- Удалён native 1-GiB import cap; добавлена проверка доступного диска при известном размере.
- Добавлены реальные WAV 5–500 МБ, browser-регрессии, i18n-тесты, минутный soak и Linux output/impulse диагностика.
- Android test-helper копирует только короткие fixture-* и не включает большие тестовые файлы в APK.
- Сохранены исходные дизайн, демоматериалы и функции библиотеки/плейлистов/радио/PWA.
- Созданы AUDIT_REPORT, DESIGN_AUDIT, AUDIO_ENGINE_REPORT, SPECTRUM_ANALYZER_REPORT, LARGE_FILES_REPORT, PERFORMANCE_REPORT, TEST_REPORT, MOBILE_ANIMATIONS_REPORT, I18N_IMPLEMENTATION_REPORT.

## Визуализатор и выбор композиции слайдом

- Четыре сохраняемых стиля: Волны NOVA, Северное сияние, Неоновые полосы, Спектральное кольцо.
- FFT/RMS с более заметной реакцией на музыку; отдельная круговая композиция в Now Playing.
- Настоящий свайп/drag обложек с пружинящим возвратом короткого жеста, сохранением ring seek и немедленным запуском звука.
- RU/EN/TR названия, reduced motion и управление ресурсами.
- Подробности и ограничения: VISUALIZER_UPDATE.md.

- Now Playing: спектр/выбор стиля убраны по уточнению пользователя; свайп двигает весь стеклянный диск с блюром, кольцо перематывает нажатием. Главная и настройки спектра сохранены.

- Поддержка .xm: локальный libopenmpt WASM-worker, сохранение подготовленного WAV, офлайн-импорт, перемотка, native Media3 import bridge. Подробности XM_SUPPORT.md.

## 1.0.2 — Android spectrum and XM

- Native Media3 PCM FFT/RMS bridge fixes the inactive Android visualizer.
- Seek timeline synchronization, pause/mute, visibility cleanup and four style support.
- XM decoder retained in APK. Large-disc screen remains spectrum-free.
- 11 Android instrumentation tests and real WebView spectrum checks passed. See ANDROID_SPECTRUM_FIX.md.
