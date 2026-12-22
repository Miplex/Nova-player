import {mkdirSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
mkdirSync('output/audio-fixtures',{recursive:true});
for(const size of [5,50,100,200,500]){
 const path=`output/audio-fixtures/audit-${size}MB.wav`;
 if(existsSync(path))continue;
 const duration=(size*1_000_000-44)/192000;
 const result=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i',`sine=frequency=440:sample_rate=48000:duration=${duration}`,'-ac','2','-c:a','pcm_s16le','-map_metadata','-1',path],{stdio:'inherit'});
 if(result.status!==0)process.exit(1);
}
