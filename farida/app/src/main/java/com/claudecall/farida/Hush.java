package com.claudecall.farida;

import android.app.NotificationManager;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.media.AudioManager;
import android.os.SystemClock;
import android.util.Log;

import java.io.File;
import java.util.HashMap;
import java.util.Map;

/**
 * Not a sound from the tablet while a meeting is on (build 85, he said Dec 23: «متعملش اي صوت تحت اي سبب»): not hers, not another app's, not a notification's, not an
 * alarm's. Three locks, one over the other: the whole device is mute (she is its owner: no volume key and no app undoes that), Android's «total silence» where she may
 * set it, and the music itself (all there is when she may do neither: real() then says so, and her page shows it).
 * How it all was is written in a file BEFORE anything is touched, and put back from it: at the end, or at the next start of any process of hers with no meeting on
 * (heal). The first two locks live through a crash and even through a restart of the tablet: without that file it would stay mute for ever.
 *
 * The mute of his power button (MainActivity.mute, «muted_off») is another thing and both can be on. While this one holds, the music reads «mute» whoever did it, and
 * leaving «total silence» un-mutes it whoever wanted it mute (Android 10, muteRingerModeStreams). So his button only leaves its mark meanwhile, and at the end
 * the music is what the mark says then: he pressed it in the meeting = she stays mute in the dark till he presses again.
 */
final class Hush {
    private static final int M = AudioManager.STREAM_MUSIC, ALL = NotificationManager.INTERRUPTION_FILTER_ALL, NONE = NotificationManager.INTERRUPTION_FILTER_NONE;
    private static final int[] S = { M, AudioManager.STREAM_ALARM, AudioManager.STREAM_RING, AudioManager.STREAM_NOTIFICATION, AudioManager.STREAM_SYSTEM };
    /** how it was: the device already mute (1), the filter (0 = not hers to touch), the ringer, the music mute by somebody's own will (1), each stream's volume (-1 = mute then, -2 = not known) */
    private static final String[] WAS = { "own", "filter", "ring", "mus", "vm", "va", "vr", "vn", "vs" };
    private static volatile boolean held, shut, his;   // (in her own process) on or being undone right now / nothing can be heard yet / the music was mute before it, by somebody's own will
    private static int turn;                      // one «on» or «off» after another: what an older «off» still wanted to do is dropped
    private static boolean sure;                  // she asked for the silence herself and nothing was asked since. Android does all this in its own time and says how it is NOW, not what it was asked: an order is skipped by its word only then
    private static int asks, begs;                // orders in a row it took no notice of (each one is written on its storage: after a few, one a minute)
    private static Map<String, String> kept;      // how it was, when the storage wouldn't take it (it is full): only the music is mute then, and it must sound again all the same

    private Hush() { }

    static File file(Context c) { return new File(Meet.root(c), "hush"); }
    private static AudioManager am(Context c) { return (AudioManager) c.getSystemService(Context.AUDIO_SERVICE); }
    private static NotificationManager nm(Context c) { return (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE); }
    private static DevicePolicyManager dpm(Context c) { return (DevicePolicyManager) c.getSystemService(Context.DEVICE_POLICY_SERVICE); }
    private static ComponentName me(Context c) { return new ComponentName(c, Admin.class); }

    /** his power button's mute leaves only its mark now (MainActivity.mute) */
    static boolean held() { return held; }
    static boolean shut() { return shut; }
    static boolean his() { return his; }

    /** a meeting is on: whatever isn't mute is muted (called again every few seconds and after a volume key). → is the whole tablet really silent, read back */
    static synchronized boolean on(Context c) {
        if (Keep.closedMark(c).exists()) return real(c);   // closed by him: from that tap on nothing mutes the tablet again (she may not start for days)
        held = shut = true; turn++;
        boolean noted = false;
        try {
            Map<String, String> w = MeetBook.read(file(c));   // (one that is there stays: she fell and came back, or the last meeting's was still being undone: «how it is» now would be the silence itself)
            if (w.isEmpty()) { w = kept != null ? kept : look(c); noted = keep(c, w, 0); kept = noted ? null : w; } else noted = MeetBook.num(w, "back") == 0 || keep(c, w, 0);
            his = MeetBook.num(w, "mus") == 1;
            AudioManager a = am(c); if (!a.isStreamMute(M)) a.adjustStreamVolume(M, AudioManager.ADJUST_MUTE, 0);
            if (noted && Owner.is(c)) { if (sure && dpm(c).isMasterVolumeMuted(me(c))) asks = 0; else if (asks++ < 5 || asks % 20 == 0) dpm(c).setMasterVolumeMuted(me(c), true); }
        } catch (Throwable t) { Diag.add("meet: the silence: " + t); }
        try {
            NotificationManager n = nm(c);
            if (noted && n.isNotificationPolicyAccessGranted()) { if (sure && n.getCurrentInterruptionFilter() == NONE) begs = 0; else if (begs++ < 5 || begs % 20 == 0) n.setInterruptionFilter(NONE); }
        } catch (Throwable t) { Diag.add("meet: the total silence: " + t.getClass().getSimpleName()); }
        sure = true;
        if (!noted) Diag.add("meet: how the sounds were can't be written: only the music is mute");
        return real(c);
    }

