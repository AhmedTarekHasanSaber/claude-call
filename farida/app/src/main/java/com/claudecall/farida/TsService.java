package com.claudecall.farida;

import android.app.Service;
import android.content.Intent;
import android.os.IBinder;
import java.io.File;
import java.io.FileWriter;
import java.nio.file.Files;

/** Tailscale inside Farida (Dec 19: the tablet goes out of the house with him): the phone app's tsnet library
 *  (android/app/libs/tsn.aar) in its own process (":ts"), never in hers: a Go crash here only ends this process (see
 *  AGREEMENTS «Tailscale lives inside the app»). Her own node «farida-tablet», her own control port (not the phone's
 *  47219). After two starts that died early it is not started again until a new build. */
public class TsService extends Service {
    static final int CTL = 47229;
    static boolean up = false;   // this process already runs it (startService comes again on every poll)

    @Override public IBinder onBind(Intent i) { return new android.os.Binder(); }   // (Jan 1, 2027: the car binds to it, Ts.hold: a binder makes that binding count)

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (Keep.closedMark(this).exists()) { stopSelf(); return START_NOT_STICKY; }   // his kill switch
        if (up) return START_STICKY;
        watch();
        File dir = Ts.dir(this);
        dir.mkdirs();
        File tries = new File(dir, "early_deaths"), ver = new File(dir, "version");
        String v = String.valueOf(Updater.mine(this)), was = "";
        try { was = new String(Files.readAllBytes(ver.toPath())).trim(); } catch (Exception ignored) { }
        if (!v.equals(was)) { tries.delete(); new File(dir, "crash.txt").delete(); write(ver, v); }   // a new build tries again
        int n = 0;
        try { n = Integer.parseInt(new String(Files.readAllBytes(tries.toPath())).trim()); } catch (Exception ignored) { }
        if (n >= 2) { stopSelf(); return START_NOT_STICKY; }
        up = true;
        write(tries, String.valueOf(n + 1));   // cleared once it has lived 40 s
        final String d = dir.getAbsolutePath();
        new Thread(() -> {
            try { tsn.Tsn.serve(d, Car.build(this) ? "farida-car" : Kid.build(this) ? "farida-" + Kid.who(this) : "farida-tablet", CTL); }   // farida-car: the box is its own node «farida-car» on his tailnet
            catch (Throwable e) { write(new File(d, "crash.txt"), "serve: " + e); }   // (a 32-bit tablet: no arm64 library)
        }, "tsnet").start();
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> tries.delete(), 40_000);
        return START_STICKY;
    }

    /** build 72 (Keep): the other half of «she never stays closed»: her own process gone for more than a minute and nobody
     *  brought it back (Android refuses for good to start again by itself an app that crashed twice in a minute; an open from
     *  here isn't refused) → her face again, later each time it doesn't hold */
    private boolean watching;
    private void watch() {
        if (watching) return;
        watching = true;
        final android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
        h.postDelayed(new Runnable() {
            int gone, opened, fine; long next;
            @Override public void run() {
                h.postDelayed(this, 40_000);
                try {
                    if (alive()) { gone = 0; if (++fine > 30) opened = 0; return; }
                    fine = 0;
                    if (Keep.closedMark(TsService.this).exists()) { gone = 0; return; }
                    long now = android.os.SystemClock.elapsedRealtime();
                    if (++gone < 2 || now < next) return;
                    org.json.JSONObject last = BlackBox.read(new File(getFilesDir(), "run.txt"));
                    if (last != null && last.optInt("front", 1) == 0 && (last.optInt("tab", 1) == 0 || MainActivity.interactive(TsService.this))) return;   // he is in another app
                    next = now + Math.min(20, 1 << Math.min(5, opened)) * 60_000L; opened++;
                    android.util.Log.w("Farida", "watch: her process is gone: opened (" + opened + ")");
                    Keep.open(getApplicationContext(), opened % 3 == 0);
                } catch (Throwable t) { android.util.Log.w("Farida", "watch: " + t); }
            }
        }, 60_000);
    }
    private boolean alive() {
        android.app.ActivityManager am = (android.app.ActivityManager) getSystemService(ACTIVITY_SERVICE);
        java.util.List<android.app.ActivityManager.RunningAppProcessInfo> ps = am == null ? null : am.getRunningAppProcesses();
        if (ps == null) return true;   // can't tell: hands off
        for (android.app.ActivityManager.RunningAppProcessInfo x : ps) if (getPackageName().equals(x.processName)) return true;
        return false;
    }

    static void write(File f, String s) { try (FileWriter w = new FileWriter(f)) { w.write(s); } catch (Exception ignored) { } }
}
