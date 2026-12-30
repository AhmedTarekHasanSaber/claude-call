package com.claudecall.koky;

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
import android.webkit.PermissionRequest;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.view.WindowManager;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

/** «فريدة» on Koky's phone (Dec 29, thread «Farida Koky», built like Heba's app): let in with the code of HER row in his «أماكني» page;
 *  her place after one yes, its own Tailscale, its own updates. The key never reaches the page. */
public class MainActivity extends Activity {
    private WebView web;
    /** build 5 (farida/pal/README.md): the page is served from the app's assets under this address, never file:// (there the voice's sound module is refused) */
    static final String ORIGIN = "https://farida.app/";
    private PermissionRequest micAsk;
    private int loads; private volatile boolean uiOkSeen;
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
        s.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView v, String url) {   // (the house's copy of her screen: no ok from it in 8 s = a strike, Ui.strike)
                if (!Ui.onHouseCopy()) return;
                final int seen = ++loads;
                ui.postDelayed(() -> { if (seen == loads && !uiOkSeen && !isFinishing()) Ui.strike(MainActivity.this); }, 8000);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !r.getUrl().toString().startsWith(ORIGIN); }   // (it never leaves its own page)
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString();
                if (!u.startsWith(ORIGIN)) return null;
                String path = u.substring(ORIGIN.length());
                int q = path.indexOf('?'); if (q >= 0) path = path.substring(0, q);
                if (path.isEmpty()) path = "index.html";
                if (path.contains("..")) return none();
                try {
                    InputStream in = Ui.open(path);   // (Dec 30: the house's copy of her screen first, the APK's own as the fallback)
                    if (in == null) in = getAssets().open(path);
                    WebResourceResponse res = new WebResourceResponse(mime(path), "utf-8", in);
                    Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "no-store"); res.setResponseHeaders(h);
                    return res;
                } catch (Exception e) { return none(); }   // never null: farida.app must never reach the internet
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            /** the mic alone, to its own page alone, after Android's RECORD_AUDIO from her hand; anything else refused */
            @Override public void onPermissionRequest(PermissionRequest r) {
                String o = String.valueOf(r.getOrigin()); if (!o.endsWith("/")) o += "/";
                boolean mine = ORIGIN.equals(o);   // (not a regex: "/?$" made «https://farida.app//» and every mic was refused; found by the Layan thread)
                boolean onlyMic = r.getResources().length == 1 && PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r.getResources()[0]);
                if (!mine || !onlyMic) { r.deny(); return; }
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED) { r.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE }); return; }
                micAsk = r; requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, ASK_MIC);
            }
        });
        web.addJavascriptInterface(new Bridge(), "Nas");
        Ui.pin(this);
        web.loadUrl(ORIGIN + "index.html");
        setContentView(web);
        Ts.start(this);   // build 6: its own Tailscale, the way home from outside
    }

    @Override protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.onResume&&onResume()", null);
        Updater.onOpen(getApplicationContext());
        final Context ac = getApplicationContext();
        new Thread(() -> { Place.ask(ac, false); ui.post(() -> { Place.sync(MainActivity.this, true); if (web != null) web.evaluateJavascript("window.onPlace&&onPlace()", null); }); }).start();   // (opened: the house's on asked; a permission taken back stops it)
        if (web != null) web.evaluateJavascript("window.onPlace&&onPlace()", null);
    }

    @Override protected void onStart() { super.onStart(); Updater.shown = true; UpJob.plan(this);
        final Context app = getApplicationContext(); new Thread(() -> Ui.sync(app)).start();   // (her screen from the house: taken now, shown at the next open)
        Updater.check(this, () -> ui.post(() -> { if (web != null) web.evaluateJavascript("window.verDraw&&verDraw()", null); }), false, false); }   // (rule 11: is it the newest? asked on every open; never installs on her screen)

    /** she left the board: the moment a newer build may go in without closing it under her finger */
    @Override protected void onStop() { super.onStop(); if (web != null) web.evaluateJavascript("window.Pal&&Pal.stop()", null); Updater.talking = false; Updater.shown = false; Updater.onLeave(getApplicationContext()); }

    @Override public void onBackPressed() {
        if (web != null) web.evaluateJavascript("window.onBack?onBack():false", (r) -> { if (!"true".equals(r)) MainActivity.super.onBackPressed(); });
        else super.onBackPressed();
    }

    final class Bridge {
        /** the page's request: method, a /board/ path, a JSON body; the answer comes to window.__nas(id, code, text) */
        @JavascriptInterface public void req(final String id, final String method, final String path, final String body) {
            new Thread(() -> {
                Nas.Res r;
                if (!"/board/pair".equals(path) && !("GET".equals(method) && "/pal/me.json".equals(path)) && !("POST".equals(method) && ("/pal/talk".equals(path) || "/pal/note".equals(path)))) { r = new Nas.Res(); r.code = 400; }   // (her phone: let in only; no stars on it, he said Dec 29)
                else {
                    String bd = body == null ? "" : body;
                    if ("/board/pair".equals(path)) {   // its own key goes in here, never through the page
                        try { JSONObject o = new JSONObject(bd.isEmpty() ? "{}" : bd); o.put("key", Nas.key(MainActivity.this)); o.put("kid", 1); bd = o.toString(); } catch (Exception e) { bd = "{}"; }
                    }
                    r = Nas.call(MainActivity.this, method, path, bd);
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
        /** a tap on the build number (he asked Dec 29): look now, and the newer build is installed at once (her own tap) */
        /** the newest versionCode of its own dist file the last check saw (0 = not known yet) */
        /** the page came up: the house's copy of the screen is good */
        @JavascriptInterface public void uiOk() { uiOkSeen = true; Ui.ok(MainActivity.this); }
        @JavascriptInterface public int latest() { return Nas.prefs(MainActivity.this).getInt("remoteV", 0); }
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
        /** while Farida talks with her: the screen stays on, and no update goes in under the talk */
        @JavascriptInterface public void awake(final boolean on) {
            Updater.talking = on;
            ui.post(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
        }
        /** the bytes this app used today, Wi-Fi + mobile (the internet ring bottom left, his rule 9) */
        @JavascriptInterface public String net() { return String.valueOf(today(MainActivity.this)); }
        /** the off button, two taps (his rule 9: the tablet's buttons in the same places) */
        @JavascriptInterface public void quit() { ui.post(() -> finishAndRemoveTask()); }
        @JavascriptInterface public boolean paired() { return prefs().getBoolean("paired", false); }
        @JavascriptInterface public void setPaired(boolean on) { prefs().edit().putBoolean("paired", on).apply(); }
    }

    private static final int ASK_LOC = 41, ASK_BG = 42, ASK_MIC = 43;

    /** today's bytes of this app (Android's since-boot counter of its uid, a baseline per local day; a restart mid-day keeps what was counted: farida/app Diag.today) */
    static synchronized long today(Context c) {
        try {
            int uid = android.os.Process.myUid();
            long rx = android.net.TrafficStats.getUidRxBytes(uid), tx = android.net.TrafficStats.getUidTxBytes(uid);
            if (rx < 0 || tx < 0) return -1;
            long cur = rx + tx;
            android.content.SharedPreferences p = Nas.prefs(c);
            String day = new java.text.SimpleDateFormat("yyyyMMdd", java.util.Locale.US).format(new java.util.Date());
            long base = p.getLong("all_base", -1), last = p.getLong("all_last", -1), acc = p.getLong("all_acc", 0);
            boolean newDay = !day.equals(p.getString("all_day", ""));
            if (newDay || base < 0) { base = cur; last = cur; acc = 0; }
            else if (cur < last) { acc += Math.max(0, last - base); base = 0; }
            if (cur != last || newDay) p.edit().putString("all_day", day).putLong("all_base", base).putLong("all_last", cur).putLong("all_acc", acc).apply();
            return acc + Math.max(0, cur - base);
        } catch (Throwable t) { return -1; }
    }

    static void del(java.io.File f) {
        if (f == null || !f.exists()) return;
        java.io.File[] k = f.listFiles(); if (k != null) for (java.io.File x : k) del(x);
        f.delete();
    }

    static WebResourceResponse none() {
        Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "no-store");
        return new WebResourceResponse("application/json", "utf-8", 404, "Not Found", h, new ByteArrayInputStream("{}".getBytes()));
    }

    static String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".ogg")) return "audio/ogg";
        return "application/octet-stream";
    }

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
        if (code == ASK_MIC) {   // (her answer to Android's mic question, then the page's request answered)
            PermissionRequest m = micAsk; micAsk = null;
            if (m != null) { if (r.length > 0 && r[0] == android.content.pm.PackageManager.PERMISSION_GRANTED) m.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE }); else m.deny(); }
            return;
        }
        if (code == ASK_LOC && Place.agreed(this) && Place.allowed(this) && !Place.always(this)) {   // then «all the time», so it lives past a restart
            requestPermissions(new String[] { Manifest.permission.ACCESS_BACKGROUND_LOCATION }, ASK_BG); placeDone(); return;
        }
        placeDone();
    }

    SharedPreferences prefs() { return getSharedPreferences("board", MODE_PRIVATE); }
}
