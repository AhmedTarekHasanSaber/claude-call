package com.claudecall.farida;

import android.app.Activity;
import android.content.Context;
import android.webkit.WebView;

/** The tablet's and the car's builds: nothing of a young one's own phone in them (the real one: src/kid, -Playan). */
final class KidParts {
    static void onCreate(Activity a, WebView w) { }
    static void onStart(Activity a) { }
    static void onStop(Activity a) { }
    static boolean onPermissions(Activity a, int code, int[] r) { return false; }
    static void talking(boolean on) { }
    static String key(Context c) { return ""; }
    static String tsBase(Context c, String target) { return ""; }
    static String tsState() { return "{}"; }
    static void tsAnswer(boolean ok) { }
}
