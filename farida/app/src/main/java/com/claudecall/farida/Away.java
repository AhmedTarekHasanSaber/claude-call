package com.claudecall.farida;

import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.PixelFormat;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;

/**
 * Another app is in front of her (Dec 23: the children watch a film on the tablet). She rests as with the screen off, so the
 * film has the tablet and its Wi-Fi to itself: no eyes, no ears, no voice, no greeting, no cameras over it; her page is told
 * (window.onAway: the gate of his power button, polyfills.js) and closes its mic and its camera. Every five seconds it looks
 * for his phone's orders (a hidden page's own clocks run slow). She is back in front:
 *  - by the tablet's home button (she is its home);
 *  - for an order of his phone that needs her face (seen.js → back());
 *  - by herself when nobody touched the tablet and nothing has played for ten minutes (a paused film, an app left open):
 *    otherwise the screen would go off by itself, and that means «sleep» to her. With the screen off by his power button she
 *    is in front again after ten minutes too, in the dark: his next look at the tablet finds her.
 * What was over her stops when she comes: a film that goes on in a little window over her face, or only its sound (Prime Video and Plex
 * do that by themselves at the home button), is asked to pause, then its window is closed; her ears open only after that.
 * Touches are heard through one invisible pixel (never where, never what). The apps have a loudness of their own: hers is all
 * the way up, a film starts at 60 % and then as he left it.
 */
final class Away {
    /** what is in front of her: an app of Apps, "other", or "" = nothing, she is */
    static volatile String id = "";
    private static volatile String next = ""; private static volatile long nextAt;
    private static volatile long aliveAt, darkAt;
    private static volatile Context app;
    private static View dot;
    private static final Handler H = new Handler(Looper.getMainLooper());
    static final long LEFT = 10 * 60_000L, LEFT_BLIND = 45 * 60_000L;

    private Away() { }

    static boolean on() { return !id.isEmpty(); }

    /** she opens this one now (Apps.open) */
    static void next(String which) { next = which; nextAt = SystemClock.elapsedRealtime(); }

    /** her screen went under another app (MainActivity.onStop) */
    static void gone(Context c) {
        if (!Car.tablet(c)) return;   // build 122: over the map or his music she neither comes back by herself nor stops what plays when he opens her
        String w = !next.isEmpty() && SystemClock.elapsedRealtime() - nextAt < 45_000 ? next : "other"; next = "";
        start(c, w);
        Diag.add("under " + ("other".equals(w) ? "another app" : w) + ": she rests");
    }
    /** the cameras, a clip or something she opened herself gave way, and her own screen, stopped under them already, hears nothing of what is in
     *  front now: a look a moment later. Nothing of hers up with the screen on = an app is over her */
    static void look(Context c) {
        final Context a = c.getApplicationContext();
        H.postDelayed(() -> {
            if (on() || MainActivity.here == 0 || MainActivity.up || MainActivity.screenOff || !MainActivity.interactive(a) || CamsActivity.busy() || ClipActivity.busy()) return;
            BlackBox.front(false); gone(a);
        }, 2500);
    }
    /** her process came again under an app (it fell, or a new build was taken): she stays under it, and looks after it as before */
    static void again(Context c) {
        if (on() || !Car.tablet(c) || MainActivity.here > 0 || BlackBox.front || !MainActivity.interactive(c)) return;
        start(c, Nas.prefs(c).getString("away_id", "other"));
    }
    private static void start(Context c, String w) {
        app = c.getApplicationContext(); id = w; wentAt = System.currentTimeMillis(); aliveAt = SystemClock.elapsedRealtime(); H.removeCallbacks(end); left = 0; focus(false); if (again != null) H.removeCallbacks(again);
        Nas.prefs(app).edit().putString("away_id", w).apply();
        if (!"other".equals(w)) volume(app, true);
        MainActivity.page("window.onAway&&onAway(" + org.json.JSONObject.quote(w) + ")");
        H.post(() -> { dot(true); H.removeCallbacks(tick); H.postDelayed(tick, 1500); });
    }

