package ng.com.yalerima.yaksflow;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.util.List;
import com.getcapacitor.JSArray;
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

    // ---- Floating TV (picture in picture) ----
    private static volatile boolean pipArmed = false;

    public static boolean isPipArmed() {
        return pipArmed;
    }

    public void pipChanged(boolean active, boolean dismissed) {
        JSObject o = new JSObject();
        o.put("active", active);
        o.put("dismissed", dismissed);
        notifyListeners("pip", o);
    }

    @PluginMethod
    public void setPip(final PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        pipArmed = on;
        getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (Build.VERSION.SDK_INT >= 31) {
                    try {
                        getActivity().setPictureInPictureParams(new android.app.PictureInPictureParams.Builder()
                                .setAspectRatio(new android.util.Rational(16, 9))
                                .setAutoEnterEnabled(on)
                                .build());
                    } catch (Exception ignored) {
                    }
                }
                call.resolve();
            }
        });
    }

    @PluginMethod
    public void enterPip(final PluginCall call) {
        getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                boolean ok = false;
                if (Build.VERSION.SDK_INT >= 26) {
                    try {
                        ok = getActivity().enterPictureInPictureMode(new android.app.PictureInPictureParams.Builder()
                                .setAspectRatio(new android.util.Rational(16, 9))
                                .build());
                    } catch (Exception ignored) {
                    }
                }
                JSObject out = new JSObject();
                out.put("entered", ok);
                call.resolve(out);
            }
        });
    }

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

    /**
     * Lists the apps that have a launcher icon (name, package, small icon).
     * Uses a launcher query declared in the manifest, not the all-packages permission.
     * Nothing leaves the phone from here; the page decides what to keep.
     */
    @PluginMethod
    public void listApps(PluginCall call) {
        try {
            PackageManager pm = getContext().getPackageManager();
            Intent main = new Intent(Intent.ACTION_MAIN, null);
            main.addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> list = pm.queryIntentActivities(main, 0);
            JSArray arr = new JSArray();
            String self = getContext().getPackageName();
            java.util.HashSet<String> seen = new java.util.HashSet<String>();
            for (ResolveInfo ri : list) {
                String pkg = ri.activityInfo.packageName;
                if (pkg == null || pkg.equals(self) || !seen.add(pkg)) continue;
                JSObject o = new JSObject();
                o.put("package", pkg);
                o.put("label", String.valueOf(ri.loadLabel(pm)));
                o.put("icon", iconOf(ri.loadIcon(pm)));
                arr.put(o);
            }
            JSObject out = new JSObject();
            out.put("apps", arr);
            call.resolve(out);
        } catch (Exception e) {
            call.reject("Could not read the app list.");
        }
    }

    private String iconOf(Drawable d) {
        try {
            int size = 56;
            Bitmap b = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas c = new Canvas(b);
            d.setBounds(0, 0, size, size);
            d.draw(c);
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.PNG, 90, bos);
            b.recycle();
            return "data:image/png;base64," + Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) {
            return "";
        }
    }

    /** Opens an installed app by its package name. */
    @PluginMethod
    public void launchApp(PluginCall call) {
        String pkg = call.getString("package", "");
        JSObject out = new JSObject();
        try {
            Intent i = pkg == null || pkg.isEmpty() ? null : getContext().getPackageManager().getLaunchIntentForPackage(pkg);
            if (i == null) { out.put("opened", false); call.resolve(out); return; }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            out.put("opened", true);
            call.resolve(out);
        } catch (Exception e) {
            out.put("opened", false);
            call.resolve(out);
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

    /**
     * Wake Up for Trading: three loud alarm channels (each with its own vibration) and one soft one for the early reminders.
     */
    @PluginMethod
    public void createWakeChannels(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                Uri tone = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
                if (tone == null) tone = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
                AudioAttributes alarm = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                String[] ids = {"yk-wake-1", "yk-wake-2", "yk-wake-3"};
                String[] names = {"Wake up: early morning", "Wake up: midday", "Wake up: New York open"};
                long[][] pat = {
                        {0, 700, 300, 700, 300, 1200},
                        {0, 400, 200, 400, 200, 400, 200, 900},
                        {0, 1200, 300, 300, 300, 1200}
                };
                int[] colors = {Color.rgb(117, 68, 168), Color.rgb(0, 163, 184), Color.rgb(200, 25, 46)};
                for (int i = 0; i < ids.length; i++) {
                    NotificationChannel c = new NotificationChannel(ids[i], names[i], NotificationManager.IMPORTANCE_HIGH);
                    c.setDescription("Countdown, analysis, entry and closing alarms");
                    c.setSound(tone, alarm);
                    c.enableVibration(true);
                    c.setVibrationPattern(pat[i]);
                    c.enableLights(true);
                    c.setLightColor(colors[i]);
                    c.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                    c.setBypassDnd(true);
                    nm.createNotificationChannel(c);
                }
                NotificationChannel soft = new NotificationChannel("yk-wake-soft", "Wake up: early reminders", NotificationManager.IMPORTANCE_HIGH);
                soft.setDescription("Gentle reminders hours before a trading session");
                soft.enableVibration(true);
                soft.setVibrationPattern(new long[]{0, 500, 250, 500});
                soft.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(soft);
            }
        }
        call.resolve();
    }
}
