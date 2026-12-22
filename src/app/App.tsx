import {setLanguage,t} from '../i18n';
import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { isAndroid } from '../services/platform/nativePlayback';
import { useEffect, useState } from 'react';
import { AudioLines, FolderClosed, ListMusic, Radio, Settings } from 'lucide-react';
import { player, usePlayer } from '../store/PlayerStore';
import { Sidebar, MobileNav } from '../components/navigation/Navigation';
import { DesktopPlayer, MiniPlayer } from '../components/player/Transport';
import { HomeScreen } from '../screens/HomeScreen';
import { NowPlayingScreen } from '../screens/NowPlayingScreen';
import { LibraryScreen } from '../screens/LibraryScreen';
import { ActivityScreen, EqualizerScreen, FeaturedScreen, PlaylistsScreen, QueueScreen, RadioScreen, SettingsScreen } from '../screens/UtilityScreens';
import { IconButton } from '../components/common/IconButton';
const routes = { home: HomeScreen, library: LibraryScreen, playlists: PlaylistsScreen, radio: RadioScreen, featured: FeaturedScreen, settings: SettingsScreen, queue: QueueScreen, equalizer: EqualizerScreen, notifications: ActivityScreen };
function MobileHeader() {
    return <header className="mobile-header"><div className="mobile-brand"><img alt="" src="./icons/nova.svg"/>NOVA <span>PLAYER</span></div>
  <IconButton label={t("Music library")} onClick={() => player.navigate('library')}><FolderClosed /></IconButton>
  <details className="mobile-overflow"><summary aria-label={t("More screens")}><Settings size={20}/></summary><div className="menu-popover">
   <button onClick={() => player.navigate('settings')}><Settings />{t("Settings")}</button><button onClick={() => player.navigate('playlists')}><ListMusic />{t("Playlists")}</button><button onClick={() => player.navigate('radio')}><Radio />{t("Radio FM")}</button><button onClick={() => player.navigate('equalizer')}><AudioLines />{t("Equalizer")}</button>
  </div></details>
 </header>;
}
export function App() {
    const { screen, prefs, nowPlaying, notice, genre, ready } = usePlayer(({ screen, prefs, nowPlaying, notice, genre, ready }) => ({ screen, prefs, nowPlaying, notice, genre, ready }));
    setLanguage(prefs.language);
    const [playerMounted,setPlayerMounted]=useState(nowPlaying);
    const playerVisible=nowPlaying||playerMounted;
    useEffect(()=>{
      if(nowPlaying){setPlayerMounted(true);return;}
      const duration=prefs.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches?0:200;
      const timer=window.setTimeout(()=>setPlayerMounted(false),duration);
      return()=>window.clearTimeout(timer);
    },[nowPlaying,prefs.reducedMotion]);
    useEffect(()=>{
      const update=()=>{if(player.get().prefs.language==='system')player.preferences({language:'system'});};
      window.addEventListener('languagechange',update);return()=>window.removeEventListener('languagechange',update);
    },[]);
    const Current = routes[screen];
    useEffect(() => {
        void player.initialize();
        if (matchMedia('(max-width:850px)').matches)
            player.showPlayer(true);
    }, []);
    useEffect(() => {
        const system = matchMedia('(prefers-color-scheme: light)');
        const update = () => { const light = prefs.theme === 'light' || (prefs.theme === 'system' && system.matches); document.documentElement.dataset.theme = light ? 'light' : 'dark'; document.documentElement.dataset.motion = prefs.reducedMotion ? 'off' : 'on'; document.querySelector('meta[name=theme-color]')?.setAttribute('content', light ? '#eceefa' : '#191924'); if (isAndroid)
            void SystemBars.setStyle({ style: light ? SystemBarsStyle.Light : SystemBarsStyle.Dark }).catch(() => { }); };
        update();
        system.addEventListener('change', update);
        return () => system.removeEventListener('change', update);
    }, [prefs.theme,prefs.reducedMotion]);
    useEffect(() => {
        if (!nowPlaying)
            return;
        function escape(event: KeyboardEvent) { if (event.key === 'Escape' && !document.querySelector('[aria-expanded="true"]'))
            player.showPlayer(false); }
        document.addEventListener('keydown', escape);
        return () => document.removeEventListener('keydown', escape);
    }, [nowPlaying]);
    return <div className="nova-app" data-ready={ready} data-screen={screen} data-now={playerVisible}>
  <a className="skip" href="#content">{t("Skip to content")}</a>
  <Sidebar />
  <main id="content" className="main-content">
   {!playerVisible && screen !== 'queue' && <MobileHeader />}
   {screen !== 'queue' && <div className={`desktop-screen ${screen === 'home' ? 'desktop-home' : ''}`}><Current key={`${screen}:${genre ?? ''}`}/></div>}
   {screen === 'queue' && (!playerVisible ? <QueueScreen /> : <div className="under-now"><QueueScreen /></div>)}
   {playerVisible && <div className="player-overlay" data-closing={!nowPlaying} onClick={e => { if (e.currentTarget === e.target)
        player.showPlayer(false); }}><NowPlayingScreen /></div>}
  </main>
  <DesktopPlayer />
  <div className="mobile-chrome">{!playerVisible && <MiniPlayer />}<MobileNav /></div>
  <div className="toast-host" aria-live="polite">{notice && <div className="toast">{t(notice)}</div>}</div>
 </div>;
}
