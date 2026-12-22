import {parseBlob,selectCover} from 'music-metadata';
self.onmessage = async (event: MessageEvent<File>) => {
  try {
    const {common,format}=await parseBlob(event.data,{duration:event.data.size<32*1024*1024,skipPostHeaders:event.data.size>=32*1024*1024});
    const picture=selectCover(common.picture);
    let artwork=picture && ['image/jpeg','image/png','image/webp','image/gif'].includes(picture.format) && picture.data.length <= 4_000_000
      ? new Blob([new Uint8Array(picture.data)],{type:picture.format}) : undefined;
    if(artwork&&typeof createImageBitmap==='function'&&typeof OffscreenCanvas==='function'){
      let image:ImageBitmap|undefined;
      try {
        image=await createImageBitmap(artwork,{resizeWidth:512,resizeHeight:512,resizeQuality:'high'});
        const canvas=new OffscreenCanvas(512,512);
        canvas.getContext('2d')!.drawImage(image,0,0,512,512);
        artwork=await canvas.convertToBlob({type:'image/webp',quality:.86});
      }catch{artwork=undefined;}finally{image?.close();}
    }
    self.postMessage({ title: common.title, artist:common.artist, album:common.album, genre:common.genres?.[0], duration:format.duration, trackNumber:common.trackNumber, year:common.year, artwork });
  } catch { self.postMessage({}); }
};