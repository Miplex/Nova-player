import {mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const fixtures='output/audio-fixtures';mkdirSync(fixtures,{recursive:true});
const formats={mp3:'libmp3lame',wav:'pcm_s16le',ogg:'libvorbis',flac:'flac',m4a:'aac',aac:'aac',opus:'libopus',aiff:'pcm_s16be'};
for(const [ext,codec] of Object.entries(formats)){
 const options=['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','sine=frequency=1000:sample_rate=44100:duration=4','-c:a',codec];
 if(['mp3','ogg','flac','m4a'].includes(ext))options.push('-metadata',`title=Fixture ${ext.toUpperCase()}`,'-metadata','artist=QA Artist','-metadata','album=Codec Matrix','-metadata','genre=Test','-metadata','date=2026','-metadata','track=4');
 const r=spawnSync('ffmpeg',[...options,`${fixtures}/fixture-${ext}.${ext}`],{stdio:'inherit'});if(r.status!==0)process.exit(1);
}
