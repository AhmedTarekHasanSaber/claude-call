package com.claudecall;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.MimeTypeMap;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;

/**
 * Hosts the web UI. Pages are served from https://app.claudecall/ (a virtual origin, so the
 * page is a secure context with working localStorage and microphone), backed by the synced copy
 * in files/web/ or, if none yet, the copy bundled in the APK.
 */
public abstract class WebActivity extends Activity {
    public static final String HOST = "app.claudecall";
    protected WebView web;
    protected JsBridge bridge;

    protected abstract String route();

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        w.setStatusBarColor(Color.TRANSPARENT);
        w.setNavigationBarColor(Color.TRANSPARENT);
        w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        bridge = new JsBridge(this);
        web.addJavascriptInterface(bridge, "Native");
        web.setWebChromeClient(new WebChromeClient() {
            // Dec 28 (he said «كل شخص ف اماكني ممكن ارفعله صوره»): the page's <input type=file accept=image/*> opens the gallery
            @Override public boolean onShowFileChooser(WebView v, android.webkit.ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (pickCb != null) pickCb.onReceiveValue(null);
                pickCb = cb;
                try {
                    android.content.Intent i = new android.content.Intent(android.content.Intent.ACTION_GET_CONTENT).addCategory(android.content.Intent.CATEGORY_OPENABLE).setType("image/*");
                    startActivityForResult(android.content.Intent.createChooser(i, null), PICK);
                    return true;
                } catch (Throwable e) { pickCb = null; return false; }
            }
            @Override public void onPermissionRequest(PermissionRequest r) {
                // the mic for every call; the camera when he shows something in a call (Dec 13): Android asks him once,
                // then the page's request is answered
                java.util.List<String> need = new java.util.ArrayList<>();
                for (String res : r.getResources()) {
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res) && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.RECORD_AUDIO);
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res) && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.CAMERA);
                }
                if (need.isEmpty()) { r.grant(r.getResources()); return; }
                pendingPerm = r;
                requestPermissions(need.toArray(new String[0]), 7);
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                return serve(u.getPath());
            }
        });
        setContentView(web);
        web.loadUrl("https://" + HOST + "/app/index.html#" + route());
        loadedVersion = WebSync.localVersion(this);
    }

    private int loadedVersion = -2;
    private volatile boolean syncing;

    /** Every time the screen comes to the front: fetch a newer UI and reload into it. */
    static volatile WebActivity front;   // Dec 28: the app is in front (the update's tap shows right away)
    @Override protected void onPause() { if (front == this) front = null; super.onPause(); }
    @Override protected void onResume() {
        super.onResume();
        front = this;
        if (!ListenService.placeFg) ListenService.placeChanged();   // (in front: Android lets it become a location service now)
        if (!PlaceWatch.on()) PlaceWatch.start(this);
        Updater.confirmIfPending(this);   // Dec 28: the update's one tap, when he opens the app   // «Allow all the time» given in Android's settings: start it on the way back
        refreshUi(false);
    }

    /** Checks GitHub for a newer UI; reloads the page when one is installed (never during a call). */
    public void refreshUi(boolean manual) {
        if (syncing) return;
        syncing = true;
        new Thread(() -> {
            boolean got = WebSync.sync(getApplicationContext(), 8000);
            int v = WebSync.localVersion(this);
            syncing = false;
            runOnUiThread(() -> {
                if (isDestroyed()) return;
                if ((got || v != loadedVersion) && allowReload()) {
                    loadedVersion = v;
                    web.loadUrl("https://" + HOST + "/app/index.html?v=" + v + "#" + route());
                    if (manual || got) android.widget.Toast.makeText(this, Prefs.t("اتحدّثت الواجهة ✓ (نسخة ", "UI updated ✓ (version ") + v + ")", android.widget.Toast.LENGTH_SHORT).show();
                } else if (manual) {
                    android.widget.Toast.makeText(this, Prefs.t("الواجهة محدّثة ✓ (نسخة ", "UI is up to date ✓ (version ") + v + ")", android.widget.Toast.LENGTH_SHORT).show();
                }
            });
        }).start();
    }

    /** Call screens must not reload mid-call. */
    protected boolean allowReload() {   // never in the middle of a call («كلّم Claude» runs inside the app's own page)
        String u = web == null ? null : web.getUrl();
        return u == null || !u.contains("#call");
    }

    private WebResourceResponse serve(String path) {
        if (path == null || path.equals("/")) path = "/app/index.html";
        if (path.contains("..")) return null;
        String ext = MimeTypeMap.getFileExtensionFromUrl(path);
        String mime = "js".equals(ext) ? "application/javascript" : "json".equals(ext) ? "application/json"
                : "css".equals(ext) ? "text/css" : "html".equals(ext) ? "text/html"
                : MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
        try {
            InputStream in;
            File f = new File(WebSync.dir(this), path.substring(1));
            if (WebSync.localVersion(this) >= 0 && f.exists()) in = new FileInputStream(f);
            else in = getAssets().open("web" + path);
            WebResourceResponse r = new WebResourceResponse(mime == null ? "application/octet-stream" : mime, "UTF-8", in);
            r.setResponseHeaders(java.util.Collections.singletonMap("Cache-Control", "no-store"));
            return r;
        } catch (Exception e) {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
        }
    }

    private PermissionRequest pendingPerm;
    @Override public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (code == 21) {   // Native.perm (Dec 30): every answer goes back to the page
            org.json.JSONObject o = new org.json.JSONObject();
            if (perms.length == 0) try { o.put("_cancel", true); } catch (Exception ignored) { }
            for (int i = 0; i < perms.length; i++) try { o.put(perms[i].replace("android.permission.", ""), i < res.length && res[i] == PackageManager.PERMISSION_GRANTED); } catch (Exception ignored) { }
            emit("perm", o.toString()); return;
        }
        PermissionRequest r = pendingPerm; pendingPerm = null;
        if (r == null || code != 7) return;
        boolean ok = true;
        for (int x : res) ok &= x == PackageManager.PERMISSION_GRANTED;
        if (ok) r.grant(r.getResources()); else r.deny();
    }

    @Override protected void onActivityResult(int code, int result, android.content.Intent data) {
        super.onActivityResult(code, result, data);
        if (code == ScreenShare.REQ) ScreenShare.answered(this, result, data);
        if (code == PICK && pickCb != null) {
            Uri u = result == RESULT_OK && data != null ? data.getData() : null;
            pickCb.onReceiveValue(u != null ? new Uri[] { u } : null); pickCb = null;
        }
    }
    private static final int PICK = 0x51c;
    private android.webkit.ValueCallback<Uri[]> pickCb;

    void js(String code) { web.evaluateJavascript(code, null); }

    /** Sends an event to the page: window.onNative(type, data). */
    public void emit(String type, String data) {
        if (isDestroyed()) return;
        runOnUiThread(() -> { if (!isDestroyed()) web.evaluateJavascript("window.onNative&&window.onNative("
                + org.json.JSONObject.quote(type) + "," + org.json.JSONObject.quote(data == null ? "" : data) + ")", null); });
    }

    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }

    @Override protected void onDestroy() {
        if (ScreenShare.target == this) ScreenShare.stop(getApplicationContext());   // the page that shows the screen is gone
        bridge.release();
        web.destroy();
        super.onDestroy();
    }
}
