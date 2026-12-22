import {t} from '../../i18n';
import {player,usePlayer} from '../../store/PlayerStore';
import {visualizerLabels,visualizerStyles,isRadial} from './spectrumGeometry';
export function VisualizerPicker({compact=false}:{compact?:boolean}){
 const style=usePlayer(s=>s.prefs.visualizer);
 return <div className={`visualizer-picker${compact?' compact':''}`} role="group" aria-label={t('Spectrum style')}>
  {visualizerStyles.map((value,index)=><button key={value} type="button" aria-pressed={style===value} aria-label={t(visualizerLabels[value])} title={t(visualizerLabels[value])} onClick={()=>player.preferences({visualizer:value})}>
   <svg viewBox="0 0 32 16" aria-hidden="true">{isRadial(value)?<circle cx="16" cy="8" r="6" strokeDasharray={value==='beaded'?'1 2':value==='radar'?'2 1':undefined}/>:['bars','dots','needles'].includes(value)?<path strokeDasharray={value==='dots'?'1 3':undefined} d="M3 6V14M7 3V14M11 5V14M15 1V14M19 4V14M23 2V14M27 6V14"/>:<path d={`M1 9Q7 ${index%2?16:0} 12 9T22 6T31 8M1 7Q8 0 16 8T31 7`}/>}</svg>
   <span>{t(visualizerLabels[value])}</span>
  </button>)}
 </div>;
}
