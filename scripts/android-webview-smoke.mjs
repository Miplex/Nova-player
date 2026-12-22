import assert from 'node:assert/strict';
const targets=await (await fetch('http://127.0.0.1:14727/json/list')).json();
const tab=targets.find(t=>t.url.startsWith('https://localhost')&&t.title==='NOVA PLAYER');
assert.ok(tab,'NOVA PLAYER WebView target unavailable.');
const ws=new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
let seq=0;const pending=new Map();
ws.addEventListener('message',event=>{const data=JSON.parse(event.data);const pair=pending.get(data.id);if(pair){pending.delete(data.id);data.error?pair[1](new Error(data.error.message)):pair[0](data.result);}});
function protocol(method,params){return new Promise((resolve,reject)=>{const id=++seq;pending.set(id,[resolve,reject]);ws.send(JSON.stringify({id,method,params}));});}
async function js(expression){
 const r=await protocol('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});
 if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value;
}
const wait=(ms)=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,ms=10000){
 for(let elapsed=0;elapsed<ms;elapsed+=200){const value=await fn();if(value)return value;await wait(200);}
 throw new Error('Timed out waiting for Android UI state.');
}
const native=(method,params={})=>js(`window.Capacitor.nativePromise('NovaAudio',${JSON.stringify(method)},${JSON.stringify(params)})`);
const click=label=>js(`(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.offsetWidth&&(b.getAttribute('aria-label')||b.innerText.trim()).toLowerCase()===${JSON.stringify(label.toLowerCase())});if(!x)throw Error('Missing visible control: '+${JSON.stringify(label)});x.click();return true;})()`);
try{
 await until(()=>js('!!document.querySelector("[data-ready=true]")'));
 const mode=process.argv[2]??'play';
 if(mode==='play'){
   console.log('Capacitor WebView',await js('JSON.stringify({width:innerWidth,height:innerHeight,dpr:devicePixelRatio,overflow:document.documentElement.scrollWidth>innerWidth})'));
   const state=await native('state');
   if(!state.playing)await click('Play');
   const p=await until(async()=>{const state=await native('state');return state.playing&&state.position>.5?state:false;});
   console.log('Native UI playback',p);
   const eq=await native('configure',{volume:.8,repeat:'off',shuffle:false,bands:[8,6,3,0,0,0,0],bass:2,treble:0,enabled:true});
   console.log('Android audio-effects engine',eq);
 }else if(mode==='inspect'){
   await until(()=>js('[...document.querySelectorAll(".disc-stage img")].length===3&&[...document.querySelectorAll(".disc-stage img")].every(i=>i.complete&&i.naturalWidth>0)'));
   console.log('Android covers decoded',await js('JSON.stringify([...document.querySelectorAll(".disc-stage img")].map(i=>[i.naturalWidth,i.naturalHeight]))'));
   console.log('Android viewport and CSS insets',await js('JSON.stringify({height:innerHeight,top:getComputedStyle(document.documentElement).getPropertyValue("--safe-area-inset-top"),bottom:getComputedStyle(document.documentElement).getPropertyValue("--safe-area-inset-bottom"),stage:document.querySelector(".disc-stage").getBoundingClientRect().top})'));
 }else if(mode==='background'){
   const a=await native('state');await wait(750);const b=await native('state');
   assert.ok(a.playing&&b.position>a.position+.3,'Native position did not advance while app was in background');
   console.log('Background playback advanced',a.position,b.position);
 }else if(mode==='picker'){
   if((await native('state')).playing)await click('Pause');
   await click('Home');await click('Music library');await click('Import files');
   console.log('Android document picker requested');
 }else if(mode==='imported'){
   await until(()=>js('document.body.innerText.includes("Fixture MP3")'));
   await click('Play Fixture MP3');
   const p=await until(async()=>{const state=await native('state');return state.playing&&state.position>.4&&!String(state.id).startsWith('demo-')?state:false;});
   assert.ok(p.duration>2.8);
   console.log('Android imported real MP3, metadata and decoded playback',p);
 }else throw new Error('Unknown test mode');
}finally{ws.close();}
