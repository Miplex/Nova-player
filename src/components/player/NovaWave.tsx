import {AudioSpectrum} from '../visualizer/AudioSpectrum';
import {VisualizerPicker} from '../visualizer/VisualizerPicker';
export function NovaWave(){
 return <div className="spectrum-panel"><AudioSpectrum/><VisualizerPicker compact/></div>;
}
