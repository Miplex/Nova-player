import {t} from '../../i18n';
import { useMemo, useState } from 'react';
import type { MusicTrack } from '../../models/music';
import { Artwork } from '../common/Artwork';
import { TrackMenu } from '../common/TrackMenu';
import { displayTime } from '../../services/audio/queue';
import { player, usePlayer } from '../../store/PlayerStore';
interface Props {
    tracks: MusicTrack[];
    variant?: 'normal' | 'queue' | 'history' | 'recent';
    queue?: boolean;
    playlistId?: string;
}
export function TrackList({ tracks, variant = 'normal', queue, playlistId }: Props) {
    const playback = usePlayer(s => ({trackId:s.session.trackId, playing:s.playback.playing, loading:s.playback.loading, error:s.playback.error, started:s.session.history.includes(s.session.trackId??'')}));
    const trackId=playback.trackId;
    const [limit, setLimit] = useState(80);
    const visible = useMemo(() => tracks.slice(0, limit), [tracks, limit]);
    const ids = useMemo(() => tracks.map(t => t.id), [tracks]);
    if (!tracks.length)
        return <p className="empty">{t("Nothing here yet.")}</p>;
    return <div className={`track-list tracks-${variant}`}>
  {visible.map(track => <div key={track.id} data-state={trackId!==track.id?"default":playback.error?"error":playback.loading?"loading":playback.playing?"playing":playback.started?"paused":"selected"} className={`track-row ${trackId === track.id ? 'selected' : ''}`}>
   <button type="button" className="track-entry plain-button" aria-current={trackId === track.id ? true : undefined} aria-label={t("Play {title}",{title:track.title})} aria-busy={trackId===track.id&&playback.loading} onClick={() => void player.select(track.id, queue ? undefined : ids)}>
    <span className="track-art"><Artwork track={track}/>{trackId===track.id&&<span className="track-state" aria-label={t(playback.error?"Error":playback.loading?"Loading":playback.playing?"Playing":playback.started?"Paused":"Selected")}><i/><i/><i/></span>}</span><span className="track-copy"><strong>{track.title}</strong><small>{t(track.artist)}</small></span>
    {variant !== 'recent' && <time>{track.id.startsWith('radio:') ? t("LIVE") : track.duration ? displayTime(track.duration) : t("\u2014")}</time>}
   </button>
   <TrackMenu track={track} removeFromQueue={queue ? () => player.removeQueue(track.id) : undefined} removeFromPlaylist={playlistId ? () => player.playlistTrack(playlistId, track.id, true) : undefined}/>
  </div>)}
  {visible.length < tracks.length && <button className="secondary-button more-results" onClick={() => setLimit(limit + 80)}>{t("Show more (")}{tracks.length - visible.length})</button>}
 </div>;
}
