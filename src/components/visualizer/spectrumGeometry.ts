import {wavePath} from '../player/waveMotion.ts';
export const visualizerStyles = ['nova','silk','bars','dots','needles','ribbons','halo','bloom','disc','radar','sun','orbit','petals','beaded','classicWaves','classicRibbons','classicBars','classicRing'] as const;
export type VisualizerStyle = typeof visualizerStyles[number];
export const visualizerLabels: Record<VisualizerStyle,string> = {classicWaves:'Classic waves',classicRibbons:'Classic aurora',classicBars:'Classic bars',classicRing:'Classic ring',nova:'NOVA waves',silk:'Silk waves',bars:'Neon bars',dots:'Dot matrix',needles:'Light needles',ribbons:'Aurora ribbons',halo:'Electric halo',bloom:'Bass bloom',disc:'Spectrum disc',radar:'Music radar',sun:'Bass sun',orbit:'Spectrum ring',petals:'Neon petals',beaded:'Beaded ring'};
export const isRadial=(style:VisualizerStyle)=>['halo','bloom','disc','radar','sun','orbit','petals','beaded','classicRing'].includes(style);
export const layerCount=(style:VisualizerStyle)=>({classicWaves:2,classicRibbons:12,classicBars:1,classicRing:2,nova:8,silk:5,bars:2,dots:2,needles:3,ribbons:14,halo:12,bloom:6,disc:4,radar:4,sun:3,orbit:2,petals:5,beaded:3})[style];
export const visualizerColors: Record<VisualizerStyle,readonly string[]> = {
 classicWaves:['#6353ff','#7be9ff','#7154ff'],
 classicRibbons:['#11dcff','#39ffd3','#a6ff36','#ffee48','#ff8b3d'],
 classicBars:['#11dcff','#39ffd3','#b6a0ff','#ff8bff','#9b51ff'],
 classicRing:['#11dcff','#39ffd3','#b6a0ff','#ff8bff','#9b51ff'],
 nova:['#00eaff','#36cbff','#b4a2ff','#ef70ff','#ff21e6'],
 silk:['#00e5ff','#38b6dc','#6971bb','#b34fca','#f124db'],
 bars:['#30f9ff','#8f99ff','#ffffff','#ff9af6','#42f3ff'],
 dots:['#16f9dc','#00d4ff','#0787c9','#154f87','#122336'],
 needles:['#00dfff','#637bff','#ffffff','#d874ff','#00dbff'],
 ribbons:['#00dfff','#358bff','#83a4ff','#dfa1ff','#ff48e8'],
 halo:['#00e4ff','#009edc','#2355f5','#4929d9','#26237c'],
 bloom:['#ff168d','#e53bad','#9f66dc','#3ee8e8','#24fcda'],
 disc:['#00efff','#04c9ff','#0090d7','#007eb1','#10ddff'],
 radar:['#00deff','#12eaff','#1589d8','#267dca','#00dfff'],
 sun:['#16edab','#15cb8d','#1ae58a','#23d7bd','#06bccc'],
 orbit:['#00edff','#00b9e1','#008ea9','#15d6d0','#00edff'],
 petals:['#00eaff','#43cdff','#9883ff','#e268ec','#f72bde'],
 beaded:['#00ffd4','#00e7e7','#0cd2f7','#00c0e8','#00f9da'],
};
const clamp=(value:number)=>Math.max(0,Math.min(1,value));

