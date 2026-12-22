import {convertXm} from '../audio/convertXm';
import type { MusicTrack } from '../../models/music';
type Metadata = Partial<Omit<MusicTrack,'artwork'>> & {artwork?: Blob};
const audioExtension = /\.(aac|aif|aiff|aifc|flac|m4a|mp3|mp4|oga|ogg|opus|wave|wav|webm|xm)$/i;
function tags(file:File):Promise<Metadata> {
  return new Promise(resolve=>{
    const worker=new Worker(new URL('./metadata.worker.ts',import.meta.url),{type:'module'});
    function finish(value:Metadata){window.clearTimeout(timeout);worker.terminate();resolve(value);}
    const timeout=window.setTimeout(()=>finish({}),file.size>=32*1024*1024?3_500:12_000);
    worker.onmessage=(event:MessageEvent<Metadata>)=>finish(event.data);
    worker.onerror=()=>finish({});
    worker.postMessage(file);
  });
}
export async function importAudio(file:File) {
 if(!audioExtension.test(file.name) && !file.type.startsWith('audio/')) return undefined;
 if(!file.size) return undefined;
 const xm=/\.xm$/i.test(file.name)?await convertXm(file):undefined;
 const metadata=xm?{title:xm.title,duration:xm.duration,genre:'Tracker'}:await tags(file);
 const {artwork, title, artist, album, genre, duration, year, trackNumber}=metadata;
 const clean=(value?:string)=>value?.trim().slice(0,280);
 const track:MusicTrack={
  id:crypto.randomUUID(), title:clean(title)||file.name.replace(/\.[^.]+$/,''),
  artist:clean(artist)||'Unknown artist', album:clean(album)||'Unknown album',
  genre:clean(genre)||'Uncategorized',duration:Number.isFinite(duration)? Math.max(0,duration ?? 0):0,
  year,trackNumber: trackNumber ?? undefined, mime:file.type, size:file.size,
 };
 return {track,artwork,audio:xm?.audio,cache:xm?.cache};
}
