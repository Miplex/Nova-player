import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type {MusicTrack} from '../../models/music';
export interface EngineState { id?:string; playing:boolean; position:number; duration:number; loading?:boolean; ended?:boolean; error?:string }
interface NativeInterface {
  addListener(event:'importTrack',listener:(event:{track:MusicTrack;current:number;total:number})=>void):Promise<PluginListenerHandle>;
  spectrum():Promise<{bands:number[];rms:number;playing:boolean}>;
  writeXm(options:{id:string;data:string;append:boolean}):Promise<void>;
  scan():Promise<{tracks:MusicTrack[];skipped?:number}>;
  remove(options:{id:string}):Promise<void>;
  state():Promise<EngineState>;
  select(options:{tracks:MusicTrack[]; index:number; position:number; play:boolean}):Promise<void>;
  action(options:{type:string; value?:number}):Promise<void>;
  configure(options:{volume:number; repeat:string; shuffle:boolean; bands:number[]; bass:number; treble:number; enabled:boolean}):Promise<{equalizer?:boolean}>;
}
export const isAndroid = Capacitor.getPlatform()==='android';
export const Native = registerPlugin<NativeInterface>('NovaAudio');
export const artworkUrl = (uri:string) => uri.startsWith('file:') ? Capacitor.convertFileSrc(uri) : uri;
