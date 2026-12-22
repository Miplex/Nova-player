package app.nova.player;

import android.media.audiofx.Equalizer;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.exoplayer.ExoPlayer;

@UnstableApi
final class NativeEqualizer {
    private static Equalizer eq;
    private static int currentSession;
    private static final float[] centers={60,150,400,1000,2400,6000,12000};
    private static float[] gains = new float[7];
    private static float bass, treble;
    private static boolean enabled = true;
    private NativeEqualizer() {}
    static void bind(ExoPlayer player) {
        player.addListener(new Player.Listener() {
            @Override public void onAudioSessionIdChanged(int id) { connect(id); }
        });
        connect(player.getAudioSessionId());
    }
    private static void connect(int id) {
        if (currentSession==id && eq!=null) return;
        release(); currentSession=id;
        if (id<=0) return;
        try {eq=new Equalizer(0,id);apply();}
        catch(RuntimeException unsupported) {release();}
    }
    static boolean set(float[] values,float low,float high,boolean active) {
        gains=values;bass=low;treble=high;enabled=active;
        return apply();
    }
    private static boolean apply() {
        if(eq==null)return false;
        try {
            short[] range=eq.getBandLevelRange();
            for(short band=0;band<eq.getNumberOfBands();band++){
                float frequency=eq.getCenterFreq(band)/1000f;
                int upper=1;
                while(upper<centers.length-1 && frequency>centers[upper])upper++;
                double ratio=Math.max(0,Math.min(1,Math.log(frequency/centers[upper-1])/Math.log(centers[upper]/centers[upper-1])));
                float gain=(float)(gains[upper-1]+(gains[upper]-gains[upper-1])*ratio);
                if(frequency<=150)gain+=bass;
                if(frequency>=5000)gain+=treble;
                short level=(short)Math.max(range[0],Math.min(range[1],Math.round(100*gain)));
                eq.setBandLevel(band,level);
            }
            eq.setEnabled(enabled);
            return true;
        }catch(RuntimeException e){release();return false;}
    }
    static void release(){if(eq!=null){eq.release();eq=null;}currentSession=0;}
}
