import {spawnSync} from 'node:child_process';
const windows = process.platform === 'win32';
const command = windows ? 'gradlew.bat' : './gradlew';
const run = spawnSync(command, ['assembleDebug'], {cwd:'android',stdio:'inherit',shell:windows});
process.exit(run.status ?? 1);
