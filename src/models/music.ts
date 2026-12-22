export interface MusicTrack {
  id: string; title: string; artist: string; album: string; genre: string;
  duration: number; year?: number; trackNumber?: number; artwork?: string;
  xmCache?:string; moduleUri?:string; source?: string; nativeFile?: string; mime?: string; size?: number; demo?: boolean;
}
export interface Playlist { id: string; name: string; tracks: string[] }
export type Repeat = 'off' | 'all' | 'one';
export type Theme = 'dark' | 'light' | 'system';
export interface Preferences {
  visualizer: import('../components/visualizer/spectrumGeometry').VisualizerStyle;
  language: import('../i18n/config').LanguagePreference; theme: Theme; reducedMotion: boolean; volume: number; repeat: Repeat; shuffle: boolean;
  bands: number[]; eqEnabled: boolean; bass: number; treble: number; profileName: string; email: string;
}
export const defaults: Preferences = {visualizer:'nova',language:'system',theme:'dark',reducedMotion:false,volume:.8,repeat:'off',shuffle:false,bands:[0,0,0,0,0,0,0],eqEnabled:true,bass:0,treble:0,profileName:'Listener',email:'Local library'};
export interface Session { queue: string[]; trackId?: string; position: number; favorites: string[]; history: string[]; playlists: Playlist[] }
export const emptySession: Session = {queue:[],position:0,favorites:[],history:[],playlists:[]};
