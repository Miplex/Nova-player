package app.nova.player;
import android.os.Bundle;
import androidx.media3.common.util.UnstableApi;
import com.getcapacitor.BridgeActivity;
@UnstableApi
public final class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle state){
        registerPlugin(NovaAudioPlugin.class);
        super.onCreate(state);
    }
}
