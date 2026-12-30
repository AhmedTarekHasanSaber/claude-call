package com.claudecall.farida.kid;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

/** Layan's own parts for the tablet's Farida built as her phone's app (-Playan, he asked Dec 30: her phone = the tablet's Farida in
 *  landscape, minus weather / news / cameras, the stars board to look at only). Taken whole from layan-phone 163 so nothing she has
 *  is lost when the flavor updates over it: the SAME prefs file ("board") and key, so her link, her place's yes and her Tailscale stay.
 *
 *  The host (the flavor's MainActivity) does only this:
 *    onCreate:   Kid.onCreate(this, web)        → adds the page bridge window.Kid, starts her Tailscale, the hourly update look, her place
 *    onStart:    Kid.onStart(this)              · onStop: Kid.onStop(this)
 *    onRequestPermissionsResult: if (Kid.onPermissions(this, code, results)) return;
 *    while she talks with Farida: Kid.talking(true / false) (no update installs under her talk)
 *
 *  window.Kid (the page): req(id, method, path, body) → window.__nas(id, code, text, via) for POST /board/pair · GET /board/v.json ·
 *  GET /pal/me.json · POST /pal/talk · POST /pal/note · POST /board/earn, with her key (never on the page) · paired() / setPaired(b) /
 *  newKey() · place() "ask|perm|paused|fg|on" / agree() / mapSet(b) → window.onPlace() · ts() JSON {state,url,err} · version() ·
 *  upNow() → window.onUp("same"|"new N"|"fail"|"busy") · newest() → window.onNewest(N) (the release number, rule 11). */
public final class Kid {
    private Kid() { }
    static final int ASK_LOC = 41, ASK_BG = 42;
    private static final Handler UI = new Handler(Looper.getMainLooper());
    private static Class<?> home;   // the host activity (her place's notice opens it)

    public static void onCreate(final Activity a, final WebView web) {
        home = a.getClass();
        web.addJavascriptInterface(new Bridge(a, web), "Kid");
        final Context ac = a.getApplicationContext();
        Ts.start(a);
        UpJob.plan(a);
        Updater.onOpen(ac);
        new Thread(() -> { Place.ask(ac, false); UI.post(() -> { Place.sync(a, true); js(web, "window.onPlace&&onPlace()"); }); }).start();
    }
    public static void onStart(Context c) { Updater.shown = true; UpJob.plan(c); }
    public static void onStop(Context c) { Updater.talking = false; Updater.shown = false; Updater.onLeave(c.getApplicationContext()); }
    public static void talking(boolean on) { Updater.talking = on; }

    static Intent open(Context c) { return new Intent(c, home != null ? home : Activity.class).setPackage(c.getPackageName()); }
    static void js(WebView w, String s) { if (w != null) UI.post(() -> w.evaluateJavascript(s, null)); }

    /** the place's permission answers: true = it was ours */
    public static boolean onPermissions(Activity a, int code, int[] r) {
        if (code != ASK_LOC && code != ASK_BG) return false;
        if (code == ASK_LOC && Place.agreed(a) && Place.allowed(a) && !Place.always(a))   // then «all the time», so it lives past a restart
            a.requestPermissions(new String[] { Manifest.permission.ACCESS_BACKGROUND_LOCATION }, ASK_BG);
        Place.sync(a, true);
        return true;
    }

    static final class Bridge {
        final Activity a; final WebView web;
        Bridge(Activity a, WebView web) { this.a = a; this.web = web; }

        @JavascriptInterface public void req(final String id, final String method, final String path, final String body) {
            new Thread(() -> {
                Nas.Res r;
                boolean ok = ("GET".equals(method) && ("/board/v.json".equals(path) || "/pal/me.json".equals(path)))
                    || ("POST".equals(method) && ("/board/pair".equals(path) || "/pal/talk".equals(path) || "/pal/note".equals(path) || "/board/earn".equals(path)));
                if (!ok) { r = new Nas.Res(); r.code = 400; }   // (her stars are read, never changed: no /board/op from her phone)
                else {
                    String bd = body == null ? "" : body;
                    if ("/board/pair".equals(path)) {
                        try { JSONObject o = new JSONObject(bd.isEmpty() ? "{}" : bd); o.put("key", Nas.key(a)); o.put("kid", 1); bd = o.toString(); } catch (Exception e) { bd = "{}"; }
                    }
                    r = Nas.call(a, method, path, bd);
                }
                js(web, "window.__nas&&__nas(" + JSONObject.quote(id) + "," + r.code + "," + JSONObject.quote(r.text) + "," + JSONObject.quote(r.via) + ")");
            }).start();
        }
        @JavascriptInterface public boolean paired() { return Nas.prefs(a).getBoolean("paired", false); }
        @JavascriptInterface public void setPaired(boolean on) { Nas.prefs(a).edit().putBoolean("paired", on).apply(); }
        @JavascriptInterface public void newKey() { Nas.prefs(a).edit().remove("key").apply(); }

        @JavascriptInterface public String place() { String w = Place.word(a); int i = w.indexOf(' '); return i > 0 ? w.substring(0, i) : w; }
        @JavascriptInterface public void agree() { UI.post(() -> placeTo(true)); }
        @JavascriptInterface public void mapSet(boolean yes) { Place.mapTo(a, yes); }
        void placeTo(boolean on) {
            Nas.prefs(a).edit().putBoolean("placeOk", on).apply();
            if (on && !Place.allowed(a)) {
                a.requestPermissions(Build.VERSION.SDK_INT >= 33
                    ? new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.POST_NOTIFICATIONS }
                    : new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, ASK_LOC);
                return;
            }
            if (on && !Place.always(a)) a.requestPermissions(new String[] { Manifest.permission.ACCESS_BACKGROUND_LOCATION }, ASK_BG);
            Place.sync(a, true); js(web, "window.onPlace&&onPlace()");
        }

        @JavascriptInterface public String ts() { new Thread(Ts::state).start(); return Ts.last; }

        @JavascriptInterface public int version() {
            try { return (int) (Build.VERSION.SDK_INT >= 28 ? a.getPackageManager().getPackageInfo(a.getPackageName(), 0).getLongVersionCode() : a.getPackageManager().getPackageInfo(a.getPackageName(), 0).versionCode); }
            catch (Exception e) { return 0; }
        }
        @JavascriptInterface public void upNow() {
            Updater.check(a, () -> js(web, "window.onUp&&onUp(" + JSONObject.quote(Updater.res) + ")"), true, true);
        }
        @JavascriptInterface public void newest() {
            final Context c = a.getApplicationContext();
            new Thread(() -> { final int n = Updater.newest(c); js(web, "window.onNewest&&onNewest(" + n + ")"); }).start();
        }
    }
}
