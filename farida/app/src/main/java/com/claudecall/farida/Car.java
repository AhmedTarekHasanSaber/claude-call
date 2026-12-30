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
            "ear.js", "mind.js", "kept/book.js", "kept.js", "talk.js", "vendor/qrcode.js", "tslogin.js", "ready.js"));

    /** a young one's own phone (-Playan, Dec 30): the tablet's Farida as a guest on a phone that isn't hers: never its home screen, its light, its Wi-Fi, its other apps, and no camera.
     *  What the page does without there is KID_OUT; all else is the tablet's, a new game or outfit too */
    static boolean kid(Context c) { return c.getPackageName().endsWith(".layan"); }
    static final Set<String> KID_OUT = new HashSet<>(Arrays.asList(
            "car-tools.js", "mirror.js", "faces.js", "photo.js", "smile.js", "gaze.js", "rps.js", "seek.js", "seek-pics.js", "seek-view.js", "camkey.js", "moments.js", "morning.js", "arrive.js", "tickets.js", "news.js",
            "seen.js", "album.js", "apps.js", "meet.js", "taught.js", "carry.js", "voices.js", "his.js", "listen.js", "selftest.js", "report.js", "kids.js", "whatsnew.js", "prayer.js", "how.js"));

    static String role(Context c) { return kid(c) ? "kid" : build(c) ? "car" : Nas.prefs(c).getString("role", ""); }
    /** the car's own build (-Pcar, «فريدة كار»): a car from its first second, whatever anyone says */
    static boolean build(Context c) { return c.getPackageName().endsWith(".faridacar"); }
    static boolean on(Context c) { return "car".equals(role(c)); }

    /** she may take the whole device (its home screen, its brightness and screen time, its Wi-Fi, other apps on it): only where the house said «tablet», or on
     *  a tablet of before build 122 (its wallpaper is hers since build 23). A new box is nobody's until the house has spoken: his car's launcher, its night
     *  light and its Wi-Fi (Android Auto's own way) are never touched, not even in the first minute. */
    static boolean tablet(Context c) { String r = role(c); return "tablet".equals(r) || (r.isEmpty() && Nas.prefs(c).getInt("wallpaperV", 0) >= 1); }

    /** the house's word (home.json, by her own key): "car" | "tablet"; anything else changes nothing. → true when it is another than before */
    static boolean set(Context c, String r) {
        if (!("car".equals(r) || "tablet".equals(r)) || r.equals(role(c)) || build(c) || kid(c)) return false;
        Nas.prefs(c).edit().putString("role", r).commit(); Diag.add("role: " + r);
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
    static boolean out(Context c, String path) { return path.endsWith(".js") && !path.startsWith("vendor/") && (on(c) ? !KEEP.contains(path) : kid(c) && KID_OUT.contains(path)); }

    /** a box with no camera at all, or the car's: the camera is never asked for */
    static boolean blind(Context c) { return on(c) || kid(c) || !c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY); }
}
