package com.claudecall.farida;

import android.Manifest;
import android.app.ActivityManager;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Log;

import java.io.File;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;

/**
 * Meeting mode (build 85). He said Dec 23: «لما ادوس دوسه طويله عالشاشه تدخل فال meeting mode بدل القلوب / تعرف اني فاجتماع / متعملش اي صوت تحت اي سبب / تشغل wisper و تسجل
 * المحادثه بالكامل و تعملي summary بعد م الاجتماع يخلص». This is its half in her own process; the recorder is another process (MeetService), so a page, a talk or all of her may
 * fall in the middle and the meeting goes on. Here: its beginning and its end (the bridge), the silence (Hush), what her page draws (window.onMeet), the pieces' way
 * home (MeetPost over Nas: never anywhere else, never Google), and what must hold still meanwhile (Meet.on(): the cameras, the clips, other apps and their installs,
 * her own update, the Wi-Fi's test, her offline voice).
 *   files/meet/on    the meeting that is on, from before its first sound till after its last: whoever starts finds it
 *   files/meet/last  the last one, for her page
 *   files/meet/<id>/ its pieces (MeetBook); the sound stays there 7 days, then it goes
 */
final class Meet {
    static final String ACT = "com.claudecall.farida.MEET";
    static final long ROOM = 500L << 20;   // no meeting with less than 500 MB free, and it ends when it comes to that
    private static volatile Context app;
    private static volatile String id = "", why = "", err = "";   // the meeting that is on ("" = none), the end it was ordered, what the recorder says is wrong
    private static volatile long at, ms, spms, beat, sentAt, stopAt, cleaned; private static volatile int lvl, n, holes; private static volatile boolean sp, mute;
    private static volatile Map<String, String> last = Collections.emptyMap();
    private static Handler hand; private static int tries; private static boolean ears; private static volatile boolean soon;

    private Meet() { }

