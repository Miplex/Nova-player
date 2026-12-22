import {test,expect} from '@playwright/test';
import {existsSync,statSync,mkdirSync,writeFileSync} from 'node:fs';
for(const [language,settings,library,playlists,heading] of [
 ['en','Settings','Music Library','Playlists','Language'],
 ['ru','Настройки','Музыкальная библиотека','Плейлисты','Язык'],
 ['tr','Ayarlar','Müzik arşivi','Çalma listeleri','Dil'],
]){
 test(`live ${language} localization, persistence and mobile layout`,async({page})=>{
  await page.goto('/');await page.locator('[data-ready=true]').waitFor();
  await page.getByRole('button',{name:'Settings',exact:true}).click();
  await page.getByLabel('Language',{exact:true}).selectOption(language);
  await expect(page.locator('html')).toHaveAttribute('lang',language);
  await expect(page.getByRole('heading',{name:settings,exact:true})).toBeVisible();
  await expect(page.getByLabel(heading,{exact:true})).toHaveValue(language);
  await page.getByRole('button',{name:library,exact:true}).click();
  await expect(page.getByRole('heading',{name:library,exact:true})).toBeVisible();
  await page.getByRole('button',{name:playlists,exact:true}).click();
  await expect(page.getByRole('heading',{name:playlists,exact:true})).toBeVisible();
  await page.reload();await page.locator('[data-ready=true]').waitFor();
  await expect(page.locator('html')).toHaveAttribute('lang',language);
  await page.getByRole('button',{name:settings,exact:true}).click();
  for(const size of [{width:320,height:568},{width:390,height:844},{width:430,height:932}]){
   await page.setViewportSize(size);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(size.width);
  }
  await page.screenshot({path:`output/screenshots/mobile-settings-${language}.png`});
  await page.getByLabel(heading,{exact:true}).selectOption('system');
  await expect(page.locator('html')).toHaveAttribute('lang','en');
 });
}
test('system locale selects Turkish and falls back to English for unsupported languages',async({browser})=>{
 for(const [locale,expected] of [['tr-TR','tr'],['de-DE','en'],['ru-RU','ru']]){
  const context=await browser.newContext({locale});const page=await context.newPage();
  await page.goto('/');await page.locator('[data-ready=true]').waitFor();
  await expect(page.locator('html')).toHaveAttribute('lang',expected);await context.close();
 }
});
for(const size of [5,50,100,200,500]){
 test(`${size} MB WAV imports, plays and seeks without whole-file JS reads`,async({page})=>{
  test.setTimeout(90_000);
  const path=`output/audio-fixtures/audit-${size}MB.wav`;
  test.skip(!existsSync(path),'Run node scripts/audit-audio-fixtures.mjs');
  await page.addInitScript(()=>{
   const trace={bigReads:0,contexts:0,urls:0,revoked:0,waiting:0,last:undefined as HTMLAudioElement|undefined};
   (window as any).auditTrace=trace;
   const read=Blob.prototype.arrayBuffer;Blob.prototype.arrayBuffer=function(){if(this.size>2_000_000)trace.bigReads++;return read.call(this);};
   const AudioOriginal=Audio;
   (window as any).Audio=function(){const audio=new AudioOriginal();audio.addEventListener('playing',()=>{trace.last=audio;});audio.addEventListener('waiting',()=>trace.waiting++);return audio;};
   const Context=AudioContext;(window as any).AudioContext=class extends Context{constructor(options?:AudioContextOptions){super(options);trace.contexts++;}};
   const create=URL.createObjectURL,revoke=URL.revokeObjectURL;
   URL.createObjectURL=function(blob){trace.urls++;return create.call(URL,blob);};
   URL.revokeObjectURL=function(url){trace.revoked++;revoke.call(URL,url);};
  });
  await page.goto('/');await page.locator('[data-ready=true]').waitFor();
  await page.getByRole('button',{name:'Music Library',exact:true}).click();
  const imported=Date.now();await page.getByLabel('Choose audio files').setInputFiles(path);
  const item=page.getByRole('button',{name:`Play audit-${size}MB`,exact:true});await item.waitFor({timeout:50_000});
  const importMs=Date.now()-imported,started=Date.now();await item.click();
  await expect.poll(()=>page.evaluate(()=>(window as any).auditTrace.last?.currentTime??0),{timeout:30_000}).toBeGreaterThan(.2);
  const startMs=Date.now()-started;
  const duration=await page.evaluate(()=>(window as any).auditTrace.last.duration as number);
  const target=Math.floor(duration*.7);await page.getByRole('slider',{name:'Seek',exact:true}).fill(String(target));
  await expect.poll(()=>page.evaluate(()=>(window as any).auditTrace.last.currentTime)).toBeGreaterThanOrEqual(target);
  const read=()=>page.evaluate(()=>{const {last,...trace}=(window as any).auditTrace;return {...trace,position:last.currentTime};});
  const before=await read();await page.waitForTimeout(1500);const after=await read();
  expect(after.bigReads).toBe(0);expect(after.contexts).toBe(1);expect(after.position-before.position).toBeGreaterThan(1.2);
  await page.getByRole('button',{name:'Play Walking on Light',exact:true}).click();
  await expect.poll(async()=>(await read()).revoked).toBeGreaterThan(0);
  const result={bytes:statSync(path).size,importMs,startMs,duration,advanced:after.position-before.position,waiting:after.waiting-before.waiting,bigReads:after.bigReads,contexts:after.contexts};
  mkdirSync('output/audit-metrics',{recursive:true});writeFileSync(`output/audit-metrics/${size}MB.json`,JSON.stringify(result,null,2));console.log(result);
 });
}
test('rapid selections retain one engine, mute reaches analyser, and pause decays smoothly',async({page})=>{
 await page.goto('/');await page.locator('[data-ready=true]').waitFor();
 const wave=page.locator('[data-wave=primary]');const base=await wave.getAttribute('d');
 await page.getByRole('button',{name:'Play',exact:true}).click();await expect.poll(()=>wave.getAttribute('d')).not.toBe(base);
 await page.getByRole('button',{name:'Mute',exact:true}).click();await expect(wave).toHaveAttribute('d',base!,{timeout:6000});
 await page.getByRole('button',{name:'Unmute',exact:true}).click();await expect.poll(()=>wave.getAttribute('d')).not.toBe(base);
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 expect(await wave.getAttribute('d')).not.toBe(base);await expect(wave).toHaveAttribute('d',base!,{timeout:6000});
 await page.getByRole('button',{name:'Music Library',exact:true}).click();
 await page.getByRole('button',{name:'Play Odyssey',exact:true}).click();
 await page.getByRole('button',{name:'Play Glassgarden',exact:true}).click();
 await expect(page.locator('.track-row.selected')).toHaveAttribute('data-state','playing');
 await expect(page.locator('.track-row.selected strong')).toHaveText('Glassgarden');
});
