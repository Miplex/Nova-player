# Производительность

## Что улучшено

Убрано постоянное динамическое сжатие и его 6-мс look-ahead. WebAudio graph, audio elements и FFT typed array переиспользуются. Worker/OPFS сохраняют тяжёлую AIFF-перепаковку вне main thread. Метаданные/обложки читаются в worker, импорт последовательный. TrackList ограничивает DOM первыми 80 строками; его новый selector содержит фазу, а не position. На странице с 1000 stored tracks проверены 80 → 160 строк и поиск одной записи.

Волна меняет SVG refs без React-state на каждом кадре. Один rAF, остановка на pause после затухания, hidden/reduced-motion/unmount. Нет нового Canvas/Animation framework. Мини-плеер и ring остаются привязанными к media timeupdate, поэтому UI не делает бессмысленный 60-Гц React-render ради хронометра.

## Измерения

Файлы WAV 5–500 МБ: JSON в `output/audit-metrics/`. Import время — до появления строки через UI; start время — от Playwright click до currentTime >0.2. Это не точная latency первого PCM sample. Blob/File может быть лениво записан браузером: столь короткий импорт нельзя интерпретировать как фактическую скорость копирования 500 МБ на диск.

Настоящий output проверен через PipeWire monitor и offline impulse (см. AUDIO_ENGINE_REPORT.md). Base latency 10.67 мс, output latency 32–40 мс в этой конфигурации Chrome/HDMI; это не сравнение всех браузеров Linux Mint.

Добавлен отдельный прогон: 40 реальных переключений между импортированным WAV и демотреком, post-GC JS heap через CDP, баланс create/revoke URL, количество AudioContext и активных rAF; затем минута playback с repeat-all. Результат сохраняется в `output/audit-metrics/soak.json`, финальный статус — TEST_REPORT.md.

## Ограничения

JS heap не включает всё потребление Chrome, Blob backing store, GPU и IndexedDB. Нет достоверного измерения полной RAM/CPU на устройстве с малым объёмом памяти и многочасового профиля. Тест на коротком интервале не доказывает отсутствие всех утечек. При формировании SVG остаются небольшие временные выделения строк/массивов; полный zero-allocation не заявляется. Новые аппаратные настройки PipeWire/ALSA не менялись.
