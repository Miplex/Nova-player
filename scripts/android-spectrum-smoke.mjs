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
 await click('Home');
 if(!(await native('state')).playing)await native('action',{type:'toggle'});
 for(const label of ['NOVA waves','Aurora ribbons','Neon bars','Spectrum ring']){
  await click(label);
  await until(()=>js('Number(document.querySelector(".nova-wave")?.dataset.energy)>0.01'));
  const before=await js('document.querySelector("[data-wave=primary]").getAttribute("d")');
  await until(async()=>before!==await js('document.querySelector("[data-wave=primary]").getAttribute("d")'));
  console.log('Live Android spectrum:',label);
 }
 await native('action',{type:'seek',value:5});
 await until(()=>js('Number(document.querySelector(".nova-wave")?.dataset.energy)>0.01'));
 await native('action',{type:'toggle'});
 await until(()=>js('document.querySelector(".nova-wave")?.dataset.energy==="0.000"'));
 console.log('Seek and pause decay verified');
 await native('action',{type:'toggle'});
 await native('configure',{volume:0});
 await until(()=>js('document.querySelector(".nova-wave")?.dataset.energy==="0.000"'));
 await native('configure',{volume:.8});
 await until(()=>js('Number(document.querySelector(".nova-wave")?.dataset.energy)>0.01'));
 console.log('Mute and unmute verified');
 await click('Music library');await click('Import files');
 console.log('XM document picker opened');
}finally{ws.close();}
