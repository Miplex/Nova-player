// libopenmpt is bundled locally, including WASM: no CDN is needed offline.
// @ts-expect-error Emscripten's generated module has no TypeScript declarations.
import createMod from '../../../node_modules/@audio/decode-mod/src/mod.wasm.js';
self.onmessage=async(event:MessageEvent<{file:Blob;name:string}>)=>{
 let writer:FileSystemWritableFileStream|undefined,directory:FileSystemDirectoryHandle|undefined;
 let module=0,input=0,left=0,right=0,m:any;
 try{
  const bytes=new Uint8Array(await event.data.file.arrayBuffer());
  if(new TextDecoder().decode(bytes.subarray(0,17))!=='Extended Module: ')throw new Error('Invalid XM file.');
  const title=new TextDecoder('windows-1252').decode(bytes.subarray(17,37)).replace(/\0/g,'').trim();
  m=await createMod();input=m._malloc(bytes.length);m.HEAPU8.set(bytes,input);module=m._audio_mod_create(input,bytes.length);m._free(input);input=0;
  if(!module)throw new Error('Invalid XM file.');
  m._audio_mod_set_repeat_count(module,0);m._audio_mod_set_render_param(module,3,8);
  const duration=m._audio_mod_get_duration_seconds(module),rate=48000,block=4096;
  if(!Number.isFinite(duration)||duration<=0||duration*rate*4>0xffffffff-44)throw new Error('XM duration is unsupported.');
  left=m._malloc(block*4);right=m._malloc(block*4);
  const header=(frames:number)=>{
   const data=new Uint8Array(44),v=new DataView(data.buffer);
   for(const [offset,text] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']] as const)data.set([...text].map(c=>c.charCodeAt(0)),offset);
   v.setUint32(4,36+frames*4,true);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);
   v.setUint32(24,rate,true);v.setUint32(28,rate*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);v.setUint32(40,frames*4,true);return data;
  };
  const parts:BlobPart[]=[];
  if(navigator.storage?.getDirectory){const root=await navigator.storage.getDirectory();directory=await root.getDirectoryHandle('nova-xm-cache',{create:true});writer=await(await directory.getFileHandle(event.data.name,{create:true})).createWritable();await writer.write(header(0));}
  let frames=0;const max=Math.ceil((duration+1)*rate);
  while(frames<max){
   const n=m._audio_mod_read_stereo(module,rate,Math.min(block,max-frames),left,right);if(!n)break;
   const pcm=new Uint8Array(n*4),v=new DataView(pcm.buffer);
   for(let i=0;i<n;i++)for(let c=0;c<2;c++){const value=m.HEAPF32[((c?right:left)>>2)+i];v.setInt16(i*4+c*2,Math.round(Math.max(-1,Math.min(1,value))*32767),true);}
   if(writer)await writer.write(pcm);else parts.push(pcm);frames+=n;
  }
  if(!frames)throw new Error('Invalid XM file.');
  let audio:Blob;
  if(writer){await writer.seek(0);await writer.write(header(frames));await writer.close();writer=undefined;audio=await(await directory!.getFileHandle(event.data.name)).getFile();}
  else audio=new Blob([header(frames),...parts],{type:'audio/wav'});
  self.postMessage({audio,title,duration:frames/rate,cache:directory?event.data.name:undefined});
 }catch(error){try{await writer?.abort();await directory?.removeEntry(event.data.name);}catch{}self.postMessage({error:error instanceof Error?error.message:'Invalid XM file.'});}
 finally{if(m){if(left)m._free(left);if(right)m._free(right);if(input)m._free(input);if(module)m._audio_mod_destroy(module);}}
};
