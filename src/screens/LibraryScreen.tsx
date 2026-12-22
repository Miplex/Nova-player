import {t} from '../i18n';
import { useMemo, useRef, useState } from 'react';
import { FolderOpen, Music2, Search, Upload } from 'lucide-react';
import type { MusicTrack } from '../models/music';
import { isAndroid } from '../services/platform/nativePlayback';
import { player, usePlayer } from '../store/PlayerStore';
import { TrackList } from '../components/library/TrackList';
import { Artwork } from '../components/common/Artwork';
type Tab = 'Tracks' | 'Albums' | 'Artists' | 'Favourites';
export function LibraryScreen() {
    const { tracks, favorites, genre, busy, importProgress } = usePlayer(s => ({ tracks: s.tracks, favorites: s.session.favorites, genre: s.genre, busy: s.busy, importProgress:s.importProgress })), [tab, setTab] = useState<Tab>(genre === 'Albums' || genre === 'Favourites' ? genre : 'Tracks');
    const [query, setQuery] = useState(''), [sort, setSort] = useState('recent'), [group, setGroup] = useState('');
    const normal = useMemo(() => tracks.filter(t => !t.id.startsWith('radio:')), [tracks]);
    const files = useRef<HTMLInputElement>(null), folder = useRef<HTMLInputElement>(null);
    const groupField = tab === 'Artists' ? 'artist' : 'album';
    const filtered = useMemo(() => {
        const text = query.trim().toLowerCase();
        const result = normal.filter(t => (!text || [t.title, t.artist, t.album, t.genre].some(x => x.toLowerCase().includes(text))) &&
            (tab !== 'Favourites' || favorites.includes(t.id)) && (!genre || ['Albums', 'Favourites'].includes(genre) || t.genre.toLowerCase() === genre.toLowerCase()) && (!group || t[groupField] === group));
        if (sort !== 'recent')
            result.sort((a, b) => sort === 'length' ? b.duration - a.duration : (sort === 'artist' ? a.artist.localeCompare(b.artist) : a.title.localeCompare(b.title)));
        return result;
    }, [normal, query, sort, tab, favorites, genre, group, groupField]);
    const groups = useMemo(() => [...new Map<string, MusicTrack>(filtered.map(t => [t[groupField], t])).entries()], [filtered, groupField]);
    const filesSelected = (input: HTMLInputElement) => { const items = Array.from(input.files ?? []); input.value = ''; void player.importFiles(items); };
    return <section className="workspace-screen library-screen">
  <div className="eyebrow"><Music2 />{t("COLLECTION")}</div><h1>{genre && !['Albums', 'Favourites'].includes(genre) ? genre : t("Music Library")}</h1>
  <p>{t("Your files stay on this device.")}</p>
  <div className="library-actions">
   <button className="primary-button" onClick={() => isAndroid ? void player.importNative() : files.current?.click()} disabled={busy}><Upload />{busy ? t("Importing\u2026") : t("Import files")}</button>
   {!isAndroid && <button className="secondary-button" onClick={() => folder.current?.click()} disabled={busy}><FolderOpen />{t("Import folder")}</button>}
   <input ref={files} aria-label={t("Choose audio files")} type="file" hidden multiple accept="audio/*,.aif,.aiff,.aifc,.opus,.flac,.m4a,.aac,.xm" onChange={e => filesSelected(e.target)}/>
   <input ref={node => { folder.current = node; node?.setAttribute('webkitdirectory', ''); }} aria-label={t("Choose music folder")} type="file" hidden multiple onChange={e => filesSelected(e.target)}/>
  </div>
  {importProgress&&<div className="import-progress" role="status"><span>{t("Importing {current} of {total}…",importProgress)}</span><progress value={importProgress.current} max={importProgress.total}/><button className="text-button" onClick={player.cancelImport}>{t("Cancel import")}</button></div>}
  <div className="library-filters"><div className="search-field"><Search /><input type="search" aria-label={t("Search music")} placeholder={t("Search tracks, artists, albums\u2026")} value={query} onChange={e => setQuery(e.target.value)}/></div>
    <label>{t("Sort")}<select aria-label={t("Sort tracks")} value={sort} onChange={e => setSort(e.target.value)}><option value="recent">{t("Recently added")}</option><option value="title">{t("Title A\u2013Z")}</option><option value="artist">{t("Artist A\u2013Z")}</option><option value="length">{t("Duration")}</option></select></label>
  </div>
  <nav className="pills" aria-label={t("Library views")}>{(['Tracks', 'Albums', 'Artists', 'Favourites'] as Tab[]).map(n => <button key={n} aria-pressed={tab === n} onClick={() => { setTab(n); setGroup(''); }}>{t(n)}</button>)}</nav>
  {group && <button className="text-button" onClick={() => setGroup('')}>{t("Back to")}{t(tab)} · {group}</button>}
  {['Albums', 'Artists'].includes(tab) && !group ? <div className="collection-grid">{groups.length ? groups.map(([name, track]) => <button key={name} className="album-card plain-button" onClick={() => setGroup(name)}><Artwork track={track}/><strong>{name}</strong><small>{tab === 'Albums' ? t(track.artist) : t("Artist")}</small></button>) : <p className="empty">{t("No results.")}</p>}</div> : <TrackList tracks={filtered}/>}
 </section>;
}
