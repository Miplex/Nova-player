import {chromium} from '@playwright/test';
import {spawn,execFileSync} from 'node:child_process';
import {writeFileSync,mkdirSync} from 'node:fs';
const sink=execFileSync('pactl',['get-default-sink'],{encoding:'utf8'}).trim();
const browser=await chromium.launch({executablePath:'/opt/google/chrome/chrome',headless:true,ignoreDefaultArgs:['--mute-audio'],args:['--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({locale:'en-US'});let recorder;
try{
 await page.addInitScript(()=>{
  const Original=AudioContext;
  window.AudioContext=class extends Original{constructor(options){super(options);window.auditContext=this;}};
 });
 await page.goto('http://127.0.0.1:14726');await page.locator('[data-ready=true]').waitFor();
 const impulse=await page.evaluate(async()=>{
  const render=async(compressed)=>{
   const context=new OfflineAudioContext(1,4096,48000),source=context.createBufferSource();
   const buffer=context.createBuffer(1,4096,48000);buffer.getChannelData(0)[0]=.5;source.buffer=buffer;
   if(compressed){const compressor=context.createDynamicsCompressor();compressor.threshold.value=-3;source.connect(compressor);compressor.connect(context.destination);}else source.connect(context.destination);
   source.start();const output=await context.startRendering();return output.getChannelData(0).findIndex(value=>Math.abs(value)>1e-5);
  };
  return {directFirstSample:await render(false),compressorFirstSample:await render(true),sampleRate:48000};
 });
 const trials=[];
 for(let trial=0;trial<3;trial++){
  let playTime=0,firstSignal=0,baselineSignal=false;
  recorder=spawn('parec',[`--device=${sink}.monitor`,'--format=float32le','--rate=48000','--channels=2','--latency-msec=10']);
  recorder.stdout.on('data',chunk=>{
   let peak=0;for(let i=0;i+4<=chunk.length;i+=4)peak=Math.max(peak,Math.abs(chunk.readFloatLE(i)));
   if(peak>.003){if(!playTime)baselineSignal=true;else if(!firstSignal)firstSignal=performance.now();}
  });
  await page.waitForTimeout(700);
  playTime=performance.now();await page.getByRole('button',{name:'Play',exact:true}).click();
  for(let i=0;i<100&&!firstSignal;i++)await page.waitForTimeout(20);
  const context=await page.evaluate(()=>({baseLatency:window.auditContext.baseLatency,outputLatency:window.auditContext.outputLatency,sampleRate:window.auditContext.sampleRate}));
  trials.push({trial,baselineSignal,monitorDetectionMs:firstSignal?firstSignal-playTime:null,...context});
  await page.getByRole('button',{name:'Pause',exact:true}).click();recorder.kill();recorder=undefined;
  await page.getByRole('slider',{name:'Seek',exact:true}).fill('0');await page.waitForTimeout(200);
 }
 const result={platform:execFileSync('uname',['-sr'],{encoding:'utf8'}).trim(),sink,impulse,trials,notes:'Monitor delivery includes Playwright click overhead and Pulse capture buffering. Not acoustic latency. Unrelated pre-existing monitor signal invalidates a trial.'};
 mkdirSync('output/audit-metrics',{recursive:true});writeFileSync('output/audit-metrics/linux-output.json',JSON.stringify(result,null,2));console.log(result);
}finally{recorder?.kill();await browser.close();}
