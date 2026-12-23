package com.claudecall.farida;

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
        String w = !next.isEmpty() && SystemClock.elapsedRealtime() - nextAt < 20_000 ? next : "other"; next = "";
        start(c, w);
        Diag.add("under " + ("other".equals(w) ? "another app" : w) + ": she rests");
    }
    /** her process came again under an app (it fell, or a new build was taken): she stays under it, and looks after it as before */
    static void again(Context c) {
        if (on() || MainActivity.here > 0 || BlackBox.front || !MainActivity.interactive(c)) return;
        start(c, Nas.prefs(c).getString("away_id", "other"));
    }
    private static void start(Context c, String w) {
        app = c.getApplicationContext(); id = w; aliveAt = SystemClock.elapsedRealtime();
        Nas.prefs(app).edit().putString("away_id", w).apply();
        if (!"other".equals(w)) volume(app, true);
        MainActivity.page("window.onAway&&onAway(" + org.json.JSONObject.quote(w) + ")");
        H.post(() -> { dot(true); H.removeCallbacks(tick); H.postDelayed(tick, 1500); });
    }

    /** she is in front again (MainActivity.onResume) */
    static void back(Context c) {
        volume(c, false);   // (also when her process fell under a film: hers comes back whatever happened)
        next = "";
        if (!on()) return;
        id = ""; H.removeCallbacks(tick);
        H.post(() -> { if (!on()) dot(false); });
        MainActivity.page("window.onAway&&onAway('')");
        Diag.add("in front again");
    }

    /** her face, now: his phone asked for her, or nobody is there any more */
    static void home(Context c, String why) {
        if (!on()) return;
        Diag.add("back to her face: " + why);
        final Context a = c.getApplicationContext();
        H.post(() -> Keep.open(a, false));
        H.postDelayed(() -> { if (on() && MainActivity.interactive(a)) Keep.open(a, true); }, 4000);   // (still under it: once more, by her name)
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
            if (!on) { View v = dot; dot = null; if (v != null) wm.removeView(v); return; }
            if (dot != null || Build.VERSION.SDK_INT < 26 || !Settings.canDrawOverlays(c)) return;   // (leave given by the NAS's setup over adb)
            View v = new View(c);
            v.setOnTouchListener((x, e) -> { aliveAt = SystemClock.elapsedRealtime(); return false; });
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
                if (hers >= 0) return;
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
