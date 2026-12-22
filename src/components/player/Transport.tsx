import {t} from '../../i18n';
import { Heart, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { player, usePlayer } from '../../store/PlayerStore';
import { IconButton } from '../common/IconButton';
import { Artwork } from '../common/Artwork';
import { displayTime } from '../../services/audio/queue';
export function Transport({ mobile = false }: {
    mobile?: boolean;
}) {
    const { playing, prefs } = usePlayer(s => ({ playing: s.playback.playing, prefs: s.prefs }));
    return <div className={`transport ${mobile ? 'transport-mobile' : ''}`}>
  {mobile && <IconButton label={t("Shuffle")} aria-pressed={prefs.shuffle} onClick={player.shuffle}><Shuffle /></IconButton>}
  <IconButton label={t("Previous")} onClick={() => void player.advance(-1)}><SkipBack fill="currentColor"/></IconButton>
  <IconButton label={playing ? t("Pause") : t("Play")} onClick={() => void player.toggle()} className="play-button">
    {playing ? <Pause fill="currentColor"/> : <Play fill="currentColor"/>}
  </IconButton>
  <IconButton label={t("Next")} onClick={() => void player.advance(1)}><SkipForward fill="currentColor"/></IconButton>
  {mobile && <IconButton label={t("Repeat: {mode}", {mode:t(prefs.repeat)})} aria-pressed={prefs.repeat !== 'off'} onClick={player.repeat}>{prefs.repeat === 'one' ? <Repeat1 /> : <Repeat />}</IconButton>}
 </div>;
}
export function ProgressBar({ className = '' }: {
    className?: string;
}) {
    const playback = usePlayer(s => s.playback);
    let ratio = playback.duration ? Math.min(100, playback.position / playback.duration * 100) : 0;
    return <div className={`progress ${className}`}>
  <span className="clock">{displayTime(playback.position)}</span>
  <input aria-label={t("Seek")} type="range" min="0" max={Math.max(1, playback.duration)} step=".05" value={Math.min(Math.max(1, playback.duration), playback.position)} style={{ background: `linear-gradient(to right, var(--accent) 0% ${ratio}%, var(--rail) ${ratio}% 100%)` }} disabled={!playback.duration} onChange={e => player.seek(Number(e.target.value))}/>
  <span className="clock">{displayTime(playback.duration)}</span>
 </div>;
}
export function FavouriteButton({ id }: {
    id?: string;
}) {
    const selected = usePlayer(s => !!id && s.session.favorites.includes(id));
    return <IconButton label={selected ? t("Remove from favourites") : t("Add to favourites")} aria-pressed={selected} disabled={!id} onClick={() => id && player.favorite(id)}><Heart fill={selected ? "currentColor" : "none"}/></IconButton>;
}
export function DesktopPlayer() {
    const { prefs, track } = usePlayer(s => ({ prefs: s.prefs, track: player.find(s.session.trackId) }));
    return <footer className="desktop-player" aria-label={t("Playback controls")}>
  <button className="track-summary plain-button" onClick={() => player.showPlayer(true)}><Artwork track={track} eager/><span><strong>{track?.title ?? t("Choose a track")}</strong><small>{t(track?.artist ?? "NOVA PLAYER")}</small></span></button>
  <Transport /><ProgressBar />
  <div className="audio-options">
   <IconButton label={prefs.volume ? t("Mute") : t("Unmute")} onClick={() => player.preferences({ volume: prefs.volume ? 0 : .8 })}>{prefs.volume ? <Volume2 /> : <VolumeX />}</IconButton>
   <input type="range" aria-label={t("Volume")} min="0" max="1" step=".01" value={prefs.volume} onChange={e => player.preferences({ volume: Number(e.target.value) })}/>
   <IconButton label={t("Shuffle")} aria-pressed={prefs.shuffle} onClick={player.shuffle}><Shuffle /></IconButton>
   <IconButton label={t("Repeat: {mode}", {mode:t(prefs.repeat)})} aria-pressed={prefs.repeat !== 'off'} onClick={player.repeat}>{prefs.repeat === 'one' ? <Repeat1 /> : <Repeat />}</IconButton>
  </div>
 </footer>;
}
function MiniProgress() {
    const { position, duration } = usePlayer(({ playback: { position, duration } }) => ({ position, duration }));
    return <div className="mini-progress" style={{ transform: `scaleX(${duration ? Math.min(1, position / duration) : 0})` }} aria-hidden="true"/>;
}
export function MiniPlayer() {
    const { playing, track } = usePlayer(s => ({ playing: s.playback.playing, track: player.find(s.session.trackId) }));
    return <div className="mini-player glass"><MiniProgress />
  <button className="track-summary plain-button" onClick={() => player.showPlayer(true)} aria-label={t("Expand now playing")}><Artwork key={'art:' + track?.id} track={track} eager/><span key={'label:' + track?.id} className="track-swap"><strong>{track?.title ?? t("Choose a track")}</strong><small>{t(track?.artist ?? "NOVA PLAYER")}</small></span></button>
  <IconButton label={playing ? t("Pause") : t("Play")} onClick={() => void player.toggle()}>{playing ? <Pause fill="currentColor"/> : <Play fill="currentColor"/>}</IconButton>
  <IconButton label={t("Next track")} onClick={() => void player.advance(1)}><SkipForward fill="currentColor"/></IconButton>
 </div>;
}
