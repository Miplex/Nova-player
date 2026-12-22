export async function discardXm(name?:string){
 if(!name)return;
 try{const root=await navigator.storage.getDirectory();const directory=await root.getDirectoryHandle('nova-xm-cache');await directory.removeEntry(name);}catch{/* cache may already be gone */}
}
export function convertXm(file:Blob):Promise<{audio:Blob;title:string;duration:number;cache?:string}>{
 const name=crypto.randomUUID()+'.wav';
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./xm.worker.ts',import.meta.url),{type:'module'});
  const finish=()=>{clearTimeout(timer);worker.terminate();};
  const fail=()=>{finish();void discardXm(name);reject(new Error('XM conversion failed.'));};
  const timer=setTimeout(fail,300_000);
  worker.onerror=fail;
  worker.onmessage=event=>{if(event.data.error){fail();return;}finish();resolve(event.data);};
  worker.postMessage({file,name});
 });
}
