import {expect,test} from '@playwright/test';
import {mkdirSync} from 'node:fs';
const snapshots='output/screenshots';mkdirSync(snapshots,{recursive:true});
async function instrument(page:import('@playwright/test').Page){
 await page.addInitScript(()=>{
  const Original=window.Audio;
  const elements:HTMLAudioElement[]=[];
  const filters:BiquadFilterNode[]=[];
  const create=AudioContext.prototype.createBiquadFilter;
  AudioContext.prototype.createBiquadFilter=function(){const value=create.call(this);filters.push(value);return value;};
  Object.defineProperty(window,'Audio',{value:function(source?:string){const value=new Original(source);elements.push(value);return value;}});
  Object.assign(window,{novaAudioElements:elements,novaFilters:filters});
 });
}
test('desktop playback, seek, genuine EQ and persistent theme',async({page})=>{
 await page.setViewportSize({width:1400,height:1069});await instrument(page);await page.goto('/');
 await expect(page.getByRole('heading',{name:'Featured for you'})).toBeVisible();
 await expect(page.locator('[data-ready=true]')).toBeVisible();
 await page.screenshot({path:`${snapshots}/desktop-dark.png`});
 await page.getByRole('button',{name:'Play',exact:true}).click();
 await expect(page.getByRole('button',{name:'Pause',exact:true})).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>((window as any).novaAudioElements as HTMLAudioElement[]).some(a=>a.currentTime>.3&&!a.paused))).toBe(true);
 await page.getByRole('slider',{name:'Seek',exact:true}).fill('12');
 await expect.poll(async()=>Number(await page.getByRole('slider',{name:'Seek',exact:true}).inputValue())).toBeGreaterThanOrEqual(12);
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('button',{name:'Light',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 await page.getByRole('button',{name:'Equalizer',exact:true}).click();
 await page.getByLabel('Equalizer preset').selectOption('Bass');
 await expect.poll(()=>page.evaluate(()=>((window as any).novaFilters as BiquadFilterNode[]).find(n=>n.frequency.value===60)?.gain.value??0)).toBeGreaterThan(7.2);
 await page.getByRole('button',{name:'Home',exact:true}).click();await page.screenshot({path:`${snapshots}/desktop-light.png`});
 await page.reload();await expect(page.locator('[data-ready=true]')).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 await expect.poll(async()=>Number(await page.getByRole('slider',{name:'Seek',exact:true}).inputValue())).toBeGreaterThanOrEqual(11.9);
});
test('touch layouts and state across Now Playing, queue and mini player',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await expect(page.getByRole('heading',{name:'Glassgarden',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Add to favourites',exact:true}).click();
 await expect(page.getByRole('button',{name:'Remove from favourites',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.screenshot({path:`${snapshots}/mobile-now-playing.png`});
 await page.getByRole('button',{name:'Minimize now playing'}).click();
 await expect(page.getByRole('heading',{name:'Playback queue'})).toBeAttached();
 await page.screenshot({path:`${snapshots}/mobile-queue.png`});
 await page.getByRole('button',{name:'Play Odyssey',exact:true}).click();
 await page.getByRole('button',{name:'Expand now playing'}).click();
 await expect(page.getByRole('heading',{name:'Odyssey',exact:true})).toBeVisible();
 for(const size of [{width:320,height:568},{width:430,height:932}]){await page.setViewportSize(size);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(size.width);}
});
test('library imports tags, search, playlists, and reload',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Music Library',exact:true}).click();
 await page.getByLabel('Choose audio files').setInputFiles('output/audio-fixtures/fixture-mp3.mp3');
 await expect(page.getByRole('button',{name:'Play Fixture MP3'})).toBeVisible();
 await page.getByRole('button',{name:'Playlists',exact:true}).click();
 await page.getByLabel('Playlist name').fill('Midnight');await page.getByRole('button',{name:'Create',exact:true}).click();
 await page.getByRole('button',{name:'Music Library',exact:true}).click();
 await page.getByRole('searchbox',{name:'Search music'}).fill('QA Artist');
 await expect(page.getByRole('button',{name:'Play Fixture MP3'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Play Starfall'})).toHaveCount(0);
 await page.getByRole('button',{name:'Options for Fixture MP3'}).click();
 await page.getByRole('button',{name:'Add to Midnight',exact:true}).click();
 await page.reload();await expect(page.locator('[data-ready=true]')).toBeVisible();
 await page.getByRole('button',{name:'Playlists',exact:true}).click();
 await page.getByRole('button',{name:'Midnight 1 tracks'}).click();
 await expect(page.getByRole('button',{name:'Play Fixture MP3'})).toBeVisible();
});
for(const ext of ['mp3','wav','ogg','flac','m4a','aac','opus','aiff']){
 test(`format ${ext}: plays real elapsed audio`,async({page})=>{
  await instrument(page);await page.goto('/');
  await page.getByRole('button',{name:'Music Library',exact:true}).click();
  await page.getByLabel('Choose audio files').setInputFiles(`output/audio-fixtures/fixture-${ext}.${ext}`);
  await page.getByRole('button',{name:new RegExp(`^Play Fixture[- ]${ext}$`,'i')}).click();
  await expect.poll(()=>page.evaluate(()=>((window as any).novaAudioElements as HTMLAudioElement[]).some(a=>!a.error&&a.currentTime>.3&&!a.paused))).toBe(true);
 });
}
test('production service worker supports offline reload and local demo playback',async({page,context})=>{
 await instrument(page);await page.goto('/');
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 await context.setOffline(true);await page.reload();
 await expect(page.getByRole('heading',{name:'Featured for you'})).toBeVisible();
 await page.getByRole('button',{name:'Play',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>((window as any).novaAudioElements as HTMLAudioElement[]).some(a=>a.currentTime>.3&&!a.paused))).toBe(true);
});

test('desktop wave deforms during real playback and respects pause and reduced motion',async({page})=>{
 await page.setViewportSize({width:1400,height:1069});await instrument(page);await page.goto('/');
 await expect(page.locator('[data-ready=true]')).toBeVisible();
 const wave=page.locator('[data-wave=primary]');
 const base=await wave.getAttribute('d');expect(base).toBeTruthy();
 await page.waitForTimeout(170);expect(await wave.getAttribute('d')).toBe(base);
 await page.getByRole('button',{name:'Play',exact:true}).click();
 await expect.poll(()=>wave.getAttribute('d')).not.toBe(base);
 const first=await wave.getAttribute('d');await expect.poll(()=>wave.getAttribute('d')).not.toBe(first);
 const hasSpectrum=await page.evaluate(()=>((window as any).novaFilters as BiquadFilterNode[]).length>0);
 expect(hasSpectrum).toBe(true);
 await page.screenshot({path:`${snapshots}/desktop-wave-playing.png`});
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 await expect(wave).toHaveAttribute('d',base!,{timeout:5000});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.getByRole('button',{name:'Play',exact:true}).click();
 await page.waitForTimeout(240);expect(await wave.getAttribute('d')).toBe(base);
});
test('library limits rendering with 1000 stored tracks',async({page})=>{
 await page.goto('/');await expect(page.locator('[data-ready=true]')).toBeVisible();
 await page.evaluate(async()=>{
  await new Promise<void>((resolve,reject)=>{
   const r=indexedDB.open('nova-player',1);
   r.onerror=()=>reject(r.error);r.onsuccess=()=>{
    const db=r.result;const tx=db.transaction('tracks','readwrite');
    const store=tx.objectStore('tracks');for(let i=0;i<1000;i++)store.put({id:'test'+i,title:'Library song '+i,artist:'QA',album:'Scale test',genre:'Test',duration:42},'test'+i);
    tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);
   };
  });
 });
 await page.reload();await expect(page.locator('[data-ready=true]')).toBeVisible();
 await page.getByRole('button',{name:'Music Library',exact:true}).click();
 await expect(page.locator('.track-row')).toHaveCount(80);
 await page.getByRole('button',{name:/Show more/}).click();await expect(page.locator('.track-row')).toHaveCount(160);
 await page.getByRole('searchbox',{name:'Search music'}).fill('Library song 999');
 await expect(page.locator('.track-row')).toHaveCount(1);
});
test('Web app manifest and light mobile viewport',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await expect(page.locator('[data-ready=true]')).toBeVisible();
 const manifest=await page.evaluate(async()=>{const link=document.querySelector<HTMLLinkElement>('link[rel=manifest]')!;return await (await fetch(link.href)).json();});
 expect(manifest.display).toBe('standalone');expect(manifest.icons.map((i:any)=>i.sizes)).toEqual(['192x192','512x512']);
 await page.getByRole('button',{name:'Home',exact:true}).click();
 await page.getByLabel('More screens').click();
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('button',{name:'Light',exact:true}).click();
 await page.getByRole('button',{name:'Now playing',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
 await page.screenshot({path:`${snapshots}/mobile-light.png`});
});
