package com.claudecall.farida;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;

/**
 * Her foreground service (Keep): Android and the tablet's power manager end other apps before one that has it, and start
 * it again by themselves when her process ends. While he has the screen off and she is on the charger it keeps the
 * processor and the Wi-Fi awake, so the NAS still hears from her at night and a new build reaches her in the dark
 * (Updater.night); on the battery it holds nothing. She makes no sound and lights nothing here. And while she runs, the
 * tablet's Wi-Fi is on (Wifi).
 */
public class KeepService extends Service {
    private PowerManager.WakeLock cpu; private WifiManager.WifiLock wifi;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final BroadcastReceiver seen = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) {
        hold();
        // she fell under a film while the screen was off: his screen is on again, so the film gets its sound back and she rests under it as before
        if (Intent.ACTION_SCREEN_ON.equals(i.getAction()) && MainActivity.here == 0) { MainActivity.screenOff = false; MainActivity.mute(getApplicationContext(), false); Away.again(getApplicationContext()); }
    } };
    /** the screen off, or her face can't stay up: a look at the NAS for a newer build every 10 min (her page does it otherwise) */
    private final Runnable look = new Runnable() { @Override public void run() {
        try {
            final Context c = getApplicationContext();
            if (!Quit.closed(c) && (!MainActivity.interactive(c) || MainActivity.here == 0)) new Thread(() -> Updater.night(c), "night-look").start();
            hold(); Wifi.look();
        } catch (Throwable t) { Log.w("Farida", "keep look: " + t); }
        ui.postDelayed(this, 10 * 60_000);
    } };

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public void onCreate() {
        super.onCreate();
        front();
        try {
            IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF); f.addAction(Intent.ACTION_SCREEN_ON);
            f.addAction(Intent.ACTION_POWER_CONNECTED); f.addAction(Intent.ACTION_POWER_DISCONNECTED);
            registerReceiver(seen, f);
        } catch (Throwable t) { Diag.add("keep: " + t); }
        hold(); Wifi.start(this);
        ui.postDelayed(look, 2 * 60_000);
    }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        if (Quit.closed(this) || Kind.quiet(this)) { stopSelf(); return START_NOT_STICKY; }
        front();
        if (i == null) Keep.face(this, "the tablet started her service again");
        return START_STICKY;
    }

    private void front() {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            Notification.Builder b;
            if (Build.VERSION.SDK_INT >= 26) {
                nm.createNotificationChannel(new NotificationChannel("keep", "فريدة شغالة", NotificationManager.IMPORTANCE_LOW));
                b = new Notification.Builder(this, "keep");
            } else b = new Notification.Builder(this);
            PendingIntent open = PendingIntent.getActivity(this, 72, Keep.homeIntent(this), PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
            startForeground(71, b.setSmallIcon(R.drawable.ic_farida).setContentTitle("فريدة صاحية").setContentIntent(open).setOngoing(true).setShowWhen(false).build());
        } catch (Throwable t) { Diag.add("keep: foreground: " + t); }
    }

    /** swiped away from the recent apps (only when he had opened her from her icon): the kill switch is how he closes her */
    @Override public void onTaskRemoved(Intent i) { super.onTaskRemoved(i); Keep.face(this, "swiped away"); }

    /** the processor and the Wi-Fi stay up only with the screen off AND the charger in */
    private void hold() {
        try {
            boolean want = !MainActivity.interactive(this) && Keep.plugged(this) && !Quit.closed(this);
            if (want && cpu == null) {
                // (the tag: Huawei's power manager ends an app that holds the processor long under a name it doesn't know)
                cpu = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "LocationManagerService");
                cpu.setReferenceCounted(false); cpu.acquire();
                wifi = ((WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE)).createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "farida-night");
                wifi.setReferenceCounted(false); wifi.acquire();
            } else if (!want && cpu != null) drop();
        } catch (Throwable t) { Diag.add("keep: hold: " + t); }
    }
    private void drop() {
        try { if (cpu != null && cpu.isHeld()) cpu.release(); } catch (Throwable ignored) { }
        try { if (wifi != null && wifi.isHeld()) wifi.release(); } catch (Throwable ignored) { }
        cpu = null; wifi = null;
    }

    @Override public void onDestroy() {
        ui.removeCallbacks(look); Wifi.stop();
        try { unregisterReceiver(seen); } catch (Throwable ignored) { }
        drop();
        super.onDestroy();
    }
}
