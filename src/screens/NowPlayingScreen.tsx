import {t} from '../i18n';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import {CoverCarousel} from '../components/player/CoverCarousel';
import { player, usePlayer } from '../store/PlayerStore';
import { IconButton } from '../components/common/IconButton';
import { TrackMenu } from '../components/common/TrackMenu';
import { FavouriteButton, Transport } from '../components/player/Transport';
export function NowPlayingScreen({ overlay = false }: {
    overlay?: boolean;
}) {
    const { track, tracks } = usePlayer(s => ({ track: player.find(s.session.trackId), tracks: s.tracks }));
    const queue=tracks.filter(t=>!t.id.startsWith('radio:')||t.id===track?.id).map(t=>t.id);
    const idx = queue.indexOf(track?.id ?? '');
    const before = player.find(queue[(idx + queue.length - 1) % queue.length]);
    const after = player.find(queue[(idx + 1) % queue.length]);
    return <section className={`now-playing ${overlay ? 'now-overlay' : ''}`} aria-label={t("Now Playing")}>
  <header className="now-top"><IconButton label={t("Minimize now playing")} onClick={() => { if (overlay || !matchMedia('(max-width:850px)').matches)
        player.showPlayer(false);
    else
        player.navigate('queue'); }}>{overlay ? <ChevronLeft /> : <ChevronDown />}</IconButton>
   <span className="grab-handle" aria-hidden="true"/>{track ? <TrackMenu track={track}/> : <span />}</header>
  <div className="now-title"><div key={track?.id} className="track-swap"><h1>{track?.title ?? t("Choose a track")}</h1><p>{t(track?.artist ?? "NOVA PLAYER")}</p></div><FavouriteButton id={track?.id}/></div>
  <CoverCarousel track={track} before={before} after={after} queue={queue}/>
  <div className="now-spectrum-options"><p>{t('Swipe to change track')}</p></div>
  <Transport mobile/>
 </section>;
}
