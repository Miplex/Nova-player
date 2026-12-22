import {t} from '../../i18n';
import { useId, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { player, usePlayer } from '../../store/PlayerStore';
import { displayTime } from '../../services/audio/queue';
const arc = 'M111 251 A112 112 0 1 1 151 251';
export function GlassProgress({ children, preview: isPreview=false, tapToSeek=false }: {
    children: ReactNode; preview?:boolean; tapToSeek?:boolean;
}) {
    const id = useId(), playback = usePlayer(s => s.playback);
    const [preview, setPreview] = useState<number>();
    const dragging = useRef(false);
    const tap=useRef<{x:number;y:number;id:number}|undefined>(undefined);
    const position = isPreview?0:preview ?? playback.position;
    const ratio = playback.duration ? Math.max(0, Math.min(1, position / playback.duration)) : 0;
    function angle(event: PointerEvent<HTMLDivElement>, start = false) {
        const box = event.currentTarget.getBoundingClientRect(), x = (event.clientX - box.left) / box.width - .5, y = (event.clientY - box.top) / box.height - .5;
        if (!playback.duration || (start && (Math.hypot(x, y) < .335 || Math.hypot(x, y) > .5)))
            return undefined;
        const degrees = (Math.atan2(y, x) * 180 / Math.PI + 260) % 360;
        return (degrees <= 340 ? degrees / 340 : degrees < 350 ? 1 : 0) * playback.duration;
    }
    return <div className="glass-disc" data-preview={isPreview} data-playing={!isPreview&&playback.playing} onPointerDown={event => {
            if (isPreview || !event.isPrimary || event.button !== 0)
                return;
            if(tapToSeek){tap.current={x:event.clientX,y:event.clientY,id:event.pointerId};return;}
            const t = angle(event, true);
            if (t === undefined)
                return;
            dragging.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            setPreview(t);
        }} onPointerMove={event => { if (dragging.current && event.isPrimary)
        setPreview(angle(event)); }} onPointerUp={event => {
        if(isPreview)return;
        if(tapToSeek){
         const start=tap.current;tap.current=undefined;
         if(start?.id===event.pointerId&&Math.hypot(event.clientX-start.x,event.clientY-start.y)<8){const seconds=angle(event,true);if(seconds!==undefined)player.seek(seconds);}
         return;
        }
        if (!dragging.current || !event.isPrimary)
        return; dragging.current = false; const t = angle(event); if (t !== undefined)
        player.seek(t); setPreview(undefined); }} onPointerCancel={() => { tap.current=undefined;dragging.current = false; setPreview(undefined); }}>
   {children}
   <svg className="disc-ring" viewBox="0 0 262 270" aria-hidden="true"><defs><linearGradient id={id} x2="1" y2="1"><stop stopColor="#486dff"/><stop offset=".76" stopColor="#89aeff"/><stop offset="1" stopColor="#d5f5ff"/></linearGradient></defs>
    <path d={arc} pathLength="100" className="ring-track"/><path d={arc} pathLength="100" className="ring-progress" stroke={`url(#${id})`} strokeDasharray={`${ratio * 100} 100`} style={preview === undefined ? undefined : { transition: 'none' }}/>
   </svg>
   <span className="ring-time">{displayTime(position)}</span>
   {!isPreview&&<input className="sr-only" aria-label={t("Seek by time")} type="range" min="0" step=".1" max={Math.max(1, playback.duration)} value={Math.min(position, playback.duration || 1)} onChange={e => player.seek(Number(e.target.value))} disabled={!playback.duration}/>}
 </div>;
}