    /** she is in front again (MainActivity.onResume) */
    static void back(Context c) {
        if (SystemClock.elapsedRealtime() - nextAt > 3000) next = "";   // (the cameras closing for an app she opens now bring her up for a blink)
        if (!on()) { volume(c, false); return; }   // (also when her process fell under a film: hers comes back whatever happened)
        Door.over(c, false, null);   // (her own face is here: before the film under it has stopped)
        if (left == 0) { H.removeCallbacks(end); if (plays(c) || !Front.may(c)) end.run(); else H.postDelayed(end, 800); }   // (Android says that the app under her has stopped a moment after she is in front: looked at sooner, every app would read as a little window)
    }
    private static Runnable again;   // (an app he opens in those 4 s isn't hers to come over: start() takes it back)
    private static long wentAt;
    private static int left;   // how far it had to go: 1 the sound's focus, 2 «pause», 3 its window closed
    /** nothing plays and no little window = she is back at once; else 2.5 s at the very most */
    private static final Runnable end = new Runnable() { @Override public void run() {
        final Context c = app; if (c == null || !on()) { left = 0; return; }
        if (left >= 3 || !(plays(c) || AutoTap.small() || Front.small(c, System.currentTimeMillis() - wentAt + 5000))) {
            Diag.add("in front again" + (left == 0 ? "" : left == 1 ? ": its sound stopped" : left == 2 ? ": it was paused" : ": its window was closed"));
            left = 0; id = ""; H.removeCallbacks(tick); volume(c, false); dot(false);
            H.postDelayed(() -> focus(false), 500);
            MainActivity.page("window.onAway&&onAway('')");
            return;
        }
        left++;
        try {
            if (left == 1) focus(true);
            else if (left == 2) { AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE); for (int a : new int[]{KeyEvent.ACTION_DOWN, KeyEvent.ACTION_UP}) am.dispatchMediaKeyEvent(new KeyEvent(a, KeyEvent.KEYCODE_MEDIA_PAUSE)); }
            else for (final String pkg : Apps.these(c, id)) { held(c, pkg, true); H.postDelayed(() -> held(c, pkg, false), 400); }   // (opened from Android's own list of apps she doesn't know which: whichever of hers it is)
        } catch (Throwable t) { Diag.add("a film under her: " + t.getClass().getSimpleName()); }
        H.postDelayed(this, left < 3 ? 750 : 1000);
    } };
    private static final AudioManager.OnAudioFocusChangeListener NONE = x -> { };
    private static boolean focused;
    private static void focus(boolean on) {
        Context c = app; if (c == null || on == focused) return;
        AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE); focused = on;
        if (on) am.requestAudioFocus(NONE, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN); else am.abandonAudioFocus(NONE);
    }
    /** one of her apps held by the tablet's owner app, and given back: Android takes a held app's windows away, its little one too, and it keeps its place
     *  in the film itself. Given back again before each opening too (Apps.open), whatever ended her in between */
    static void held(Context c, String pkg, boolean on) {
        if (Build.VERSION.SDK_INT < 24 || !Owner.is(c)) return;
        try {
            DevicePolicyManager d = (DevicePolicyManager) c.getSystemService(Context.DEVICE_POLICY_SERVICE); ComponentName me = new ComponentName(c, Admin.class);
            if (d.isPackageSuspended(me, pkg) != on) d.setPackagesSuspended(me, new String[]{pkg}, on);
        } catch (Throwable t) { Diag.add("apps: held " + on + ": " + t.getClass().getSimpleName()); }
    }

    /** her face, now: his phone asked for her, or nobody is there any more */
    static void home(Context c, String why) {
        if (!on()) return;
        Diag.add("back to her face: " + why);
        final Context a = c.getApplicationContext();
        H.post(() -> Keep.open(a, false));
        if (again != null) H.removeCallbacks(again);
        H.postDelayed(again = () -> { if (on() && MainActivity.interactive(a)) Keep.open(a, true); }, 4000);   // (still under it: once more, by her name)
    }

    private static final Runnable tick = new Runnable() { @Override public void run() {
        final Context c = app;
        if (c == null || !on()) return;
        H.postDelayed(this, 5000);
        long now = SystemClock.elapsedRealtime();
        if (!MainActivity.interactive(c)) {   // his power button: nothing runs till the screen is on again
            aliveAt = now; if (darkAt == 0) darkAt = now;
            if (now - darkAt > LEFT) { darkAt = now; home(c, "the screen is off"); }
            return;
        }
        darkAt = 0;
        if (plays(c)) aliveAt = now;
        MainActivity.page("window.onAwayTick&&onAwayTick()");
        if (now - aliveAt > (dot != null ? LEFT : LEFT_BLIND)) { aliveAt = now; home(c, "nobody is there and nothing plays"); }
    } };
    static boolean plays(Context c) {
        try { AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE); return am != null && am.isMusicActive(); } catch (Throwable t) { return false; }
    }

    private static void dot(boolean on) {
        Context c = app; if (c == null) return;
        try {
            WindowManager wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
            if (on) Door.over(c, true, () -> home(c, "his ✕")); else Door.over(c, false, null);   // build 148: the way out and her eyes over whatever it is
            if (!on) { View v = dot; dot = null; if (v != null) wm.removeView(v); return; }
            if (dot != null || Build.VERSION.SDK_INT < 26 || !Settings.canDrawOverlays(c)) return;   // (leave given by the NAS's setup over adb)
            View v = new View(c);
            v.setOnTouchListener((x, e) -> { aliveAt = SystemClock.elapsedRealtime(); Door.touched(); return false; });
            WindowManager.LayoutParams p = new WindowManager.LayoutParams(1, 1, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH,
                    PixelFormat.TRANSLUCENT);
            p.gravity = Gravity.TOP | Gravity.START;
            wm.addView(v, p); dot = v;
        } catch (Throwable t) { dot = null; Diag.add("touches under an app: " + t.getClass().getSimpleName()); }
    }

    /** the apps' own loudness while one is in front, hers when she is back (kept on the tablet: her process may end meanwhile) */
    private static void volume(Context c, boolean apps) {
        try {
            AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE); SharedPreferences p = Nas.prefs(c);
            int s = AudioManager.STREAM_MUSIC, top = am.getStreamMaxVolume(s), hers = p.getInt("vol_hers", -1);
            if (apps) {
                if (hers >= 0 || Meet.on() || Hush.held()) return;   // (in a meeting everything reads «mute»: written down as hers it would keep her silent for good)
                p.edit().putInt("vol_hers", am.getStreamVolume(s)).commit();
                am.setStreamVolume(s, Math.max(top / 5, Math.min(top, p.getInt("vol_apps", Math.round(top * .6f)))), 0);
            } else if (hers >= 0) {
                if (!am.isStreamMute(s) && am.getStreamVolume(s) > 0) p.edit().putInt("vol_apps", am.getStreamVolume(s)).apply();
                am.setStreamVolume(s, hers, 0);
                p.edit().remove("vol_hers").commit();
            }
        } catch (Throwable t) { Diag.add("the apps' loudness: " + t.getClass().getSimpleName()); }
    }
}
