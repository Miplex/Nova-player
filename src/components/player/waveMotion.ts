// Fixed log-frequency bands. Values come from the audio graph, not an oscillator.
export const bandEdges=[35,95,210,440,900,1900,4100,8700,16000];
export function bandsFromSpectrum(data:Float32Array,sampleRate:number,fftSize:number,levels:Float32Array,dt:number){
 const resolution=sampleRate/fftSize;
 for(let i=0;i<levels.length;i++){
  const start=Math.max(1,Math.ceil(bandEdges[i]/resolution)),end=Math.min(data.length,Math.max(start+1,Math.ceil(bandEdges[i+1]/resolution)));
  let power=0, peak=-100;
  for(let k=start;k<end;k++){
   const db=Number.isFinite(data[k])?data[k]:-100;
   power+=10**(db/10);peak=Math.max(peak,db);
  }
  // RMS energy with a small peak contribution keeps transients responsive without a single-bin spike.
  const db=.75*(10*Math.log10(Math.max(1e-10,power/Math.max(1,end-start))))+.25*peak;
  const target=Math.pow(Math.max(0,Math.min(1,(db+76)/60)),1.35);
  levels[i]+=(target-levels[i])*(1-Math.exp(-dt/(target>levels[i]?.14:.43)));
 }
}
const blue=[[4,104],[70,83],[146,125],[216,70],[290,25],[356,130],[410,164],[485,78],[552,97],[607,120],[677,96]];
const aqua=[[69,90],[131,103],[192,98],[252,74],[313,53],[365,100],[417,135],[476,111],[525,91],[590,96]];
export function wavePath(kind:'blue'|'aqua',levels:Float32Array,energy=0,phase=0){
 const basis=kind==='blue'?blue:aqua;
 const nodes=basis.map(([x,y],i)=>{
  const n=i/(basis.length-1),index=n*(levels.length-1),lower=Math.floor(index),f=index-lower;
  const smooth=(index:number)=>.15*(levels[Math.max(0,index-1)]??0)+.7*(levels[index]??0)+.15*(levels[Math.min(levels.length-1,index+1)]??0);
  const response=smooth(lower)*(1-f)+smooth(Math.min(levels.length-1,lower+1))*f;
  const lift=Math.sin(Math.PI*n)*response;
  const movement=Math.sin(n*Math.PI*4.6+phase+(kind==='blue'?0:.85))*energy*32*Math.sin(Math.PI*n);
  return [x,Math.max(8,Math.min(192,100+(y-100)*(1+lift*.55+energy*.25)+(kind==='blue'?-6:5)*lift+movement))];
 });
 const r=(v:number)=>Math.round(v*10)/10;
 let path='M'+nodes[0].join(' ');
 for(let i=0;i<nodes.length-1;i++){
  const a=nodes[Math.max(0,i-1)],b=nodes[i],c=nodes[i+1],d=nodes[Math.min(i+2,nodes.length-1)];
  path+=`C${r(b[0]+(c[0]-a[0])/6)} ${r(b[1]+(c[1]-a[1])/6)} ${r(c[0]-(d[0]-b[0])/6)} ${r(c[1]-(d[1]-b[1])/6)} ${r(c[0])} ${r(c[1])}`;
 }
 return path;
}
const silent=new Float32Array(bandEdges.length-1);
export const waveA=wavePath('blue',silent),waveB=wavePath('aqua',silent);
