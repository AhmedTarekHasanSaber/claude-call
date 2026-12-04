package com.claudecall;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Hosts the remotely-updated web UI (GitHub Pages) with a bundled offline copy as fallback. */
public abstract class WebActivity extends Activity {
    public static final String REMOTE = "https://ahmedtarekhasansaber.github.io/claude-call/app/index.html";
    public static final String LOCAL = "file:///android_asset/web/app/index.html";
    protected WebView web;
    protected JsBridge bridge;
    private boolean fellBack;

    protected abstract String route();

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        w.setStatusBarColor(Color.TRANSPARENT);
        w.setNavigationBarColor(Color.BLACK);
        w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setCacheMode(online() ? WebSettings.LOAD_NO_CACHE : WebSettings.LOAD_CACHE_ELSE_NETWORK);
        bridge = new JsBridge(this);
        web.addJavascriptInterface(bridge, "Native");
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest r) {
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) r.grant(r.getResources());
                else { requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 7); r.deny(); }
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError e) {
                if (req.isForMainFrame() && !fellBack) { fellBack = true; v.loadUrl(LOCAL + "#" + route()); }
            }
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest req, android.webkit.WebResourceResponse r) {
                if (req.isForMainFrame() && !fellBack) { fellBack = true; v.loadUrl(LOCAL + "#" + route()); }
            }
        });
        setContentView(web);
        web.loadUrl(REMOTE + "?t=" + (System.currentTimeMillis() / 60000) + "#" + route());
    }

    private boolean online() {
        try {
            ConnectivityManager cm = getSystemService(ConnectivityManager.class);
            android.net.Network n = cm.getActiveNetwork();
            if (n == null) return false;
            NetworkCapabilities nc = cm.getNetworkCapabilities(n);
            return nc != null && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (Exception e) { return true; }
    }

    /** Sends an event to the page: window.onNative(type, data). */
    public void emit(String type, String data) {
        if (isDestroyed()) return;
        runOnUiThread(() -> { if (!isDestroyed()) web.evaluateJavascript("window.onNative&&window.onNative(" + org.json.JSONObject.quote(type)
                + "," + org.json.JSONObject.quote(data == null ? "" : data) + ")", null); });
    }

    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }

    @Override protected void onDestroy() {
        bridge.release();
        web.destroy();
        super.onDestroy();
    }
}
