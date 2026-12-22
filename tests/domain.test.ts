import test from 'node:test';
import assert from 'node:assert/strict';
import {displayTime,nextTrack,shuffled,unique} from '../src/services/audio/queue.ts';
import {aiffToWav} from '../src/services/audio/aiff.ts';
import { frequencies,presets } from '../src/services/audio/equalizer.ts';
test('queue stops at end unless repeat-all is active',()=>{
 assert.equal(nextTrack(['x','y'],'y',1,'off',true),undefined);
 assert.equal(nextTrack(['x','y'],'y',1,'all',true),'x');
 assert.equal(nextTrack(['x','y'],'x',-1,'all'),'y');
});
test('repeat-one affects automatic advancement only',()=>{
 assert.equal(nextTrack(['x','y'],'x',1,'one',true),'x');
 assert.equal(nextTrack(['x','y'],'x',1,'one',false),'y');
});
test('shuffle keeps current track and never duplicates entries',()=>{
 assert.equal(shuffled(['x','y','z','x'],'y',()=>.1)[0],'y');
 assert.deepEqual(shuffled(['x','y','z','x'],'y',()=>.1).sort(),['x','y','z']);
 assert.deepEqual(unique(['z','x','z']),['z','x']);
});
test('timestamps handle unknown, negative, and long durations',()=>{
 assert.equal(displayTime(NaN),'0:00');assert.equal(displayTime(-1),'0:00');assert.equal(displayTime(3674.2),'61:14');
});
test('AIFF PCM rewrap preserves 44.1kHz and signed samples',async()=>{
 const b=new Uint8Array(58), d=new DataView(b.buffer);
 const str=(i:number,t:string)=>b.set([...t].map(c=>c.charCodeAt(0)),i);
 str(0,'FORM');d.setUint32(4,50);str(8,'AIFF');str(12,'COMM');d.setUint32(16,18);
 d.setUint16(20,1);d.setUint32(22,2);d.setUint16(26,16);d.setUint16(28,0x400e);d.setUint32(30,0xac440000);
 str(38,'SSND');d.setUint32(42,12);d.setInt16(54,812);d.setInt16(56,-922);
 const blob=aiffToWav(b.buffer);const wav=new DataView(await blob.arrayBuffer());
 assert.equal(blob.type,'audio/wav');assert.equal(wav.getUint32(24,true),44100);
 assert.equal(wav.getInt16(44,true),812);assert.equal(wav.getInt16(46,true),-922);
 assert.throws(()=>aiffToWav(b.slice(0,55).buffer),/Truncated/);
});
test('eight equalizer presets match seven supported bands and the range',()=>{
 assert.equal(Object.keys(presets).length,8);assert.equal(frequencies.length,7);
 for(const p of Object.values(presets)){assert.equal(p.length,7);assert.ok(p.every(n=>n>=-12&&n<=12));}
});

test('FFT bands follow measured frequencies and decay smoothly to silence',async()=>{
 const {bandsFromSpectrum,wavePath,waveA}=await import('../src/components/player/waveMotion.ts');
 const data=new Float32Array(1024).fill(-Infinity),levels=new Float32Array(8);
 data[3]=-24; // about 70 Hz at 48 kHz / 2048 FFT
 for(let i=0;i<8;i++)bandsFromSpectrum(data,48000,2048,levels,.04);
 assert.ok(levels[0]>.4);
 assert.equal(levels[2],0);
 assert.notEqual(wavePath('blue',levels),waveA);
 const peak=levels[0];data.fill(-Infinity);
 bandsFromSpectrum(data,48000,2048,levels,.04);
 assert.ok(levels[0]<peak&&levels[0]>peak*.8);
 for(let i=0;i<200;i++)bandsFromSpectrum(data,48000,2048,levels,.04);
 assert.equal(wavePath('blue',levels),waveA);
});

test('system language resolver supports region tags and English fallback',async()=>{
 const {resolveLanguage}=await import('../src/i18n/config.ts');
 assert.equal(resolveLanguage('system',['ru-RU']),'ru');
 assert.equal(resolveLanguage('system',['tr-TR','en-US']),'tr');
 assert.equal(resolveLanguage('system',['de-DE']),'en');
 assert.equal(resolveLanguage('en',['ru']),'en');
});

test('new spectrum geometry responds to a known FFT signal and silence',async()=>{
 const {readSpectrum,ribbonPath,barPath,radialPath}=await import('../src/components/visualizer/spectrumGeometry.ts');
 const data=new Float32Array(1024).fill(-Infinity),levels=new Float32Array(32);
 const idle=[ribbonPath(levels,0,0,4),barPath(levels),radialPath(levels,0,0,0)];
 data[19]=-20; // 445 Hz, not an animated placeholder.
 for(let i=0;i<10;i++)readSpectrum(data,48000,2048,levels,1/45);
 assert.ok(Math.max(...levels)>.5);assert.equal(levels[0],0);
 const active=[ribbonPath(levels,.3,1,4),barPath(levels),radialPath(levels,.3,1,0)];
 active.forEach((path,i)=>{assert.notEqual(path,idle[i]);assert.ok(!/NaN|Infinity/.test(path));});
 const peak=Math.max(...levels);data.fill(-Infinity);readSpectrum(data,48000,2048,levels,1/45);
 assert.ok(Math.max(...levels)<peak&&Math.max(...levels)>peak*.7);
});