    static boolean on() { return !id.isEmpty(); }
    static File root(Context c) { return new File(c.getFilesDir(), "meet"); }
    static File mark(Context c) { return new File(root(c), "on"); }
    private static File dir(String x) { return new File(root(app), x); }
    private static String st(File d) { return MeetBook.word(MeetBook.read(new File(d, "meta")), "st"); }
    private static synchronized Handler h() {
        if (hand == null) { HandlerThread t = new HandlerThread("meet"); t.start(); hand = new Handler(t.getLooper()); }
        return hand;
    }
    /** (the first letters of its number: a line of hers and a line of the NAS's are of the same meeting, and two meetings' lines are two) */
    private static void log(String x, String s) { Diag.add("meet " + (x.isEmpty() ? "" : x.substring(0, 4)) + ": " + s); }
    /** a process of hers by its name, 0 = it isn't there (-1 = can't tell) */
    static int pid(Context c, String name) {
        ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE); List<ActivityManager.RunningAppProcessInfo> ps = am == null ? null : am.getRunningAppProcesses();
        if (ps == null) return -1;
        for (ActivityManager.RunningAppProcessInfo p : ps) if (name.equals(p.processName)) return p.pid;
        return 0;
    }

    /** her own process starts (App): a meeting that is on goes on (its gate is closed before anything of hers opens); one that ended while she was away is finished */
    static void open(Context c) {
        if (Kid.build(c) && !Kid.may(c, "meet")) return;   // (a person's phone: only when his switch opens her meetings; the house refuses them otherwise too)
        app = c.getApplicationContext(); final File r = root(app);
        if (!r.isDirectory()) return;                    // never a meeting on this tablet
        last = MeetBook.read(new File(r, "last"));
        final String x = MeetBook.word(MeetBook.read(mark(app)), "id");
        if (MeetBook.ID.matcher(x).matches()) {
            Map<String, String> m = MeetBook.read(new File(dir(x), "meta"));
            boolean same = "rec".equals(MeetBook.word(m, "st")) && !new File(dir(x), "why").exists() && !Keep.closedMark(app).exists()
                    && MeetBook.num(m, "boot") == Quit.bootN(app) && System.currentTimeMillis() - MeetBook.touched(dir(x)) < MeetBook.GO_ON;
            if (same) { at = MeetBook.num(m, "at"); ms = Math.max(0, SystemClock.elapsedRealtime() - MeetBook.num(m, "el")); id = x; h().post(() -> { log(x, "she came back in the middle of it"); begin(); }); }
            else h().post(() -> settle(x));
        } else if (mark(app).exists()) { mark(app).delete(); Hush.heal(app); }   // (a file the storage lost: nobody is behind it)
        h().post(() -> { clean(); if (!MeetBook.all(r).isEmpty() || !MeetBook.drops(r).isEmpty()) kick(false); });
    }

    // ------------------------------------------------------------------------------------------------ the bridge
    /** → "ok" | "on" | "no mic" | "no room" | "busy" | "err: …" (at once: her page stands still while it waits for us, and the tablet's storage is slow: the rest goes on behind it) */
    static String start(Context c, String by) {
        final String x, who = "phone".equals(by) || "voice".equals(by) ? by : "hold"; final long now = System.currentTimeMillis() / 1000, el = SystemClock.elapsedRealtime();
        synchronized (Meet.class) {
            if (on()) return "on";
            app = c.getApplicationContext();
            // (another app is in front, her new build is being put on, she is closing: a film or a restart in the middle of it would spoil both)
            String no = Away.on() ? "an app is open" : Updater.installing(app) ? "her update is being put on" : Keep.closedMark(app).exists() ? "she is closing" : "";
            if (!no.isEmpty()) { log("", "not now: " + no); return "busy"; }
            PackageManager pm = app.getPackageManager();
            if (!pm.hasSystemFeature(PackageManager.FEATURE_MICROPHONE) || app.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return "no mic";
            File r = root(app); r.mkdirs();
            if (r.getUsableSpace() < ROOM) return "no room";
            byte[] b = new byte[6]; new SecureRandom().nextBytes(b); StringBuilder s = new StringBuilder(); for (byte q : b) s.append(String.format("%02x", q));
            x = s.toString();
            at = now; ms = spms = stopAt = 0; lvl = n = holes = tries = 0; sp = mute = false; why = err = ""; id = x;
        }
        log(x, "on (" + who + ")");
        h().post(() -> { if (born(x, now, el, who)) begin(); });
        return "ok";
    }
    /** its two files, before its first sound: whoever starts from now on finds it */
    private static boolean born(String x, long now, long el, String by) {
        dir(x).mkdirs();
        if (MeetBook.put(new File(dir(x), "meta"), "id", x, "at", now, "by", by, "boot", Quit.bootN(app), "el", el, "st", "rec") && MeetBook.put(mark(app), "id", x, "at", now)) return true;
        log(x, "the tablet can't write"); MeetBook.delete(dir(x)); mark(app).delete();
        last = MeetBook.parse("{\"id\":\"" + x + "\",\"at\":" + now + ",\"ms\":0,\"n\":0,\"why\":\"room\"}"); id = ""; stopAt = 0; push();
        return false;
    }
    /** → "ok" | "off". The end itself comes on window.onMeet a moment later, when the last piece is closed */
    static String stop(String w) {
        if (!on()) return "off";
        if (stopAt == 0) { final String x = id; why = "phone".equals(w) ? "phone" : "hold"; stopAt = SystemClock.elapsedRealtime(); h().post(() -> { if (x.equals(id)) order(why); }); }
        return "ok";
    }
    /** what window.onMeet gets */
    static String state() {
        String x = id; MeetPost p = post;
        if (!x.isEmpty()) return "{\"on\":1,\"id\":\"" + x + "\",\"at\":" + at + ",\"ms\":" + ms + ",\"lvl\":" + lvl + ",\"sp\":" + (sp ? 1 : 0) + ",\"spms\":" + spms + ",\"n\":" + n
                + ",\"up\":" + (p == null ? 0 : p.up(x)) + ",\"mute\":" + (mute ? 1 : 0) + ",\"err\":\"" + err + "\"}";
        Map<String, String> l = last; String y = MeetBook.word(l, "id"); if (y.isEmpty()) return "{\"on\":0}";
        long k = MeetBook.num(l, "n");
        return "{\"on\":0,\"last\":{\"id\":\"" + y + "\",\"at\":" + MeetBook.num(l, "at") + ",\"ms\":" + MeetBook.num(l, "ms") + ",\"why\":\"" + MeetBook.word(l, "why") + "\",\"n\":" + k
                + ",\"up\":" + (app == null || !dir(y).isDirectory() ? k : p == null ? 0 : Math.min(k, p.up(y))) + "}}";
    }
    /** he deleted these on his phone (conf.json's meet_del, asked every 20 s: what is gone already costs one look): their sound goes from here too */
    static void delete(String ids) {
        if (app == null || ids == null) return;
        Matcher m = MeetBook.ID.matcher(ids);
        while (m.find()) {
            final String x = m.group();
            if (!x.equals(id) && (dir(x).isDirectory() || x.equals(MeetBook.word(last, "id")))) h().post(() -> forget(x));
        }
    }
    /** build 168: the house writes these down once more (conf.json's meet_again): all their sound, still here for 7 days, is sent again. One that is on its way already isn't touched */
    static void again(String ids) {
        if (app == null || ids == null) return;
        Matcher m = MeetBook.ID.matcher(ids);
        while (m.find()) { final String x = m.group(); if (!x.equals(id) && dir(x).isDirectory()) h().post(() -> { if (!x.equals(id) && MeetPost.reopen(dir(x))) { log(x, "sent again: the house asked"); kick(true); } }); }
    }
    private static void forget(String x) {
        if (x.equals(id)) return;
        if (dir(x).isDirectory()) { MeetBook.delete(dir(x)); log(x, "deleted by him"); kick(false); }
        if (x.equals(MeetBook.word(last, "id"))) { last = Collections.emptyMap(); new File(root(app), "last").delete(); push(); }
    }
    /** for her report to the NAS: «on.12m.p24.u22», «off.3» (pieces that aren't home yet) */
    static String word() {
        MeetPost p = post; String x = id;
        return x.isEmpty() ? "off." + (p == null ? 0 : p.waits) : "on." + ms / 60_000 + "m.p" + n + ".u" + (p == null ? 0 : p.up(x)) + (mute ? "" : ".loud") + (err.isEmpty() ? "" : "." + err);
    }

    private static void push() { MainActivity.page("window.onMeet&&onMeet(" + state() + ")"); }

    // ------------------------------------------------------------------------------------------------ while it is on (all of it on one thread of its own)
    private static void begin() {
        if (!on()) return;
        try {
            Speak.stop();
            MainActivity a = MainActivity.one == null ? null : MainActivity.one.get();
            if (a != null) a.runOnUiThread(() -> { CamsActivity k = CamsActivity.live; if (k != null) k.off(); ClipActivity v = ClipActivity.live; if (v != null) v.finish(); });
        } catch (Throwable t) { Log.w("Farida", "meet: " + t); }
        mute = Hush.on(app);     // the silence first, then the first word (closed by him a moment ago: it does nothing any more)
        beat = SystemClock.elapsedRealtime(); listen(true); send(why.isEmpty() ? "go" : "stop"); kick(false);
        for (int i = 0; i < 8 && !mute; i++) { SystemClock.sleep(75); mute = Hush.real(app); }   // (it is there a moment after it was asked for)
        push();
        if (!mute) log(id, "the tablet isn't wholly mute (its owner: " + (Owner.is(app) ? "yes" : "no") + ")");
        h().removeCallbacks(look); h().postDelayed(look, 3_000);
    }
    /** every three seconds: still silent? still recording? What the recorder says comes in broadcasts, and a Huawei may keep those from whoever it thinks asleep: it is never
     *  taken for dead by its silence alone, its files are looked at first */
    private static final Runnable look = new Runnable() { @Override public void run() {
        soon = false; if (!on()) return;
        long now = SystemClock.elapsedRealtime(); final File d = dir(id); final String s = st(d);
        if ("end".equals(s) || "drop".equals(s)) { over(id); return; }   // (it ended, and its last word never came)
        if (!"quit".equals(why)) { boolean m = Hush.on(app); if (m != mute) { mute = m; push(); } }
        if (stopAt > 0 && now - stopAt > 10_000) { log(id, "its recorder didn't answer the end"); byHand(why); return; }
        if (now - beat > (MainActivity.interactive(app) ? 8_000 : 20_000)) {
            if (stopAt == 0 && pid(app, app.getPackageName() + ":meet") != 0 && System.currentTimeMillis() - MeetBook.touched(d) < 20_000) {   // it writes (every 5 to 10 s)
                log(id, "its recorder is heard by its files only"); int was = n;
                beat = now; ms = now - MeetBook.num(MeetBook.read(new File(d, "meta")), "el"); n = MeetBook.list(d).size(); lvl = 0; sp = false; push(); if (n != was) kick(false);
            } else if (++tries > 6) { log(id, "its recorder doesn't come back"); byHand(why.isEmpty() ? "dead" : why); return; }
            else { log(id, "its recorder says nothing: asked again"); beat = now; send(why.isEmpty() ? "go" : "stop"); }
        }
        h().postDelayed(this, 3_000);
    } };
    /** a volume key, or somebody's hand on the sounds (MainActivity, and the tablet's own words about them): looked at in a moment */
    static void hush() { if (!on() || soon) return; soon = true; h().removeCallbacks(look); h().postDelayed(look, 200); }   // (a key held down says it twenty times a second: the first one counts)

    private static void order(String w) {
        final String x = id; if (x.isEmpty()) return;
        why = w; stopAt = SystemClock.elapsedRealtime();
        MeetBook.write(new File(dir(x), "why"), w);   // (a kill right now: whoever finds it finishes it, nobody goes on with it)
        send("stop"); h().removeCallbacks(look); h().postDelayed(look, 3_000);
    }
    private static void send(String op) {
        sentAt = SystemClock.elapsedRealtime();
        try { app.startService(new Intent(app, MeetService.class).putExtra("op", op).putExtra("id", id).putExtra("why", why)); }
        catch (Throwable t) { log(id, "the recorder didn't start: " + t.getClass().getSimpleName()); }   // (looked at again in seconds)
    }

    private static final BroadcastReceiver ear = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) {
        if (!ACT.equals(i.getAction())) { hush(); return; }
        String x = i.getStringExtra("id"), say = i.getStringExtra("say");
        if (x == null || !x.equals(id)) return;        // (any app may send a broadcast: only her recorder knows this number)
        beat = SystemClock.elapsedRealtime(); if (beat - sentAt > 60_000) tries = 0;
        if (say != null) log(x, say);
        if (i.hasExtra("err")) { err = String.valueOf(i.getStringExtra("err")); holes = i.getIntExtra("holes", 0); }
        int was = n;
        if (i.hasExtra("ms")) { ms = i.getLongExtra("ms", ms); spms = i.getLongExtra("spms", spms); n = i.getIntExtra("n", n); lvl = i.getIntExtra("lvl", 0); sp = i.getBooleanExtra("sp", false); }
        if (i.getBooleanExtra("over", false)) { over(x); return; }
        push(); if (n != was) kick(false);
    } };
    private static void listen(boolean want) {
        if (want == ears) return;
        try {
            if (want) {
                IntentFilter f = new IntentFilter(ACT);
                f.addAction("android.media.VOLUME_CHANGED_ACTION"); f.addAction("android.media.STREAM_MUTE_CHANGED_ACTION"); f.addAction("android.media.MASTER_MUTE_CHANGED_ACTION");
                f.addAction(AudioManager.RINGER_MODE_CHANGED_ACTION); f.addAction(NotificationManager.ACTION_INTERRUPTION_FILTER_CHANGED);
                if (android.os.Build.VERSION.SDK_INT >= 33) app.registerReceiver(ear, f, null, h(), Context.RECEIVER_NOT_EXPORTED); else app.registerReceiver(ear, f, null, h());
            } else app.unregisterReceiver(ear);
            ears = want;
        } catch (Throwable t) { log(id, String.valueOf(t)); }
    }

    /** it ended (its files say so): kept for her page, the silence undone, the last pieces on their way */
    private static void over(String x) {
        final File d = dir(x), r = root(app); close(x, why.isEmpty() ? "dead" : why);   // (its recorder closed it already, unless the storage was full to the last byte)
        Map<String, String> m = MeetBook.read(new File(d, "meta")); boolean drop = "drop".equals(MeetBook.word(m, "st"));
        if (!m.isEmpty()) {
            MeetBook.put(new File(r, "last"), "id", x, "at", MeetBook.num(m, "at"), "ms", MeetBook.num(m, "ms"), "why", MeetBook.word(m, "why"), "n", MeetBook.num(m, "n"));
            last = MeetBook.read(new File(r, "last"));
            log(x, "off (" + MeetBook.word(m, "why") + "): " + MeetBook.num(m, "ms") / 1000 + " s, speech " + MeetBook.num(m, "sp") / 1000 + " s, " + MeetBook.num(m, "n") + " pieces" + (holes > 0 ? ", holes " + holes : ""));
        }
        if (drop) { MeetBook.drop(r, x, false); MeetBook.delete(d); }   // no trace of it here, and none at home
        else if (MeetBook.num(MeetBook.read(new File(d, "post")), "gone") == 1) MeetBook.delete(d);   // he deleted it on his phone while it was on (MeetPost.gone)
        synchronized (Meet.class) {   // (a new one may have begun: its mark and its silence are its own)
            if (x.equals(MeetBook.word(MeetBook.read(mark(app)), "id"))) mark(app).delete();
            if (x.equals(id)) { id = ""; stopAt = 0; }
        }
        if (!on()) { h().removeCallbacks(look); soon = false; listen(false); Hush.off(app); push(); }
        kick(true);
    }
    /** its recorder is gone for good, or says nothing: what it left is closed here */
    private static void byHand(String w) {
        String x = id; if (x.isEmpty()) return;
        try { app.stopService(new Intent(app, MeetService.class)); } catch (Throwable ignored) { }
        SystemClock.sleep(400); close(x, w); over(x);
    }
    private static void close(String x, String w) {
        File d = dir(x); if (!"rec".equals(st(d))) return;
        int p = !on() || x.equals(id) ? pid(app, app.getPackageName() + ":meet") : 0; if (p > 0) { android.os.Process.killProcess(p); SystemClock.sleep(300); }   // (two hands never write one meeting; and a new one's recorder is left alone)
        long t = MeetBook.touched(d) / 1000;
        try { MeetBook.mend(d); } catch (Throwable e) { log(x, "mending: " + BlackBox.brief(String.valueOf(e))); }
        MeetBook.end(d, w, 0, t);
    }
    /** she starts and finds one that isn't on any more: ordered to end and killed before it did, his kill switch, a restart of the tablet, a sleep of hours */
    private static void settle(String x) {
        File d = dir(x);
        for (int i = 0; i < 24 && "rec".equals(st(d)) && pid(app, app.getPackageName() + ":meet") > 0; i++) SystemClock.sleep(250);   // its recorder may be closing it right now
        String w = MeetBook.text(new File(d, "why")).trim();
        close(x, !w.isEmpty() ? w : Keep.closedMark(app).exists() ? "quit" : "dead");
        over(x);
    }

    /** his kill switch (Quit): the tablet's sounds are his again at once, and the meeting is closed in what is left of her life; what doesn't fit is finished at her next start. → was one on */
    static boolean quit() {
        if (!on()) return false;
        order("quit"); Hush.off(app); return true;
    }
    /** (never on the UI thread) waits till it is closed */
    static void closing(long most) {
        long t = SystemClock.elapsedRealtime() + most;
        while ((on() || Hush.shut()) && SystemClock.elapsedRealtime() < t) SystemClock.sleep(40);
    }

    // ------------------------------------------------------------------------------------------------ the way home
    private static final Object K = new Object();
    private static volatile MeetPost post; private static boolean fresh, net; private static Thread up; private static ConnectivityManager.NetworkCallback nets;

    /** something to send (a piece was closed, one began or ended), or a way to send it (a network, the ten minutes' bell) */
    private static void kick(boolean way) {
        synchronized (K) {
            fresh = true; net |= way;
            if (up == null) { up = new Thread(Meet::home, "meet-home"); up.setDaemon(true); up.start(); } else K.notifyAll();
        }
    }
    /** Keep's bell, every ten minutes: the tablet slept with the screen off and nothing else would try again before he turns it on */
    static void bell(Context c) {
        MeetPost p = post; if (app == null || !root(app).isDirectory()) return;
        if (!on()) Hush.heal(app);
        if (p != null && (p.waits > 0 || !MeetBook.drops(root(app)).isEmpty())) kick(true);
        if (System.currentTimeMillis() - cleaned > 20 * 3_600_000L) h().post(Meet::clean);
    }
    private static void clean() {
        // (a folder nobody ended: she fell between its two first files, or there wasn't a byte left for its last words. At home they would wait for it for ever)
        String m = MeetBook.word(MeetBook.read(mark(app)), "id"); boolean any = false;
        if (!on()) for (File d : MeetBook.all(root(app))) if (!d.getName().equals(m) && "rec".equals(st(d))) {
            close(d.getName(), "dead"); any = true; if ("drop".equals(st(d))) { MeetBook.drop(root(app), d.getName(), false); MeetBook.delete(d); }
        }
        cleaned = System.currentTimeMillis(); int k = MeetBook.clean(root(app), cleaned / 1000, id);
        if (k > 0) log("", "the sound of " + k + " old ones is gone");
        if (k > 0 || any) kick(false);
    }

    /** the one thread that sends, as long as she lives: it sleeps while nothing waits, and holds the processor only around a request */
    private static void home() {
        android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_BACKGROUND);
        final PowerManager.WakeLock cpu = ((PowerManager) app.getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "LocationManagerService");   // (the tag: see KeepService.hold)
        cpu.setReferenceCounted(false);
        final ConnectivityManager cm = (ConnectivityManager) app.getSystemService(Context.CONNECTIVITY_SERVICE);
        final MeetPost p = new MeetPost(root(app), new MeetPost.Way() {
            @Override public MeetPost.Answer post(String path, byte[] body, String type, int most) {
                cpu.acquire(most + 5_000);
                Nas.Res r = Nas.bytes(app, path, body, type, most, "POST");
                return new MeetPost.Answer(r.code, r.text());
            }
            @Override public String net() { try { return String.valueOf(cm.getActiveNetwork()); } catch (Throwable t) { return "?"; } }
        }, Quit.build(app));
        post = p; String was = ""; int ups = -1;
        while (true) {
            long w;
            try {
                boolean f, a; synchronized (K) { f = fresh; a = net; fresh = net = false; }
                if (a) p.again(); if (f) p.load();
                w = p.step(SystemClock.elapsedRealtime());
                String t = p.trouble; if (!t.isEmpty() && !t.equals(was)) log("", "on its way home: " + t); was = t;
                int u = p.up(on() ? id : MeetBook.word(last, "id")); if (u != ups) { ups = u; if (!on()) push(); }   // her page shows how much is written down
            } catch (Throwable t) { log("", "on its way home: " + BlackBox.brief(String.valueOf(t))); w = 60_000; }
            if (w == 0) continue;
            try { if (cpu.isHeld()) cpu.release(); } catch (Throwable ignored) { }
            nets(w > 0);
            synchronized (K) {
                if (!fresh && !net) try { K.wait(w < 0 ? 0 : w); } catch (InterruptedException e) { return; }
            }
        }
    }
    /** while something waits: a network that comes is used at once */
    private static void nets(boolean want) {
        if (want == (nets != null)) return;
        ConnectivityManager m = (ConnectivityManager) app.getSystemService(Context.CONNECTIVITY_SERVICE);
        try {
            if (want) {
                final long from = SystemClock.elapsedRealtime();
                nets = new ConnectivityManager.NetworkCallback() { @Override public void onAvailable(Network x) { if (SystemClock.elapsedRealtime() - from > 1_500) kick(true); } };   // (the one that is there now isn't news)
                m.registerDefaultNetworkCallback(nets);
            } else { m.unregisterNetworkCallback(nets); nets = null; }
        } catch (Throwable t) { nets = null; Log.w("Farida", "meet: networks: " + t); }
    }
}
