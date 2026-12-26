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
            "car.js", "busy.js", "polyfills.js", "glass.js", "icons.js", "shapes.js", "face.js", "shush.js", "plug.js", "voice/live.js", "voice/voice-core.js", "voice-tablet.js", "tail.js",
            "looks.js", "sure.js", "word.js", "scribe.js", "ears.js", "turn.js", "beat.js", "senses.js", "app.js", "faces-core.js", "spot-core.js", "spot.js", "namem-core.js", "namem.js",
            "ear.js", "kept/book.js", "kept.js", "talk.js", "vendor/qrcode.js", "tslogin.js", "ready.js"));

    static boolean on(Context c) { return "car".equals(Nas.prefs(c).getString("role", "")); }

    /** the house's word; → true when it is another than before. Only "car" is a word here: a tablet the house knows says none. */
    static boolean set(Context c, String role) {
        String r = "car".equals(role) ? "car" : "";
        if (r.equals(Nas.prefs(c).getString("role", ""))) return false;
        Nas.prefs(c).edit().putString("role", r).commit(); Diag.add("role: " + (r.isEmpty() ? "the tablet" : r)); return true;
    }

    /** a script of the page that the car does without? (what is under vendor/ and the workers' own files are never asked for by the page's parts that are out) */
    static boolean out(Context c, String path) { return path.endsWith(".js") && !path.startsWith("vendor/") && !KEEP.contains(path) && on(c); }

    /** a box with no camera at all, or the car's: the camera is never asked for */
    static boolean blind(Context c) { return on(c) || !c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY); }
}
