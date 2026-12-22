import {mkdirSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
mkdirSync('output/audio-fixtures',{recursive:true});
for(const [name,ext,codec] of [['Long Test WAV','wav','pcm_s16le'],['Long Test AIFF','aiff','pcm_s16be']]){
 const p=`output/audio-fixtures/${name}.${ext}`;
 if(existsSync(p))continue;
 const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','sine=frequency=220:sample_rate=48000:duration=1210','-ac','2','-c:a',codec,p],{stdio:'inherit'});
 if(r.status!==0)process.exit(1);
}

const mp3='output/audio-fixtures/Long Test MP3.mp3';
if(!existsSync(mp3)){
 const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-stream_loop','705','-i','public/audio/demo-0.mp3','-map_metadata','-1','-c','copy',mp3],{stdio:'inherit'});
 if(r.status!==0)process.exit(1);
}
