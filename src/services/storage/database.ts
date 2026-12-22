import {discardXm} from '../audio/convertXm';
import type { MusicTrack, Preferences, Session } from '../../models/music';
let dbPromise: Promise<IDBDatabase> | undefined;
const stores = ['tracks','audio','artwork','settings'] as const;
type Store = typeof stores[number];
function database(): Promise<IDBDatabase> {
  return dbPromise ??= new Promise((resolve,reject) => {
    const request = indexedDB.open('nova-player',1);
    request.onupgradeneeded = () => { for (const name of stores) request.result.createObjectStore(name); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { dbPromise=undefined; reject(request.error); };
    request.onblocked = () => reject(new Error('Close the other NOVA PLAYER window and retry.'));
  });
}
async function read<T>(store: Store, key?: string): Promise<T> {
  const db = await database();
  return new Promise((resolve,reject) => {
    const handle = db.transaction(store).objectStore(store);
    const req = key === undefined ? handle.getAll() : handle.get(key);
    req.onsuccess = () => resolve(req.result as T); req.onerror = () => reject(req.error);
  });
}
async function write(names: Store[], update: (tx: IDBTransaction)=>void) {
  const db=await database();
  return new Promise<void>((resolve,reject) => {
    const tx=db.transaction(names,'readwrite');
    tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
    update(tx);
  });
}
export const readTracks=()=>read<MusicTrack[]>('tracks');
export async function readAudio(id:string){
 const blob=await read<Blob|undefined>('audio',id);if(blob)return blob;
 const track=await read<MusicTrack|undefined>('tracks',id);if(!track?.xmCache)return undefined;
 const root=await navigator.storage.getDirectory();const directory=await root.getDirectoryHandle('nova-xm-cache');
 const file=await(await directory.getFileHandle(track.xmCache)).getFile();return file.slice(0,file.size,'audio/wav');
}
export const readArtwork=(id:string)=>read<Blob|undefined>('artwork',id);
export const readPreferences=()=>read<Preferences|undefined>('settings','prefs');
export const readSession=()=>read<Session|undefined>('settings','session');
export const savePreferences=(value:Preferences)=>write(['settings'], tx=>tx.objectStore('settings').put(value,'prefs'));
export const saveSession=(value:Session)=>write(['settings'], tx=>tx.objectStore('settings').put(value,'session'));
export const putTrack=(track:MusicTrack,audio?:Blob,art?:Blob)=>write(['tracks','audio','artwork'],tx=>{
  tx.objectStore('tracks').put(track,track.id);
  if(audio)tx.objectStore('audio').put(audio,track.id);
  if(art)tx.objectStore('artwork').put(art,track.id);
});
export const patchTrack=(track:MusicTrack)=>write(['tracks'],tx=>tx.objectStore('tracks').put(track,track.id));
const removeStoredTrack=(id:string)=>write(['tracks','audio','artwork'],tx=>{ for(const store of ['tracks','audio','artwork'])tx.objectStore(store).delete(id); });

export async function removeTrack(id:string){const track=await read<MusicTrack|undefined>('tracks',id);await removeStoredTrack(id);await discardXm(track?.xmCache);}

export const readHiddenDemos=async()=>await read<string[]|undefined>('settings','hiddenDemos')??[];
export async function hideDemo(id:string){
 const db=await database();
 return new Promise<void>((resolve,reject)=>{
  const tx=db.transaction('settings','readwrite'),store=tx.objectStore('settings');
  const req=store.get('hiddenDemos');req.onsuccess=()=>store.put([...new Set([...(req.result??[]),id])],'hiddenDemos');
  tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });
}
