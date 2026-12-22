# Мобильные анимации

Сохранены существующие CSS-анимации появления диска, текста и очереди; добавлено мягкое закрытие плеера (190 мс, удержание компонента до 200 мс), состояние selected/pressed/loading/playing/paused/error для строк и переходы transport-кнопок. Значки состояния накладываются поверх обложки, не меняя геометрию. Три индикатора Playing — индикатор состояния, не спектр и не данные FFT.

Файлы: `App.tsx`, `TrackList.tsx`, `WebAudioPlayer.ts`, `nativePlayback.ts`, `PlayerStore.ts`, `NovaAudioPlugin.java`, `styles/motion.css`. Используются только CSS и React; новая библиотека не добавлена. Смена заголовка и mini-player artwork сохраняет существующие keyed enter-анимации. Exit не задерживает команды движку. Play/Pause следует playing/loading/error из движка, не таймеру анимации.

Локальная подписка TrackList содержит только фазу, ошибку и ID, без position: нет перерендера 80 строк на каждом timeupdate. Анимации преимущественно opacity/transform; background-color и тень выделения обновляются кратким CSS transition, не в JS-loop. Reduced motion работает и системно, и через Settings; бесконечные индикаторы ограничены одним циклом при отключении motion.

Проверено: выбор, очередь, мини-плеер, открытие/закрытие Now Playing, следующее произведение, Pause/Resume, отсутствие горизонтального overflow при трёх размерах. Browser-test и native Android instrumentation см. TEST_REPORT.md. Физический Android и измерение стабильных 60 fps на слабом устройстве не выполнены. Смена обложки — мягкое появление новой обложки, не общий shared-element morph.

Добавлено позднее: свайп/drag композиции и живая спектральная композиция вокруг диска; см. VISUALIZER_UPDATE.md.
