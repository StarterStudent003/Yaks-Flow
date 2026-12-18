package ng.com.yalerima.yaksflow;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.view.Window;
import android.view.WindowManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Yaks native features for the Android app.
 * - setSecure: blocks screenshots and hides the app in the recent-apps list.
 * - startMotion / stopMotion: forwards accelerometer samples (gravity included) to the page.
 *   Samples are only sent while a motion feature is switched on and the app is on screen.
 *   Nothing is recorded or stored here.
 */
@CapacitorPlugin(name = "YaksNative")
public class YaksNativePlugin extends Plugin implements SensorEventListener {
    private SensorManager manager;
    private Sensor accel;
    private boolean wanted = false;
    private boolean registered = false;
    private long lastEmit = 0;
    private long minGapMs = 40;
    private int periodUs = 40000;

    @PluginMethod
    public void setSecure(final PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Window w = getActivity().getWindow();
                if (on) {
                    w.addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                } else {
                    w.clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
                }
                call.resolve();
            }
        });
    }

    /**
     * Two notification channels for news. The alarm channel uses the alarm sound and volume,
     * a long vibration and shows on the lock screen. Channels cannot be changed after they
     * exist, so the ids carry no version and are created once.
     */
    @PluginMethod
    public void createNewsChannels(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                Uri tone = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
                if (tone == null) tone = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
                AudioAttributes alarm = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                NotificationChannel a = new NotificationChannel("yk-news-alarm", "News alarms (high impact)", NotificationManager.IMPORTANCE_HIGH);
                a.setDescription("Rings and vibrates before high-impact news");
                a.setSound(tone, alarm);
                a.enableVibration(true);
                a.setVibrationPattern(new long[]{0, 900, 350, 900, 350, 1400});
                a.enableLights(true);
                a.setLightColor(Color.RED);
                a.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                a.setBypassDnd(true);
                nm.createNotificationChannel(a);

                NotificationChannel s = new NotificationChannel("yk-news-soft", "News reminders", NotificationManager.IMPORTANCE_HIGH);
                s.setDescription("Reminders for medium and low impact news");
                s.enableVibration(true);
                s.setVibrationPattern(new long[]{0, 500, 250, 500});
                s.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(s);
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void startMotion(PluginCall call) {
        Integer hzIn = call.getInt("hz", 25);
        int hz = hzIn == null ? 25 : Math.max(5, Math.min(50, hzIn));
        minGapMs = 1000L / hz;
        periodUs = 1000000 / hz;
        if (manager == null) {
            manager = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
        }
        accel = manager == null ? null : manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        JSObject out = new JSObject();
        if (accel == null) {
            out.put("available", false);
            call.resolve(out);
            return;
        }
        wanted = true;
        register();
        out.put("available", true);
        call.resolve(out);
    }

    @PluginMethod
    public void stopMotion(PluginCall call) {
        wanted = false;
        unregister();
        call.resolve();
    }

    private void register() {
        if (!registered && manager != null && accel != null) {
            manager.registerListener(this, accel, periodUs);
            registered = true;
        }
    }

    private void unregister() {
        if (registered && manager != null) {
            manager.unregisterListener(this);
            registered = false;
        }
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        long now = SystemClock.elapsedRealtime();
        if (now - lastEmit < minGapMs) return;
        lastEmit = now;
        JSObject o = new JSObject();
        o.put("x", (double) e.values[0]);
        o.put("y", (double) e.values[1]);
        o.put("z", (double) e.values[2]);
        notifyListeners("motion", o);
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // not needed
    }

    @Override
    protected void handleOnPause() {
        unregister();
    }

    @Override
    protected void handleOnResume() {
        if (wanted) register();
    }

    @Override
    protected void handleOnDestroy() {
        wanted = false;
        unregister();
    }
}
