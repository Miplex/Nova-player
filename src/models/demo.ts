import type { MusicTrack } from './music';
const entries=[
 ['Walking on Light','NOVA Sessions','Prism','Sound Track',33],
 ['Glassgarden','Luma Fields','Glassgarden','Ambient',36],
 ['Odyssey','NOVA Sessions','Odyssey','Sound Track',37],
 ['Blue Hour','North Signal','Blue Hour','Jazz',39],
 ['Golden Sands','Static Coast','Golden Sands','Blues',40],
 ['Starfall','Luma Fields','Starfall','Post Rock',42],
 ['Velvet Voltage','Static Coast','Voltage','Hip-Hop',44],
 ['First Light','North Signal','First Light','Jazz',46],
] as const;
export const demoTracks:MusicTrack[]=entries.map(([title,artist,album,genre,duration],i)=>({
 id:`demo-${i}`,title,artist,album,genre,duration,demo:true,
 artwork:`./art/art-${i}.webp`,source:`./audio/demo-${i}.mp3`,year:2026,trackNumber:i+1,
}));
