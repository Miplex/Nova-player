import {VisualizerPicker} from '../components/visualizer/VisualizerPicker';
import {t} from '../i18n';
import { useState } from 'react';
import { AudioLines, Bell, ChevronDown, Music2, Plus, Radio, Settings, Trash2 } from 'lucide-react';
import { player, usePlayer } from '../store/PlayerStore';
import { TrackList } from '../components/library/TrackList';
import { IconButton } from '../components/common/IconButton';
import { frequencies, presets } from '../services/audio/equalizer';
import { isAndroid } from '../services/platform/nativePlayback';
import { FeaturedBanner } from './HomeScreen';
import type { MusicTrack, Theme } from '../models/music';
export function QueueScreen() {
    const { ids, tracks } = usePlayer(s => ({ ids: s.session.queue, tracks: s.tracks }));
    const queue = ids.map(id => tracks.find(t => t.id === id)).filter((t): t is MusicTrack => !!t);
    return <section className="queue-screen">
  <header className="queue-header"><IconButton label={t("Back to now playing")} onClick={() => player.showPlayer(true)}><ChevronDown /></IconButton><span className="grab-handle" aria-hidden="true"/><IconButton label={t("Open library")} onClick={() => player.navigate('library')}><Music2 /></IconButton></header>
  <h1 className="sr-only">{t("Playback queue")}</h1><TrackList tracks={queue} variant="queue" queue/>
 </section>;
}
export function PlaylistsScreen() {
    const playlists = usePlayer(s => s.session.playlists);
    const [draft, setDraft] = useState(''), [id, setId] = useState<string>();
    const chosen = playlists.find(p => p.id === id);
    return <section className="workspace-screen"><div className="eyebrow"><Music2 />{t("YOUR MIX")}</div><h1>{t("Playlists")}</h1><p>{t("Create a collection, then add tracks from their options menu.")}</p>
  <form className="inline-form" onSubmit={e => { e.preventDefault(); player.createPlaylist(draft); setDraft(''); }}>
   <input aria-label={t("Playlist name")} placeholder={t("New playlist")} value={draft} onChange={e => setDraft(e.target.value)} maxLength={100} required/><button className="primary-button"><Plus />{t("Create")}</button>
  </form>
  <div className="playlist-cards">{playlists.map(p => <div key={p.id} className={`playlist-card ${p.id === id ? 'active' : ''}`}><button className="plain-button" onClick={() => setId(p.id)}><strong>{p.name}</strong><small>{p.tracks.length} {t("tracks")}</small></button><IconButton label={t("Delete playlist {name}", {name:p.name})} onClick={() => { if (window.confirm(t("Delete playlist “{name}”? Its tracks stay in the library.", {name:p.name})))
        player.removePlaylist(p.id); }}><Trash2 /></IconButton></div>)}</div>
  {chosen && <><h2>{chosen.name}</h2><TrackList tracks={chosen.tracks.map(player.find).filter((t): t is MusicTrack => !!t)} playlistId={chosen.id}/></>}
 </section>;
}
export function RadioScreen() {
    const tracks = usePlayer(s => s.tracks);
    const [name, setName] = useState(''), [url, setUrl] = useState('');
    return <section className="workspace-screen"><div className="eyebrow"><Radio />{t("LIVE STREAMS")}</div><h1>{t("Radio FM")}</h1><p>{t("Save an HTTPS internet radio stream. A live connection is required; this is not an FM tuner.")}</p>
  <form className="inline-form radio-form" onSubmit={e => { e.preventDefault(); void player.addStation(name, url); }}>
   <input aria-label={t("Station name")} placeholder={t("Station name")} value={name} onChange={e => setName(e.target.value)} maxLength={100}/><input type="url" aria-label={t("Stream URL")} placeholder={t("https://\u2026")} value={url} onChange={e => setUrl(e.target.value)} required/><button className="primary-button"><Plus />{t("Save stream")}</button>
  </form><TrackList tracks={tracks.filter(t => t.id.startsWith('radio:'))}/>
 </section>;
}
export function SettingsScreen() {
    const prefs = usePlayer(s => s.prefs);
    return <section className="workspace-screen"><div className="eyebrow"><Settings />{t("PREFERENCES")}</div><h1>{t("Settings")}</h1>
  <div className="settings-panel"><h2>{t("Appearance")}</h2><p>{t("Theme changes are saved on this device.")}</p><div className="pills" aria-label={t("Appearance theme")}>{(['dark', 'light', 'system'] as Theme[]).map(theme => <button key={theme} aria-pressed={prefs.theme === theme} onClick={() => player.preferences({ theme })}>{theme === 'system' ? t("System Default") : theme === 'dark' ? t("Dark") : t("Light")}</button>)}</div>
    <label className="check"><input type="checkbox" checked={prefs.reducedMotion} onChange={e => player.preferences({ reducedMotion: e.target.checked })}/>{t("Reduced Motion")}</label></div>
  <div className="settings-panel"><h2>{t("Spectrum style")}</h2><VisualizerPicker/></div>
  <div className="settings-panel"><h2>{t("Language")}</h2>
      <select aria-label={t("Language")} value={prefs.language} onChange={e=>player.preferences({language:e.target.value as import('../i18n/config').LanguagePreference})}>
       <option value="system">{t("System Default")}</option><option value="ru">Русский</option><option value="en">English</option><option value="tr">Türkçe</option>
      </select></div>
      <div className="settings-panel"><h2>{t("Local profile")}</h2><p>{t("No login is required. This information is never uploaded.")}</p>
   <label>{t("Display name")}<input value={prefs.profileName} maxLength={55} onChange={e => player.preferences({ profileName: e.target.value })}/></label>
   <label>{t("Profile subtitle or email")}<input value={prefs.email} maxLength={110} onChange={e => player.preferences({ email: e.target.value })}/></label>
  </div>
  <button className="secondary-button" onClick={() => player.navigate('equalizer')}><AudioLines />{t("Equalizer")}</button>
 </section>;
}
export function EqualizerScreen() {
    const prefs = usePlayer(s => s.prefs);
    const preset = Object.keys(presets).find(k => presets[k].every((n, i) => n === prefs.bands[i])) ?? 'Custom';
    return <section className="workspace-screen"><div className="eyebrow"><AudioLines />{t("SOUND")}</div><h1>{t("Equalizer")}</h1>
  <p>{isAndroid ? t("Android maps these controls to the output device\u2019s available EQ bands.") : t("Seven peaking filters process local audio. Internet radio bypasses the web equalizer.")}</p>
  <div className="settings-panel">
   <div className="eq-head"><label className="check"><input type="checkbox" checked={prefs.eqEnabled} onChange={e => player.preferences({ eqEnabled: e.target.checked })}/>{t("Enable equalizer")}</label>
    <select value={preset} aria-label={t("Equalizer preset")} onChange={e => { if (presets[e.target.value])
        player.preferences({ bands: [...presets[e.target.value]], bass: 0, treble: 0 }); }}>{[...Object.keys(presets), 'Custom'].map(k => <option key={k} value={k} disabled={k === 'Custom'}>{t(k)}</option>)}</select></div>
   <div className="eq-bands">{frequencies.map((f, i) => <label key={f}><output>{prefs.bands[i] > 0 ? t("+") : ''}{prefs.bands[i]}</output><input type="range" aria-label={`${f} Hz`} min="-12" max="12" value={prefs.bands[i]} onChange={e => player.preferences({ bands: prefs.bands.map((n, j) => i === j ? Number(e.target.value) : n) })}/><span>{f >= 1000 ? `${f / 1000}k` : f}</span></label>)}</div>
   <div className="shelves">{(['bass', 'treble'] as const).map(k => <label key={k}>{k === 'bass' ? t("Bass Boost") : t("Treble")} <output>{prefs[k]} {t("dB")}</output><input type="range" aria-label={k === 'bass' ? t("Bass Boost") : t("Treble")} min="-12" max="12" value={prefs[k]} onChange={e => player.preferences({ [k]: Number(e.target.value) })}/></label>)}</div>
  </div>
 </section>;
}
export function ActivityScreen() {
    const { notice, history } = usePlayer(s => ({ notice: s.notice, history: s.session.history }));
    return <section className="workspace-screen"><div className="eyebrow"><Bell />{t("ON DEVICE")}</div><h1>{t("Notifications")}</h1>
  <p>{notice ? t(notice) : t("No new notifications. Your recent playback is below.")}</p>
  <h2>{t("Listening history")}</h2><TrackList tracks={history.map(player.find).filter((t): t is MusicTrack => !!t)} variant="history"/>
 </section>;
}
export function FeaturedScreen() {
    return <section className="workspace-screen"><div className="eyebrow"><Music2 />{t("NOVA SESSIONS")}</div><h1>{t("Featured")}</h1><p>{t("Play a short collection of original, bundled instrumentals. The session card is editorial artwork and does not sell tickets.")}</p><FeaturedBanner expanded/></section>;
}
