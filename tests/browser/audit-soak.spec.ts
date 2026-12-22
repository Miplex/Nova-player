import {test,expect} from '@playwright/test';
import {writeFileSync,mkdirSync} from 'node:fs';
test('60-second playback and 40 switches release URLs and bound renderer heap',async({page})=>{
 test.setTimeout(150_000);
 await page.addInitScript(()=>{
  const trace={created:0,revoked:0,contexts:0,frames:new Set<number>()};(window as any).soakTrace=trace;
  const create=URL.createObjectURL,revoke=URL.revokeObjectURL;
  URL.createObjectURL=function(blob){trace.created++;return create.call(URL,blob);};
  URL.revokeObjectURL=function(url){trace.revoked++;revoke.call(URL,url);};
  const Context=AudioContext;(window as any).AudioContext=class extends Context{constructor(options?:AudioContextOptions){super(options);trace.contexts++;}};
  const raf=requestAnimationFrame,cancel=cancelAnimationFrame;
  window.requestAnimationFrame=callback=>{const id=raf(time=>{trace.frames.delete(id);callback(time);});trace.frames.add(id);return id;};
  window.cancelAnimationFrame=id=>{trace.frames.delete(id);cancel(id);};
 });
 await page.goto('/');await page.locator('[data-ready=true]').waitFor();
 await page.getByRole('button',{name:'Music Library',exact:true}).click();
 await page.getByLabel('Choose audio files').setInputFiles('output/audio-fixtures/audit-5MB.wav');
 const own=page.getByRole('button',{name:'Play audit-5MB',exact:true}),demo=page.getByRole('button',{name:'Play Odyssey',exact:true});
 await own.click();await expect(page.locator('.track-row.selected')).toHaveAttribute('data-state','playing');
 const session=await page.context().newCDPSession(page);await session.send('Performance.enable');
 const heap=async()=>{await session.send('HeapProfiler.collectGarbage');const {metrics}=await session.send('Performance.getMetrics');return metrics.find((m:any)=>m.name==='JSHeapUsedSize')!.value;};
 const before=await heap();
 for(let i=0;i<40;i++){
  await (i%2===0?demo:own).click();await expect(page.locator('.track-row.selected')).toHaveAttribute('data-state','playing');
 }
 await demo.click();await expect(page.locator('.track-row.selected')).toHaveAttribute('data-state','playing');
 const after=await heap();
 await page.getByRole('button',{name:'Home',exact:true}).click();
 await page.getByRole('button',{name:'Repeat: off',exact:true}).click();
 await page.waitForTimeout(60_000);
 await expect(page.getByRole('button',{name:'Pause',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>(window as any).soakTrace.frames.size),{timeout:6000}).toBe(0);
 const trace=await page.evaluate(()=>{const {frames,...rest}=(window as any).soakTrace;return {...rest,activeFrames:frames.size};});
 expect(trace.contexts).toBe(1);expect(trace.created-trace.revoked).toBe(0);expect(after-before).toBeLessThan(5_000_000);
 mkdirSync('output/audit-metrics',{recursive:true});writeFileSync('output/audit-metrics/soak.json',JSON.stringify({beforeHeap:before,afterHeap:after,heapDelta:after-before,...trace},null,2));
});
