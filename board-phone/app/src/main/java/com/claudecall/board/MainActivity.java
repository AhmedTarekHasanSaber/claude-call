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
        web.loadUrl("file:///android_asset/index.html");
        setContentView(web);
    }

    @Override protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.onResume&&onResume()", null);
        Updater.onOpen(getApplicationContext());
        Place.sync(this, true);   // (opened: her places on again if she left them on; a permission taken back stops them)
        if (web != null) web.evaluateJavascript("window.onPlace&&onPlace()", null);
    }

    @Override protected void onStart() { super.onStart(); Updater.shown = true; UpJob.plan(this); }

    /** she left the board: the moment a newer build may go in without closing it under her finger */
    @Override protected void onStop() { super.onStop(); Updater.shown = false; Updater.onLeave(getApplicationContext()); }

    @Override public void onBackPressed() {
        if (web != null) web.evaluateJavascript("window.onBack?onBack():false", (r) -> { if (!"true".equals(r)) MainActivity.super.onBackPressed(); });
        else super.onBackPressed();
    }

    final class Bridge {
        /** the page's request: method, a /board/ path, a JSON body; the answer comes to window.__nas(id, code, text) */
        @JavascriptInterface public void req(final String id, final String method, final String path, final String body) {
            new Thread(() -> {
                Nas.Res r;
                if (path == null || !path.startsWith("/board/")) { r = new Nas.Res(); r.code = 400; }
                else {
                    String bd = body == null ? "" : body;
                    if ("/board/pair".equals(path)) {   // its own key goes in here, never through the page
                        try { JSONObject o = new JSONObject(bd.isEmpty() ? "{}" : bd); o.put("key", Nas.key(MainActivity.this)); bd = o.toString(); } catch (Exception e) { bd = "{}"; }
                    }
                    r = Nas.call(MainActivity.this, method, path, bd);
                }
                final String js = "window.__nas&&__nas(" + JSONObject.quote(id) + "," + r.code + "," + JSONObject.quote(r.text) + "," + JSONObject.quote(r.via) + ")";
                ui.post(() -> { if (web != null) web.evaluateJavascript(js, null); });
            }).start();
        }
        @JavascriptInterface public int version() { try { return (int) (Build.VERSION.SDK_INT >= 28 ? getPackageManager().getPackageInfo(getPackageName(), 0).getLongVersionCode() : getPackageManager().getPackageInfo(getPackageName(), 0).versionCode); } catch (Exception e) { return 0; } }
        /** her places switch: "off", "on" (working), "perm" (on, but Android's permission not given), "fg" (works only while the app was opened since the phone started: no «all the time») */
        @JavascriptInterface public String place() {
            Context c = MainActivity.this;
            return !Place.wanted(c) ? "off" : !Place.allowed(c) ? "perm" : !Place.always(c) ? "fg" : "on";
        }
        /** only her own tap reaches here (the house can't turn it on); on asks Android's permission, off stops it at once */
        @JavascriptInterface public void setPlace(final boolean on) { ui.post(() -> placeTo(on)); }
        @JavascriptInterface public boolean paired() { return prefs().getBoolean("paired", false); }
        @JavascriptInterface public void setPaired(boolean on) { prefs().edit().putBoolean("paired", on).apply(); }
    }

    private static final int ASK_LOC = 41, ASK_BG = 42;

    void placeTo(boolean on) {
        Nas.prefs(this).edit().putBoolean("place", on).apply();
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
        if (code == ASK_LOC && !Place.allowed(this)) Nas.prefs(this).edit().putBoolean("place", false).apply();   // she said no: off, never on by itself later
        if (code == ASK_LOC && Place.wanted(this) && Place.allowed(this) && !Place.always(this)) {   // then «all the time», so it lives past a restart
            requestPermissions(new String[] { Manifest.permission.ACCESS_BACKGROUND_LOCATION }, ASK_BG); placeDone(); return;
        }
        placeDone();
    }

    SharedPreferences prefs() { return getSharedPreferences("board", MODE_PRIVATE); }
}
