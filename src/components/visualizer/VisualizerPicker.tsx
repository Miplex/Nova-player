import {t} from '../../i18n';
import {player,usePlayer} from '../../store/PlayerStore';
import {visualizerLabels,visualizerStyles} from './spectrumGeometry';
const shortLabels={nova:'Waves',ribbons:'Aurora',bars:'Bars',orbit:'Ring'};
export function VisualizerPicker({compact=false}:{compact?:boolean}){
 const style=usePlayer(s=>s.prefs.visualizer);
 return <div className="visualizer-picker" role="group" aria-label={t('Spectrum style')}>
  {visualizerStyles.map((value,index)=><button key={value} type="button" aria-pressed={style===value} aria-label={t(visualizerLabels[value])} title={t(visualizerLabels[value])} onClick={()=>player.preferences({visualizer:value})}>
   <svg viewBox="0 0 32 16" aria-hidden="true">{index===0?<path d="M1 9Q7 0 12 9T22 6T31 8"/>:index===1?<><path d="M1 7Q8 0 16 8T31 7M1 11Q8 4 16 12T31 11M1 3Q8 8 16 4T31 3"/></>:index===2?<path d="M3 6V10M7 3V13M11 5V11M15 1V15M19 4V12M23 2V14M27 6V10"/>:<circle cx="16" cy="8" r="6"/>}</svg>
   <span>{t(compact?shortLabels[value]:visualizerLabels[value])}</span>
  </button>)}
 </div>;
}
