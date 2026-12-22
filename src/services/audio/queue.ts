import type { Repeat } from '../../models/music';
export const unique=(ids: readonly string[])=>[...new Set(ids)];
export function nextTrack(queue:readonly string[], current:string|undefined, direction:1|-1, repeat:Repeat, automatic=false) {
  if(!queue.length) return undefined;
  const index=current?queue.indexOf(current):-1;
  if(index<0) return queue[0];
  if(automatic && repeat==='one') return current;
  return queue[index+direction] ?? (repeat==='all' ? queue[direction===1?0:queue.length-1]:undefined);
}
export function shuffled(queue:readonly string[], current?:string, rand:()=>number=Math.random) {
  const result=unique(queue).filter(x=>x!==current);
  for(let i=result.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[result[i],result[j]]=[result[j],result[i]]}
  if(current && queue.includes(current)) result.unshift(current);
  return result;
}
export function displayTime(n:number) {
  const s=Number.isFinite(n)?Math.floor(Math.max(0,n)):0;
  return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
}
