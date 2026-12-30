package ng.com.yalerima.yaksflow;

import android.app.PictureInPictureParams;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.util.Rational;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(YaksNativePlugin.class);
        super.onCreate(savedInstanceState);
    }

    private YaksNativePlugin yaks() {
        if (getBridge() == null) return null;
        PluginHandle h = getBridge().getPlugin("YaksNative");
        if (h == null) return null;
        return (YaksNativePlugin) h.getInstance();
    }

    /** Floating TV: Home or app switch while a live video is playing shrinks it over other apps. */
    @Override
    public void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (YaksNativePlugin.isPipArmed() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !isInPictureInPictureMode()) {
            try {
                enterPictureInPictureMode(new PictureInPictureParams.Builder().setAspectRatio(new Rational(16, 9)).build());
            } catch (Exception ignored) {
            }
        }
    }

    @Override
    public void onPictureInPictureModeChanged(boolean isInPictureInPictureMode, Configuration newConfig) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig);
        YaksNativePlugin p = yaks();
        if (p != null) p.pipChanged(isInPictureInPictureMode, false);
    }

    /** If the small window is closed with its own X button the activity stops while still in the small window. */
    @Override
    public void onStop() {
        boolean dismissed = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && isInPictureInPictureMode();
        super.onStop();
        if (dismissed) {
            YaksNativePlugin p = yaks();
            if (p != null) p.pipChanged(false, true);
        }
    }
}
