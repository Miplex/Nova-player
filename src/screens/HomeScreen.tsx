import {t} from '../i18n';
import { CalendarDays, ChevronRight, Heart } from 'lucide-react';
import { player, usePlayer } from '../store/PlayerStore';
import { Artwork } from '../components/common/Artwork';
import { NovaWave } from '../components/player/NovaWave';
import { TrackList } from '../components/library/TrackList';
import type { MusicTrack } from '../models/music';
export function FeaturedBanner({ expanded = false }: {
    expanded?: boolean;
}) {
    return <article className="feature-banner">
  <h2>Afterglow Live</h2><p>{t("18 June 2027")}<span aria-hidden="true">|</span>{t("NOVA Sessions")}</p>
  <button onClick={() => { if(!expanded){player.navigate('featured');return;}const queue=['demo-1','demo-0','demo-5'].filter(id=>player.find(id));if(queue[0])void player.select(queue[0],queue);else player.navigate('library'); }}><CalendarDays />{expanded ? t("Play the session") : t("Explore the session")}</button>
 </article>;
}
export function HomeScreen() {
    const { tracks, history, queue } = usePlayer(s => ({ tracks: s.tracks, history: s.session.history, queue: s.session.queue, trackId: s.session.trackId }));
    const current = player.track, next = player.find(queue[queue.indexOf(current?.id ?? '') + 1]);
    const recent = history.map(player.find).filter((x): x is MusicTrack => !!x).slice(0, 5);
    const albums = [...new Map(tracks.filter(t => !t.id.startsWith('radio:')).map(t => [`${t.artist}:${t.album}`, t])).values()].slice(0, 18);
    return <div className="home-grid">
  <section className="hero-track" aria-label={t("Now playing overview")}>
   <NovaWave />
   <button className="hero-track-data plain-button" onClick={() => player.showPlayer(true)}>
    <Artwork track={current} eager/><span><strong>{current?.title ?? t("Choose a track")}</strong><small>{t(current?.artist ?? "Your music lives here")}</small></span>
    <span className="up-next"><small>{t("UP NEXT")}</small><span>{next?.title ?? t("End of queue")}</span></span>
   </button>
  </section>
  <section className="feature-section">
   <header className="section-title"><h1>{t("Featured for you")}</h1><button className="text-button" onClick={() => player.navigate('featured')}>{t("See Other")}</button></header>
   <FeaturedBanner />
  </section>
  <aside className="recent" aria-label={t("Recently listened")}>
   <h2>{t("Recently Listened")}</h2>
   <div className="recent-panel">
    <div className="recent-top"><button className="plain-button" onClick={() => current ? player.favorite(current.id) : player.navigate('library')}>{t("Add to favourite")}</button><button className="icon-button" aria-label={t("View favourites")} title={t("View favourites")} onClick={() => player.navigate('library', 'Favourites')}><Heart /></button></div>
    {recent.length ? <TrackList tracks={recent} variant="recent"/> : <div className="history-empty"><p>{t("Your listening history appears here.")}</p><button className="text-button" onClick={() => void player.toggle()}>{t("Play your first track")}<ChevronRight size={14}/></button></div>}
   </div>
  </aside>
  <section className="albums-section">
   <header className="section-title"><h2>{t("Recommended Albums")}</h2><button className="text-button" onClick={() => player.navigate('library', 'Albums')}>{t("Browse")}</button></header>
   <div className="album-row">
    {albums.map(track => <button key={track.id} className="album-card plain-button" onClick={() => void player.select(track.id, tracks.filter(t => t.album === track.album && t.artist === track.artist).map(t => t.id))}>
     <Artwork track={track}/><strong>{track.album}</strong><small>{t(track.artist)}</small>
    </button>)}
   </div>
  </section>
 </div>;
}
