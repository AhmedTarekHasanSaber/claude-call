package com.claudecall.farida;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.Process;
import android.os.SystemClock;
import android.util.Log;

import java.io.File;
import java.io.IOException;
import java.util.Arrays;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;

/**
 * A meeting's recorder (build 85), a foreground service in a process of its own (":meet"): her page, her talk and her own process take most of the tablet's 2.7 GB, and any
 * of them may fall in the middle of a meeting; this one is a mic, a few MB and nothing else, and goes on. It never touches her settings, her page or her Tailscale: a
 * meeting's files (MeetBook) are all it reads and writes, and what it hears it tells her process in small broadcasts, numbers only (Meet).
 * Two threads: the mic's own, which does nothing slow, and the worker behind it with a minute's room between them, so the tablet's slow storage never costs a word.
 * Killed: Android starts it again in a second and it finds its meeting by itself (sticky, with files/meet/on: a service that asks for its last order again is started only
 * after twice the time it had been running). Within three minutes it is the same meeting, with a hole in its times; later than that it ends it properly.
 * It makes no sound and lights nothing.
 */
public class MeetService extends Service {
    private static final int NOTE = 83, BIT = 1_600;   // a tenth of a second at a time
    private static final Handler UI = new Handler(Looper.getMainLooper());            // (of the process, not of one service: the next meeting may begin before this one left)
    private static final Runnable BYE = () -> Process.killProcess(Process.myPid());   // (its memory is given back whole)
    private volatile Work work;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public void onCreate() {
        super.onCreate();
        // (a fall of this process ends it at once and Android starts it again: no «keeps stopping» question over a meeting)
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> { Log.w("Farida", "meet: " + e); Process.killProcess(Process.myPid()); });
        front();
    }

    @Override public int onStartCommand(Intent i, int flags, int sid) {
        front(); UI.removeCallbacks(BYE);
        String id = i == null ? MeetBook.word(MeetBook.read(Meet.mark(this)), "id") : String.valueOf(i.getStringExtra("id")), why = i != null && "stop".equals(i.getStringExtra("op")) ? String.valueOf(i.getStringExtra("why")) : "";
        Work w = work;
        if (w != null && !w.over && w.id.equals(id)) { if (why.isEmpty()) w.told = 0; else w.why = why; return START_STICKY; }
        File dir = new File(Meet.root(this), id); boolean known = MeetBook.ID.matcher(id).matches();
        if (!known || !"rec".equals(MeetBook.word(MeetBook.read(new File(dir, "meta")), "st"))) {   // (over already, and her process didn't hear it)
            if (known) tell(this, id, null, null, true);
            if (w == null || w.over) { leave(); return START_NOT_STICKY; }
            return START_STICKY;
        }
        if (w != null && !w.over && w.why.isEmpty()) w.why = "dead";   // (her process began another one: for her this one is over)
        work = new Work(id, dir, why, w); work.start();
        return START_STICKY;
    }

    /** (taken down before its end: by his kill switch, or by her own process, that heard nothing of it for a minute) */
    @Override public void onDestroy() { Work w = work; if (w != null && w.why.isEmpty()) { String s = MeetBook.text(new File(w.dir, "why")).trim(); w.why = !s.isEmpty() ? s : Keep.closedMark(this).exists() ? "quit" : "dead"; } super.onDestroy(); }

    private void leave() { stopForeground(true); stopSelf(); UI.removeCallbacks(BYE); UI.postDelayed(BYE, 4_000); }

    private void front() {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE); Notification.Builder b;
            if (Build.VERSION.SDK_INT >= 26) { nm.createNotificationChannel(new NotificationChannel("meet", "اجتماع", NotificationManager.IMPORTANCE_LOW)); b = new Notification.Builder(this, "meet"); }   // (LOW: no sound, ever)
            else b = new Notification.Builder(this);
            PendingIntent open = PendingIntent.getActivity(this, NOTE, Keep.homeIntent(this), PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
            startForeground(NOTE, b.setSmallIcon(R.drawable.ic_farida).setContentTitle("في اجتماع").setContentText("بكتب الكلام، ومفيش ولا صوت").setContentIntent(open).setOngoing(true).setShowWhen(false).build());
        } catch (Throwable t) { Log.w("Farida", "meet: foreground: " + t); }
    }

    /** what her process hears of it: numbers, and what went wrong; never a word (there are none here) */
    private static void tell(Context c, String id, Work w, MeetRec r, boolean over) {
        Intent i = new Intent(Meet.ACT).setPackage(c.getPackageName()).addFlags(Intent.FLAG_RECEIVER_REGISTERED_ONLY | Intent.FLAG_RECEIVER_FOREGROUND).putExtra("id", id).putExtra("over", over);
        if (r != null) i.putExtra("ms", r.ms()).putExtra("sp", r.ear.sp).putExtra("spms", r.speech()).putExtra("n", r.n).putExtra("lvl", r.ear.level());
        if (w != null) { i.putExtra("err", w.err()).putExtra("holes", w.holes); String s = w.said(); if (!s.isEmpty()) i.putExtra("say", s); }
        try { c.sendBroadcast(i); } catch (Throwable t) { Log.w("Farida", "meet: tell: " + t); }
    }

    /** the meeting itself: takes what the mic's thread hears, and does all that is slow */
    private final class Work extends Thread {
        final String id; private final File dir; private final Work before;
        volatile String why; volatile boolean over; volatile long told; volatile int holes;   // ordered to end / its files say it is over
        final ArrayBlockingQueue<Object> q = new ArrayBlockingQueue<>(620);   // a minute of sound (short[]), or where it goes on after a hole (Long, ms since the start)
        private String line = ""; private volatile Mic mic;

        Work(String id, File dir, String why, Work before) { super("meet-work"); this.id = id; this.dir = dir; this.why = why; this.before = before; }
        String err() { Mic m = mic; return m == null ? "" : m.err; }
        synchronized void say(String s) { Log.w("Farida", "meet: " + s); line = line.isEmpty() ? s : line + "; " + s; if (line.length() > 200) line = line.substring(0, 200); }
        synchronized String said() { String s = line; line = ""; return s; }

        @Override public void run() {
            final Context c = MeetService.this; PowerManager.WakeLock cpu = null; MeetRec r = null; String end; long was = MeetBook.touched(dir), ms = 0; boolean ran = false;
            try {
                cpu = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "LocationManagerService");   // (the tag: see KeepService.hold)
                cpu.setReferenceCounted(false); cpu.acquire(5 * 3_600_000L);
                if (before != null) before.join(5_000);
            } catch (Throwable t) { say("the processor: " + t.getClass().getSimpleName()); }
            try {
                Map<String, String> m = MeetBook.read(new File(dir, "meta")); long el = MeetBook.num(m, "el"), since = SystemClock.elapsedRealtime() - el, quiet = System.currentTimeMillis() - was;
                if (why.isEmpty()) why = MeetBook.text(new File(dir, "why")).trim();   // ordered to end, and killed before it did
                if (why.isEmpty() && Keep.closedMark(c).exists()) why = "quit";
                if (why.isEmpty() && (MeetBook.num(m, "boot") != Quit.bootN(c) || since < 0 || quiet > MeetBook.GO_ON)) why = "dead";
                boolean first = MeetBook.fresh(dir);
                r = new MeetRec(dir, first && since < 5_000 ? 0 : Math.max(0, since)); if (!first) { holes++; say("goes on after " + quiet / 1000 + " s"); }
                if (why.isEmpty()) {
                    ran = true; Mic x = mic = new Mic(this, el); x.start();
                    try { end = hear(r, x); } finally { x.halt(); }
                    x.join(2_000);
                    for (Object o; (o = q.poll()) != null; ) take(r, o);
                } else end = why;
                r.close();
            } catch (Throwable t) {
                end = t instanceof IOException || dir.getUsableSpace() < 50L << 20 ? "room" : "dead"; say("ended by " + BlackBox.brief(String.valueOf(t)));
                try { if (r != null) r.close(); } catch (Throwable x) { try { MeetBook.mend(dir); } catch (Throwable y) { say("mending: " + y.getClass().getSimpleName()); } }
            }
            // (found long after its death: its length is where its last piece ends, and it ended when it was last written to)
            if (ran && r != null) ms = r.ms();
            try { MeetBook.end(dir, end, ms, ran ? System.currentTimeMillis() / 1000 : was / 1000); } catch (Throwable t) { say("its end: " + t.getClass().getSimpleName()); }
            over = true; tell(c, id, this, r, true);      // (its files say it is over before anybody is told)
            try { if (Meet.pid(c, getPackageName()) == 0) Hush.off(c); } catch (Throwable t) { Log.w("Farida", "meet: hush: " + t); }   // her own process is gone: the tablet isn't left mute till it comes back
            try { if (cpu != null && cpu.isHeld()) cpu.release(); } catch (Throwable ignored) { }
            UI.post(() -> { if (work == this) leave(); });
        }

        private void take(MeetRec r, Object o) throws IOException {
            if (o instanceof short[]) r.feed((short[]) o, ((short[]) o).length); else { r.gap((Long) o); holes++; }
        }

        /** → why it ended */
        private String hear(MeetRec r, Mic m) throws Exception {
            int closed = r.n, none = 0; boolean lit = true; long litAt = 0;
            while (true) {
                Object o = q.poll(500, TimeUnit.MILLISECONDS);
                long now = SystemClock.elapsedRealtime();
                if (o != null) { take(r, o); none = 0; }
                else if (++none >= 12 && m.err.isEmpty()) { none = 0; say("the mic stood still"); m.wake(); }   // (six seconds of waiting, not of the clock: frozen and let go again, the mic still has its last four seconds)
                if (now - litAt > 2_000) { litAt = now; PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE); lit = pm == null || pm.isInteractive(); }
                if (now - told >= (lit ? 250 : 5_000)) { told = now; tell(MeetService.this, id, this, r, false); }   // four a second for her pen; in the dark nobody looks
                if (!why.isEmpty()) return why;
                if (m.dead) return "mic";
                String by = r.over(); if (!by.isEmpty()) return by;
                if (r.n != closed) { closed = r.n; if (dir.getUsableSpace() < Meet.ROOM) return "room"; }
            }
        }
    }

    /** the mic's own thread. A read that fails: opened again, later each time (~half a minute in all), then it is the end; what was missed is a hole in the times, never a shift */
    private final class Mic extends Thread {
        private final Work w; private final long el; private volatile Ear open; private volatile boolean run = true;
        volatile boolean dead; volatile String err = "";   // "" | "mic" (being opened again) | "no sound" (nothing but zeros: another app has it)
        Mic(Work w, long el) { super("meet-mic"); this.w = w; this.el = el; }
        void halt() { run = false; interrupt(); }
        /** a read that never comes back: what it waits for is closed under it */
        void wake() { Ear e = open; if (e != null) try { e.stop(); } catch (Throwable ignored) { } }

        @Override public void run() {
            Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_AUDIO);
            int bad = 0, dumb = 0; boolean hole = false;
            while (run) {
                Ear e = null; boolean again = false;
                try {
                    e = open = MeetService.this.open(); int zeros = 0; long good = 0; MeetRec.Pace pace = new MeetRec.Pace();
                    while (run && e != null) {
                        short[] b = new short[BIT]; int k = e.read(b);
                        if (k <= 0) { w.say("the mic's read said " + k); break; }
                        long now = SystemClock.elapsedRealtime() - el, lost = pace.lost(now, k);
                        if (lost > 0) { hole = true; w.say("the mic lost " + lost / 1000 + " s"); }   // (she was frozen, or the tablet was too busy)
                        if (hole && w.q.remainingCapacity() > 1) { w.q.offer(now - k / 16); hole = false; }
                        if (!hole && !w.q.offer(k == BIT ? b : Arrays.copyOf(b, k))) { hole = true; w.say("the storage stopped for a minute"); }
                        boolean none = true; for (int j = 0; none && j < k; j++) none = b[j] == 0;
                        zeros = none ? zeros + 1 : 0;
                        if (!none) { if (good > 50) dumb = 0; if (good > 5) err = ""; }
                        if (++good == 100) bad = 0;   // ten seconds of it: whatever failed is over
                        if (zeros == 100 || (zeros > 100 && zeros % 600 == 0)) {   // Android gives the mic to the newest who asks: we ask again
                            if (err.isEmpty()) w.say("ten seconds of nothing at all from the mic");
                            err = "no sound"; if (++dumb <= 3) { again = true; break; }
                        }
                    }
                } catch (Throwable t) { if (run) w.say("the mic: " + BlackBox.brief(String.valueOf(t))); }
                finally { open = null; if (e != null) e.close(); }
                if (!run) return;
                hole = true;
                if (again) continue;
                err = "mic"; if (++bad > 7) { dead = true; return; }
                try { Thread.sleep(Math.min(8_000, 250L << bad)); } catch (InterruptedException x) { if (!run) return; }
            }
        }
    }

    /** what the recorder listens to */
    private interface Ear { int read(short[] b); void stop(); void close(); }

    private Ear open() {
        final File test = new File(getFilesDir(), "meet-test.wav");
        if (("ranchu".equals(Build.HARDWARE) || "goldfish".equals(Build.HARDWARE)) && test.exists()) return new Played(test);   // (the emulator has no ear)
        int least = AudioRecord.getMinBufferSize(Ima.RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        for (int from : new int[] { MediaRecorder.AudioSource.VOICE_RECOGNITION, MediaRecorder.AudioSource.MIC }) {
            AudioRecord a = null;
            try {
                a = new AudioRecord(from, Ima.RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(least * 4, 8 * Ima.RATE));   // (4 s of room: a busy tablet)
                if (a.getState() == AudioRecord.STATE_INITIALIZED) {
                    a.startRecording();
                    if (a.getRecordingState() == AudioRecord.RECORDSTATE_RECORDING) {
                        final AudioRecord r = a;
                        return new Ear() {
                            @Override public int read(short[] b) { return r.read(b, 0, b.length); }
                            @Override public void stop() { r.stop(); }
                            @Override public void close() { try { r.stop(); } catch (Throwable ignored) { } r.release(); }
                        };
                    }
                }
            } catch (Throwable t) { Log.w("Farida", "meet: mic " + from + ": " + t); }
            if (a != null) a.release();
        }
        return null;
    }

    /** the emulator's ear: a talk the tests put there (16 kHz, mono, 16 bit), at its own speed, round and round */
    private static final class Played implements Ear {
        private static final int HEAD = 44; private final byte[] b; private int at = HEAD; private final long t0 = SystemClock.elapsedRealtime(); private long given;
        Played(File f) { byte[] x = MeetBook.bytes(f); b = x == null ? new byte[0] : x; }
        @Override public int read(short[] o) {
            if (b.length < HEAD + 2 * o.length) return -1;
            given += o.length; long wait = t0 + given / 16 - SystemClock.elapsedRealtime(); if (wait > 0) SystemClock.sleep(wait);
            for (int i = 0; i < o.length; i++) { if (at + 1 >= b.length) at = HEAD; o[i] = (short) (b[at] & 255 | b[at + 1] << 8); at += 2; }
            return o.length;
        }
        @Override public void stop() { }
        @Override public void close() { }
    }
}
