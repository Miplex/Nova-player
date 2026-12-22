import {copyFileSync,mkdirSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const dir='android/app/src/androidTest/assets';mkdirSync(dir,{recursive:true});
// Only short format fixtures belong in the instrumentation APK.
for(const name of readdirSync('output/audio-fixtures')){
 if(/^fixture-[a-z]+\.[a-z0-9]+$/.test(name))copyFileSync(`output/audio-fixtures/${name}`,`${dir}/${name}`);
}
const executable=process.platform==='win32'?'gradlew.bat':'./gradlew';
const result=spawnSync(executable,[':app:connectedDebugAndroidTest','--console=plain'],{cwd:'android',stdio:'inherit',shell:process.platform==='win32'});
process.exit(result.status??1);
