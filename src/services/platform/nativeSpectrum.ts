import {Native} from './nativePlayback';
export type SpectrumFrame={bands:number[];rms:number;playing:boolean};
let current:SpectrumFrame={bands:Array(32).fill(-100),rms:0,playing:false};
const listeners=new Set<()=>void>();
let timer:ReturnType<typeof setTimeout>|undefined,inFlight=false,received=0;
export function nativeSpectrumFrame(){return performance.now()-received<250?current:undefined;}
export function subscribeNativeSpectrum(wake:()=>void){
 listeners.add(wake);
 const poll=async()=>{
  if(!listeners.size||inFlight)return;
  inFlight=true;
  try{current=await Native.spectrum();received=performance.now();listeners.forEach(listener=>listener());}catch{received=0;}
  finally{inFlight=false;if(listeners.size)timer=setTimeout(poll,40);}
 };
 if(listeners.size===1)void poll();
 return()=>{listeners.delete(wake);if(!listeners.size){clearTimeout(timer);received=0;}};
}