    /** the whole tablet, not only her music */
    static boolean real(Context c) {
        try {
            if (Owner.is(c)) return dpm(c).isMasterVolumeMuted(me(c));
            return nm(c).getCurrentInterruptionFilter() == NONE && am(c).isStreamMute(M);
        } catch (Throwable t) { return false; }
    }

    private static Map<String, String> look(Context c) {
        AudioManager a = am(c); NotificationManager n = nm(c); Map<String, String> w = new HashMap<>();
        boolean mark = App.hers(c) && Nas.prefs(c).getBoolean("muted_off", false);
        w.put("own", Owner.is(c) && dpm(c).isMasterVolumeMuted(me(c)) ? "1" : "0");
        w.put("filter", String.valueOf(n.isNotificationPolicyAccessGranted() ? Math.max(ALL, n.getCurrentInterruptionFilter()) : 0));   // (0 is also Android's «unknown»: then it is «all»)
        w.put("ring", String.valueOf(a.getRingerMode()));
        w.put("mus", a.isStreamMute(M) && !mark ? "1" : "0");
        for (int i = 0; i < S.length; i++) w.put(WAS[4 + i], String.valueOf(a.isStreamMute(S[i]) ? -1 : a.getStreamVolume(S[i])));
        return w;
    }
    /** back = 1: all of it is undone, only looked at once or twice more */
    private static boolean keep(Context c, Map<String, String> w, int back) {
        Object[] kv = new Object[2 * WAS.length + 2]; int k = 0;
        for (String s : WAS) { kv[k++] = s; kv[k++] = MeetBook.num(w, s); }
        kv[k++] = "back"; kv[k] = back;
        file(c).getParentFile().mkdirs(); return MeetBook.put(file(c), kv);
    }

