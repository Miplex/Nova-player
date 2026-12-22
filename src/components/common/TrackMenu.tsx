import {t} from '../../i18n';
import { ListPlus, MoreVertical, Heart, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { MusicTrack } from '../../models/music';
import { player, usePlayer } from '../../store/PlayerStore';
export function TrackMenu({ track, removeFromQueue, removeFromPlaylist }: {
    track: MusicTrack;
    removeFromQueue?: () => void;
    removeFromPlaylist?: () => void;
}) {
    const session = usePlayer(s => ({ favorites: s.session.favorites, playlists: s.session.playlists }));
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open)
            return;
        const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node))
            setOpen(false); };
        const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') {
            setOpen(false);
            root.current?.querySelector('button')?.focus();
        } };
        document.addEventListener('pointerdown', close);
        document.addEventListener('keydown', escape);
        return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); };
    }, [open]);
    const action = (run: () => void) => { setOpen(false); run(); };
    return <div className="track-menu" ref={root}>
  <button type="button" className="icon-button" aria-expanded={open} aria-label={t("Options for {title}",{title:track.title})} onClick={() => setOpen(!open)}><MoreVertical /></button>
  {open && <div className="menu-popover" aria-label={t("Track options")}>
   <button onClick={() => action(() => player.appendQueue(track.id))}><ListPlus />{t("Add to queue")}</button>
   <button onClick={() => action(() => player.favorite(track.id))}><Heart />{session.favorites.includes(track.id) ? t("Remove favourite") : t("Add to favourites")}</button>
   {session.playlists.map(p => <button key={p.id} onClick={() => action(() => { player.playlistTrack(p.id, track.id); player.notify(t("Added to {name}.",{name:p.name})); })}><ListPlus />{t("Add to {name}",{name:p.name})}</button>)}
   {removeFromQueue && <button onClick={() => action(removeFromQueue)}><Trash2 />{t("Remove from queue")}</button>}
   {removeFromPlaylist && <button onClick={() => action(removeFromPlaylist)}><Trash2 />{t("Remove from playlist")}</button>}
   {!track.demo && !removeFromQueue && !removeFromPlaylist && <button onClick={() => action(() => { if (window.confirm(t("Remove “{title}” from this library? The original file is not deleted.",{title:track.title})))
            void player.deleteTrack(track.id); })}><Trash2 />{t("Remove from library")}</button>}
  </div>}
 </div>;
}
