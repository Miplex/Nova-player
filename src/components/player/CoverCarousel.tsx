import {useLayoutEffect,useRef,useState,type PointerEvent} from 'react';
import type {MusicTrack} from '../../models/music';
import {t} from '../../i18n';
import {player,usePlayer} from '../../store/PlayerStore';
import {Artwork} from '../common/Artwork';
import {GlassProgress} from './GlassProgress';

type Covers={track?:MusicTrack;before?:MusicTrack;after?:MusicTrack};
export function CoverCarousel({track,before,after,queue}:Covers & {queue:string[]}){
 const reduced=usePlayer(s=>s.prefs.reducedMotion);
 const [covers,setCovers]=useState<Covers>({track,before,after});
 const slider=useRef<HTMLDivElement>(null),stage=useRef<HTMLDivElement>(null);
 const requestDirection=useRef<1|-1>(1),timer=useRef(0),shiftTarget=useRef(0);
 const gesture=useRef<{id:number;x:number;y:number;time:number;offset:number;horizontal:boolean}|undefined>(undefined);
 const setShift=(pixels:number,animate=false)=>{
  if(!slider.current)return;
  shiftTarget.current=pixels;
  slider.current.style.transition=animate?'transform 230ms cubic-bezier(.2,.75,.2,1)':'none';
  slider.current.style.transform=`translate3d(${pixels}px,0,0)`;
  if(stage.current)stage.current.dataset.moving=String(pixels!==0||animate);
 };
 useLayoutEffect(()=>{
  const incoming={track,before,after};
  if(covers.track?.id===track?.id){
   if(covers.before?.id!==before?.id||covers.after?.id!==after?.id)setCovers(incoming);
   return;
  }
  clearTimeout(timer.current);
  const immediate=reduced||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const direction=track?.id===covers.after?.id?1:track?.id===covers.before?.id?-1:requestDirection.current;
  if(immediate||!covers.track){setCovers(incoming);setShift(0);return;}
  // Keep the old three covers mounted until its neighbour reaches the centre.
  // Audio selection has already started and never waits for this transition.
  setShift(-direction*(slider.current?.clientWidth??200),true);
  timer.current=window.setTimeout(()=>{setShift(0);setCovers(incoming);},240);
  return()=>clearTimeout(timer.current);
 },[track?.id,before?.id,after?.id,reduced,covers.track?.id]);
 useLayoutEffect(()=>()=>clearTimeout(timer.current),[]);
 const choose=(direction:1|-1)=>{
  const next=direction===1?after:before;
  if(!next||next.id===track?.id){setShift(0,true);return;}
  requestDirection.current=direction;
  void player.select(next.id,queue);
 };
 function down(event:PointerEvent<HTMLDivElement>){
  if(!event.isPrimary||(event.pointerType==='mouse'&&event.button!==0)||gesture.current)return;
  const disc=stage.current?.querySelector('.disc-current .glass-disc');if(!disc)return;
  const box=disc.getBoundingClientRect();
  const radius=Math.hypot(event.clientX-box.left-box.width/2,event.clientY-box.top-box.height/2)/box.width;
  // The cover and the entire glass surface share one horizontal swipe.
  if(radius>.5)return;
  disc.setPointerCapture(event.pointerId);
  gesture.current={id:event.pointerId,x:event.clientX,y:event.clientY,time:event.timeStamp,offset:0,horizontal:false};
 }
 function move(event:PointerEvent<HTMLDivElement>){
  const g=gesture.current;if(!g||g.id!==event.pointerId)return;
  const dx=event.clientX-g.x,dy=event.clientY-g.y;
  if(!g.horizontal){
   if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){gesture.current=undefined;if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);return;}
   if(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy)*1.2)return;
   g.horizontal=true;event.currentTarget.setPointerCapture(event.pointerId);
  }
  event.preventDefault();event.stopPropagation();
  const width=slider.current?.clientWidth??200;
  g.offset=Math.max(-width,Math.min(width,dx));setShift(g.offset);
 }
 function finish(event:PointerEvent<HTMLDivElement>,cancelled=false){
  const g=gesture.current;if(!g||g.id!==event.pointerId)return;
  gesture.current=undefined;
  if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
  if(!g.horizontal)return;
  event.stopPropagation();
  const speed=Math.abs(g.offset)/Math.max(1,event.timeStamp-g.time),width=slider.current?.clientWidth??200;
  if(!cancelled&&(Math.abs(g.offset)>width*.22||(Math.abs(g.offset)>28&&speed>.45)))choose(g.offset<0?1:-1);
  else setShift(0,true);
 }
 return <div className="disc-stage cover-carousel" ref={stage} role="group" aria-label={t('Cover carousel')}
   onPointerDownCapture={down} onPointerMoveCapture={move} onPointerUpCapture={event=>finish(event)} onPointerCancelCapture={event=>finish(event,true)}>
  <button className="side-disc side-left plain-button" onClick={()=>choose(-1)} aria-label={t('Previous cover')} disabled={!before||before.id===track?.id}><Artwork track={before}/></button>
  <div className="disc-viewport"><div className="disc-slides" ref={slider} onTransitionEnd={event=>{
   if(event.target===slider.current&&shiftTarget.current===0&&stage.current)stage.current.dataset.moving='false';
  }}>
   <div className="disc-slot disc-before" aria-hidden="true"><GlassProgress preview><div className="cover-window"><Artwork track={covers.before} className="slide-cover" eager/></div></GlassProgress></div>
   <div className="disc-slot disc-current"><GlassProgress tapToSeek><div className="cover-window"><Artwork track={covers.track} className="slide-cover" eager/></div></GlassProgress></div>
   <div className="disc-slot disc-after" aria-hidden="true"><GlassProgress preview><div className="cover-window"><Artwork track={covers.after} className="slide-cover" eager/></div></GlassProgress></div>
  </div></div>
  <button className="side-disc side-right plain-button" onClick={()=>choose(1)} aria-label={t('Next cover')} disabled={!after||after.id===track?.id}><Artwork track={after}/></button>
 </div>;
}
