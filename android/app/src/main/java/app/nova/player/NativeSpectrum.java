package app.nova.player;

import android.os.SystemClock;
import androidx.media3.common.C;
import androidx.media3.common.audio.BaseAudioProcessor;
import androidx.media3.common.audio.AudioProcessor;
import androidx.media3.common.util.UnstableApi;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.ArrayDeque;

/** Read-only PCM analysis. No microphone, output effects or audio timing changes. */
@UnstableApi
final class NativeSpectrum extends BaseAudioProcessor {
    static final NativeSpectrum INSTANCE=new NativeSpectrum();
    private static final int N=2048;
    private final double[] samples=new double[N],real=new double[N],imag=new double[N];
    private static final ArrayDeque<Frame> history=new ArrayDeque<>();
    private static volatile long activeUntil;
    private int channels=2,rate=48000,encoding=C.ENCODING_PCM_16BIT,filled;
    private long frames,localEpoch;
    private static volatile long timelineEpoch;
    private static volatile double timelineOrigin;
    static void positionChanged(double position){
        timelineOrigin=position;timelineEpoch++;
        synchronized(history){history.clear();}
    }
    private record Frame(double position,double rms,double[] bands){}
    @Override protected AudioFormat onConfigure(AudioFormat format) throws UnhandledAudioFormatException {
        if(format.encoding!=C.ENCODING_PCM_16BIT&&format.encoding!=C.ENCODING_PCM_FLOAT)throw new UnhandledAudioFormatException(format);
        channels=format.channelCount;rate=format.sampleRate;encoding=format.encoding;return format;
    }
    @Override protected void onFlush(AudioProcessor.StreamMetadata metadata){
        frames=0;filled=0;localEpoch=timelineEpoch;
        synchronized(history){history.clear();}
    }
    @Override public void queueInput(ByteBuffer input){
        if(!input.hasRemaining())return;
        if(localEpoch!=timelineEpoch){frames=0;filled=0;localEpoch=timelineEpoch;}
        ByteBuffer data=input.asReadOnlyBuffer().order(ByteOrder.LITTLE_ENDIAN);
        int bytes=encoding==C.ENCODING_PCM_FLOAT?4:2,frameBytes=bytes*channels;
        boolean active=SystemClock.elapsedRealtime()<activeUntil;
        while(data.remaining()>=frameBytes){
            double sample=0;
            for(int c=0;c<channels;c++)sample+=encoding==C.ENCODING_PCM_FLOAT?data.getFloat():data.getShort()/32768.0;
            frames++;
            if(active){samples[filled++]=sample/channels;if(filled==N){analyze();filled=0;}}
            else filled=0;
        }
        ByteBuffer output=replaceOutputBuffer(input.remaining());output.put(input);output.flip();
    }
    private void analyze(){
        double power=0;
        for(int i=0;i<N;i++){power+=samples[i]*samples[i];real[i]=samples[i]*(.5-.5*Math.cos(2*Math.PI*i/(N-1)));imag[i]=0;}
        // In-place radix-2 FFT, independent of the UI thread.
        for(int i=1,j=0;i<N;i++){int bit=N>>1;for(;(j&bit)!=0;bit>>=1)j^=bit;j^=bit;if(i<j){double t=real[i];real[i]=real[j];real[j]=t;}}
        for(int size=2;size<=N;size<<=1){
            double angle=-2*Math.PI/size,wr=Math.cos(angle),wi=Math.sin(angle);
            for(int start=0;start<N;start+=size){double ar=1,ai=0;
                for(int j=0;j<size/2;j++){
                    int a=start+j,b=a+size/2;double br=real[b]*ar-imag[b]*ai,bi=real[b]*ai+imag[b]*ar;
                    real[b]=real[a]-br;imag[b]=imag[a]-bi;real[a]+=br;imag[a]+=bi;
                    double next=ar*wr-ai*wi;ai=ar*wi+ai*wr;ar=next;
                }
            }
        }
        double[] bands=new double[32];double upper=Math.min(16000,rate*.48);
        for(int i=0;i<32;i++){
            int from=Math.max(1,(int)(35*Math.pow(upper/35,i/32.0)*N/rate));
            int to=Math.min(N/2,Math.max(from+1,(int)Math.ceil(35*Math.pow(upper/35,(i+1)/32.0)*N/rate)));
            double sum=0,peak=-100;
            for(int k=from;k<to;k++){double p=(real[k]*real[k]+imag[k]*imag[k])/(N*N*.25);sum+=p;peak=Math.max(peak,10*Math.log10(Math.max(1e-10,p)));}
            bands[i]=.55*10*Math.log10(Math.max(1e-10,sum/Math.max(1,to-from)))+.45*peak;
        }
        if(localEpoch!=timelineEpoch)return;
        Frame frame=new Frame(timelineOrigin+(frames-N/2.0)/rate,Math.sqrt(power/N),bands);
        synchronized(history){history.addLast(frame);while(history.size()>128)history.removeFirst();}
    }
    JSObject snapshot(double position,boolean playing,float volume){
        activeUntil=SystemClock.elapsedRealtime()+600;
        Frame chosen=null;
        synchronized(history){for(Frame frame:history){if(chosen==null||Math.abs(frame.position-position)<Math.abs(chosen.position-position))chosen=frame;}}
        JSObject result=new JSObject();JSArray bands=new JSArray();
        double gain=20*Math.log10(Math.max(1e-5,volume));
        boolean valid=playing&&chosen!=null&&Math.abs(chosen.position-position)<1.0&&volume>0;
        for(int i=0;i<32;i++)bands.put((Object)Double.valueOf(valid?chosen.bands[i]+gain:-100));
        result.put("analysisPosition",chosen==null?-1:chosen.position);result.put("bands",bands);result.put("rms",valid?chosen.rms*volume:0);result.put("playing",playing);return result;
    }
}
