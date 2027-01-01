package com.claudecall.farida;

import android.content.Context;
import android.content.Intent;
import java.io.File;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.file.Files;
import org.json.JSONObject;

/** Her side of Tailscale (TsService runs it in ":ts"): only HTTP to 127.0.0.1:TsService.CTL, never the library itself.
 *  base(target) = a 127.0.0.1 port that reaches the NAS's Tailscale address over her tailnet ("" while it can't). */
final class Ts {
    static volatile Context app;
    static volatile String last = "{\"state\":\"Starting\"}";   // the newest /state, for the page (no blocking call from JS)
    private static volatile String fwdFor = "", fwdBase = "";
    private static volatile long fwdAt;

    static File dir(Context c) { return new File(c.getFilesDir(), "tsnet"); }

    static void start(Context c) {
        app = c.getApplicationContext();
        if (android.os.Build.VERSION.SDK_INT < 26) { last = "{\"state\":\"Broken\",\"err\":\"Android older than 8\"}"; return; }   // tsn.aar's minimum
        try { app.startService(new Intent(app, TsService.class)); } catch (Throwable ignored) { }
        if (Car.on(app)) hold();
    }

    /** his car, build 178: ":ts" was a plain started service, the first thing Android ends when memory runs out, while her own process has the notification (KeepService):
     *  bound from hers it is worth as much as hers. (It was not what kept her from hearing him: TsWay.) The same binder answers when the control port doesn't */
    private static boolean held;
    private static synchronized void hold() {
        if (held) return;
        try {
            held = app.bindService(new Intent(app, TsService.class), new android.content.ServiceConnection() {
                @Override public void onServiceConnected(android.content.ComponentName n, android.os.IBinder b) { hand = b; again(); }   // (made again by Android after an end: its node is started too)
                @Override public void onServiceDisconnected(android.content.ComponentName n) { hand = null; fwdAt = 0; }
                @Override public void onBindingDied(android.content.ComponentName n) { try { app.unbindService(this); } catch (Throwable ignored) { } hand = null; held = false; }
            }, Context.BIND_AUTO_CREATE | Context.BIND_IMPORTANT);
        } catch (Throwable e) { Diag.add("tailscale: bind: " + e.getClass().getSimpleName()); }
    }
    private static void again() { try { app.startService(new Intent(app, TsService.class)); } catch (Throwable ignored) { } }

    private static boolean car() { return app != null && Car.on(app); }   // (the one Farida in the car too)
    /** her control port in ":ts"; a busy box gets more time; when the port itself doesn't answer, the same question by hand (the binder she holds it with, his car only): that tells her node from its port; the house itself still needs a port */
    static String get(String path, int ms) throws Exception {
        try { String r = TsWay.get("http://127.0.0.1:" + TsService.CTL + path, car() ? 3_000 : ms, car() ? 9_000 : ms + 3000); byHand = ""; return r; }
        catch (Exception e) {
            android.os.IBinder h = hand; if (h == null) throw e;
            android.os.Parcel q = android.os.Parcel.obtain(), a = android.os.Parcel.obtain();
            try { q.writeString(path); if (!h.transact(TsService.ASK, q, a, 0)) throw e; String r = a.readString(); if (r == null || r.isEmpty()) throw e; byHand = why(e); return r; }
            catch (android.os.RemoteException x) { throw e; }
            finally { q.recycle(); a.recycle(); }
        }
    }
    private static volatile android.os.IBinder hand;
    /** why the port didn't answer though the binder did ("" = the port answers); the word couldn't be read at all, and why */
    static volatile String byHand = "", unread = "";
    private static String why(Throwable e) { return e.getClass().getSimpleName(); }

    static String crash() {
        if (app == null) return "";
        try { String s = new String(Files.readAllBytes(new File(dir(app), "crash.txt").toPath()), "UTF-8").trim(); return s.length() > 600 ? s.substring(0, 600) : s; }
        catch (Exception e) { return ""; }
    }

    /** {"state": "Running" | "NeedsLogin" (+ "url": the login page) | "Starting" | "Stopped" | "Broken", ...} */
    static String state() {
        if (android.os.Build.VERSION.SDK_INT < 26) return last;
        if (!ASKING.compareAndSet(false, true)) return last;   // (one question at a time: a slow box answers the first one late)
        try { return ask(); } finally { askedAt = System.currentTimeMillis(); ASKING.set(false); }
    }
    private static final java.util.concurrent.atomic.AtomicBoolean ASKING = new java.util.concurrent.atomic.AtomicBoolean();
    private static volatile long askedAt, fwdFailAt;
    private static String ask() {
        String s;
        try { s = get("/state", 800); unread = ""; }
        catch (Exception e) {
            unread = why(e);
            String c = crash();
            s = c.isEmpty() ? "{\"state\":\"Starting\"}" : "{\"state\":\"Broken\",\"err\":" + JSONObject.quote(c) + "}";
        }
        last = s; stuck(word());
        return s;
    }

