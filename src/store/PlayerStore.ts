import {convertXm,discardXm} from '../services/audio/convertXm';
import {Capacitor} from '@capacitor/core';
import {t,setLanguage,errorMessage} from '../i18n';
import {useMemo,useSyncExternalStore} from 'react';
import {defaults,emptySession,type MusicTrack,type Preferences,type Session,type Repeat} from '../models/music';
import {demoTracks} from '../models/demo';
import * as db from '../services/storage/database';
import {importAudio} from '../services/metadata/importAudio';
import {WebAudioPlayer} from '../services/audio/WebAudioPlayer';
import {isAndroid,Native,type EngineState} from '../services/platform/nativePlayback';
import {nextTrack,shuffled,unique} from '../services/audio/queue';

type Screen='home'|'library'|'playlists'|'radio'|'featured'|'settings'|'queue'|'equalizer'|'notifications';
interface State { tracks:MusicTrack[]; prefs:Preferences; session:Session; playback:EngineState; screen:Screen; nowPlaying:boolean; ready:boolean; busy:boolean; importProgress?:{current:number;total:number}; notice:string; genre?:string }
const sessionJournalKey='nova:session-journal';
const phoneDemoOrder=[2,1,4,6,3,7,5,0].map(i=>demoTracks[i].id);
const initial:State={tracks:demoTracks,prefs:defaults,session:emptySession,playback:{playing:false,position:0,duration:0},screen:'home',nowPlaying:false,ready:false,busy:false,notice:''};
class PlayerStore {
 private value=initial;
 private listeners=new Set<()=>void>();
 private web=isAndroid?undefined:new WebAudioPlayer();
 private order:string[]=[];
 private saveTimer=0;
 private initPromise?:Promise<void>;
 private lastEnded?:string;
 private nativeBusy=false;
 private settingsSequence=Promise.resolve();
 private selectionSequence=Promise.resolve();
 private lastPlaybackError?:string;
 private cancelRequested=false;
 cancelImport=()=>{this.cancelRequested=true;};
 get=()=>this.value;
 subscribe=(listener:()=>void)=>{this.listeners.add(listener);return ()=>this.listeners.delete(listener);};
 private update(patch:Partial<State>){this.value={...this.value,...patch};this.listeners.forEach(cb=>cb());}
 get analyzer(){return this.web?.analyzer}
 get sampleRate(){return this.web?.sampleRate??48000}
 find=(id?:string)=>this.value.tracks.find(t=>t.id===id);
 get track(){return this.find(this.value.session.trackId)}
 private session(next:Partial<Session>,flush=false){
  this.update({session:{...this.value.session,...next}});
  window.clearTimeout(this.saveTimer);
  // A small write-through journal covers reloads before an IndexedDB commit.
  let journal:string|undefined;
  if(flush){try{journal=JSON.stringify(this.value.session);localStorage.setItem(sessionJournalKey,journal);}catch{/* IndexedDB remains authoritative. */}}
  const save=()=>void db.saveSession(this.value.session).then(()=>{
    if(journal&&localStorage.getItem(sessionJournalKey)===journal)localStorage.removeItem(sessionJournalKey);
  }).catch(()=>{});
  if(flush)save();else this.saveTimer=window.setTimeout(save,350);
 }
 private noticeTimer=0;
 notify=(notice:string)=>{this.update({notice});window.clearTimeout(this.noticeTimer);if(notice)this.noticeTimer=window.setTimeout(()=>this.update({notice:''}),4800);};
 private accept=(p:EngineState)=>{
  const old=this.value.playback, liveTrack=this.find(p.id);
  if(isAndroid&&this.nativeBusy)return;
  if(p.id && !liveTrack)return;
  if(p.id && p.id!==this.value.session.trackId){
    if(!isAndroid)return;
    this.session({trackId:p.id,position:p.position,history:unique([p.id,...this.value.session.history]).slice(0,60)},true);
  }
  if(liveTrack&&Number.isFinite(p.duration)&&p.duration>0&&Math.abs(p.duration-liveTrack.duration)>.3&&!liveTrack.id.startsWith('radio:')){
    const enriched={...liveTrack,duration:p.duration};
    this.update({tracks:this.value.tracks.map(t=>t.id===enriched.id?enriched:t)});
    if(!enriched.demo)void db.patchTrack(enriched).catch(()=>{});
  }
  if(p.error && p.error!==this.lastPlaybackError)this.notify(errorMessage(p.error));
  this.lastPlaybackError=p.error;
  // Playback clocks don't notify subscribers that only need the library or queue.
  if(p.id && (Math.abs(this.value.session.position-p.position)>6 || (old.playing&&!p.playing)))this.session({position:p.position},old.playing&&!p.playing);
  if(old.id!==p.id||old.playing!==p.playing||Math.abs(old.position-p.position)>.06||old.duration!==p.duration||old.error!==p.error||old.loading!==p.loading)this.update({playback:p});
  if(!isAndroid&&p.ended&&p.id&&this.lastEnded!==p.id){this.lastEnded=p.id;void this.advance(1,true);}
  if(p.playing)this.lastEnded=undefined;
  if(old.id!==p.id||old.playing!==p.playing)this.media();
 };
 initialize=()=>this.initPromise??=this.init();
 private async init(){
  try {
   const [tracks,prefs,session,hiddenDemos]=await Promise.all([db.readTracks(),db.readPreferences(),db.readSession(),db.readHiddenDemos()]);
   const all=[...(tracks??[]),...demoTracks.filter(t=>!hiddenDemos.includes(t.id))]; const valid=new Set(all.map(t=>t.id));
   let journal:Session|undefined;
   try{const raw=localStorage.getItem(sessionJournalKey);if(raw){const parsed=JSON.parse(raw);if(Array.isArray(parsed.queue)&&Array.isArray(parsed.playlists))journal=parsed as Session;}}catch{/* ignore an invalid temporary journal */}
   const mobile=matchMedia('(max-width:850px)').matches;
   const restored:Session={...emptySession,...session,...journal};
   restored.queue=restored.queue.filter(id=>valid.has(id));
   if(!restored.queue.length)restored.queue=(mobile?phoneDemoOrder:all.map(t=>t.id)).filter(id=>valid.has(id));
   if(!restored.trackId||!valid.has(restored.trackId)){restored.trackId=!session&&!journal&&mobile&&valid.has(demoTracks[1].id)?demoTracks[1].id:restored.queue[0];restored.position=0;}
   this.update({tracks:all,prefs:{...defaults,...prefs},session:restored});
   if(journal)this.session({},true);
   this.web?.subscribe(this.accept);
   this.order=this.value.prefs.shuffle?shuffled(restored.queue,restored.trackId):restored.queue;
   if(isAndroid){
    let existing:EngineState|undefined;
    try{existing=await Native.state();}catch{/* engine error surfaces on selection */}
    if(existing?.id&&valid.has(existing.id))this.accept(existing);
    else await this.load(restored.trackId,restored.position,false,false);
    let polling=false;
    const poll=()=>{
     if(document.hidden||polling)return;
     polling=true;void Native.state().then(this.accept).catch(()=>{}).finally(()=>{polling=false;});
    };
    window.setInterval(poll,500);document.addEventListener('visibilitychange',poll);
   }else await this.load(restored.trackId,restored.position,false,false);
   this.configure();
   window.addEventListener('pagehide',()=>void db.saveSession({...this.value.session,position:this.value.playback.position}).catch(()=>{}));
  }catch(error){
   this.update({session:{...emptySession,queue:demoTracks.map(t=>t.id),trackId:demoTracks[0].id}});
   this.web?.subscribe(this.accept);this.order=this.value.session.queue;
   await this.load(demoTracks[0].id,0,false,false);
   this.notify(error instanceof Error?errorMessage(error):'Library storage is unavailable.');
  }finally{this.update({ready:true});}
 }
 private media(){
  if(isAndroid||!('mediaSession' in navigator))return;
  const track=this.track;
  try {
   navigator.mediaSession.metadata=track?new MediaMetadata({title:track.title,artist:track.artist,album:track.album,artwork:track.artwork?[{src:new URL(track.artwork,document.baseURI).href}]:[]}):null;
   navigator.mediaSession.playbackState=this.value.playback.playing?'playing':'paused';
   navigator.mediaSession.setActionHandler('play',()=>void this.web?.play());
   navigator.mediaSession.setActionHandler('pause',()=>this.web?.pause());
   navigator.mediaSession.setActionHandler('previoustrack',()=>void this.advance(-1));
   navigator.mediaSession.setActionHandler('nexttrack',()=>void this.advance(1));
   navigator.mediaSession.setActionHandler('seekto',p=>{if(p.seekTime!==undefined)this.seek(p.seekTime);});
  } catch{/* optional OS controls */}
 }
 private configure(){
  const p=this.value.prefs;
  this.web?.configure(p);
  if(isAndroid)this.settingsSequence=this.settingsSequence.then(async()=>{
   await Native.configure({volume:p.volume,repeat:p.repeat,shuffle:p.shuffle,bands:p.bands,bass:p.bass,treble:p.treble,enabled:p.eqEnabled});
  }).catch(e=>this.notify(errorMessage(e)));
 }
 preferences=(patch:Partial<Preferences>)=>{
  if(patch.language)setLanguage(patch.language);
  this.update({prefs:{...this.value.prefs,...patch}});this.configure();
  void db.savePreferences(this.value.prefs).catch(()=>this.notify('Settings could not be saved.'));
 };
 navigate=(screen:Screen,genre?:string)=>this.update({screen,genre,nowPlaying:false});
 showPlayer=(nowPlaying:boolean)=>this.update({nowPlaying});
 private async load(id:string|undefined,position:number,play:boolean,record=true){
  const track=this.find(id);if(!id||!track)return;
  this.session({trackId:id,position,...(record?{history:unique([id,...this.value.session.history]).slice(0,60)}:{})},true);
  this.update({playback:{id,position,duration:track.duration,playing:false,loading:play}});
  if(isAndroid){
   try{
    const tracks=(this.value.session.queue.includes(id)?this.value.session.queue:[id,...this.value.session.queue]).map(this.find).filter((x):x is MusicTrack=>!!x);
    const index=tracks.findIndex(t=>t.id===id);
    this.nativeBusy=true;
    await Native.select({tracks,index,position,play});
   }catch(error){this.notify(errorMessage(error));}
   finally{this.nativeBusy=false;void Native.state().then(this.accept).catch(()=>{});}
  }else await this.web?.select(track,position,play);
  this.media();
 }
 private enqueueLoad(id:string,position:number,play:boolean,record=true){
  if(!isAndroid)return this.load(id,position,play,record);
  return this.selectionSequence=this.selectionSequence.then(()=>this.load(id,position,play,record)).catch(e=>this.notify(errorMessage(e)));
 }
 select=(id:string,queue?:string[])=>{
  if(!this.find(id))return Promise.resolve();
  if(queue)this.session({queue:unique(queue)});
  else if(!this.value.session.queue.includes(id))this.session({queue:[...this.value.session.queue,id]});
  this.order=this.value.prefs.shuffle?shuffled(this.value.session.queue,id):this.value.session.queue;
  return this.enqueueLoad(id,0,true);
 };
 toggle=()=>{ if(!this.value.session.trackId){this.notify('Import music or choose a track first.');return;}
  if(isAndroid){if(!this.value.playback.playing&&!this.value.session.history.includes(this.value.session.trackId))this.session({history:[this.value.session.trackId,...this.value.session.history]},true);return Native.action({type:'toggle'}).then(()=>Native.state()).then(this.accept).catch(e=>this.notify(errorMessage(e)));}
  if(this.value.playback.playing||this.value.playback.loading)this.web?.pause();else {const id=this.value.session.trackId;this.session({history:unique([id,...this.value.session.history]).slice(0,60)},true);void this.web?.play();}
 };
 advance=async(direction:1|-1,automatic=false)=>{
  const current=this.value.session.trackId;
  if(!automatic){
   const queue=this.value.tracks.filter(t=>!t.id.startsWith('radio:')||t.id===current).map(t=>t.id);
   this.session({queue});
   const same=this.order.length===queue.length&&this.order.every(id=>queue.includes(id));
   this.order=this.value.prefs.shuffle?(same?this.order:shuffled(queue,current)):queue;
  }
  const target=nextTrack(this.order.length?this.order:this.value.session.queue,current,direction,automatic?this.value.prefs.repeat:'all',automatic);
  if(target)await this.enqueueLoad(target,0,true);
 };
 seek=(position:number)=>{
  if(isAndroid)void Native.action({type:'seek',value:position}).catch(e=>this.notify(errorMessage(e)));
  else this.web?.seek(position);
  this.session({position},true);
 };
 shuffle=()=>{const next=!this.value.prefs.shuffle;this.preferences({shuffle:next});this.order=next?shuffled(this.value.session.queue,this.value.session.trackId):this.value.session.queue;};
 repeat=()=>{const cycle:Repeat[]=['off','all','one'];this.preferences({repeat:cycle[(cycle.indexOf(this.value.prefs.repeat)+1)%cycle.length]});};
 favorite=(id:string)=>{
  const current=this.value.session.favorites;
  const removing=current.includes(id);this.session({favorites:removing?current.filter(v=>v!==id):[...current,id]},true);
  this.notify(removing?'Removed from favourites.':'Added to favourites.');
 };
 private refreshNativeQueue(){
  if(!isAndroid)return;
  const id=this.value.session.trackId;if(id)void this.enqueueLoad(id,this.value.playback.position,this.value.playback.playing,false);
 }
 appendQueue=(id:string)=>{if(this.value.session.queue.includes(id)){this.notify('Already in queue.');return;}this.session({queue:[...this.value.session.queue,id]},true);this.order=this.value.prefs.shuffle?shuffled(this.value.session.queue,this.value.session.trackId):this.value.session.queue;this.refreshNativeQueue();this.notify('Added to queue.');};
 removeQueue=(id:string)=>{if(id===this.value.session.trackId){this.notify('Choose another track before removing the current one.');return;}this.session({queue:this.value.session.queue.filter(x=>x!==id)},true);this.order=this.order.filter(x=>x!==id);this.refreshNativeQueue();};
 createPlaylist=(name:string)=>{const clean=name.trim().slice(0,100);if(!clean)return;this.session({playlists:[...this.value.session.playlists,{id:crypto.randomUUID(),name:clean,tracks:[]}]},true);};
 removePlaylist=(id:string)=>this.session({playlists:this.value.session.playlists.filter(p=>p.id!==id)},true);
 playlistTrack=(pid:string,tid:string,remove=false)=>this.session({playlists:this.value.session.playlists.map(p=>p.id!==pid?p:{...p,tracks:remove?p.tracks.filter(x=>x!==tid):unique([...p.tracks,tid])})},true);
 deleteTrack=async(id:string)=>{
  const track=this.find(id);if(!track)return;
  try{
    if(track.demo)await db.hideDemo(id);else {await db.removeTrack(id);if(isAndroid&&track.nativeFile)await Native.remove({id});}
    const s=this.value.session,queue=s.queue.filter(t=>t!==id);
    this.update({tracks:this.value.tracks.filter(t=>t.id!==id)});
    this.order=this.order.filter(x=>x!==id);
    this.session({queue,trackId:s.trackId===id?undefined:s.trackId,position:s.trackId===id?0:s.position,favorites:s.favorites.filter(t=>t!==id),history:s.history.filter(t=>t!==id),playlists:s.playlists.map(p=>({...p,tracks:p.tracks.filter(t=>t!==id)}))},true);
    if(s.trackId===id){
      if(queue[0])await this.enqueueLoad(queue[0],0,false,false);
      else {this.web?.clear();if(isAndroid)await Native.action({type:'clear'});this.update({playback:{playing:false,position:0,duration:0}});this.media();}
    }else this.refreshNativeQueue();
    this.notify('Removed from this library.');
  }catch(error){this.notify(errorMessage(error));}
 };

