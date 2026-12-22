import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {relative,join,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=new URL('../dist/',import.meta.url);
const paths=(await readdir(root,{recursive:true,withFileTypes:true})).filter(x=>x.isFile()&&x.name!=='sw.js').map(x=>relative(fileURLToPath(root),join(x.parentPath||x.path,x.name)).split(sep).join('/')).sort();
const hash=createHash('sha256');for(const p of paths){hash.update(p);hash.update(await readFile(new URL(p,root)));}
const revision=hash.digest('hex').slice(0,14);
await writeFile(new URL('sw.js',root),`const CACHE='nova-shell-${revision}';const ASSETS=${JSON.stringify(paths)};const SCOPE=self.registration.scope;
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('nova-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch', e=>{ const q=e.request;if(q.method!=='GET'||!q.url.startsWith(SCOPE))return;
 if(q.mode==='navigate'){e.respondWith(fetch(q).catch(()=>caches.open(CACHE).then(c=>c.match('index.html'))));return;}
 const path=new URL(q.url).pathname.slice(new URL(SCOPE).pathname.length);if(!ASSETS.includes(path))return;
 e.respondWith((async()=>{const c=await caches.open(CACHE);const cached=await c.match(path);if(!cached)return fetch(q);
   const range=q.headers.get('Range');if(!range)return cached;
   const match=/^bytes=(\\d+)-(\\d*)$/.exec(range), bytes=await cached.arrayBuffer(), size=bytes.byteLength;
   if(!match)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
   const from=Number(match[1]),to=Math.min(size-1,match[2]?Number(match[2]):size-1);
   if(from>to)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
   return new Response(bytes.slice(from,to+1),{status:206,headers:{'Content-Type':cached.headers.get('Content-Type')||'audio/mpeg','Content-Range':'bytes '+from+'-'+to+'/'+size,'Content-Length':String(to-from+1),'Accept-Ranges':'bytes'}});
 })()); });`);
console.log(`PWA: ${paths.length} verified shell assets, cache ${revision}`);