    /** Dec 23, right after her Wi-Fi was closed and opened: the node, started again while the network was only coming back, stood at «NoState» for ten
     *  minutes and nothing looked at it (a new network, or three misses over it, start it again: neither came), and out of the house that is no way home.
     *  Not running with a network there, and no login asked, for a minute and a half = started again; every time it waits longer for that (5 min … an hour) */
    private static volatile long stuckAt, reachedAt; private static volatile int stuckN;
    private static final java.util.concurrent.atomic.AtomicBoolean LOOKING = new java.util.concurrent.atomic.AtomicBoolean();
    private static void stuck(String w) {
        if (car()) return;   // (there: lost())
        long now = System.currentTimeMillis(); final String un0 = unread; final boolean un = !un0.isEmpty();
        if ("Running".equals(w) && !un) stuckN = 0;
        if (app == null || "Broken".equals(w) || (!un && w.matches("|Running|NeedsLogin|NeedsMachineAuth|Broken")) || Diag.net(app).startsWith("none")) { stuckAt = 0; return; }
        if (stuckAt == 0 || now < stuckAt) { stuckAt = now; return; }
        if (!TsWay.look(w, un, now - stuckAt, now - reachedAt) || now - restartAt < Math.min(60, 5 << Math.min(stuckN, 4)) * 60_000L) return;
        if (!LOOKING.compareAndSet(false, true)) return;
        new Thread(() -> {   // (a real try of the house first: a node that brings its answer is never ended, whatever its word)
            try {
                String said = tried();
                if (said.isEmpty()) { reached(); stuckAt = 0; return; }
                if ("noaddress".equals(said)) return;   // (never linked: nothing to reach)
                stuckAt = 0; stuckN++; restart("stuck at " + (un ? "unread" : w), TsWay.tag("stuck", un ? "unread" : w, un0, said));
            } finally { LOOKING.set(false); }
        }, "ts-try").start();
    }
    /** the house asked through her node, now: "" = it answered, else where it broke. The address she kept first; out of the house nothing ever changed a wrong one (Nas.tsTake asks at home only), so the one
     *  her APK came with is tried too, and whichever answers AS THE HOUSE is kept */
    private static String tried() {
        final String have = Nas.tsTarget(app), own = Nas.tsOwn(app);
        final String[] said = new String[2], at = { have, own.equals(have) ? "" : own };
        int k = TsWay.first(at, (t, n) -> { said[n] = one(t); return said[n].isEmpty(); });
        if (k == 1) { Nas.tsKeep(app, own); fwdAt = 0; Diag.add("tailscale: the kept address was wrong, the APK's own answers"); }
        if (k >= 0) { silent = ""; return ""; }
        String w = said[0] == null ? "noaddress" : said[0];
        silent = (unread.isEmpty() ? word() : "unread") + " · " + (have.isEmpty() ? "none" : said[1] == null ? "same" : "saved+config") + " · " + w + (said[1] == null || said[1].equals(w) ? "" : "/" + said[1]);
        return w;
    }
    /** his car: why the house didn't answer the last real try, in codes (no address); "" = it does */
    static volatile String silent = "";
    private static String one(String t) {
        int p;
        try { p = TsWay.port(get("/forward?t=" + t.substring("http://".length()), 1500)); } catch (Throwable e) { return "fwd" + why(e); }
        try { String r = TsWay.get("http://127.0.0.1:" + p + "/cc/ping", 4_000, 15_000); return r.contains("\"agent\"") ? "" : "nothouse"; } catch (TsWay.Said e) { return "nothouse"; } catch (Throwable e) {
            String d = ""; try { d = TsWay.dial(get("/state", 800)); } catch (Throwable ignored) { }
            return d.isEmpty() ? "get" + why(e) : "dial" + d;
        }
    }

    private static volatile long lostAt; private static volatile int lostN;
    /** His car, asked by CarStats' own thread (no clock of its own): the house silent for three minutes = one real try; the second that fails ends the node and begins it again, with the reason in its name.
     *  Each waits longer than the last (1.5, 3, 6 … 30 min): a box that is already short of breath isn't made to run */
    static void lost() {
        long now = System.currentTimeMillis();
        if (!car() || works() || now - Nas.viaAt < 180_000 || "NeedsLogin".equals(word()) || now < lostAt || !LOOKING.compareAndSet(false, true)) return;
        try {
            String said = tried();
            if (said.isEmpty()) { lostN = 0; reached(); return; }
            lostN++; lostAt = System.currentTimeMillis() + Math.min(30 * 60_000L, 90_000L << Math.min(lostN - 1, 5));
            if (lostN >= 2 && !"noaddress".equals(said)) restart("the house doesn't answer", TsWay.tag("lost", unread.isEmpty() ? word() : "unread", said));
        } finally { LOOKING.set(false); }
    }

