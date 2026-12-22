export const frequencies = [60,150,400,1000,2400,6000,12000];
export const presets:Record<string,number[]> = {
 Normal:[0,0,0,0,0,0,0],Bass:[8,6,3,0,0,0,0],Rock:[5,3,-2,1,4,5,3],Pop:[-1,2,4,3,0,-2,-1],
 Jazz:[3,2,0,2,1,3,4],Classical:[4,2,-1,0,1,3,4],Electronic:[6,5,0,-2,2,5,6],Vocal:[-4,-2,2,5,4,0,-1]
};
export interface EqualizerState {bands:number[]; eqEnabled:boolean; bass:number; treble:number;volume?:number}
export function buildGraph(context:AudioContext,source:AudioNode) {
 const gain=context.createGain(); const low=context.createBiquadFilter(), high=context.createBiquadFilter();
 low.type='lowshelf';low.frequency.value=110; high.type='highshelf';high.frequency.value=5600;
 const filters=frequencies.map(f=>{const filter=context.createBiquadFilter();filter.type='peaking';filter.frequency.value=f;filter.Q.value=.9;return filter;});
 const analyzer=context.createAnalyser();analyzer.fftSize=2048;analyzer.smoothingTimeConstant=.2;
 // Avoid compressor look-ahead and unintended dynamics processing at flat settings.
 const volume=context.createGain();
 const chain:AudioNode[]=[source,gain,low,...filters,high,volume,analyzer,context.destination];
 chain.slice(0,-1).forEach((node,index)=>node.connect(chain[index+1]));
 function update(p:EqualizerState){
   const now=context.currentTime, enabled=p.eqEnabled;
   volume.gain.setTargetAtTime(p.volume??1,now,.015);
   const headroom=enabled?Math.max(0,...p.bands)+Math.max(0,p.bass)+Math.max(0,p.treble):0;
   gain.gain.setTargetAtTime(10**(-headroom/20),now,.035);
   filters.forEach((f,i)=>f.gain.setTargetAtTime(enabled?(p.bands[i]??0):0,now,.035));
   low.gain.setTargetAtTime(enabled?p.bass:0,now,.035);high.gain.setTargetAtTime(enabled?p.treble:0,now,.035);
 }
 return {analyzer,update};
}
