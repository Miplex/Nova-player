"""Generate original cover art and short instrumental tracks; no third-party assets."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
from array import array
import colorsys, math, random, subprocess, tempfile, wave
root=Path(__file__).resolve().parents[1]
art=root/'public/art'; audio=root/'public/audio'
art.mkdir(parents=True,exist_ok=True);audio.mkdir(parents=True,exist_ok=True)
names=[('Walking on Light','NOVA Sessions','Prism',33),('Glassgarden','Luma Fields','Glassgarden',36),('Odyssey','NOVA Sessions','Odyssey',37),('Blue Hour','North Signal','Blue Hour',39),('Golden Sands','Static Coast','Golden Sands',40),('Starfall','Luma Fields','Starfall',42),('Velvet Voltage','Static Coast','Voltage',44),('First Light','North Signal','First Light',46)]
S=480
def generate_art(idx):
    palettes=[((.69,.69,.2),(.87,.86,1)),((.76,.25,.91),(.94,.65,.99)),((.61,.1,.22),(.58,.10,.86)),((.56,.68,.1),(.50,.68,.94)),((.89,.62,.36),(.065,.81,.99)),((.68,.44,.13),(.85,.4,.94)),((.68,.93,.20),(.02,.76,1)),((.72,.79,.11),(.48,.8,.93))]
    a,b=palettes[idx]; img=Image.new('RGB',(S,S)); px=img.load()
    for y in range(S):
        for x in range(S):
            xx=(x-S*.53)/S; yy=(y-S*.43)/S
            l=max(0,1-math.sqrt(xx*xx+1.35*yy*yy)*1.6)*.74+.05
            hue=a[0]*(1-l)+b[0]*l
            sat=a[1]*(1-l)+b[1]*l
            v=a[2]*(1-l)+b[2]*l
            px[x,y]=tuple(round(255*c) for c in colorsys.hsv_to_rgb(hue,sat,v))
    rand=random.Random(402+idx); d=ImageDraw.Draw(img,'RGBA')
    for _ in range(170):
        x,y=rand.randrange(S),rand.randrange(S); r=rand.choice([.5,1,1,1.5,2])
        d.ellipse((x-r,y-r,x+r,y+r),fill=(251,230,255,rand.randint(17,115)))
    if idx in [0,6,7]:
        glow=Image.new('RGBA',img.size);g=ImageDraw.Draw(glow)
        rgb=(253,52,229) if idx in [0,6] else (73,235,255)
        for i in range(6):
            r=58+24*i; g.ellipse((240-r,240-r,240+r,240+r),outline=rgb+(210-i*15,),width=8)
        img=Image.alpha_composite(img.convert('RGBA'),glow.filter(ImageFilter.GaussianBlur(13)))
        img=Image.alpha_composite(img,glow); d=ImageDraw.Draw(img,'RGBA')
        d.line((240,20,238,460),fill=(254,169,255,135),width=3)
    elif idx==1:
        for i in range(205):
            y=78+i*1.6; x=295-122*math.sin((y-70)/170)
            x+=rand.gauss(0,13+max(0,y-160)/7);y+=rand.gauss(0,18)
            r=rand.randrange(5,29)
            q=i/205
            c=(round(255-165*q),round(212-100*q),round(221+25*q))
            d.ellipse((x-r,y-r*.73,x+r,y+r*.73),fill=c+(110+rand.randrange(100),),outline=(255,231,245,125),width=2)
    elif idx==2:
        for k,c in enumerate([(185,194,209,185),(78,89,103,180),(210,216,230,170),(73,83,102,200)]):
            d.polygon([(240,212),(k*175-100,480),((k+1)*175-100,480)],fill=c)
        for r in range(53,0,-1):
            z=int(185+(1-r/53)*69)
            d.ellipse((240-r-9*(1-r/53),213-r-9*(1-r/53),240+r-9*(1-r/53),213+r-9*(1-r/53)),fill=(z,z,min(255,z+6),255))
    else:
        for i in range(7):
            horizon=265+23*i
            coords=[(x,horizon+14*math.sin(x/66+i*.69)+7*math.sin(x/23+i)) for x in range(0,484,4)]
            d.polygon(coords+[(480,480),(0,480)],fill=(max(0,48-i*6),max(0,52-i*5),75+i*4,135))
        r=55 if idx in (3,4) else 76
        d.ellipse((240-r,209-r,240+r,209+r),fill=(255,203,190,195) if idx==4 else (205,224,255,175))
    img.convert('RGB').save(art/f'art-{idx}.webp',quality=88,method=6)
def generate_track(idx,name,artist,album,duration):
    rate=22050; n=rate*duration; sr=1/rate
    roots=[45,48,43,50,46,52,41,47]
    chords=[(0,3,7,10),(-2,2,5,9),(-5,0,3,7),(-3,0,4,7)]
    rootnote=roots[idx]; tempo=74+idx*5; beat=60/tempo
    stereo=array('h'); rand=random.Random(154+idx)
    freq=lambda z: 440*2**((z-69)/12)
    hz=[[freq(rootnote+n+12) for n in ch] for ch in chords]
    bass=[freq(rootnote+ch[0]) for ch in chords]; tw=2*math.pi
    for i in range(n):
        t=i*sr; bar=int(t/(beat*4)); step=int(t/(beat*.5))
        ph=t%(beat*.5); cycle=bar%4
        f=hz[cycle][[0,2,1,3,1,2,3,2][(step+idx)%8]]*2
        attack=min(1,ph*40)*math.exp(-ph*(5.7+idx*.19))
        mel=(math.sin(tw*f*ph)+.20*math.sin(tw*2.003*f*ph))*attack*.084
        pulse=t%beat; boom=.087*min(1,pulse*400)*math.exp(-pulse*12)*math.sin(tw*(53*pulse + 1.2*(1-math.exp(-pulse*28))))
        basswave=.055*math.sin(tw*bass[cycle]*t)
        pad=sum(.017*math.sin(tw*q*t+.35*math.sin(t*(.3+j*.13))) for j,q in enumerate(hz[cycle]))
        hat=(rand.random()*2-1)*math.exp(-ph*65)*.021
        fade=min(1,t/.21,(duration-t)/1.35)
        value=(mel+boom+basswave+pad+hat)*fade
        shift=math.sin(t*.34)*mel*.22 + math.sin(tw*hz[cycle][3]*1.003*t)*.008*fade
        stereo.extend((int(32767*(value+shift)),int(32767*(value-shift))))
    with tempfile.TemporaryDirectory() as tmp:
        wav=Path(tmp)/'tone.wav'
        with wave.open(str(wav),'wb') as w:
            w.setparams((2,2,rate,0,'NONE','not compressed'));w.writeframes(stereo.tobytes())
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),'-c:a','libmp3lame','-b:a','80k','-metadata',f'title={name}','-metadata',f'artist={artist}','-metadata',f'album={album}',str(audio/f'demo-{idx}.mp3')],check=True)
if __name__=='__main__':
    for i,values in enumerate(names):
        generate_art(i);generate_track(i,*values)
