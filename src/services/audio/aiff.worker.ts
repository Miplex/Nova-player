type PCM={channels:number; rate:number; bits:number; start:number; length:number; little:boolean};
const tag=(b:Uint8Array,i=0)=>String.fromCharCode(...b.subarray(i,i+4));
const read=async(blob:Blob,from:number,to:number)=>new Uint8Array(await blob.slice(from,to).arrayBuffer());
async function header(blob:Blob):Promise<PCM>{
 const first=await read(blob,0,12),type=tag(first,8);
 if(tag(first)!=='FORM'||(type!=='AIFF'&&type!=='AIFC'))throw new Error('Not an AIFF file.');
 let channels=0,rate=0,bits=0,start=0,length=0,little=false;
 for(let i=12,n=0;i+8<=blob.size&&n<4096;n++){
  const block=await read(blob,i,i+8),size=new DataView(block.buffer).getUint32(4),pos=i+8,end=pos+size;
  if(end>blob.size)throw new Error('Truncated AIFF chunk.');
  if(tag(block)==='COMM'&&size>=18){
   const fields=await read(blob,pos,pos+Math.min(size,22)), v=new DataView(fields.buffer);
   channels=v.getUint16(0);bits=v.getUint16(6);
   const exponent=(v.getUint16(8)&0x7fff)-16383;
   rate=Math.round((v.getUint32(10)/2**31+v.getUint32(14)/2**63)*2**exponent);
   if(type==='AIFC'){
    const codec=tag(fields,18);little=codec==='sowt';
    if(!['sowt','NONE','twos'].includes(codec))throw new Error('Compressed AIFF-C is not supported.');
   }
  }
  if(tag(block)==='SSND'&&size>=8){
   const offset=new DataView((await read(blob,pos,pos+8)).buffer).getUint32(0);
   start=pos+8+offset;length=end-start;
  }
  if(channels&&start)break;
  i=end+(size%2);
 }
 if(channels<1||channels>8||!Number.isFinite(rate)||rate<1000||rate>384000||![8,16,24,32].includes(bits)||start<12||length<1||length>0xffffffff-40)throw new Error('Invalid or unsupported AIFF PCM.');
 length-=length%(channels*(bits/8));
 if(!length)throw new Error('Empty AIFF data.');
 return {channels,rate,bits,start,length,little};
}
function wavHeader(p:PCM){
 const b=new Uint8Array(44),v=new DataView(b.buffer);
 for(const [i,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']] as const)for(let k=0;k<s.length;k++)b[i+k]=s.charCodeAt(k);
 const frame=p.channels*p.bits/8;
 v.setUint32(4,36+p.length+(p.length%2),true);v.setUint32(16,16,true);v.setUint16(20,1,true);
 v.setUint16(22,p.channels,true);v.setUint32(24,p.rate,true);v.setUint32(28,p.rate*frame,true);
 v.setUint16(32,frame,true);v.setUint16(34,p.bits,true);v.setUint32(40,p.length,true);
 return b;
}
self.onmessage=async(event:MessageEvent<{blob:Blob;name:string}>)=>{
 const {blob,name}=event.data;
 let directory:FileSystemDirectoryHandle|undefined,writer:FileSystemWritableFileStream|undefined;
 try{
  const p=await header(blob),bytes=p.bits/8;
  const parts:BlobPart[]=[];
  if(p.length>=24*1024*1024){
   if(!navigator.storage?.getDirectory)throw new Error('Large AIFF playback needs browser storage. Try a supported Chromium browser or use WAV/FLAC.');
   const root=await navigator.storage.getDirectory();directory=await root.getDirectoryHandle('nova-aiff-preview',{create:true});
   writer=await (await directory.getFileHandle(name,{create:true})).createWritable();
  }
  async function put(part:Uint8Array<ArrayBuffer>){ if(writer)await writer.write(part);else parts.push(part); }
  await put(wavHeader(p));
  const chunk=1048512; // aligned to 1-, 2-, 3- and 4-byte PCM samples
  for(let offset=0;offset<p.length;offset+=chunk){
   const block=await read(blob,p.start+offset,p.start+Math.min(offset+chunk,p.length));
   if(bytes===1){for(let i=0;i<block.length;i++)block[i]^=128;}
   else if(!p.little){for(let i=0;i<block.length;i+=bytes)for(let j=0;j<(bytes>>1);j++){const v=block[i+j];block[i+j]=block[i+bytes-1-j];block[i+bytes-1-j]=v;}}
   await put(block);
  }
  if(p.length%2)await put(new Uint8Array(1));
  if(writer){
   await writer.close();writer=undefined;
   const handle=await directory!.getFileHandle(name);const file=await handle.getFile();
   self.postMessage({audio:file.slice(0,file.size,'audio/wav'),cached:true});
  }else self.postMessage({audio:new Blob(parts,{type:'audio/wav'}),cached:false});
 }catch(error){
  try{await writer?.abort();await directory?.removeEntry(name);}catch{/* original error is more useful */}
  self.postMessage({error:error instanceof Error?error.message:'AIFF conversion failed.'});
 }
};