    /** everything as it was, behind the caller's back (a second, and two more looks at it). A meeting that begins meanwhile stops it */
    static void off(Context c0) {
        final Context c = c0.getApplicationContext() == null ? c0 : c0.getApplicationContext(); final int me;
        synchronized (Hush.class) { me = ++turn; sure = false; asks = begs = 0; }
        new Thread(() -> { try { undo(c, me); } catch (Throwable t) { Diag.add("meet: un-muting: " + t); } }, "unhush").start();
    }
    private static void undo(Context c, int mine) {
        final Map<String, String> w; final boolean loud;
        synchronized (Hush.class) {
            if (turn != mine) return;
            final Map<String, String> mem = kept; kept = null;
            if (!file(c).exists() && mem == null) { held = shut = false; return; }
            Map<String, String> x = MeetBook.read(file(c)); if (x.isEmpty() && mem != null) x = mem;
            if (x.isEmpty() && !file(c).exists()) { held = shut = false; return; }   // (another process of hers undid it this very moment)
            w = x.isEmpty() ? MeetBook.parse("{\"filter\":" + (nm(c).isNotificationPolicyAccessGranted() ? ALL : 0) + ",\"ring\":" + AudioManager.RINGER_MODE_NORMAL + ",\"vm\":-2,\"va\":-2,\"vr\":-2,\"vn\":-2,\"vs\":-2}") : x;   // (the storage lost its words: everything sounds, at its own loudness)
            held = true;
            try {
                NotificationManager n = nm(c); int f = (int) MeetBook.num(w, "filter");
                if (f > 0 && n.isNotificationPolicyAccessGranted() && (f != NONE || n.getCurrentInterruptionFilter() != f)) {   // (it may say «all» still, with our «none» on its way)
                    if (f == NotificationManager.INTERRUPTION_FILTER_PRIORITY) filter(n, ALL);   // (straight from «total silence» to «priority only» Android 10 leaves the bell silent for good: only «all» gives it back)
                    filter(n, f);
                }
            } catch (Throwable t) { Diag.add("meet: the total silence stays: " + t.getClass().getSimpleName()); }
            streams(c, w); loud = lift(c, w);   // the owner's lock last: nothing half undone is heard
            if (loud) { shut = false; keep(c, w, 1); } else Diag.add("meet: the tablet is still mute after it");
        }
        // Android puts the streams back in its own time, and his power button may have been pressed in between
        for (int ms : new int[] { 500, 1500 }) {
            SystemClock.sleep(ms);
            synchronized (Hush.class) { if (turn != mine) return; streams(c, w); }
        }
        synchronized (Hush.class) { if (turn == mine) { if (loud || lift(c, w)) { file(c).delete(); shut = false; } held = false; } }   // (still mute: the file stays, and the next look of hers tries again)
    }
    private static void filter(NotificationManager n, int f) {
        n.setInterruptionFilter(f);
        for (int i = 0; i < 20 && n.getCurrentInterruptionFilter() != f; i++) SystemClock.sleep(25);
        SystemClock.sleep(150);   // (the streams it held are let go a moment after)
    }
    /** the whole device can sound again: asked, then read back (it takes the tablet a moment) */
    private static boolean lift(Context c, Map<String, String> w) {
        try {
            if (MeetBook.num(w, "own") == 1 || !Owner.is(c)) return true;
            for (int i = 0; i < 12; i++) {
                if (i % 4 == 0) dpm(c).setMasterVolumeMuted(me(c), false);
                if (!dpm(c).isMasterVolumeMuted(me(c))) return true;
                SystemClock.sleep(50);
            }
        } catch (Throwable t) { Diag.add("meet: the tablet's mute stays: " + t); }
        return false;
    }
    /** the music, the ringer, and each stream, every one by itself: what Android refuses of one never keeps another mute. Android 10 brings some of it back otherwise than it
     *  was: a ring or a notice whose loudness was nothing sounds again, at 1 (muteRingerModeStreams: the apps' notices on her tablet are at nothing, Apps.quietNotices), and a
     *  «silent» ringer comes back as an ordinary one: its streams are muted by hand then (an app that asks for «silent» itself turns «do not disturb» on with it) */
    private static void streams(Context c, Map<String, String> w) {
        final AudioManager a = am(c); final int ring = (int) MeetBook.num(w, "ring"); final boolean plain = MeetBook.num(w, "filter") <= ALL;   // (with another filter on, the ringer is that filter's: put back by hand it would turn it off)
        // (a helper's process never reads her settings: it puts back what was, and her own process mutes again in the dark if it must)
        final boolean mute = MeetBook.num(w, "mus") == 1 || (App.hers(c) && Nas.prefs(c).getBoolean("muted_off", false));
        each(() -> { if (a.isStreamMute(M) != mute) a.adjustStreamVolume(M, mute ? AudioManager.ADJUST_MUTE : AudioManager.ADJUST_UNMUTE, 0); });
        each(() -> { if (plain && ring != AudioManager.RINGER_MODE_SILENT && a.getRingerMode() != ring) a.setRingerMode(ring); });
        for (int i = 0; i < S.length; i++) {
            final int s = S[i], v = (int) MeetBook.num(w, WAS[4 + i]);
            each(() -> {
                int now = a.isStreamMute(s) ? -1 : a.getStreamVolume(s);
                if (now == v || v == -2 || (now == -1 && (v == 0 || !plain || s == M))) return;   // (a loudness given to a stream that is mute un-mutes it)
                if (v >= 0) a.setStreamVolume(s, v, 0);
                else if (s != M && now > 1) a.adjustStreamVolume(s, AudioManager.ADJUST_MUTE, 0);
                else if (s != M && now == 1) a.setStreamVolume(s, 0, 0);
            });
        }
    }
    private static void each(Runnable r) { try { r.run(); } catch (Throwable t) { Log.w("Farida", "hush: " + t); } }

    /** every process of hers at its first breath (App), and her ten minutes' bell: a silence of ours with no meeting behind it goes */
    static void heal(Context c) {
        if (Meet.mark(c).exists()) return;
        if (!file(c).exists()) { if (App.hers(c)) stray(c); return; }
        if (MeetBook.num(MeetBook.read(file(c)), "back") == 1) { if (!held) file(c).delete(); return; }   // (undone long ago, and she ended before she put the file away: his sounds are as he left them since)
        held = true;   // (her screen may open before it is undone)
        Diag.add("meet: a silence was left behind: undone");
        off(c);
    }
    /** (somebody emptied her storage in the middle of a meeting: the note is gone and the tablet is mute. Only its owner can have done that, and she never does it but here) */
    private static void stray(Context c) {
        new Thread(() -> { synchronized (Hush.class) { try {
            if (file(c).exists() || Meet.mark(c).exists() || !Owner.is(c) || !dpm(c).isMasterVolumeMuted(me(c))) return;
            Diag.add("meet: the tablet was mute with nothing written of why: undone");
            Meet.root(c).mkdirs(); if (file(c).createNewFile()) off(c);   // (a note with no words: everything sounds, undo)
        } catch (Throwable t) { Log.w("Farida", "hush: " + t); } } }, "stray").start();
    }
}
