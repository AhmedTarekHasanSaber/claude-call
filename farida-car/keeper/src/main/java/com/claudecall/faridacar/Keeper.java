package com.claudecall.faridacar;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.database.ContentObserver;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;

/** Keeps both debugging switches on: at start, a few times after boot (the firmware may turn them off late), and
 *  whenever the setting changes. A foreground service so the system leaves it running. */
public class Keeper extends Service {
    private final Handler h = new Handler(Looper.getMainLooper());
    private ContentObserver watch;

    @Override public void onCreate() {
        super.onCreate();
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel("keep", "Farida Car", NotificationManager.IMPORTANCE_MIN));
        Notification n = new Notification.Builder(this, "keep").setContentTitle("Farida Car")
                .setContentText("Debugging kept on").setSmallIcon(android.R.drawable.stat_sys_data_bluetooth).build();
        startForeground(1, n);
        watch = new ContentObserver(h) {
            @Override public void onChange(boolean self) { h.postDelayed(() -> Debug.ensure(Keeper.this), 1500); }
        };
        for (String k : new String[]{"adb_enabled", "adb_wifi_enabled"})
            getContentResolver().registerContentObserver(Settings.Global.getUriFor(k), false, watch);
        for (long ms : new long[]{0, 10_000, 30_000, 60_000, 120_000, 300_000})
            h.postDelayed(() -> Debug.ensure(this), ms);
    }

    @Override public int onStartCommand(Intent i, int f, int id) { Debug.ensure(this); return START_STICKY; }

    @Override public void onDestroy() { getContentResolver().unregisterContentObserver(watch); super.onDestroy(); }

    @Override public IBinder onBind(Intent i) { return null; }
}
