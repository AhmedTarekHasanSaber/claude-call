package com.claudecall.farida;

import android.content.Context;
import android.content.pm.PackageManager;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * Her app in his car (build 121, he said Dec 26: «عايز فريدة تشتغل في العربية وأنا سايق»): the same APK on the car's box. The HOUSE says what
 * she is there (home.json's `role`, asked for with her own key); it is kept here, so she is the car's Farida with no internet too.
 * In the car only the parts in KEEP are loaded: her calm eyes, her ears, her voice. Every other part (games, album, drawings, meetings, the
 * children, the cameras) isn't even read, and a part added later is out of the car until its name is put here.
 */
final class Car {
    static final Set<String> KEEP = new HashSet<>(Arrays.asList(
            "car.js", "rings.js", "car-tools.js", "car-controls.js", "busy.js", "polyfills.js", "glass.js", "icons.js", "shapes.js", "face.js", "shush.js", "plug.js", "voice/live.js", "voice/voice-core.js", "voice-tablet.js", "tail.js",
            "looks.js", "sure.js", "word.js", "scribe.js", "ears.js", "turn.js", "beat.js", "senses.js", "app.js", "faces-core.js", "spot-core.js", "spot.js", "namem-core.js", "namem.js",
            "ear.js", "mind.js", "kept/book.js", "kept.js", "talk.js", "vendor/qrcode.js", "tslogin.js", "ready.js",
            "kid-cal.js",   // Jan 2, 2027: the month, by a touch on the date in her corner
            "news.js"));   // Dec 31: his bulletin in the car («شغليلي النشره عالعربيه»), only when asked (no camera there: never by itself)

    static String role(Context c) { return build(c) ? "car" : Kid.build(c) ? "kid" : Nas.prefs(c).getString("role", ""); }   // (Dec 30: Layan's phone, Kid.java)
    /** the car's own build (-Pcar, «فريدة كار»): a car from its first second, whatever anyone says */
    static boolean build(Context c) { return c.getPackageName().endsWith(".faridacar"); }
    static boolean on(Context c) { return "car".equals(role(c)); }

    /** she may take the whole device (its home screen, its brightness and screen time, its Wi-Fi, other apps on it): only where the house said «tablet», or on
     *  a tablet of before build 122 (its wallpaper is hers since build 23). A new box is nobody's until the house has spoken: his car's launcher, its night
     *  light and its Wi-Fi (Android Auto's own way) are never touched, not even in the first minute. */
    static boolean tablet(Context c) { String r = role(c); return "tablet".equals(r) || (r.isEmpty() && Nas.prefs(c).getInt("wallpaperV", 0) >= 1); }

    /** the house's word (home.json, by her own key): "car" | "tablet"; anything else changes nothing. → true when it is another than before */
    static boolean set(Context c, String r) {
        if (!("car".equals(r) || "tablet".equals(r)) || r.equals(role(c)) || build(c) || Kid.build(c)) return false;
        Nas.prefs(c).edit().putString("role", r).commit(); Diag.add("role: " + r);
        Kid.doors(c);
        if ("car".equals(r)) CarDebug.start(c);   // farida-car: debugging at start, as he chose in her settings
        return true;
    }

    /** the app in front of her on the box, as whoever watches it says (the car's own hands: CarHands); "" = nobody knows, and then she never comes over it by herself */
    static volatile String top = "";
    /** nothing but the box's own home is there */
    static boolean homeInFront(Context c) {
        if (top.isEmpty()) return false;
        try { android.content.pm.ResolveInfo r = c.getPackageManager().resolveActivity(new android.content.Intent(android.content.Intent.ACTION_MAIN).addCategory(android.content.Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY);
            return r != null && r.activityInfo != null && top.equals(r.activityInfo.packageName);
        } catch (Throwable t) { return false; }
    }

    /** a script of the page that the car does without? (what is under vendor/ and the workers' own files are never asked for by the page's parts that are out) */
    static boolean out(Context c, String path) { return path.endsWith(".js") && !path.startsWith("vendor/") && !KEEP.contains(path) && on(c) && !(path.equals("kid.js") && Kind.carNew(c)); }   // (kid.js there holds a new box's first start alone: the QR and his code)

    /** a box with no camera at all, or the car's: the camera is never asked for */
    static boolean blind(Context c) { return on(c) || !c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY); }
}
