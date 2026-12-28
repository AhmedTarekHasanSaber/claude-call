package com.claudecall.farida;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.util.Locale;

/**
 * YouTube on a tablet without Google (Dec 23, «بس خلي بالك مفيش google play عشان ده تابلت هواوي»): the app needs Google's services,
 * so it is YouTube's own site, full screen, in a process of its own (":web": whatever it does never touches her). For the
 * children its «restricted mode» is on every time it opens, only YouTube's own pages open, and it has no mic, no camera and
 * no way to the rest of the tablet. Back = out of the full screen, a page back, then her face.
 */
public class WebActivity extends Activity {
    static final String HOME = "https://m.youtube.com/";
    private WebView web; private FrameLayout box; private View full; private WebChromeClient.CustomViewCallback fullBack;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Runnable leave = this::finish;

    /** only YouTube's own pages (and its cookies' question) */
    static boolean ours(String url) {
        Uri u = Uri.parse(String.valueOf(url)); String h = u.getHost();
        if (h == null || !"https".equals(u.getScheme())) return false;
        h = h.toLowerCase(Locale.US);
        return h.equals("youtube.com") || h.endsWith(".youtube.com") || h.equals("youtu.be") || h.equals("consent.google.com");
    }
    /** where to: what they asked for («شغلي … على يوتيوب»), or its first page */
    static String where(Intent i) {
        String f = i == null ? null : i.getStringExtra("find");
        return f == null || f.trim().isEmpty() ? HOME : HOME + "results?search_query=" + Uri.encode(f.trim());
    }
    /** YouTube keeps its settings in one cookie, PREF: «restricted mode» is one bit (8000000, hex) of its number f2; everything else in it stays as it is */
    static final long STRICT = 0x8000000L;
    private static String pref(String cookies) {
        String pref = "";
        if (cookies != null) for (String p : cookies.split(";\\s*")) if (p.startsWith("PREF=")) pref = p.substring(5);
        return pref;
    }
    private static long f2(String cookies) {
        for (String kv : pref(cookies).split("&")) if (kv.startsWith("f2=")) try { return Long.parseLong(kv.substring(3), 16); } catch (NumberFormatException e) { return 0; }
        return 0;
    }
    static boolean isStrict(String cookies) { return (f2(cookies) & STRICT) != 0; }
    static String strict(String cookies) {
        StringBuilder b = new StringBuilder("f2=" + Long.toHexString(f2(cookies) | STRICT));
        for (String kv : pref(cookies).split("&")) if (!kv.isEmpty() && !kv.startsWith("f2=")) b.append('&').append(kv);
        return b.toString();
    }
    private static final String YT = "https://www.youtube.com/";
    private void strictly(Runnable then) {
        CookieManager cm = CookieManager.getInstance();
        cm.setCookie(YT, "PREF=" + strict(cm.getCookie(YT)) + "; Domain=.youtube.com; Path=/; Secure; Max-Age=31536000", x -> { if (web != null) then.run(); });
    }
    private int again; private long againAt;
    /** a page of it turned the restricted mode off (its settings have a switch): on again, and the page once more */
    private void guard() {
        if (web == null || isStrict(CookieManager.getInstance().getCookie(YT))) return;
        long now = android.os.SystemClock.elapsedRealtime(); if (now - againAt > 60_000) { againAt = now; again = 0; }
        if (++again > 3) return;   // (never a loop: the next page looks again)
        strictly(() -> web.reload());
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 28) try { WebView.setDataDirectorySuffix("web"); } catch (IllegalStateException again) { /* a second time in the same process */ }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        box = new FrameLayout(this); box.setBackgroundColor(0xFF000000);
        web = new WebView(this); web.setBackgroundColor(0xFF0F0F0F);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setGeolocationEnabled(false); s.setSupportMultipleWindows(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return r.isForMainFrame() && !ours(r.getUrl().toString()); }
            @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap i) { if (!ours(url) && !String.valueOf(url).startsWith("about:")) { v.stopLoading(); v.loadUrl(HOME); } }   // (a form of a page of theirs can leave without asking above)
            @Override public void doUpdateVisitedHistory(WebView v, String url, boolean re) { super.doUpdateVisitedHistory(v, url, re); guard(); }   // (each page of theirs, also the ones they change in place)
            @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) { finish(); return true; }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onShowCustomView(View v, CustomViewCallback cb) {
                if (full != null) { cb.onCustomViewHidden(); return; }
                full = v; fullBack = cb; v.setBackgroundColor(0xFF000000);
                box.addView(v, new FrameLayout.LayoutParams(-1, -1)); immersive();
            }
            @Override public void onHideCustomView() { small(); }
            @Override public void onPermissionRequest(PermissionRequest r) { r.deny(); }
            @Override public android.graphics.Bitmap getDefaultVideoPoster() { return android.graphics.Bitmap.createBitmap(1, 1, android.graphics.Bitmap.Config.ARGB_8888); }
        });
        FrameLayout.LayoutParams under = new FrameLayout.LayoutParams(-1, -1);   // build 148: the ✕ and her eyes (Door.over) stand above the page, on none of its buttons; a film goes full screen under them
        under.topMargin = Car.tablet(this) && android.provider.Settings.canDrawOverlays(this) ? Math.round((Door.OVER + 2 * Door.EDGE) * getResources().getDisplayMetrics().density) : 0;
        box.addView(web, under);
        setContentView(box); immersive();
        CookieManager.getInstance().setAcceptCookie(true);
        strictly(() -> web.loadUrl(where(getIntent())));
    }
    /** opened again while it still waits under her face: as it was left, or what they asked for now */
    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i); String u = where(i);
        if (!u.equals(HOME) && web != null) { small(); web.loadUrl(u); }
    }

    private void small() {
        View v = full; full = null;
        if (v != null) box.removeView(v);
        if (fullBack != null) { fullBack.onCustomViewHidden(); fullBack = null; }
        immersive();
    }
    @Override public void onBackPressed() {
        if (full != null) { if (web != null) web.evaluateJavascript("document.exitFullscreen&&document.exitFullscreen()", null); small(); }
        else if (web != null && web.canGoBack()) web.goBack();
        else finish();
    }
    void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }
    @Override protected void onStart() { super.onStart(); ui.removeCallbacks(leave); if (web != null) web.onResume(); }
    /** left (her face, another app, the screen off): the film stops; after ten minutes the page goes, and its memory with it */
    @Override protected void onStop() {
        super.onStop();
        if (web != null) { web.evaluateJavascript("document.querySelectorAll('video').forEach(function(v){v.pause()})", null); web.onPause(); }
        CookieManager.getInstance().flush();
        ui.postDelayed(leave, 10 * 60_000);
    }
    @Override protected void onDestroy() {
        ui.removeCallbacks(leave);
        WebView w = web; web = null;
        if (w != null) { box.removeAllViews(); w.destroy(); }
        super.onDestroy();
    }
}
