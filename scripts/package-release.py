"""Build isolated delivery archives from the final verified Web and Android outputs."""
from pathlib import Path
import hashlib, shutil, zipfile
root=Path(__file__).resolve().parents[1]
out=root/'output'/'release-1.0.1';out.mkdir(parents=True,exist_ok=True)
def archive(file,entries):
    with zipfile.ZipFile(file,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for source,target in sorted(entries,key=lambda x:x[1]):z.write(source,target)
    with zipfile.ZipFile(file) as z:
        if z.testzip() is not None:raise RuntimeError('Corrupt ZIP')
web=root/'dist'
webfile=out/'NOVA-PLAYER-1.0.1-Web-PWA.zip'
sourcefile=out/'NOVA-PLAYER-1.0.1-Source.zip'
apk=out/'NOVA-PLAYER-1.0.1-Android-debug.apk'
assert (web/'index.html').is_file() and (web/'sw.js').is_file()
archive(webfile,[(p,p.relative_to(web).as_posix()) for p in web.rglob('*') if p.is_file()]+[(root/'README.md','README.md')])
exclude_names={'node_modules','output','ui','dist','.git','.gradle','build','.idea','.kotlin','__pycache__'}
exclude_prefixes=('android/app/src/main/assets/public/','android/app/src/androidTest/assets/','android/capacitor-cordova-android-plugins/')
allow={'src','android','docs','tests','public','scripts'}
top={'package-lock.json','package.json','tsconfig.json','index.html','README.md','.gitignore','vite.config.ts','capacitor.config.ts','playwright.config.ts'}
entries=[]
for p in root.rglob('*'):
    if not p.is_file():continue
    r=p.relative_to(root)
    if r.parts[0] not in allow|top or any(x in exclude_names for x in r.parts):continue
    if r.name in ('local.properties','google-services.json') or p.suffix in ('.apk','.jks','.keystore'):continue
    if any(r.as_posix().startswith(pre) for pre in exclude_prefixes):continue
    entries.append((p,r.as_posix()))
archive(sourcefile,entries)
shutil.copyfile(root/'android/app/build/outputs/apk/debug/app-debug.apk',apk)
shutil.copyfile(root/'docs/TESTING.md',out/'TESTING.md')
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
with (out/'SHA256SUMS.txt').open('w') as f:
    for p in [webfile,sourcefile,apk,out/'TESTING.md']:
        f.write(f'{sha(p)}  {p.name}\n')
        print(f'{p.name} {p.stat().st_size} {sha(p)}')
