import {isAndroid} from '../../services/platform/nativePlayback';
import {nativeSpectrumFrame,subscribeNativeSpectrum} from '../../services/platform/nativeSpectrum';
import {useEffect,useId,useRef} from 'react';
import {player,usePlayer} from '../../store/PlayerStore';
import {readSpectrum,referencePath,isRadial,layerCount,visualizerColors} from './spectrumGeometry';

export function AudioSpectrum({disc=false}:{disc?:boolean}){
 const {style,reduced}=usePlayer(s=>({style:s.prefs.visualizer,reduced:s.prefs.reducedMotion}));
 const id=useId().replace(/:/g,'');
 const root=useRef<SVGSVGElement>(null),paths=useRef<(SVGPathElement|null)[]>([]),halo=useRef<SVGPathElement>(null);
 useEffect(()=>{
  const svg=root.current;if(!svg)return;
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const levels=new Float32Array(32);
  let releaseNative:(()=>void)|undefined;
  let fft=new Float32Array(0),samples=new Float32Array(0),energy=0,phase=0,last=0,frame=0,visible=false;
  const draw=()=>{
   for(let i=0;i<paths.current.length;i++){
    const path=paths.current[i];if(!path)continue;
    const geometry=referencePath(style,levels,energy,phase,i,disc);
    path.setAttribute('d',geometry);
    if(i===0)halo.current?.setAttribute('d',geometry);
   }
   svg.style.setProperty('--spectrum-energy',energy.toFixed(3));
   svg.dataset.energy=energy.toFixed(3);
  };
  const stop=()=>{cancelAnimationFrame(frame);frame=0;last=0;};
  const reset=()=>{stop();energy=0;phase=0;levels.fill(0);draw();};
  const wake=()=>{
   if(!visible||document.hidden||reduced||media.matches){releaseNative?.();releaseNative=undefined;reset();return;}
   if(isAndroid&&!releaseNative)releaseNative=subscribeNativeSpectrum(wake);
   if(!frame&&(nativeSpectrumFrame()?.playing||player.get().playback.playing||energy>.001||levels.some(n=>n>.001)))frame=requestAnimationFrame(tick);
  };
  const tick=(now:number)=>{
   frame=0;
   if(now-last<1000/60-1){frame=requestAnimationFrame(tick);return;}
   const dt=last?Math.min(.08,(now-last)/1000):1/60;last=now;
   const analyzer=player.analyzer,native=isAndroid?nativeSpectrumFrame():undefined,playing=native?.playing??player.get().playback.playing;
   let target=0;
   if(analyzer){
    if(fft.length!==analyzer.frequencyBinCount){fft=new Float32Array(analyzer.frequencyBinCount);samples=new Float32Array(analyzer.fftSize);}
    if(playing){
     analyzer.getFloatFrequencyData(fft);analyzer.getFloatTimeDomainData(samples);
     let sum=0;for(let i=0;i<samples.length;i++)sum+=samples[i]*samples[i];
     target=Math.min(1,Math.sqrt(Math.sqrt(sum/samples.length))*2.2);
    }else fft.fill(-Infinity);
    readSpectrum(fft,player.sampleRate,analyzer.fftSize,levels,dt);
   }else if(isAndroid){
    for(let i=0;i<levels.length;i++){
     const value=playing&&native?Math.max(0,Math.min(1,(native.bands[i]+85)/62))**.9:0;
     levels[i]+=(value-levels[i])*(1-Math.exp(-dt/(value>levels[i]?.035:.19)));
    }
    target=native&&playing?Math.min(1,Math.sqrt(native.rms)*2.2):0;
   }else levels.fill(0);
   energy+=(target-energy)*(1-Math.exp(-dt/(target>energy?.025:.16)));
   if(target<.00001&&energy<.001)energy=0;
   for(let i=0;i<levels.length;i++)if(levels[i]<.001)levels[i]=0;
   // Spatial motion is driven by measured energy, never by an idle timer.
   phase+=dt*(1.4+energy*3.5)*(target>.001?1:0);
   if(!playing&&energy<.001&&!levels.some(n=>n>.001)){reset();return;}
   draw();if(analyzer||isAndroid)wake();
  };
  draw();
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;wake();});observer.observe(svg);
  const unsubscribe=player.subscribe(wake);
  media.addEventListener('change',wake);document.addEventListener('visibilitychange',wake);
  return()=>{releaseNative?.();stop();unsubscribe();observer.disconnect();media.removeEventListener('change',wake);document.removeEventListener('visibilitychange',wake);};
 },[style,reduced,disc]);
 const radial=disc||isRadial(style),count=layerCount(style);
 const filled=['nova','silk','bloom','disc','sun'].includes(style);
 return <svg ref={root} className={disc?'disc-spectrum':'nova-wave'} viewBox={radial?'0 0 400 400':'0 0 680 200'} data-visualizer={style} aria-hidden="true">
  <defs>
   <linearGradient id={`${id}-color`} x1="0" y1={style==='dots'?'1':'0'} x2={style==='dots'?'0':'1'} y2={radial?'1':'0'}>
    {visualizerColors[style].map((color,i,colors)=><stop key={i} offset={i/(colors.length-1)} stopColor={color}/>)}

   </linearGradient>
   <filter id={`${id}-glow`} x="-25%" y="-50%" width="150%" height="200%"><feGaussianBlur stdDeviation={radial?'4':'7'}/></filter>
  </defs>
  <path ref={halo} fill="none" stroke={`url(#${id}-color)`} strokeWidth={style==='bars'?10:radial?5:12} opacity=".45" filter={`url(#${id}-glow)`}/>
  {Array.from({length:count},(_,i)=><path key={`${style}:${i}`} ref={node=>{paths.current[i]=node;}} data-wave={i===0?'primary':undefined} fill={filled?`url(#${id}-color)`:'none'} fillOpacity={filled?(style==='disc'?.22:.12):0} stroke={`url(#${id}-color)`} strokeWidth={style==='dots'?5:style==='classicWaves'?6:style==='classicBars'?5:style==='bars'?4:style==='beaded'?3:style==='needles'?1.1:1.4} strokeDasharray={style==='beaded'?'1 4':undefined} opacity={style==='dots'&&i===1?.12:.35+(i/count)*.6} strokeLinecap="round"/>)}


 </svg>;
}
