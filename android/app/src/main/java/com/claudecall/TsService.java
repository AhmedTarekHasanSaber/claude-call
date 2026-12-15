package com.claudecall;

import android.app.Service;
import android.content.Intent;
import android.os.IBinder;
import java.io.File;
import java.io.FileWriter;
import java.nio.file.Files;

/** Tailscale inside the app, in its own process (":ts", APK 41): APK 40 ran it in the app's process and a crash in it
 *  closed the whole app at every start. Here a crash only ends this process; the Go side writes why to
 *  tsnet/crash.txt, and after two starts that died early it is not started again until he taps «جرّب تاني». */
public class TsService extends Service {
    static final int CTL = 47219;
    static boolean up = false;   // this process already runs it (startService comes again on every poll)

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (up) return START_STICKY;
        File dir = new File(getFilesDir(), "tsnet");
        dir.mkdirs();
        File tries = new File(dir, "early_deaths"), ver = new File(dir, "version");
        String v = String.valueOf(Updater.currentVersion(this)), was = "";
        try { was = new String(Files.readAllBytes(ver.toPath())).trim(); } catch (Exception ignored) { }
        if (!v.equals(was)) { tries.delete(); new File(dir, "crash.txt").delete(); write(ver, v); }   // a new APK tries again
        int n = 0;
        try { n = Integer.parseInt(new String(Files.readAllBytes(tries.toPath())).trim()); } catch (Exception ignored) { }
        if (n >= 2) { stopSelf(); return START_NOT_STICKY; }
        up = true;
        write(tries, String.valueOf(n + 1));   // cleared once it has lived 40 s
        final String d = dir.getAbsolutePath();
        new Thread(() -> {
            try { tsn.Tsn.serve(d, "farida-phone", CTL); }
            catch (Throwable e) { write(new File(d, "crash.txt"), "serve: " + e); }
        }, "tsnet").start();
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> tries.delete(), 40_000);
        return START_STICKY;
    }

    static void write(File f, String s) { try (FileWriter w = new FileWriter(f)) { w.write(s); } catch (Exception ignored) { } }
}