 importFiles=async(files:File[])=>{
  if(this.value.busy||!files.length)return;
  await this.initialize();
  if(this.value.busy)return;
  this.cancelRequested=false;this.update({busy:true,importProgress:{current:0,total:files.length}});let count=0,skipped=0;
  let cursor=0,completed=0;
  const run=async()=>{while(cursor<files.length&&!this.cancelRequested){
   const file=files[cursor++];
   const result=await importAudio(file);
   if(!result){skipped++;}else{
    if(result.cache)result.track.xmCache=result.cache;
    try{await db.putTrack(result.track,result.cache?undefined:result.audio??file,result.artwork);}catch(error){await discardXm(result.cache);throw error;}
    count++;this.update({tracks:[result.track,...this.value.tracks]});
   }
   this.update({importProgress:{current:++completed,total:files.length}});
  }};
  try{const results=await Promise.allSettled(Array.from({length:Math.min(3,files.length)},run));
   const failure=results.find(r=>r.status==='rejected');if(failure?.status==='rejected')throw failure.reason;
   this.notify(t("{count} imported · {skipped} skipped.",{count,skipped:skipped??0}));}
  catch(error){this.notify(errorMessage(error,"Import failed. Check the file and available storage."));}
  finally{this.update({busy:false,importProgress:undefined});}
 };
 importNative=async()=>{
  if(this.value.busy)return;
  await this.initialize();
  if(this.value.busy)return;
  this.update({busy:true});let count=0;
  let listener:Awaited<ReturnType<typeof Native.addListener>>|undefined;
  const pending=new Map<string,Promise<void>>();
  let importSequence=Promise.resolve();
  const ingest=(track:MusicTrack)=>{
   if(pending.has(track.id))return pending.get(track.id)!;
   const task=importSequence.then(()=>save(track));importSequence=task.catch(()=>{});pending.set(track.id,task);return task;
  };
  const save=async(t:MusicTrack)=>{
    if(t.moduleUri){
     let converted:Awaited<ReturnType<typeof convertXm>>|undefined;
     try{
      const response=await fetch(Capacitor.convertFileSrc(t.moduleUri));if(!response.ok)throw new Error('XM conversion failed.');
      converted=await convertXm(await response.blob());
      for(let offset=0;offset<converted.audio.size;offset+=196608){
       const data=new Uint8Array(await converted.audio.slice(offset,offset+196608).arrayBuffer());
       let text='';for(const byte of data)text+=String.fromCharCode(byte);
       await Native.writeXm({id:t.id,data:btoa(text),append:offset>0});
      }
      t.duration=converted.duration;t.title=converted.title||t.title;delete t.moduleUri;
     }catch(error){await Native.remove({id:t.id}).catch(()=>{});throw error;}
     finally{await discardXm(converted?.cache);}
    }
    await db.putTrack(t);count++;this.update({tracks:[t,...this.value.tracks.filter(track=>track.id!==t.id)]});
  };
  try{
   listener=await Native.addListener('importTrack',event=>{
    this.update({importProgress:{current:event.current,total:event.total}});void ingest(event.track).catch(()=>{});
   });
   const {tracks,skipped}=await Native.scan();
   // The final list also covers events missed while the activity was resuming.
   for(const track of tracks)ingest(track);
   const results=await Promise.allSettled(pending.values());
   const failure=results.find(r=>r.status==='rejected');if(failure?.status==='rejected')throw failure.reason;
   if(count||skipped)this.notify(t("{count} imported · {skipped} skipped.",{count,skipped:skipped??0}));
  }catch(error){this.notify(errorMessage(error));}
  finally{await listener?.remove();await Promise.allSettled(pending.values());this.update({busy:false,importProgress:undefined});}
 };
 addStation=async(name:string,source:string)=>{
  try{
   const url=new URL(source);if(url.protocol!=='https:'||url.username||url.password)throw new Error('Use an HTTPS stream URL without credentials.');
   const track:MusicTrack={id:'radio:'+crypto.randomUUID(),title:name.trim().slice(0,100)||url.hostname,artist:'Internet radio',album:'Radio',genre:'Radio',duration:0,source:url.href};
   await db.putTrack(track);this.update({tracks:[track,...this.value.tracks]});this.notify('Station saved.');
  }catch(error){this.notify(errorMessage(error));}
 };
}
export const player=new PlayerStore();
function same<T>(a:T,b:T){
 if(Object.is(a,b))return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
 const left=a as Record<string,unknown>,right=b as Record<string,unknown>;
 const keys=Object.keys(left);
 return keys.length===Object.keys(right).length&&keys.every(k=>Object.is(left[k],right[k]));
}
export function usePlayer<T>(selector:(state:State)=>T):T{
 const snapshot=useMemo(()=>{
  let prev:State|undefined,selected:T;
  return ()=>{
   const current=player.get();
   if(prev!==current){const next=selector(current);if(!prev||!same(selected,next))selected=next;prev=current;}
   return selected;
  };
 },[selector]);
 return useSyncExternalStore(player.subscribe,snapshot);
}
