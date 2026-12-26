package com.claudecall.farida;

import android.accessibilityservice.AccessibilityService;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.view.accessibility.AccessibilityEvent;

/**
 * Her hands on the car's box (farida-car, he said Dec 26: «يبقي ليها تحكم كامل علي جهاز العربيه عشان تعرف تنفذ اوامري»): she opens
 * Google Maps on a place («أنا مروّح» = home), plays his Spotify and goes back to the map by herself, so his eyes and hands stay on the road.
 * As an accessibility service it also knows which app has the screen (`top`: over the map she is a voice only), and its binding is what
 * lets her open an app while she is behind the map (Android lets a bound accessibility service start activities from the background).
 * Only in the car (Car.on): on the tablet it watches nothing and does nothing. Enabled once over adb by farida-car/install.ps1.
 */
public class CarHands extends AccessibilityService {
    static final String MAPS = "com.google.android.apps.maps", SPOTIFY = "com.spotify.music";
    /** the package that has the screen now ("" = not known: the service isn't on) */
    static volatile String top = "";
    /** the app that had the screen before she opened another one for him (to go back to: mostly the map) */
    static volatile String before = "";
    private static final Handler H = new Handler(Looper.getMainLooper());
    /** bound by Android now: without it an app opened from behind the map is silently refused, so nothing is tried */
    static volatile boolean bound;

    @Override public void onAccessibilityEvent(AccessibilityEvent e) {
        if (e == null || e.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED || e.getPackageName() == null) return;
        String p = e.getPackageName().toString();
        if (p.equals("com.android.systemui") || p.startsWith("com.android.inputmethod") || p.contains("keyboard")) return;   // a shade or a keyboard isn't an app in front
        if (Car.on(this)) { top = Car.top = p; CarPlace.tick(this); }
    }
    @Override public void onInterrupt() { }
    @Override protected void onServiceConnected() { bound = true; Diag.add("car hands on"); }
    @Override public boolean onUnbind(Intent i) { bound = false; top = Car.top = ""; return super.onUnbind(i); }
    @Override public void onDestroy() { bound = false; top = Car.top = ""; super.onDestroy(); }

    private static Intent launch(Context c, String pkg) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(pkg);
        if (i != null) i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        return i;
    }

    static boolean installed(Context c, String pkg) { return c.getPackageManager().getLaunchIntentForPackage(pkg) != null; }

    /** Google Maps driving to a place: lat,lon when known (home), else the words as he said them («مول العرب»). → null, or why not */
    static String navigate(Context c, double lat, double lon, String words) {
        if (!bound) return "her hands on the box are off";
        if (!installed(c, MAPS)) return "Google Maps isn't on the box";
        String q = !Double.isNaN(lat) ? lat + "," + lon : Uri.encode(words == null ? "" : words.trim());
        if (q.isEmpty()) return "no place";
        try {
            c.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("google.navigation:q=" + q + "&mode=d"))
                    .setPackage(MAPS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            before = MAPS; return null;
        } catch (ActivityNotFoundException e) { return "Maps didn't open"; }
    }

    /** an app by its package; remembers what was in front to come back to */
    static String open(Context c, String pkg) {
        if (!bound) return "her hands on the box are off";
        Intent i = launch(c, pkg);
        if (i == null) return "not on the box";
        String t = top; if (!t.isEmpty() && !t.equals(pkg) && !t.equals(c.getPackageName())) before = t;
        try { c.startActivity(i); return null; } catch (Exception e) { return "didn't open"; }
    }

    /** back to what was in front before (mostly the map), after ms; only if `from` still has the screen then (never over a call or what he opened) */
    static void back(final Context c, long ms, final String from) {
        final String to = before;
        if (to.isEmpty()) return;
        H.postDelayed(() -> { if (!from.equals(top)) return; Intent i = launch(c, to); if (i != null) try { c.startActivity(i); } catch (Exception ignored) { } }, ms);
    }

    /** play / pause / next / previous on whatever plays (Spotify), without opening anything */
    static String media(Context c, String what) {
        int k = "pause".equals(what) ? KeyEvent.KEYCODE_MEDIA_PAUSE : "next".equals(what) ? KeyEvent.KEYCODE_MEDIA_NEXT
                : "previous".equals(what) ? KeyEvent.KEYCODE_MEDIA_PREVIOUS : KeyEvent.KEYCODE_MEDIA_PLAY;
        AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        if (am == null) return "no audio";
        long t = SystemClock.uptimeMillis();
        am.dispatchMediaKeyEvent(new KeyEvent(t, t, KeyEvent.ACTION_DOWN, k, 0));
        am.dispatchMediaKeyEvent(new KeyEvent(t, t, KeyEvent.ACTION_UP, k, 0));
        return null;
    }

    /** Spotify plays what he asked for (a song, a singer, «أغانيّ»); the map comes back by itself after a few seconds */
    static String spotify(Context c, String what) {
        if (!bound) return "her hands on the box are off";
        if (!installed(c, SPOTIFY)) return "Spotify isn't on the box";
        String q = what == null ? "" : what.trim();
        String t = top; if (!t.isEmpty() && !t.equals(SPOTIFY) && !t.equals(c.getPackageName())) before = t;
        try {
            boolean mine = q.isEmpty() || q.matches("(?i).*(my songs|liked|أغاني[يّ]|بتاعتي|المفضل|اللي بحبها).*");
            Intent i = new Intent(android.provider.MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH);
            if (mine) i.putExtra(android.provider.MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/playlist").putExtra(android.app.SearchManager.QUERY, "Liked Songs");
            else i.putExtra(android.app.SearchManager.QUERY, q);
            c.startActivity(i.setPackage(SPOTIFY).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            back(c, 6000, SPOTIFY);
            return null;
        } catch (ActivityNotFoundException e) { return "Spotify didn't take it"; }
    }
}