    /** One word for the NAS's log (her heartbeat): Running, NeedsLogin, Starting, Broken… */
    static String word() {
        try { return new JSONObject(last).optString("state", ""); } catch (Exception e) { return ""; }
    }

    /** the house answered through her node in the last three minutes, whatever its word (a slow box isn't asked every 5 s then) */
    static boolean works() { return reachedAt > 0 && System.currentTimeMillis() - reachedAt < 180_000; }

    /** his car over her node: the first call on a slow box and a far relay may take ten seconds; cut before that, none ever gets through */
    static int patient(String url, int ms) { return car() && url.startsWith("http://127.0.0.1:") ? Math.max(ms, 15_000) : ms; }

    static boolean running() {
        try { return "Running".equals(new JSONObject(state()).optString("state")); } catch (Exception e) { return false; }
    }

    /** target = "http://100.x.y.z:port" (the NAS on his tailnet) → "http://127.0.0.1:<p>" through her node; "" when
     *  her Tailscale isn't running. Kept a minute (a restarted :ts has new ports: forgotten on a failure). */
    static String base(String target) {
        if (target == null || !target.matches("http://100\\.[0-9.]+:[0-9]+")) return "";
        if (target.equals(fwdFor) && System.currentTimeMillis() - fwdAt < 60_000) return fwdBase;
        if (System.currentTimeMillis() - fwdFailAt < 10_000) return "";
        if (!car()) state();
        else if (System.currentTimeMillis() - askedAt > 30_000 && !ASKING.get()) new Thread(Ts::state, "ts-state").start();   // (his car: the newest word is enough, a fresh one is asked for on the side)
        if (!TsWay.may(word(), !unread.isEmpty(), car())) return "";
        try {
            int p = TsWay.port(get("/forward?t=" + target.substring("http://".length()), 1500)); if (p <= 0) return "";
            String b = "http://127.0.0.1:" + p;
            fwdFor = target; fwdBase = b; fwdAt = System.currentTimeMillis();
            return b;
        } catch (Throwable e) { fwdFailAt = System.currentTimeMillis(); return ""; }
    }

    static void forgetForward() { fwdAt = 0; }

    /** build 12: her node keeps a dead way to the tailnet after the network changes (Dec 20: she left the house's Wi-Fi
     *  and never reached the NAS over Tailscale again, though it said Running). After 3 misses over Tailscale in a row
     *  (≥ 2 min apart from the first), or a new network, the ":ts" process is ended and started fresh; ≤ once in 5 min. */
    private static volatile int miss; private static volatile long missFrom, restartAt;
    private static volatile String netSeen = "";
    static void missed() {
        long now = System.currentTimeMillis();
        if (car()) return;   // (there: lost())
        if (miss++ == 0) missFrom = now;
        if (miss >= 3 && now - missFrom > 120_000) restart("3 misses over Tailscale", TsWay.tag("miss", unread.isEmpty() ? word() : "unread", unread));
    }
    static void reached() {
        miss = 0; lostN = 0; silent = ""; reachedAt = System.currentTimeMillis();
        if (!clean && car()) { clean = true; try { new File(dir(app), "why").delete(); } catch (Throwable ignored) { } }
    }
    private static volatile boolean clean;
    static void netIs(String id) {
        if (id == null || id.equals(netSeen)) return;
        if (car()) {   // (on the road the network comes and goes all day, and this used to end a node that was fine, without one try)
            if (id.startsWith("none")) return;
            id = id.split("\\|")[0]; if (id.equals(netSeen)) return;
            netSeen = id; fwdAt = 0; reachedAt = 0; lostAt = 0; lostN = 0;   // (lost() looks again)
            return;
        }
        boolean first = netSeen.isEmpty(); netSeen = id;
        if (!first) restart("a new network", "net");
    }
    static synchronized void restart(String why, String tag) {
        long now = System.currentTimeMillis();
        if (app == null || now - restartAt < 5 * 60_000) return;
        restartAt = now; miss = 0; fwdAt = 0;
        Diag.add("tailscale: started again (" + why + ")");
        if (car()) { clean = false; TsService.write(new File(dir(app), "why"), tag); }   // (the next node says it in its own name: TsService.carName)
        try {
            android.app.ActivityManager am = (android.app.ActivityManager) app.getSystemService(Context.ACTIVITY_SERVICE);
            for (android.app.ActivityManager.RunningAppProcessInfo p : am.getRunningAppProcesses())
                if (p.processName.endsWith(":ts")) android.os.Process.killProcess(p.pid);
        } catch (Throwable ignored) { }
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> start(app), 1500);
    }
}
