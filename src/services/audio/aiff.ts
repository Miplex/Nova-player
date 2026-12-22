// AIFF uses big-endian PCM; browsers generally expect a little-endian WAV container.
export function aiffToWav(buffer:ArrayBuffer): Blob {
  const v=new DataView(buffer), b=new Uint8Array(buffer);
  const tag=(i:number)=>String.fromCharCode(...b.subarray(i,i+4));
  if(b.length<12||tag(0)!=='FORM'||!['AIFF','AIFC'].includes(tag(8)))throw new Error('Not an AIFF file.');
  let channels=0,rate=0,bits=0,start=0,length=0,little=false;
  for(let i=12;i+8<=b.length;){
    const size=v.getUint32(i+4), pos=i+8, ending=pos+size;
    if(ending>b.length) throw new Error('Truncated AIFF chunk.');
    if(tag(i)==='COMM'&&size>=18){
      channels=v.getUint16(pos);bits=v.getUint16(pos+6);
      const exponent=(v.getUint16(pos+8)&0x7fff)-16383;
      rate=Math.round((v.getUint32(pos+10)/2**31+v.getUint32(pos+14)/2**63)*2**exponent);
      if(tag(8)==='AIFC'){
        if(size<22)throw new Error('Invalid AIFC header.');
        const codec=tag(pos+18);little=codec==='sowt';
        if(!['sowt','NONE','twos'].includes(codec))throw new Error('AIFF-C compression is unsupported.');
      }
    }
    if(tag(i)==='SSND'&&size>=8){start=pos+8+v.getUint32(pos);length=Math.max(0,ending-start);}
    i=ending+(size%2);
  }
  if(!channels||channels>8||rate<1000||rate>384000||!Number.isFinite(rate)||!start||!length||![8,16,24,32].includes(bits))throw new Error('Invalid or unsupported AIFF PCM.');
  const p=bits/8;length-=length%(channels*p);
  const out=new Uint8Array(44+length+(length%2)), o=new DataView(out.buffer);
  const put=(i:number,t:string)=>{for(let k=0;k<t.length;k++)out[i+k]=t.charCodeAt(k);};
  put(0,'RIFF');o.setUint32(4,out.length-8,true);put(8,'WAVE');put(12,'fmt ');
  o.setUint32(16,16,true);o.setUint16(20,1,true);o.setUint16(22,channels,true);o.setUint32(24,rate,true);
  o.setUint32(28,rate*channels*p,true);o.setUint16(32,channels*p,true);o.setUint16(34,bits,true);
  put(36,'data');o.setUint32(40,length,true);
  for(let i=0;i<length;i+=p)for(let j=0;j<p;j++)out[44+i+j]=p===1?b[start+i]^0x80:b[start+i+(little?j:p-j-1)];
  return new Blob([out],{type:'audio/wav'});
}