// Log-spaced RMS/peak aggregation. Attack follows percussion; release remains legible.
export function readSpectrum(data:Float32Array,sampleRate:number,fftSize:number,levels:Float32Array,dt:number){
 const upper=Math.min(16000,sampleRate*.48),resolution=sampleRate/fftSize;
 for(let i=0;i<levels.length;i++){
  const low=35*(upper/35)**(i/levels.length),high=35*(upper/35)**((i+1)/levels.length);
  const from=Math.max(1,Math.floor(low/resolution)),to=Math.min(data.length,Math.max(from+1,Math.ceil(high/resolution)));
  let power=0,peak=-100;
  for(let k=from;k<to;k++){const db=Number.isFinite(data[k])?data[k]:-100;power+=10**(db/10);peak=Math.max(peak,db);}
  const db=.55*10*Math.log10(Math.max(1e-10,power/Math.max(1,to-from)))+.45*peak;
  const target=clamp((db+85)/62)**.9;
  levels[i]+=(target-levels[i])*(1-Math.exp(-dt/(target>levels[i]?.035:.19)));
 }
}
export function levelAt(levels:Float32Array,position:number){
 const index=clamp(position)*(levels.length-1),low=Math.floor(index),fraction=index-low;
 const at=(n:number)=>levels[Math.max(0,Math.min(levels.length-1,n))]??0;
 const smooth=(n:number)=>at(n-1)*.16+at(n)*.68+at(n+1)*.16;
 return smooth(low)*(1-fraction)+smooth(low+1)*fraction;
}
export function spline(points:readonly (readonly number[])[],closed=false){
 const round=(v:number)=>Math.round(v*10)/10;
 let path=`M${round(points[0][0])} ${round(points[0][1])}`;
 for(let i=0;i<(closed?points.length:points.length-1);i++){
  const at=(n:number)=>points[closed?(n+points.length)%points.length:Math.max(0,Math.min(points.length-1,n))];
  const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
  path+=`C${round(b[0]+(c[0]-a[0])/6)} ${round(b[1]+(c[1]-a[1])/6)} ${round(c[0]-(d[0]-b[0])/6)} ${round(c[1]-(d[1]-b[1])/6)} ${round(c[0])} ${round(c[1])}`;
 }
 return path+(closed?'Z':'');
}
export function ribbonPath(levels:Float32Array,energy:number,phase:number,layer:number){
 const points:number[][]=[];
 for(let i=0;i<=56;i++){
  const u=i/56,edge=Math.sin(Math.PI*u)**.65,frequency=levelAt(levels,u);
  const amplitude=edge*Math.min(84,frequency*60+energy*90);
  const carrier=Math.sin(u*Math.PI*5.5+phase+layer*.19);
  const fold=Math.cos(u*Math.PI*3-phase*.6+layer*.12);
  points.push([u*680,100+(carrier*.7+fold*.3)*amplitude+(layer-5.5)*edge*(energy*3.2+frequency*1.8)]);
 }
 return spline(points);
}
export function barPath(levels:Float32Array){
 let path='';
 for(let i=0;i<56;i++){
  const x=12+i*12,level=levelAt(levels,i/55),height=1+level*83;
  path+=`M${x} ${100-height}V${100+height}`;
 }
 return path;
}
export function radialPath(levels:Float32Array,energy:number,phase:number,layer:number,bars=false){
 const points:number[][]=[];let path='';
 const radius=163+layer*4;
 for(let i=0;i<96;i++){
  const angle=i/96*Math.PI*2-Math.PI/2;
  // Mirror log bands around the cover; both halves show the same measured spectrum.
  const frequency=levelAt(levels,1-Math.abs(i/48-1));
  const lift=frequency*18+energy*7;
  const r=radius+lift*(bars?1:.7+.3*Math.sin(angle*3+phase+layer*.5));
  if(bars){
   const x=200+Math.cos(angle)*radius,y=200+Math.sin(angle)*radius;
   path+=`M${x.toFixed(1)} ${y.toFixed(1)}L${(200+Math.cos(angle)*(r+1)).toFixed(1)} ${(200+Math.sin(angle)*(r+1)).toFixed(1)}`;
  }else points.push([200+Math.cos(angle)*r,200+Math.sin(angle)*r]);
 }
 return bars?path:spline(points,true);
}

// All envelopes use the same measured FFT bands; phase only shapes active sound.
export function referencePath(style:VisualizerStyle,levels:Float32Array,energy:number,phase:number,layer:number,disc=false){
 if(style==='classicRing')return radialPath(levels,energy,phase,layer);
 if(style==='classicWaves'&&!disc)return wavePath(layer===0?'blue':'aqua',levels,energy,phase);
 if(style==='classicRibbons'&&!disc)return ribbonPath(levels,energy,phase,layer);
 if(style==='classicBars'&&!disc)return barPath(levels);
 if(isRadial(style)||disc){
  if(style==='orbit'||style==='radar'||style==='beaded')return radialPath(levels,energy,phase,layer,style!=='orbit');
  const points:number[][]=[],base=style==='disc'?145:155;
  for(let i=0;i<128;i++){
   const angle=i/128*Math.PI*2,band=levelAt(levels,1-Math.abs(i/64-1));
   const lobes=style==='sun'?18:style==='petals'?10:style==='bloom'?5:31;
   const ripple=Math.sin(angle*lobes+phase+layer*.4);
   const lift=(energy*22+band*35)*(style==='halo'?Math.sin(angle*7+layer+phase):.55+.45*ripple);
   const radius=base+layer*3+lift;
   points.push([200+Math.cos(angle)*radius,200+Math.sin(angle)*radius]);
  }
  return spline(points,true);
 }
 if(style==='bars')return barPath(levels);
 if(style==='dots'){
  let path='';for(let i=0;i<48;i++)for(let j=0;j<16;j++){
   if(j>levelAt(levels,i/47)*15&&layer===0)continue;
   const x=10+i*14,y=190-j*11;path+=`M${x} ${y}h.1`;
  }return path;
 }
 if(style==='needles'){
  let path='';for(let i=0;i<160;i++){
   const u=i/159,x=6+u*668,h=1+levelAt(levels,u)*86*(.3+.7*Math.abs(Math.sin(i*2.4+layer)));
   path+=`M${x.toFixed(1)} ${(100-h).toFixed(1)}V${(100+h).toFixed(1)}`;
  }return path;
 }
 if(style==='ribbons')return ribbonPath(levels,energy,phase,layer);
 const top:number[][]=[],bottom:number[][]=[];
 for(let i=0;i<=80;i++){
  const u=i/80,edge=Math.sin(Math.PI*u),band=levelAt(levels,u);
  const envelope=edge*(10+energy*48+band*48);
  const carrier=Math.sin(u*Math.PI*(style==='silk'?4:6)+phase+layer*.36);
  const center=100+carrier*envelope*.65;
  const width=style==='silk'?envelope*.28:Math.abs(Math.cos(u*12+layer*.4))*envelope*.55;
  top.push([u*680,center-width]);bottom.push([u*680,center+width]);
 }
 return spline([...top,...bottom.reverse()],true);
}
