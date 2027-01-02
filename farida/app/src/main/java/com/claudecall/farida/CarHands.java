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
 * Only in the car (Car.on): on the tablet it watches nothing and does nothing. Resting till he asks for something of hers (wake, 182).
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
    static volatile CarHands me;
    @Override protected void onServiceConnected() { me = this; bound = true; top = Car.top = front(); }
    /** the app in front this moment ("" = can't be read) */
    static String front() {
        CarHands h = me; if (!bound || h == null) return "";
        try { android.view.accessibility.AccessibilityNodeInfo r = h.getRootInActiveWindow(); return r == null || r.getPackageName() == null ? top : r.getPackageName().toString(); } catch (Throwable t) { return top; }
    }
    /** 182: her hands rest (CarDebug.hands says why). What he asks wakes them, a minute after the last of it they rest again. → on now? */
    static boolean wake(Context c0) {
        final Context c = c0.getApplicationContext(); if (!Car.on(c) || !AutoTap.there(c)) return bound;   // (the one Farida has no hands to wake)
        H.removeCallbacksAndMessages(REST); H.postAtTime(() -> CarDebug.hands(c, false, false), REST, SystemClock.uptimeMillis() + 60_000);
        if (bound || !CarDebug.hands(c, true, false) || Looper.myLooper() == Looper.getMainLooper()) return bound;
        for (int i = 0; i < 30 && !bound; i++) SystemClock.sleep(100);   // (Android binds them in a part of a second)
        return bound;
    }
    private static final Object REST = new Object();

    // Her eyes and finger on the app in front (he said Dec 26 «هي اللي بتاخد الfull control على شاشة العربية»: he drives, she does what his
    // hands would). Only on his order, read fresh each time, nothing kept or logged; a password field is never read nor its text sent.
    private static void walk(android.view.accessibility.AccessibilityNodeInfo n, StringBuilder out, java.util.HashSet<String> seen, int depth) {
        if (n == null || depth > 30 || out.length() > 1800) return;
        if (n.isVisibleToUser() && !n.isPassword()) {
            CharSequence t = n.getText() != null && n.getText().length() > 0 ? n.getText() : n.getContentDescription();
            if (t != null) { String s = t.toString().replaceAll("\\s+", " ").trim(); if (s.length() > 0 && s.length() < 80 && seen.add(s)) out.append(n.isClickable() || clickableUp(n) ? "[" + s + "] " : s + " · "); }
        }
        for (int i = 0; i < n.getChildCount(); i++) walk(n.getChild(i), out, seen, depth + 1);
    }
    private static boolean clickableUp(android.view.accessibility.AccessibilityNodeInfo n) {
        for (int i = 0; n != null && i < 4; i++, n = n.getParent()) if (n.isClickable()) return true;
        return false;
    }
    /** what the app in front shows: its words, [in brackets] what can be tapped */
    static String screen() {
        CarHands h = me; if (!bound || h == null) return null;
        android.view.accessibility.AccessibilityNodeInfo root = h.getRootInActiveWindow(); if (root == null) return "";
        StringBuilder b = new StringBuilder(); walk(root, b, new java.util.HashSet<String>(), 0); return b.toString().trim();
    }
    /** where she never taps (told to him with the question, Dec 26): the box's settings and permissions, a store, installing or removing an app. By the window in front now, not by what was there before */
    static final java.util.regex.Pattern NEVER = java.util.regex.Pattern.compile("settings|installer|permission|\\.vending|appstore|appmarket|appgallery|market\\.|aptoide|apkpure|setupwizard|systemui", java.util.regex.Pattern.CASE_INSENSITIVE);
    /** taps what shows these words (exact first, then a part of it); null = done */
    static String tap(String words) {
        CarHands h = me; if (!bound || h == null) return "her hands on the box are off";
        String w = words == null ? "" : words.trim(); if (w.isEmpty()) return "nothing to tap";
        android.view.accessibility.AccessibilityNodeInfo root = h.getRootInActiveWindow(); if (root == null) return "nothing on the screen";
        if (root.getPackageName() == null || NEVER.matcher(root.getPackageName()).find() || c0(h).equals(root.getPackageName().toString())) return "the settings, a store or an install: his own finger only";
        java.util.List<android.view.accessibility.AccessibilityNodeInfo> l = root.findAccessibilityNodeInfosByText(w);
        android.view.accessibility.AccessibilityNodeInfo best = null;
        for (android.view.accessibility.AccessibilityNodeInfo n : l) {
            if (!n.isVisibleToUser() || n.isPassword()) continue;
            CharSequence t = n.getText() != null ? n.getText() : n.getContentDescription();
            if (best == null || (t != null && t.toString().trim().equalsIgnoreCase(w))) best = n;
        }
        for (int i = 0; best != null && i < 6; i++, best = best.getParent())
            if (best.isClickable()) return best.performAction(android.view.accessibility.AccessibilityNodeInfo.ACTION_CLICK) ? null : "the tap didn't take";
        return "no «" + w + "» to tap on the screen";
    }
    private static String c0(Context c) { return c.getPackageName(); }   // (her own settings too)
    /** back, home or a scroll, as his finger would */
    static String gesture(String what) {
        CarHands h = me; if (!bound || h == null) return "her hands on the box are off";   // (the one Farida has none: home() below is all of it there)
        switch (what == null ? "" : what) {
            case "back": return h.performGlobalAction(GLOBAL_ACTION_BACK) ? null : "no";
            case "home": return h.performGlobalAction(GLOBAL_ACTION_HOME) ? null : "no";
            case "down": case "up": {
                android.view.accessibility.AccessibilityNodeInfo r = h.getRootInActiveWindow(); if (r == null) return "nothing on the screen";
                java.util.ArrayDeque<android.view.accessibility.AccessibilityNodeInfo> q = new java.util.ArrayDeque<>(); q.add(r);
                while (!q.isEmpty()) { android.view.accessibility.AccessibilityNodeInfo n = q.poll(); if (n == null) continue;
                    if (n.isScrollable()) return n.performAction("down".equals(what) ? android.view.accessibility.AccessibilityNodeInfo.ACTION_SCROLL_FORWARD : android.view.accessibility.AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD) ? null : "it didn't scroll";
                    for (int i = 0; i < n.getChildCount(); i++) q.add(n.getChild(i)); }
                return "nothing scrolls here";
            }
            default: return "unknown";
        }
    }
    @Override public boolean onUnbind(Intent i) { bound = false; top = Car.top = ""; return super.onUnbind(i); }
    @Override public void onDestroy() { bound = false; me = null; top = Car.top = ""; super.onDestroy(); }

    /** the box's own home screen, as its button: needs no hand on the screen */
    static String home(Context c) {
        if (dark(c)) return NONE;
        try { c.startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return null; } catch (Exception e) { return "didn't open"; }
    }

    private static Intent launch(Context c, String pkg) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(pkg);
        if (i != null) i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        return i;
    }

    static boolean installed(Context c, String pkg) { return c.getPackageManager().getLaunchIntentForPackage(pkg) != null; }

    /** build 135: her hands are off (the box drops them at every start): on again at once. Meanwhile Android opens an app for her only with her face in front, and says nothing when it doesn't: never «it's open» then */
    static final String NONE = "Android doesn't let her open an app from behind another one yet: one switch in her settings on the box («اسمح لها تفتح الخرايط والأغاني») gives it. With her face in front she can";
    static boolean dark(Context c) { return !MainActivity.inFront && !android.provider.Settings.canDrawOverlays(c) && !wake(c); }

    /** Google Maps driving to a place: lat,lon when known (home), else the words as he said them («مول العرب»). → null, or why not */
    static String navigate(Context c, double lat, double lon, String words) {
        if (dark(c)) return NONE;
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
        if (dark(c)) return NONE;
        Intent i = launch(c, pkg);
        if (i == null) return "not on the box";
        String t = Front.now(c); if (!t.isEmpty() && !t.equals(pkg) && !t.equals(c.getPackageName())) before = t;
        try { c.startActivity(i); return null; } catch (Exception e) { return "didn't open"; }
    }

    /** back to what was in front before (mostly the map), after ms; only if `from` still has the screen then (never over a call or what he opened) */
    static void back(final Context c, long ms, final String from) {
        final String to = before;
        if (to.isEmpty()) return;
        H.postDelayed(() -> { boolean knows = bound || Front.may(c);   // (not known what is in front: never over a call, all the same)
            if (knows ? !from.equals(Front.now(c)) : !android.provider.Settings.canDrawOverlays(c) || ((AudioManager) c.getSystemService(Context.AUDIO_SERVICE)).getMode() != AudioManager.MODE_NORMAL) return;
            Intent i = launch(c, to); if (i != null) try { c.startActivity(i); } catch (Exception ignored) { } }, ms);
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
        wake(c);   // (to come back to the map by herself)
        if (dark(c)) return NONE;
        if (!installed(c, SPOTIFY)) return "Spotify isn't on the box";
        String q = what == null ? "" : what.trim();
        String t = Front.now(c); if (!t.isEmpty() && !t.equals(SPOTIFY) && !t.equals(c.getPackageName())) before = t;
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
