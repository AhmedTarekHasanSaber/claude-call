package com.claudecall.board;

import android.annotation.SuppressLint;
import android.app.Activity;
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
        @JavascriptInterface public boolean paired() { return prefs().getBoolean("paired", false); }
        @JavascriptInterface public void setPaired(boolean on) { prefs().edit().putBoolean("paired", on).apply(); }
    }

    SharedPreferences prefs() { return getSharedPreferences("board", MODE_PRIVATE); }
}
