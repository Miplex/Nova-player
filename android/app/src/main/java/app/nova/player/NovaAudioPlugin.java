package app.nova.player;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.session.MediaController;
import androidx.media3.session.SessionToken;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.common.util.concurrent.ListenableFuture;
import org.json.JSONObject;
import java.io.File;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

@UnstableApi
@CapacitorPlugin(name="NovaAudio")
public final class NovaAudioPlugin extends Plugin {
    private ListenableFuture<MediaController> controller;
    private final ExecutorService imports=Executors.newSingleThreadExecutor();
    private interface Work { void run(MediaController p) throws Exception; }
    private void withPlayer(PluginCall call, Work run) {
        ContextCompat.getMainExecutor(getContext()).execute(()->{
            if(controller==null || controller.isCancelled()){
                SessionToken token=new SessionToken(getContext(),new ComponentName(getContext(),PlaybackService.class));
                controller=new MediaController.Builder(getContext(),token).buildAsync();
            }
            ListenableFuture<MediaController> active=controller;
            active.addListener(()->{
                try{run.run(active.get());}
                catch(Exception e){call.reject("Audio engine: "+e.getMessage());}
            },ContextCompat.getMainExecutor(getContext()));
        });
    }
    @Override protected void handleOnDestroy(){
        if(controller!=null)MediaController.releaseFuture(controller);
        imports.shutdown();super.handleOnDestroy();
    }
    @PluginMethod public void scan(PluginCall call){
        Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.setType("*/*");i.addCategory(Intent.CATEGORY_OPENABLE);
        i.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"audio/*","application/ogg","application/x-xm","application/x-fasttracker","application/octet-stream"});
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        startActivityForResult(call,i,"picked");
    }
    @ActivityCallback private void picked(PluginCall call,ActivityResult result){
        if(call==null)return;
        Intent intent=result.getData();
        if(result.getResultCode()!=Activity.RESULT_OK||intent==null){JSObject empty=new JSObject();empty.put("tracks",new JSArray());call.resolve(empty);return;}
        List<Uri> entries=new ArrayList<>();
        if(intent.getClipData()!=null)for(int i=0;i<Math.min(200,intent.getClipData().getItemCount());i++)entries.add(intent.getClipData().getItemAt(i).getUri());
        else if(intent.getData()!=null)entries.add(intent.getData());
        imports.execute(()->{
            JSArray tracks=new JSArray();int failures=0;String lastFailure="";
            for(Uri item:entries)try{
                JSObject track=LocalMusicImport.copy(getContext(),item);tracks.put(track);
                JSObject event=new JSObject();event.put("track",track);event.put("current",tracks.length()+failures);event.put("total",entries.size());
                notifyListeners("importTrack",event);
            }catch(Exception e){failures++;lastFailure=e.getMessage();}
            if(tracks.length()==0&&failures>0){call.reject("Could not import audio: "+lastFailure);return;}
            JSObject out=new JSObject();out.put("tracks",tracks);out.put("skipped",failures);call.resolve(out);
        });
    }
    @PluginMethod public void writeXm(PluginCall call){
        String id=call.getString("id","");String data=call.getString("data","");
        if(!id.matches("[a-f0-9-]{36}")||data.length()>262144){call.reject("Invalid XM import chunk.");return;}
        imports.execute(()->{
            try(java.io.FileOutputStream out=new java.io.FileOutputStream(new File(LocalMusicImport.files(getContext()),id+".audio"),call.getBoolean("append",false))){
                out.write(android.util.Base64.decode(data,android.util.Base64.DEFAULT));call.resolve();
            }catch(Exception error){call.reject("XM conversion failed.");}
        });
    }
    @PluginMethod public void remove(PluginCall call){
        String id=call.getString("id","");
        if(!id.matches("[a-f0-9-]{36}")){call.reject("Invalid track identifier.");return;}
        for(String ext:new String[]{".audio",".wav",".jpg"})new File(LocalMusicImport.files(getContext()),id+ext).delete();
        call.resolve();
    }
    @PluginMethod public void select(PluginCall call){withPlayer(call,p->{
        JSArray tracks=call.getArray("tracks");if(tracks==null||tracks.length()==0||tracks.length()>10000)throw new IllegalArgumentException("Invalid queue size.");
        int selected=Math.max(0,Math.min(tracks.length()-1,call.getInt("index",0)));
        long position=Math.max(0,Math.round(call.getDouble("position",0d)*1000));
        boolean play=call.getBoolean("play",false);
        // If the playlist didn't change, seek on the existing Media3 timeline instead
        // of reopening files, rebuilding metadata and preparing the whole queue.
        boolean unchanged=p.getPlayerError()==null && tracks.length()==p.getMediaItemCount();
        for(int i=0;unchanged&&i<tracks.length();i++)
            unchanged=p.getMediaItemAt(i).mediaId.equals(tracks.getJSONObject(i).getString("id"));
        if(unchanged){
            p.seekTo(selected,position);
            if(p.getPlaybackState()==Player.STATE_IDLE)p.prepare();
            p.setPlayWhenReady(play);call.resolve();return;
        }
        List<MediaItem> items=new ArrayList<>();
        for(int i=0;i<tracks.length();i++){
            JSONObject t=tracks.getJSONObject(i);String id=t.getString("id");Uri uri;
            if(id.matches("demo-[0-7]"))uri=Uri.parse("asset:///public/audio/"+id+".mp3");
            else if(id.startsWith("radio:")){
                uri=Uri.parse(t.optString("source"));
                if(!"https".equals(uri.getScheme())||uri.getHost()==null||uri.getUserInfo()!=null)throw new IllegalArgumentException("Invalid HTTPS radio stream.");
            }else{
                String file=t.optString("nativeFile");
                if(!id.matches("[a-f0-9-]{36}")||!(file.equals(id+".audio")||file.equals(id+".wav")))throw new IllegalArgumentException("Invalid local track.");
                File source=new File(LocalMusicImport.files(getContext()),file);
                if(!source.isFile())throw new IllegalArgumentException("A local track is missing. Remove it from the library and import it again.");
                uri=Uri.fromFile(source);
            }
            MediaMetadata.Builder tag=new MediaMetadata.Builder().setTitle(t.optString("title")).setArtist(t.optString("artist")).setAlbumTitle(t.optString("album"));
            File art=new File(LocalMusicImport.files(getContext()),id+".jpg");
            if(id.matches("[a-f0-9-]{36}")&&art.isFile())tag.setArtworkUri(Uri.fromFile(art));
            items.add(new MediaItem.Builder().setMediaId(id).setUri(uri).setMediaMetadata(tag.build()).build());
        }
        p.setMediaItems(items,selected,position);
        p.prepare();p.setPlayWhenReady(play);call.resolve();
    });}
    @PluginMethod public void spectrum(PluginCall call){withPlayer(call,p->{call.resolve(NativeSpectrum.INSTANCE.snapshot(p.getCurrentPosition()/1000d,p.isPlaying(),p.getVolume()));});}
    @PluginMethod public void state(PluginCall call){withPlayer(call,p->{
        JSObject o=new JSObject(); MediaItem item=p.getCurrentMediaItem();
        if(item!=null)o.put("id",item.mediaId);
        o.put("playing",p.isPlaying());o.put("loading",p.getPlaybackState()==Player.STATE_BUFFERING);o.put("position",p.getCurrentPosition()/1000d);
        o.put("duration",p.getDuration()==C.TIME_UNSET?0:p.getDuration()/1000d);
        o.put("ended",p.getPlaybackState()==Player.STATE_ENDED);
        PlaybackException error=p.getPlayerError();
        if(error!=null)o.put("error","Android playback failed ("+error.getErrorCodeName()+").");
        call.resolve(o);
    });}
    @PluginMethod public void action(PluginCall call){withPlayer(call,p->{
        switch(call.getString("type","")){
            case "toggle":
                if(p.getPlayWhenReady()&&p.getPlaybackState()!=Player.STATE_ENDED)p.pause();
                else { if(p.getPlaybackState()==Player.STATE_ENDED)p.seekToDefaultPosition(); p.play(); }
                break;
            case "next": if(p.hasNextMediaItem())p.seekToNextMediaItem();break;
            case "previous": if(p.hasPreviousMediaItem())p.seekToPreviousMediaItem();break;
            case "clear": p.stop();p.clearMediaItems();break;
            case "seek": p.seekTo(Math.max(0,Math.round(call.getDouble("value",0d)*1000)));break;
            default: throw new IllegalArgumentException("Unknown playback control.");
        }call.resolve();
    });}
    @PluginMethod public void configure(PluginCall call){withPlayer(call,p->{
        p.setVolume(Math.max(0,Math.min(1,call.getFloat("volume",.8f))));
        String repeat=call.getString("repeat","off");
        p.setRepeatMode("one".equals(repeat)?Player.REPEAT_MODE_ONE:"all".equals(repeat)?Player.REPEAT_MODE_ALL:Player.REPEAT_MODE_OFF);
        p.setShuffleModeEnabled(call.getBoolean("shuffle",false));
        JSArray in=call.getArray("bands",new JSArray());float[] bands=new float[7];
        for(int i=0;i<7;i++)bands[i]=clamp((float)in.optDouble(i,0));
        boolean eq=NativeEqualizer.set(bands,clamp(call.getFloat("bass",0f)),clamp(call.getFloat("treble",0f)),call.getBoolean("enabled",true));
        JSObject o=new JSObject();o.put("equalizer",eq);call.resolve(o);
    });}
    private static float clamp(float x){return Math.max(-12,Math.min(12,x));}
}
