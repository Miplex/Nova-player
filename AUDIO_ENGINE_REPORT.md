# Аудиодвижок и Linux Mint

## Диагностика

Проверена Linux Mint 22.3 Zena, PulseAudio protocol 35 поверх PipeWire 1.0.5, выход HDMI stereo 48 кГц. Обычный playback использует HTMLAudioElement, один MediaElementAudioSourceNode, один ленивый AudioContext. Полный файл не декодируется в AudioBuffer. Лишнего AudioWorklet нет. FFmpeg/parec использовались только для тестов.

Подтверждённый вклад приложения в задержку: постоянно включённый DynamicsCompressorNode. OfflineAudioContext с единичным импульсом и исходной конфигурацией даёт начало на сэмпле 288, прямой маршрут — 0. При 48000 Гц это 6 мс. Компрессор также менял динамику при выключенном EQ. Он удалён; запас усиления перед фильтрами компенсирует положительный gain. Это не доказывает, что вся исходная жалоба на задержку объясняется шестью миллисекундами.

## Изменения

`WebAudioPlayer.ts`: interactive latency hint; версии загрузки и Play защищают асинхронные результаты; Pause отменяет ожидающее намерение Play; loading отражается в engine state, ошибки не переносятся со старого track. Graph и HTMLAudioElement переиспользуются, URL отзывается после снятия старого src. `equalizer.ts`: source → headroom gain → low shelf → 7 peaking filters → high shelf → volume gain → analyser → destination. Громкость меняется плавно в graph и учитывается analyser. Radio использует отдельный HTMLAudioElement с его volume.

`PlayerStore.ts`, `nativePlayback.ts`, `NovaAudioPlugin.java`: распространение playing/loading/error в UI, clock не входит в подписку TrackList. Следующий трек заранее целиком не читается: это увеличило бы I/O/хранение крупного Blob; gapless preloading не реализован.

## Проверка реального выхода

`scripts/audit-linux-audio.mjs` запускает Chrome без стандартного Playwright `--mute-audio`, считывает только monitor выбранного output sink через parec (не микрофон). До Play во всех трёх попытках сигнала выше порога не было. От команды автоматизации до обнаружения сигнала: 217.8 / 96.4 / 121.9 мс. Это включает Playwright click, onset bundled audio и доставку monitor-buffer, поэтому не является точным Play→динамик измерением.

Chrome сообщил baseLatency 10.67 мс, outputLatency 32–40 мс, 48 кГц. JSON: `output/audit-metrics/linux-output.json`. Низкая задержка через latencyHint — просьба браузеру, а не гарантированное значение: [MDN AudioContext options](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/AudioContext). Компрессор изменяет громкие части сигнала: [MDN DynamicsCompressorNode](https://developer.mozilla.org/en-US/docs/Web/API/DynamicsCompressorNode).

## Результаты и пределы

Реальные MP3/WAV/OGG/FLAC/M4A/AAC/OPUS/AIFF воспроизводятся в Chrome; seek, next/previous, shuffle/repeat и восстановление позиции покрыты имеющимися и новыми тестами. WAV до 500 МБ воспроизводится. Android Media3 форматы/очередь/сохранение сессии проверены instrumentation на эмуляторе.

Firefox, Bluetooth, акустическая задержка на колонках и многочасовой прогон не проверены. Нельзя обещать отсутствие паузы на любом файле: AIFF-преобразование, unsupported codecs, cold storage, сетевое радио и системные буферы остаются реальными причинами ожидания. Точную полную причину исходной жалобы без исходных проблемных композиций/браузера/выходного устройства установить нельзя.
