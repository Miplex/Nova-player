export type VisualizerStyle = 'nova' | 'ribbons' | 'bars' | 'orbit';
export const visualizerStyles: VisualizerStyle[] = ['nova','ribbons','bars','orbit'];
export const visualizerLabels: Record<VisualizerStyle,string> = {nova:'NOVA waves',ribbons:'Aurora ribbons',bars:'Neon bars',orbit:'Spectrum ring'};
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
