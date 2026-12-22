package app.nova.player;

import android.app.PendingIntent;
import android.content.Intent;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.session.MediaSession;
import androidx.media3.session.MediaSessionService;

@UnstableApi
public final class PlaybackService extends MediaSessionService {
    private MediaSession session;
    @Override public void onCreate() {
        super.onCreate();
        androidx.media3.exoplayer.DefaultRenderersFactory renderers=new androidx.media3.exoplayer.DefaultRenderersFactory(this){
            @Override protected androidx.media3.exoplayer.audio.AudioSink buildAudioSink(android.content.Context context,boolean floatOutput,boolean playbackParams){
                return new androidx.media3.exoplayer.audio.DefaultAudioSink.Builder(context)
                    .setAudioProcessors(new androidx.media3.common.audio.AudioProcessor[]{new NativeSpectrum()}).build();
            }
        };
        ExoPlayer player = new ExoPlayer.Builder(this,renderers).build();
        player.setAudioAttributes(new AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build(), true);
        player.addListener(new Player.Listener(){
            @Override public void onPositionDiscontinuity(Player.PositionInfo oldPosition,Player.PositionInfo newPosition,int reason){NativeSpectrum.positionChanged(newPosition.positionMs/1000d);}
            @Override public void onMediaItemTransition(androidx.media3.common.MediaItem item,int reason){NativeSpectrum.positionChanged(player.getCurrentPosition()/1000d);}
        });
        player.setHandleAudioBecomingNoisy(true);
        player.setWakeMode(C.WAKE_MODE_LOCAL);
        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent activity = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        session = new MediaSession.Builder(this, player).setSessionActivity(activity).setCallback(new MediaSession.Callback() {
            @Override public MediaSession.ConnectionResult onConnect(MediaSession session, MediaSession.ControllerInfo controller) {
                boolean own = getPackageName().equals(controller.getPackageName()) && controller.isPackageNameVerified();
                if (own) return MediaSession.Callback.super.onConnect(session, controller);
                if (!controller.isTrusted() && !session.isMediaNotificationController(controller)) return MediaSession.ConnectionResult.reject();
                // Trusted OS controllers may control playback but cannot inject/replace items.
                Player.Commands restricted = MediaSession.ConnectionResult.DEFAULT_PLAYER_COMMANDS.buildUpon()
                    .remove(Player.COMMAND_SET_MEDIA_ITEM).remove(Player.COMMAND_CHANGE_MEDIA_ITEMS).build();
                return new MediaSession.ConnectionResult.AcceptedResultBuilder(session).setAvailablePlayerCommands(restricted).build();
            }
        }).build();
        NativeEqualizer.bind(player);
    }
    @Override public MediaSession onGetSession(MediaSession.ControllerInfo info) { return session; }
    @Override public void onDestroy() {
        if (session != null) {
            NativeEqualizer.release();
            session.getPlayer().release();
            session.release();
            session = null;
        }
        super.onDestroy();
    }
}
