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

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (up) return START_STICKY;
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
            try { tsn.Tsn.serve(d, "farida-tablet", CTL); }
            catch (Throwable e) { write(new File(d, "crash.txt"), "serve: " + e); }   // (a 32-bit tablet: no arm64 library)
        }, "tsnet").start();
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> tries.delete(), 40_000);
        return START_STICKY;
    }

    static void write(File f, String s) { try (FileWriter w = new FileWriter(f)) { w.write(s); } catch (Exception ignored) { } }
}
