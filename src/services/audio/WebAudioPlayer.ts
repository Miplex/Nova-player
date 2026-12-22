import type {MusicTrack,Preferences} from '../../models/music';
import {readAudio} from '../storage/database';
import type {EngineState} from '../platform/nativePlayback';
import {convertAiff,discardAiff} from './convertAiff';
import {buildGraph} from './equalizer';

export class WebAudioPlayer {
 private readonly local = new Audio();
 private readonly radio = new Audio();
 private active=this.local;
 private context?:AudioContext;
 private graph?:ReturnType<typeof buildGraph>;
 private url?:string;
 private current?:MusicTrack;
 private settings?:Preferences;
 private error?:string;
 private loading=false;
 private playVersion=0;
 private desiredPlaying=false;
 private listeners = new Set<(state:EngineState)=>void>();
 private loadVersion=0;
 private conversion?:AbortController;
 private temporaryAiff?:string;

 constructor(){
  for(const audio of [this.local,this.radio]){
   audio.preload='metadata';
   for(const name of ['play','playing','pause','waiting','canplay','timeupdate','loadedmetadata','ended','error','durationchange','seeking','seeked']){
    audio.addEventListener(name,()=>{if(audio===this.active){if(['playing','canplay','pause','ended','error'].includes(name))this.loading=false;if(['waiting','seeking'].includes(name))this.loading=true;if(name==='error'&&audio.getAttribute('src') && audio.error?.code!==1)this.error='Unable to decode or load this track on this browser.';this.emit();}});
   }
  }
 }
 get analyzer(){return this.active===this.local?this.graph?.analyzer:undefined}
 get sampleRate(){return this.context?.sampleRate??48000}
 get state():EngineState {
  return {id:this.current?.id,playing:!this.active.paused&&!this.active.ended&&!this.loading,loading:this.loading,position:this.active.currentTime,
   duration:Number.isFinite(this.active.duration)?this.active.duration:(this.current?.duration??0),ended:this.active.ended,error:this.error};
 }
 subscribe(listener:(state:EngineState)=>void){this.listeners.add(listener);return ()=>this.listeners.delete(listener);}
 private emit(){const s=this.state;this.listeners.forEach(l=>l(s));}
 configure(p:Preferences){this.settings=p;this.local.volume=this.graph?1:p.volume;this.radio.volume=p.volume;this.graph?.update(p);}
 private async unlock(){
  if(this.active===this.radio)return;
  try {
   if(!this.context){
    this.context=new AudioContext({latencyHint:'interactive'});
    this.graph=buildGraph(this.context,this.context.createMediaElementSource(this.local));
    if(this.settings)this.configure(this.settings);
   }
   if(this.context.state!=='running')await this.context.resume();
  } catch { /* If audio processing isn't available, don't block ordinary playback. */ }
 }
 async select(track:MusicTrack,position:number,play:boolean){
  this.desiredPlaying=play;
  const version=++this.loadVersion;
  this.conversion?.abort();this.conversion=new AbortController();
  const signal=this.conversion.signal;
  const old=this.active;
  const active=track.id.startsWith('radio:')?this.radio:this.local;
  if(this.current?.id===track.id&&active===old&&active.getAttribute('src')&&(!this.url||this.temporaryAiff||!old.error)){
   if(Number.isFinite(active.duration))active.currentTime=position;
   if(this.desiredPlaying)await this.play();
   return;
  }
  this.playVersion++;this.loading=true;
  old.pause();old.removeAttribute('src');old.load();
  if(this.url)URL.revokeObjectURL(this.url);
  if(this.temporaryAiff)void discardAiff(this.temporaryAiff);
  this.temporaryAiff=undefined;this.url=undefined;this.error=undefined;this.current=track;
  this.active=active;this.loading=true;this.emit();
  if(play)void this.unlock();
  try {
   if(track.source)active.src=new URL(track.source,document.baseURI).href;
   else {
    let blob=await readAudio(track.id);
    if(!blob)throw new Error('Audio file is no longer in the library.');
    if(signal.aborted)return;
    const bytes=new Uint8Array(await blob.slice(0,12).arrayBuffer());
    if(bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==='FORM'){
      const converted=await convertAiff(blob,signal);
      if(signal.aborted){if(converted.cache)void discardAiff(converted.cache);return;}
      blob=converted.audio;this.temporaryAiff=converted.cache;
    }
    if(signal.aborted)return;
    this.url=URL.createObjectURL(blob);active.src=this.url;
   }
   if(position>0)active.currentTime=position;
   if(this.desiredPlaying)await this.play();
  }catch(error){if(version===this.loadVersion){this.loading=false;this.error=error instanceof Error?error.message:String(error);this.emit();}}
 }
 async play(){
  this.desiredPlaying=true;
  if(!this.active.getAttribute('src'))return;
  const version=this.loadVersion,request=++this.playVersion,active=this.active;
  await this.unlock();
  if(version!==this.loadVersion||request!==this.playVersion||active!==this.active)return;
  try { await active.play();if(version!==this.loadVersion||request!==this.playVersion)return;this.error=undefined; }
  catch(error){ if(version!==this.loadVersion||request!==this.playVersion)return;this.loading=false;if(error instanceof DOMException && error.name==='AbortError')return;
    this.error=error instanceof DOMException && error.name==='NotAllowedError'?'Tap Play to allow audio.':'This audio could not be played.'; }
  this.emit();
 }
 pause(){this.desiredPlaying=false;this.playVersion++;this.loading=false;this.active.pause();this.emit();}
 seek(seconds:number){if(Number.isFinite(this.active.duration))this.active.currentTime=Math.max(0,Math.min(this.active.duration,seconds));this.emit();}
 clear(){this.desiredPlaying=false;this.loadVersion++;this.playVersion++;this.loading=false;this.conversion?.abort();if(this.temporaryAiff)void discardAiff(this.temporaryAiff);this.temporaryAiff=undefined;this.active.pause();this.active.removeAttribute('src');this.active.load();if(this.url)URL.revokeObjectURL(this.url);this.url=undefined;this.current=undefined;this.error=undefined;this.emit();}
}
