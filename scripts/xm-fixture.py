from pathlib import Path
import struct, math
header=bytearray(b'Extended Module: '+b'NOVA XM Test'.ljust(20,b'\0')+b'\x1a'+b'NOVA fixture'.ljust(20,b'\0')+struct.pack('<HI8H',0x104,276,1,0,1,1,1,1,6,125)+bytes(256))
pattern=bytearray()
for row in range(64):pattern.extend(bytes([73,1,0x40,0,0]) if row%16==0 else bytes(5))
instrument=bytearray(263)
struct.pack_into('<I',instrument,0,263);instrument[4:26]=b'Sine'.ljust(22,b'\0');struct.pack_into('<H',instrument,27,1);struct.pack_into('<I',instrument,29,40)
sample=struct.pack('<IIIBbBBbB',256,0,256,64,0,1,128,0,0)+b'Sine'.ljust(22,b'\0')
wave=bytearray();previous=0
for i in range(256):
 value=round(math.sin(i*math.pi*2/256)*100);wave.append((value-previous)&255);previous=value
out=Path('output/audio-fixtures/fixture-xm.xm');out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(header+struct.pack('<IBHH',9,0,64,len(pattern))+pattern+instrument+sample+wave)
