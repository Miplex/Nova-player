export async function discardAiff(name:string) {
 try{const root=await navigator.storage.getDirectory();const directory=await root.getDirectoryHandle('nova-aiff-preview');await directory.removeEntry(name);}catch{/* no temporary file or storage unavailable */}
}
export async function convertAiff(blob:Blob,signal:AbortSignal):Promise<{audio:Blob;cache?:string}> {
 const name=crypto.randomUUID()+'.wav';
 return new Promise((resolve,reject)=>{
  signal.throwIfAborted();
  const worker=new Worker(new URL('./aiff.worker.ts',import.meta.url),{type:'module'});
  const close=()=>{clearTimeout(timeout);worker.terminate();signal.removeEventListener('abort',abort);};
  const stop=(error:unknown)=>{close();void discardAiff(name);reject(error);};
  const abort=()=>stop(signal.reason);
  const timeout=setTimeout(()=>stop(new Error('AIFF conversion took too long.')),120_000);
  signal.addEventListener('abort',abort,{once:true});
  worker.onmessage=(event:MessageEvent<{audio?:Blob;cached?:boolean;error?:string}>)=>{
   if(!event.data.audio){stop(new Error(event.data.error??'AIFF conversion failed.'));return;}
   close();resolve({audio:event.data.audio,cache:event.data.cached?name:undefined});
  };
  worker.onerror=()=>stop(new Error('AIFF converter did not start.'));
  worker.postMessage({blob,name});
 });
}
