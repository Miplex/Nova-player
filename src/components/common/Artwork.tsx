import { useEffect, useState } from 'react';
import { Disc3 } from 'lucide-react';
import type { MusicTrack } from '../../models/music';
import { readArtwork } from '../../services/storage/database';
import { artworkUrl } from '../../services/platform/nativePlayback';
export function Artwork({ track, className = '', eager = false }: {
    track?: MusicTrack;
    className?: string;
    eager?: boolean;
}) {
    const [local, setLocal] = useState<{
        id: string;
        url: string;
    }>();
    const [broken, setBroken] = useState<string>();
    const [enabled, setEnabled] = useState(eager);
    const [node, setNode] = useState<HTMLSpanElement | null>(null);
    const id = track?.id, source = track?.artwork;
    useEffect(() => {
        if (eager || !node || enabled)
            return;
        const observer = new IntersectionObserver(entries => { if (entries.some(x => x.isIntersecting)) {
            setEnabled(true);
            observer.disconnect();
        } }, { rootMargin: '120px' });
        observer.observe(node);
        return () => observer.disconnect();
    }, [node, eager, enabled]);
    useEffect(() => {
        if (!id || source || (!eager && !enabled) || track?.demo)
            return;
        let cancelled = false, url: string | undefined;
        void readArtwork(id).then(blob => {
            if (!blob || cancelled)
                return;
            url = URL.createObjectURL(blob);
            setLocal({ id, url });
        }).catch(() => { });
        return () => { cancelled = true; if (url)
            URL.revokeObjectURL(url); };
    }, [id, source, eager, enabled, track?.demo]);
    const src = source ? artworkUrl(source) : local?.id === id ? local?.url : undefined;
    return <span ref={setNode} className={`artwork ${className}`}>{src && src !== broken ? <img alt="" src={src} loading={eager ? "eager" : "lazy"} onError={() => setBroken(src)} draggable="false"/> : <Disc3 aria-hidden="true"/>}</span>;
}
