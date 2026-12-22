import {t} from '../../i18n';
import { AudioLines, Bell, FolderClosed, House, ListMusic, Radio, Settings, Star } from 'lucide-react';
import { player, usePlayer } from '../../store/PlayerStore';
const nav = [['home', 'Home', House], ['library', 'Music Library', FolderClosed], ['playlists', 'Playlists', ListMusic], ['radio', 'Radio FM', Radio], ['featured', 'Featured', Star], ['settings', 'Settings', Settings]] as const;
const genres = ['Sound Track', 'Blues', 'Jazz', 'Post Rock', 'Hip-Hop'];
export function Sidebar() {
    const { prefs, screen, genre } = usePlayer(({ prefs, screen, genre }) => ({ prefs, screen, genre }));
    return <aside className="sidebar">
  <button className="profile plain-button" onClick={() => player.navigate('settings')}>
   <span className="avatar"><img src="./art/art-7.webp" alt=""/></span>
   <span><strong>{t(prefs.profileName || "Listener")}</strong><small>{t(prefs.email || "Local library")}</small></span>
  </button>
  <nav aria-label={t("Desktop navigation")}>{nav.map(([route, label, Icon]) => <button key={route} className="nav-link" aria-current={screen === route && !genre ? "page" : undefined} onClick={() => player.navigate(route)}><Icon /><span>{t(label)}</span></button>)}</nav>
  <div className="genre-title"><span />{t("GENRES")}<span /></div>
  <nav className="genres" aria-label={t("Genres")}>{genres.map(g => <button key={g} aria-current={genre === g ? "page" : undefined} onClick={() => player.navigate('library', g)}><i />{t(g)}</button>)}</nav>
 </aside>;
}
export function MobileNav() {
    const { screen, nowPlaying } = usePlayer(({ screen, nowPlaying }) => ({ screen, nowPlaying }));
    return <nav className="mobile-nav glass" aria-label={t("Mobile navigation")}>
  <button aria-label={t("Home")} aria-current={!nowPlaying && screen === 'home' ? "page" : undefined} onClick={() => player.navigate('home')}><House /></button>
  <button aria-label={t("Queue")} aria-current={!nowPlaying && screen === 'queue' ? "page" : undefined} onClick={() => player.navigate('queue')}><ListMusic /></button>
  <button className="orb-button" aria-label={t("Now playing")} aria-current={nowPlaying ? "page" : undefined} onClick={() => player.showPlayer(true)}><img alt="" src="./icons/nova.svg"/></button>
  <button aria-label={t("Equalizer")} aria-current={!nowPlaying && screen === 'equalizer' ? "page" : undefined} onClick={() => player.navigate('equalizer')}><AudioLines /></button>
  <button aria-label={t("Notifications")} aria-current={!nowPlaying && screen === 'notifications' ? "page" : undefined} onClick={() => player.navigate('notifications')}><Bell /></button>
 </nav>;
}
