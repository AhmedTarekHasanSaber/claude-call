package com.claudecall.board;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

/** «لوحة النجوم» on another phone of the house (Dec 25): the page (assets/index.html) asks the NAS through `Nas.req`; the key never reaches the page. */
public class MainActivity extends Activity {
    private WebView web;
    private final Handler ui = new Handler(Looper.getMainLooper());

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(Color.parseColor("#141517"));
        getWindow().setNavigationBarColor(Color.parseColor("#141517"));
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#141517"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "Nas");
        Ui.show(this, web);   // Dec 30 (he asked): her screen from the house when it has a newer one, with no new APK
        setContentView(edges(web));
        Ts.start(this);   // build 6: its own Tailscale, the way home from outside
    }

    /** Jan 1, 2027 (made for Android 16): from Android 15 on a window runs under the clock and the bottom bar, and the two colours set
     *  above do nothing: the page stays between them, as it was, and above the keyboard */
    private android.view.View edges(WebView w) {
        if (Build.VERSION.SDK_INT < 35) return w;
        android.widget.FrameLayout f = new android.widget.FrameLayout(this);
        f.setBackgroundColor(Color.parseColor("#141517"));
        f.addView(w);
        f.setOnApplyWindowInsetsListener((v, in) -> {
            android.graphics.Insets i = in.getInsets(android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout() | android.view.WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return android.view.WindowInsets.CONSUMED;
        });
        return f;
    }

    private final Runnable statsTick = new Runnable() { @Override public void run() { Stats.take(MainActivity.this); ui.postDelayed(this, 300_000L); } };

    @Override protected void onPause() { super.onPause(); Stats.front = false; ui.removeCallbacks(statsTick); }

    @Override protected void onResume() {
        super.onResume();
        Stats.front = true; Stats.take(this); ui.postDelayed(statsTick, 300_000L);   // (Jan 2: her phone's numbers, every 5 minutes while shown)
        if (web != null) web.evaluateJavascript("window.onResume&&onResume()", null);
        Updater.onOpen(getApplicationContext());
        final Context ac = getApplicationContext();
        new Thread(() -> { Place.ask(ac, false); ui.post(() -> { Place.sync(MainActivity.this, true); if (web != null) web.evaluateJavascript("window.onPlace&&onPlace()", null); }); }).start();   // (opened: the house's on asked; a permission taken back stops it)
        if (web != null) web.evaluateJavascript("window.onPlace&&onPlace()", null);
    }

    @Override protected void onStart() { super.onStart(); Updater.shown = true; UpJob.plan(this); }

    /** she left the board: the moment a newer build may go in without closing it under her finger */
    @Override protected void onStop() { super.onStop(); Ui.fetch(getApplicationContext()); Updater.shown = false; Updater.onLeave(getApplicationContext()); }

    @Override public void onBackPressed() {
        if (web != null) web.evaluateJavascript("window.onBack?onBack():false", (r) -> { if (!"true".equals(r)) MainActivity.super.onBackPressed(); });
        else super.onBackPressed();
    }

    final class Bridge {
        /** the page's request: method, a /board/ path, a JSON body; the answer comes to window.__nas(id, code, text) */
        @JavascriptInterface public void req(final String id, final String method, final String path, final String body) {
            new Thread(() -> {
                Nas.Res r;
                if (path == null || !path.startsWith("/board/") || path.startsWith("/board/uk") || path.startsWith("/board/hi")) { r = new Nas.Res(); r.code = 400; }   // (her phone's secret is the app's alone, never the page's)
                else {
                    String bd = body == null ? "" : body;
                    if ("/board/pair".equals(path)) {   // its own key goes in here, never through the page
                        try { JSONObject o = new JSONObject(bd.isEmpty() ? "{}" : bd); o.put("key", Nas.key(MainActivity.this)); bd = o.toString(); } catch (Exception e) { bd = "{}"; }
                    }
                    r = Nas.call(MainActivity.this, method, path, bd);
                    if ("/board/pair".equals(path) && r.code == 200) {   // (a new pairing, at home: her phone's secret kept, taken out of what the page sees)
                        try { JSONObject o = new JSONObject(r.text); String uk = o.optString("uk", ""); if (uk.matches("[0-9a-f]{64}")) Nas.prefs(MainActivity.this).edit().putString("uk", uk).apply(); o.remove("uk"); r.text = o.toString(); } catch (Exception ignored) { }
                    }
                }
                final String js = "window.__nas&&__nas(" + JSONObject.quote(id) + "," + r.code + "," + JSONObject.quote(r.text) + "," + JSONObject.quote(r.via) + ")";
                ui.post(() -> { if (web != null) web.evaluateJavascript(js, null); });
            }).start();
        }
        @JavascriptInterface public int version() { try { return (int) (Build.VERSION.SDK_INT >= 28 ? getPackageManager().getPackageInfo(getPackageName(), 0).getLongVersionCode() : getPackageManager().getPackageInfo(getPackageName(), 0).versionCode); } catch (Exception e) { return 0; } }
        /** her places: "ask" (she hasn't said yes), "perm" (yes, but Android's permission not given), "paused" (the house has it off),
         *  "fg" (on, only till the phone restarts or the app updates: no «all the time»), "on" */
        @JavascriptInterface public String place() {
            String w = Place.word(MainActivity.this); int i = w.indexOf(' ');
            return i < 0 ? w : w.substring(0, i);
        }
        /** her own yes on the consent screen (the only way it is ever set); then Android's permission, from her hand */
        @JavascriptInterface public void agree() { ui.post(() -> placeTo(true)); }
        /** the page came up whole (Ui: a page from the house that never says it twice is dropped) */
        @JavascriptInterface public void uiOk() { Ui.ok(MainActivity.this); }
        /** a tap on the build number (he asked Dec 29): look now, and the newer build is installed at once (her own tap) */
        /** Dec 31: "%N|got|total" while a new build comes down, "in" while it installs, "" otherwise (her page shows «فريدة الجديدة بتنزل») */
        @JavascriptInterface public String upState() { return Updater.state(); }
        @JavascriptInterface public void upNow() {
            final Context c = MainActivity.this;
            Updater.check(c, () -> ui.post(() -> { if (web != null) web.evaluateJavascript("window.onUp&&onUp(" + org.json.JSONObject.quote(Updater.res) + ")", null); }), true, true);
        }
        /** her map question (Dec 29): "ask" while her places run and she hasn't answered it; else "yes" / "no" / "" */
        @JavascriptInterface public String map() {
            Context c = MainActivity.this; String m = Place.map(c);
            return m.isEmpty() && Place.wanted(c) && Place.allowed(c) ? "ask" : m;
        }
        /** her own tap on that question, nothing else sets it */
        @JavascriptInterface public void mapSet(boolean yes) { Place.mapTo(MainActivity.this, yes); }
        /** its own Tailscale for the page: {state, url?, err?} (refreshed off the page's thread) */
        @JavascriptInterface public String ts() { new Thread(Ts::state).start(); return Ts.last; }
        /** the login page of its node, in the phone's browser: HE signs in with his Tailscale account, once */
        @JavascriptInterface public void tsLogin() {
            new Thread(() -> { String u = Ts.loginUrl(); if (u.startsWith("https://")) ui.post(() -> { try { startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(u))); } catch (Throwable ignored) { } }); }).start();
        }
        @JavascriptInterface public boolean paired() { return prefs().getBoolean("paired", false); }
        @JavascriptInterface public void setPaired(boolean on) { prefs().edit().putBoolean("paired", on).apply(); }
        /** a phone for its place only (the house's pairing answer only=place, Dec 29): no board on it */
        @JavascriptInterface public boolean only() { return Place.only(MainActivity.this); }
        @JavascriptInterface public void setOnly(boolean on) { prefs().edit().putBoolean("only", on).apply(); }
    }

    private static final int ASK_LOC = 41, ASK_BG = 42;

    void placeTo(boolean on) {
        Nas.prefs(this).edit().putBoolean("placeOk", on).apply();
        if (on && !Place.allowed(this)) {
            String[] ask = Build.VERSION.SDK_INT >= 33
                ? new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.POST_NOTIFICATIONS }
                : new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION };
            requestPermissions(ask, ASK_LOC); return;
        }
        if (on && !Place.always(this)) { requestPermissions(new String[] { Manifest.permission.ACCESS_BACKGROUND_LOCATION }, ASK_BG); }
        placeDone();
    }

    void placeDone() {
        Place.sync(this, true);
        if (web != null) web.evaluateJavascript("window.onPlace&&onPlace()", null);
    }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        super.onRequestPermissionsResult(code, p, r);
        if (code == ASK_LOC && Place.agreed(this) && Place.allowed(this) && !Place.always(this)) {   // then «all the time», so it lives past a restart
            requestPermissions(new String[] { Manifest.permission.ACCESS_BACKGROUND_LOCATION }, ASK_BG); placeDone(); return;
        }
        placeDone();
    }

    SharedPreferences prefs() { return getSharedPreferences("board", MODE_PRIVATE); }
}
