package com.claudecall.farida;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * «فريدة» on the tablet: one full-screen page (her face) that never sleeps. The page lives in assets/ and is served
 * from a fake https origin (https://farida.app/) so the WebView treats it as a secure page: the camera and the mic
 * only work on secure pages. Back is ignored: the tablet is hers. https://farida.app/nas/<path> is the house's NAS on
 * the Wi-Fi (found by itself, see Nas), fetched here so the page never needs an http address or the internet.
 */
public class MainActivity extends Activity {
    static final String ORIGIN = "https://farida.app/";
    static final int REQ = 7;
    WebView web;
    PermissionRequest pending;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.addJavascriptInterface(new Bridge(), "FaridaNative");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString();
                if (!u.startsWith(ORIGIN)) return null;
                String path = u.substring(ORIGIN.length());
                if (path.startsWith("nas/")) return nas(path.substring(4));
                int q = path.indexOf('?'); if (q >= 0) path = path.substring(0, q);
                if (path.isEmpty()) path = "index.html";
                if (path.contains("..")) return none(404);
                try {
                    InputStream in = getAssets().open(path);
                    WebResourceResponse res = new WebResourceResponse(mime(path), "utf-8", in);
                    Map<String, String> h = new HashMap<>();
                    h.put("Cache-Control", "no-store");
                    res.setResponseHeaders(h);
                    return res;
                } catch (Exception e) { return none(404); }   // never null: farida.app must never reach the internet
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest r) {
                if (hasAll()) r.grant(r.getResources());
                else { pending = r; askAll(); }
            }
        });
        setContentView(web);
        Owner.apply(this);
        immersive();
        if (!hasAll()) askAll();
        web.loadUrl(ORIGIN + "index.html");
    }

    /** A page request for the NAS, answered from the NAS over the Wi-Fi (never the cameras' links: those stay native). */
    WebResourceResponse nas(String path) {
        if (path.startsWith("farida/cams.json")) return none(403);
        Nas.Res r = Nas.fetch(this, path, 30000, false);
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-store");
        h.put("Access-Control-Allow-Origin", "*");
        if (r.code == 0) {
            return new WebResourceResponse("application/json", "utf-8", 502, "No NAS", h,
                    new ByteArrayInputStream("{\"error\":\"no nas\"}".getBytes()));
        }
        String type = r.type.split(";")[0].trim();
        return new WebResourceResponse(type, "utf-8", r.code, r.code < 400 ? "OK" : "Error", h, new ByteArrayInputStream(r.body));
    }

    static WebResourceResponse none(int code) {
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-store");
        return new WebResourceResponse("application/json", "utf-8", code, code == 403 ? "Forbidden" : "Not Found", h,
                new ByteArrayInputStream("{}".getBytes()));
    }

    static String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".wav")) return "audio/wav";
        return "application/octet-stream";
    }

    boolean hasAll() {
        if (Build.VERSION.SDK_INT < 23) return true;
        return checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    void askAll() {
        if (Build.VERSION.SDK_INT >= 23)
            requestPermissions(new String[]{Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO}, REQ);
    }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] g) {
        if (code != REQ) return;
        if (pending != null) {
            if (hasAll()) pending.grant(pending.getResources()); else pending.deny();
            pending = null;
        } else if (hasAll()) web.reload();   // the page asked before Android did: start its camera / mic again
    }

    void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); web.evaluateJavascript("window.onNativeResume&&onNativeResume()", null); }
    @Override protected void onPause() { web.evaluateJavascript("window.onNativePause&&onNativePause()", null); super.onPause(); }
    @Override public void onBackPressed() { /* her tablet: back does nothing */ }

    class Bridge {
        @JavascriptInterface public void cams() {   // the cameras live, natively (libVLC), over the clock
            runOnUiThread(() -> startActivity(new Intent(MainActivity.this, CamsActivity.class)));
        }
        @JavascriptInterface public void update(int v) { Updater.offer(MainActivity.this, v); }
        @JavascriptInterface public boolean owner() { return Owner.is(MainActivity.this); }
        @JavascriptInterface public int version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { return 0; }
        }
        @JavascriptInterface public void brightness(float v) {   // dim the screen at night / asleep; below 0 = the tablet's own setting
            runOnUiThread(() -> {
                WindowManager.LayoutParams lp = getWindow().getAttributes();
                lp.screenBrightness = v < 0 ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE : Math.max(0.01f, Math.min(1f, v));
                getWindow().setAttributes(lp);
            });
        }
    }
}
