package app.nova.player;

import android.content.ComponentName;
import android.content.Context;
import android.net.Uri;
import androidx.media3.common.MediaItem;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.session.MediaController;
import androidx.media3.session.SessionToken;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.google.common.util.concurrent.ListenableFuture;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.io.File;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.Assert.*;

@UnstableApi
@RunWith(AndroidJUnit4.class)
public final class PlaybackInstrumentedTest {
    private final android.app.Instrumentation instrumentation=InstrumentationRegistry.getInstrumentation();
    private final Context app=instrumentation.getTargetContext();
    private final Context test=instrumentation.getContext();
    private interface Query { boolean get(); }
    private MediaController connect() throws Exception {
        AtomicReference<ListenableFuture<MediaController>> holder=new AtomicReference<>();
        instrumentation.runOnMainSync(()->holder.set(new MediaController.Builder(app,new SessionToken(app,new ComponentName(app,PlaybackService.class))).buildAsync()));
        return holder.get().get(8,TimeUnit.SECONDS);
    }
    private boolean waitFor(Query action,int milliseconds) throws Exception {
        for(int elapsed=0;elapsed<milliseconds;elapsed+=100){
            AtomicReference<Boolean> result=new AtomicReference<>(false);
            instrumentation.runOnMainSync(()->result.set(action.get()));
            if(result.get())return true;
            Thread.sleep(100);
        }
        return false;
    }
    private void verifyFormat(String format) throws Exception {
        MediaController p=connect();
        File input=new File(app.getCacheDir(),"qa-fixture."+format);
        File wav=new File(app.getCacheDir(),"qa-aiff-converted.wav");
        try {
            try(InputStream in=test.getAssets().open("fixture-"+format+"."+format)){Files.copy(in,input.toPath(),StandardCopyOption.REPLACE_EXISTING);}
            File playable="aiff".equals(format)&&AiffPcm.convertIfAiff(input,wav)?wav:input;
            instrumentation.runOnMainSync(()->{p.setMediaItem(MediaItem.fromUri(Uri.fromFile(playable)));p.prepare();p.play();});
            assertTrue("No decoded position for "+format,waitFor(()->p.getCurrentPosition()>300&&p.isPlaying()&&p.getPlayerError()==null,6000));
            AtomicReference<Long> duration=new AtomicReference<>(0L);
            instrumentation.runOnMainSync(()->duration.set(p.getDuration()));
            assertTrue("Invalid file duration for "+format+": "+duration.get(),duration.get()>2500);
        }finally{
            instrumentation.runOnMainSync(()->{p.pause();p.clearMediaItems();p.release();});
            input.delete();wav.delete();
        }
    }
    @Test public void spectrumFollowsRealMedia3AndSeek() throws Exception {
        MediaController player=connect();
        try{
            instrumentation.runOnMainSync(()->{player.setMediaItem(MediaItem.fromUri("asset:///public/audio/demo-0.mp3"));player.prepare();player.play();});
            assertTrue("No real PCM spectrum",waitFor(()->{
                com.getcapacitor.JSObject frame=NativeSpectrum.INSTANCE.snapshot(player.getCurrentPosition()/1000d,player.isPlaying(),player.getVolume());
                return frame.optDouble("rms",0)>.001;
            },8000));
            instrumentation.runOnMainSync(()->player.seekTo(5000));
            assertTrue("Spectrum lost after seek",waitFor(()->{
                com.getcapacitor.JSObject frame=NativeSpectrum.INSTANCE.snapshot(player.getCurrentPosition()/1000d,player.isPlaying(),1);
                return frame.optDouble("rms",0)>.001;
            },5000));
            assertEquals(0,NativeSpectrum.INSTANCE.snapshot(5,true,0).optDouble("rms"),0);
            assertEquals(0,NativeSpectrum.INSTANCE.snapshot(5,false,1).optDouble("rms"),0);
        }finally{instrumentation.runOnMainSync(()->{player.pause();player.clearMediaItems();player.release();});}
    }
    @Test public void mp3() throws Exception { verifyFormat("mp3"); }
    @Test public void wav() throws Exception { verifyFormat("wav"); }
    @Test public void ogg() throws Exception { verifyFormat("ogg"); }
    @Test public void flac() throws Exception { verifyFormat("flac"); }
    @Test public void m4a() throws Exception { verifyFormat("m4a"); }
    @Test public void aac() throws Exception { verifyFormat("aac"); }
    @Test public void opus() throws Exception { verifyFormat("opus"); }
    @Test public void aiff() throws Exception { verifyFormat("aiff"); }
    @Test public void sessionSurvivesControllerDisconnectAndSupportsQueue() throws Exception {
        MediaController first=connect();boolean released=false;
        try {
            MediaItem one=new MediaItem.Builder().setMediaId("qa-one").setUri("asset:///public/audio/demo-0.mp3").build();
            MediaItem two=new MediaItem.Builder().setMediaId("qa-two").setUri("asset:///public/audio/demo-1.mp3").build();
            instrumentation.runOnMainSync(()->{first.setMediaItems(List.of(one,two));first.prepare();first.play();});
            assertTrue(waitFor(()->first.isPlaying()&&first.getCurrentPosition()>300,8000));
            instrumentation.runOnMainSync(first::release);released=true;
            Thread.sleep(700);
            MediaController again=connect();
            try{
                assertTrue("Playback stopped after the original controller detached",waitFor(()->again.isPlaying()&&again.getCurrentPosition()>550,4000));
                instrumentation.runOnMainSync(()->{again.seekToNextMediaItem();again.setRepeatMode(Player.REPEAT_MODE_ALL);});
                assertTrue(waitFor(()->again.getCurrentMediaItem()!=null&&again.getCurrentMediaItem().mediaId.equals("qa-two")&&again.getRepeatMode()==Player.REPEAT_MODE_ALL,4000));
            }finally{instrumentation.runOnMainSync(()->{again.pause();again.clearMediaItems();again.setRepeatMode(Player.REPEAT_MODE_OFF);again.release();});}
        }finally{if(!released)instrumentation.runOnMainSync(()->{first.pause();first.clearMediaItems();first.release();});}
    }
}
