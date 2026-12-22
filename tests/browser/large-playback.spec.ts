import {test,expect} from '@playwright/test';
import {existsSync,statSync} from 'node:fs';
for(const [ext,name] of [['wav','Long Test WAV'],['aiff','Long Test AIFF'],['mp3','Long Test MP3']]){
 test(`plays and seeks a real ${ext.toUpperCase()} over 220 MB without a full main-thread read`,async({page})=>{
  test.setTimeout(70_000);
  const path=`output/audio-fixtures/${name}.${ext}`;
  test.skip(!existsSync(path),'Generate with node scripts/large-audio-fixtures.mjs');
  expect(statSync(path).size).toBeGreaterThan(220_000_000);
  await page.addInitScript(()=>{
   const trace={big:0,waiting:0,last:undefined as HTMLAudioElement|undefined};
   Object.assign(window,{novaPlaybackTrace:trace});
   const originalRead=Blob.prototype.arrayBuffer;
   Blob.prototype.arrayBuffer=function(){if(this.size>2*1024*1024)trace.big++;return originalRead.call(this);};
   const Original=window.Audio;
   Object.defineProperty(window,'Audio',{value:function(){
    const a=new Original();
    a.addEventListener('play',()=>{trace.last=a;});
    a.addEventListener('waiting',()=>{trace.waiting++;});
    return a;
   }});
  });
  await page.goto('/');
  await page.locator('[data-ready=true]').waitFor();
  await page.getByRole('button',{name:'Music Library',exact:true}).click();
  await page.getByLabel('Choose audio files').setInputFiles(path);
  const item=page.getByRole('button',{name:`Play ${name}`,exact:true});
  await item.click({timeout:36_000});
  const read=()=>page.evaluate(()=>{const t=(window as any).novaPlaybackTrace,a=t.last as HTMLAudioElement|undefined;return {big:t.big,waiting:t.waiting,t:a?.currentTime??0,d:a?.duration??0};});
  await expect.poll(async()=>(await read()).t,{timeout:28_000}).toBeGreaterThan(.35);
  await expect.poll(async()=>(await read()).d).toBeGreaterThan(1100);
  await page.getByRole('slider',{name:'Seek',exact:true}).fill('1100');
  await expect.poll(async()=>(await read()).t).toBeGreaterThanOrEqual(1100);
  await page.waitForTimeout(350);
  const before=await read();await page.waitForTimeout(4000);const after=await read();
  expect(after.big).toBe(0);expect(after.t-before.t).toBeGreaterThan(3.6);expect(after.waiting-before.waiting).toBe(0);
  console.log(name,statSync(path).size,'bytes; advanced',Number((after.t-before.t).toFixed(3)),'seconds; buffering events',after.waiting-before.waiting);
  if(ext==='aiff'){
   const count=()=>page.evaluate(async()=>{
    const root=await navigator.storage.getDirectory(),dir=await root.getDirectoryHandle('nova-aiff-preview');
    let count=0;for await(const entry of (dir as any).values())if(entry.name.endsWith('.wav'))count++;return count;
   });
   await expect.poll(count).toBe(1);
   await page.getByRole('button',{name:'Play Walking on Light',exact:true}).click();
   await expect.poll(count).toBe(0);
  }
 });
}
