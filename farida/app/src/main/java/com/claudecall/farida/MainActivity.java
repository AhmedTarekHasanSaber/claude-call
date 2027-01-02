package com.claudecall.farida;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.PowerManager;
import android.content.pm.PackageManager;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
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
    /** the «shh» gesture put her in silence (the page tells us; the page asserts it again at every start) */
    static volatile boolean silent = false;
    /** build 22.5 (Dec 21, «لما ادوس علي زرار الباور و اقفل الشاشه المفروض تنام لحد مافتح الشاشه تاني»): his power press
     *  = she sleeps for real until the screen is on again: no sound (music stream muted), no ears / camera / talk (the
     *  page's sleep()), nothing turns the screen on (no FLAG_TURN_SCREEN_ON, no update install, no cameras or clips) */
    static volatile boolean screenOff = false;
    /** (build 72: kept on the tablet, not in this screen: Android leaves the music muted after her process ends, and the next
     *  one, started in the dark, didn't know the mute was hers: no sound at all when he turned the screen on) */
    static boolean mutedByOff(Context c) { return Nas.prefs(c).getBoolean("muted_off", false); }
    static void mute(Context c, boolean off) {   // (no screen of hers needed: KeepService gives a film its sound back when she fell under it in the dark)
        try {
            AudioManager am = (AudioManager) c.getSystemService(AUDIO_SERVICE);
            if (am == null) return;
            boolean meet = Meet.on() || Hush.held();   // build 85: a meeting holds the music mute itself: only his mark moves then, and its end leaves the music as the mark says (Hush)
            if (off && (meet ? !Hush.his() : !am.isStreamMute(AudioManager.STREAM_MUSIC))) { Nas.prefs(c).edit().putBoolean("muted_off", true).commit(); if (!meet) am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_MUTE, 0); }
            else if (!off && mutedByOff(c)) { if (!meet) am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_UNMUTE, 0); Nas.prefs(c).edit().remove("muted_off").commit(); }
        } catch (Throwable t) { Diag.add("screen mute: " + t); }
    }
    /** build 85: in a meeting the volume keys do nothing, not even the tablet's own panel */
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        if (Meet.on() && (k == KeyEvent.KEYCODE_VOLUME_UP || k == KeyEvent.KEYCODE_VOLUME_DOWN || k == KeyEvent.KEYCODE_VOLUME_MUTE)) { Meet.hush(); return true; }
        return super.dispatchKeyEvent(e);
    }
    final BroadcastReceiver screen = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            String a = String.valueOf(i.getAction());
            if (Intent.ACTION_SCREEN_OFF.equals(a)) offNow(true);
            else if (Intent.ACTION_SCREEN_ON.equals(a) || Intent.ACTION_USER_PRESENT.equals(a)) offNow(false);
        }
    };
    void offNow(boolean off) {
        if (off && Car.on(this)) return;   // build 132: in the car a dark screen is no «sleep»: the map talks on, and she hears her name
        if (off == screenOff && (off || !mutedByOff(this))) return;
        screenOff = off;
        Diag.add(off ? "screen off: asleep" : "screen on: awake");
        ui.removeCallbacks(diag); ui.postDelayed(diag, 400);   // Dec 23: her NAS knows at once (the tablet freezes her soon after): «he turned the screen off» and «she fell» looked the same
        if (off) getWindow().clearFlags(WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        if (!off || Car.tablet(this)) mute(this, off);   // (in the car the screen may go dark with the map talking and his music on)
        if (off) { CamsActivity cm = CamsActivity.live; if (cm != null) cm.off(); ClipActivity v = ClipActivity.live; if (v != null) v.finish(); }
        if (web != null) web.evaluateJavascript("window.onScreen&&onScreen(" + (off ? 0 : 1) + ")", null);
        BlackBox.pulse();
    }
    static boolean interactive(Context c) {
        try { PowerManager pm = (PowerManager) c.getSystemService(POWER_SERVICE); return pm == null || pm.isInteractive(); } catch (Throwable t) { return true; }
    }
    /** build 72 (Keep): how many screens of hers live now (0 = her app runs without her face), and which one is the newest */
    static volatile int here = 0;
    static java.lang.ref.WeakReference<MainActivity> one;
    private boolean counted;
    static volatile boolean up = false;        // her screen is there (started, maybe under a question of Android's): false = something covers it whole (Away.look)
    static volatile long micFrontAt;
    static volatile boolean inFront = false;   // her activity is resumed (AutoTap never reads the active window then: it would be hers)
    private static int goneN; private static long goneFrom;
    static final String ORIGIN = "https://farida.app/";
    static final int REQ = 7;
    WebView web;
    /** a line of JS for her page, from any thread (Apps, Away) */
    static void page(final String js) {
        final MainActivity a = one == null ? null : one.get(); if (a == null) return;
        a.ui.post(() -> { if (a.web != null && !a.isDestroyed()) a.web.evaluateJavascript(js, null); });
    }
    final java.util.List<PermissionRequest> pending = new java.util.ArrayList<>();
    private int carAgain;
    long askedAt; boolean asking;   // Android was asked lately: answer the page from what it allowed instead of asking every 30 s
    final Handler ui = new Handler(Looper.getMainLooper());
    // her own updates: once at start, then hourly (the NAS first; GitHub raw dist/ when the NAS doesn't answer)
    final Runnable upd = new Runnable() { @Override public void run() { Updater.check(MainActivity.this); Apps.look(MainActivity.this, null); ui.postDelayed(this, Updater.every(MainActivity.this)); } };
    // her Tailscale (Dec 19, out of the house): its state goes to the page (the login QR) every 5 s until it runs, then
    // every minute (a login that expired shows up in her heartbeat to the NAS)
    final Runnable tsPoll = new Runnable() { @Override public void run() {
        Ts.start(MainActivity.this);
        new Thread(() -> {
            final String st = Ts.state();
            runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.onTs&&onTs(" + org.json.JSONObject.quote(st) + ")", null); });
        }).start();
        ui.postDelayed(this, "Running".equals(Ts.word()) || Ts.works() ? 60_000 : Car.on(MainActivity.this) ? 15_000 : 5_000);
    } };

    // ---- build 8 (Dec 20): her failures reach the NAS by themselves (Diag), the page's «I'm up» watchdog, her control
    //      channel (reload / restart from the NAS while adb can't reach her), the room's light, the screen always full
    volatile boolean pageReady; volatile float lux = -1; volatile long luxSentAt; volatile float luxSent = -2;
    final long upSince = System.currentTimeMillis();
    int autoReloads;
    /** one background thread for the whole process (a recreated page doesn't leave one behind) */
    static final java.util.concurrent.ExecutorService bg = java.util.concurrent.Executors.newSingleThreadExecutor();
    volatile long diagAt, diagSoonAt;
    SensorManager sensors; SensorEventListener light;
    /** her report to the NAS: every 2 min (a few hundred bytes), and ~5 s after a new error (≥ 20 s apart) */
    final Runnable diag = new Runnable() { @Override public void run() {
        ui.removeCallbacks(this);
        diagAt = System.currentTimeMillis();
        final boolean ready = pageReady; final float lx = lux;
        final int ack = Nas.prefs(MainActivity.this).getInt("ctl_seq", 0);
        bg.execute(() -> {
            String[] ctl = Diag.send(MainActivity.this, ready, lx, upSince, ack);
            if (ctl != null) runOnUiThread(() -> control(ctl));
        });
        ui.postDelayed(this, 120_000);
    } };
    int soonN; long soonFrom;
    final Runnable diagCheck = new Runnable() { @Override public void run() {   // a new line waits ≤ ~5 s, never < 20 s apart,
        long now = System.currentTimeMillis();                                  // ≤ 10 such early reports an hour (mobile data)
        if (now - soonFrom > 3_600_000) { soonFrom = now; soonN = 0; }
        if (Diag.added > diagAt && now - diagAt > 20_000 && soonN < 10) { soonN++; diag.run(); }
        ui.postDelayed(this, 5_000);
    } };
    /** the page never said it was up: reported, and loaded once more (once per start of the app) */
    final Runnable watchdog = new Runnable() { @Override public void run() {
        if (pageReady) return;
        Diag.add("watchdog: the page never said ready within 60 s (webview " + Diag.webview(MainActivity.this)[1] + ")");
        diag.run();
        final boolean ours = UiPack.on(); UiPack.strike(MainActivity.this, "never ready");   // (a page of the house's is always opened again: twice, then the APK's own)
        if ((ours || autoReloads++ < 1) && web != null) { open(); ui.postDelayed(this, 60_000); }
    } };
    /** Dec 30: her page, from the house's bundle when there is one (UiPack), else the APK's */
    private long openedAt;
    private void open() { pageReady = false; openedAt = android.os.SystemClock.elapsedRealtime(); UiPack.pin(this); if (web != null) web.loadUrl(ORIGIN + "index.html"); }
    /** a newer page is looked for a minute and a half after the start, then every half hour; it opens when nobody is with her: no talk, no touch for three minutes, her face alone on
     *  the screen. In the car it waits for her next start: a page opened behind the map gets no microphone */
    private volatile long touchAt; private long uiLook;
    final Runnable uiTick = new Runnable() { @Override public void run() {
        ui.postDelayed(this, 60_000);
        long now = android.os.SystemClock.elapsedRealtime();
        if (uiLook == 0 || now - uiLook > 30 * 60_000) { uiLook = now; new Thread(() -> UiPack.look(getApplicationContext()), "ui-look").start(); return; }
        if (!UiPack.waits(MainActivity.this) || Car.on(MainActivity.this) || !pageReady || !inFront || screenOff || web == null) return;
        if (now - touchAt < 180_000 || talkedWithin(180_000) || Meet.on() || Away.on() || CamsActivity.live != null || ClipActivity.busy() || Updater.installing(MainActivity.this)) return;
        web.evaluateJavascript("(function(){try{return !!(window.FaridaUI&&FaridaUI.quiet&&FaridaUI.quiet())}catch(e){return false}})()", (r) -> { if ("true".equals(r)) uiOpen(); });
    } };
    private void uiOpen() { open(); ui.removeCallbacks(watchdog); ui.postDelayed(watchdog, 60_000); ui.postDelayed(diag, 20_000); }
    /** the page's cheap native feed (FaridaNative.diag()): battery, network + how the NAS is reached, mobile data today;
     *  made on the background thread every 30 s, so the bridge only hands back a string (never a blocking call) */
    volatile String feed = "{}", netType = "?", wvName = "? ?";
    final Runnable feedTick = new Runnable() { @Override public void run() {
        final float lx = lux;
        bg.execute(() -> {
            feed = Diag.feed(MainActivity.this, lx); netType = Diag.net(MainActivity.this);
            String[] w = Diag.webview(MainActivity.this); wvName = w[0] + " " + w[1];
        });
        ui.postDelayed(this, 30_000);
    } };
    /** a network came back (Wifi): the feed made now and given to the page at once */
    void netNow() {
        bg.execute(() -> { feed = Diag.feed(MainActivity.this, lux); netType = Diag.net(MainActivity.this);
            runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.onNativeFeed&&onNativeFeed(" + feed + ")", null); }); });
    }
    /** the room's light to the page (room.js decides sleep / wake with hysteresis): at most once a second, on a change */
    final Runnable luxPush = new Runnable() { @Override public void run() {
        float v = lux;
        if (v >= 0 && web != null && (Math.abs(v - luxSent) > Math.max(1f, luxSent * .1f) || System.currentTimeMillis() - luxSentAt > 15_000)) {
            luxSent = v; luxSentAt = System.currentTimeMillis();
            web.evaluateJavascript("window.onLux&&onLux(" + v + ")", null);
        }
        ui.postDelayed(this, 1_000);
    } };

    /** a command from the NAS (house farida reload | restart), done once: its number is kept and acked in the next report */
    void control(String[] ctl) {
        try {
            int seq = Integer.parseInt(ctl[0]); String cmd = ctl[1];
            int done = Nas.prefs(this).getInt("ctl_seq", 0);
            if (seq < done) { Nas.prefs(this).edit().putInt("ctl_seq", seq).apply(); return; }   // the NAS restarted: its count starts again
            if (cmd.isEmpty() || seq == done) return;
            Nas.prefs(this).edit().putInt("ctl_seq", seq).commit();
            Log.i("Farida", "control " + seq + ": " + cmd);
            if ("reload".equals(cmd) && web != null) { open(); ui.postDelayed(diag, 15_000); ui.postDelayed(watchdog, 60_000); }
            else if ("restart".equals(cmd)) restartApp();
            else if ("wifi".equals(cmd)) { Wifi.tryIt(); ui.postDelayed(diag, 25_000); }
        } catch (Exception e) { Log.w("Farida", "control: " + e); }
    }

    /** her whole app again: this process ends and Android brings her back; an alarm looks after it 4 s later */
    void restartApp() {
        try {
            PendingIntent pi = PendingIntent.getActivity(this, 9, Keep.homeIntent(this), PendingIntent.FLAG_CANCEL_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
            AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
            if (am != null) am.set(AlarmManager.RTC, System.currentTimeMillis() + 4000, pi);
        } catch (Exception e) { Log.w("Farida", "restart alarm: " + e); }
        BlackBox.why("a restart asked from the NAS");
        // (build 72: her screen isn't finished first: Android itself starts a home whose process ended, at once)
        ui.postDelayed(() -> android.os.Process.killProcess(android.os.Process.myPid()), 300);
    }

    /** the screen at its full brightness, always (he said Dec 20: never dark while her app is open, even asleep; her
     *  sleep is drawn in the page, never by dimming): the window's own brightness = 1.0 overrides adaptive brightness */
    void fullBright() {
        // in the car too (he said Dec 26: her screen is mostly black there). Her own window only: behind the map the box's own light holds (Owner sets the whole device's on the tablet alone)
        if (Kid.build(this)) return;   // (Layan's phone: her own brightness, her battery)
        WindowManager.LayoutParams lp = getWindow().getAttributes();
        if (lp.screenBrightness != 1f) { lp.screenBrightness = 1f; getWindow().setAttributes(lp); }
    }

    void startLight() {
        try {
            sensors = (SensorManager) getSystemService(SENSOR_SERVICE);
            Sensor s = sensors == null ? null : sensors.getDefaultSensor(Sensor.TYPE_LIGHT);
            if (s == null) { Diag.add("no light sensor"); return; }
            light = new SensorEventListener() {
                @Override public void onSensorChanged(SensorEvent e) { if (e.values != null && e.values.length > 0) lux = e.values[0]; }
                @Override public void onAccuracyChanged(Sensor x, int a) { }
            };
            sensors.registerListener(light, s, SensorManager.SENSOR_DELAY_NORMAL);
            ui.postDelayed(luxPush, 2_000);
        } catch (Throwable t) { Diag.add("light sensor: " + t); }
    }

    /** build 23 (he sent the picture Dec 20 night: «لما تخلص كل اللي فوق ابقي حط دي خلفيه عالتابلت»): her two glowing eyes
     *  on black as the tablet's home AND lock wallpaper, set once by the app itself (a mark in her prefs; v1 = this picture) */
    static void wallpaperOnce(final Context c) {
        final android.content.SharedPreferences p = Nas.prefs(c);
        if (p.getInt("wallpaperV", 0) >= 1 || !Car.tablet(c)) return;   // (the car's box keeps its own)
        new Thread(() -> {
            try {
                android.app.WallpaperManager wm = android.app.WallpaperManager.getInstance(c);
                if (Build.VERSION.SDK_INT >= 24) {
                    try (InputStream in = c.getResources().openRawResource(R.drawable.farida_wallpaper)) { wm.setStream(in, null, true, android.app.WallpaperManager.FLAG_SYSTEM); }
                    try (InputStream in = c.getResources().openRawResource(R.drawable.farida_wallpaper)) { wm.setStream(in, null, true, android.app.WallpaperManager.FLAG_LOCK); }
                } else wm.setResource(R.drawable.farida_wallpaper);
                p.edit().putInt("wallpaperV", 1).apply();
                Diag.add("wallpaper: set (home + lock)");
            } catch (Throwable t) { Diag.add("wallpaper: " + t); }
        }, "wallpaper").start();
    }

    /** an app of before, its screen closed while it gave what it holds: the one Farida comes up by herself; if she couldn't take it, this one is itself again */
    private static void after(final Context c, final int n) {
        if (n > 100) return;
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (com.claudecall.tv.Hand.gave(c)) return;
            if (com.claudecall.tv.Hand.quiet(c)) { after(c, n + 1); return; }
            try { c.startActivity(new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Throwable ignored) { }
        }, 4000);
    }
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        // Jan 1, 2027, the one Farida for every kind: a new device is asked what it is (Pick); a TV has no face of hers, its own screens; an app of before that gave all it had opens the one Farida
        if (Kind.ask(this) || Kind.tv(this)) { startActivity(new Intent(Intent.ACTION_MAIN).setClass(this, Pick.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); finish(); return; }
        if (com.claudecall.tv.Hand.gave(this)) { try { startActivity(new Intent().setClassName(com.claudecall.tv.Hand.ONE, com.claudecall.tv.Hand.ONE + ".MainActivity").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Throwable ignored) { } finish(); return; }
        if (com.claudecall.tv.Hand.quiet(this)) { finish(); after(getApplicationContext(), 0); return; }   // (Android brought the screen of the app of before back while it is still giving: two of her with one key otherwise)
        if (getApplication() instanceof App) ((App) getApplication()).begin();
        // build 23, his kill switch (Quit.java): closed by him = only his tap on her icon (or her home screen) opens her
        // again, and that clears the mark; anything else that starts her meanwhile finds her closed and goes
        if (Quit.stay(this, getIntent())) { finishAndRemoveTask(); return; }
        // build 72: opened by name (her icon) while she was up as the tablet's home, Android made a SECOND screen of hers beside the
        // first (two pages, two cameras, double the memory): the newest stays
        MainActivity old = one == null ? null : one.get();
        if (old != null && old != this && !old.isFinishing() && !old.isDestroyed()) { Diag.add("two screens of hers: the older one goes"); old.finishAndRemoveTask(); }
        one = new java.lang.ref.WeakReference<>(this); counted = true; here++;
        if (BlackBox.shortLives >= 3 && !rested) { rest(); return; }
        screenOff = !interactive(this) && !Car.on(this);   // 22.5: started while he has the screen off (an update, a restart): it stays off
        mute(this, screenOff);
        if (Kid.build(this)) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);   // (Layan's phone: never over her lock, never turns her screen on)
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | (screenOff ? 0 : WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON));
        try {
            IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF); f.addAction(Intent.ACTION_SCREEN_ON); f.addAction(Intent.ACTION_USER_PRESENT);
            registerReceiver(screen, f);
        } catch (Throwable t) { Diag.add("screen receiver: " + t); }
        fullBright();
        wallpaperOnce(getApplicationContext());
        try { Speak.init(getApplicationContext()); } catch (Throwable t) {}
        try { Hear.init(getApplicationContext()); } catch (Throwable t) { Diag.add("hear init: " + t); }   // 24.28: her Whisper   // build 24 p3: her offline voice, ready early
        if (!crashHooked) { crashHooked = true; Thread.setDefaultUncaughtExceptionHandler(crashTo(getApplicationContext(), Thread.getDefaultUncaughtExceptionHandler())); }
        // build 123, in his car («تفضل صاحية وموجودة في الbackground»): behind the map her page never learns that it's hidden, so her ears, her voice and
        // her line go on as if she were in front (KeepService, started while she was in front, keeps the mic hers). On the tablet nothing changes
        web = new WebView(this) { @Override protected void onWindowVisibilityChanged(int v) { super.onWindowVisibilityChanged(Car.on(getContext()) ? VISIBLE : v); } };
        web.setBackgroundColor(0xFF000000);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.addJavascriptInterface(new Bridge(), "FaridaNative");
        web.addJavascriptInterface(new CarBridge(this), "FaridaCarNative");   // farida-car: her hands on the car's box (does nothing out of the car)
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {   // the page's process died: a new page
                Diag.add("webview renderer gone (" + (Build.VERSION.SDK_INT >= 26 && d != null && d.didCrash() ? "crash" : "killed") + ")");
                Nas.prefs(MainActivity.this).edit().putLong("rendererGone", System.currentTimeMillis()).apply();
                if (android.os.SystemClock.elapsedRealtime() - openedAt < 120_000) UiPack.strike(MainActivity.this, "its page died");
                ui.removeCallbacks(watchdog);   // (one death is one strike: a new page starts its own)
                if (Away.on()) { WebView w = web; web = null; pageLater = true; setContentView(new View(MainActivity.this)); if (w != null) w.destroy(); return true; }   // under a film: nothing heavy now; a new page when she is in front again
                long now = System.currentTimeMillis();
                if (now - goneFrom > 10 * 60_000) { goneFrom = now; goneN = 0; }
                if (++goneN <= 3) recreate();
                else {   // build 72: a page that dies again and again waits longer each time (never a loop on his screen)
                    Diag.add("the page died " + goneN + " times in 10 min: a rest before the next one");
                    setContentView(new View(MainActivity.this)); ui.postDelayed(MainActivity.this::recreate, Math.min(5, goneN - 3) * 60_000L);
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString();
                if (!u.startsWith(ORIGIN)) return null;
                String path = u.substring(ORIGIN.length());
                if (path.startsWith("nas/")) return nas(path.substring(4));
                int q = path.indexOf('?'); if (q >= 0) path = path.substring(0, q);
                if (path.isEmpty()) path = "index.html";
                if (path.contains("..")) return none(404);
                if (path.startsWith("photo/")) {   // build 86: one of the photos she took, for her album (?s=360: a small one)
                    String s = r.getUrl().getQueryParameter("s"); int px = s != null && s.matches("[0-9]{2,4}") ? Math.min(1280, Integer.parseInt(s)) : 0;
                    byte[] im = Photos.read(MainActivity.this, path.substring(6).replace(".jpg", ""), px); if (im == null) return none(404);
                    WebResourceResponse res = new WebResourceResponse("image/jpeg", null, new ByteArrayInputStream(im)); Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "no-store"); res.setResponseHeaders(h); return res;
                }
                if (path.startsWith("app-icon/")) { byte[] ic = Apps.icon(MainActivity.this, path.substring(9).replace(".png", "")); return ic == null ? none(404) : new WebResourceResponse("image/png", null, new ByteArrayInputStream(ic)); }
                if (Car.out(MainActivity.this, path)) return new WebResourceResponse("application/javascript", "utf-8", new ByteArrayInputStream(("window.FaridaCar&&FaridaCar.skip(\"" + path.replaceAll("[^a-z0-9./-]", "") + "\")").getBytes()));   // build 121: not a part of the car's
                try {
                    InputStream in = UiPack.open(MainActivity.this, path);
                    WebResourceResponse res = new WebResourceResponse(mime(path), "utf-8", in);
                    Map<String, String> h = new HashMap<>();
                    h.put("Cache-Control", "no-store");
                    res.setResponseHeaders(h);
                    return res;
                } catch (Exception e) { return none(404); }   // never null: farida.app must never reach the internet
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) {   // the WebView's errors / warnings → her report
                try {
                    ConsoleMessage.MessageLevel lv = m.messageLevel();
                    if (lv == ConsoleMessage.MessageLevel.ERROR || lv == ConsoleMessage.MessageLevel.WARNING) {
                        String src = String.valueOf(m.sourceId()); src = src.substring(src.lastIndexOf('/') + 1);
                        Diag.add("console " + (lv == ConsoleMessage.MessageLevel.ERROR ? "error" : "warn") + ": " + m.message() + " @" + src + ":" + m.lineNumber());
                    }
                } catch (Throwable ignored) { }
                return super.onConsoleMessage(m);
            }
            @Override public void onPermissionRequest(PermissionRequest r) {
                asks++; askAt = android.os.SystemClock.elapsedRealtime();
                if (own()) { if (!Kid.paired(MainActivity.this)) { r.deny(); return; } pending.add(r); if (!asking) askFor(); return; }
                if (Kind.carNew(MainActivity.this)) { r.deny(); return; }   // (a box nobody has linked yet asks for nothing)
                if (hasAll()) { grants++; r.grant(r.getResources()); return; }
                pending.add(r);
                if (asking) return;   // Android's question is on screen: answered with its result
                if (System.currentTimeMillis() - askedAt < 10 * 60 * 1000) answerPending(); else askAll();
            }
        });
        setContentView(web);
        String crash = Nas.prefs(this).getString("crash", "");
        if (!crash.isEmpty()) { Diag.add("app crashed last time: " + crash); Nas.prefs(this).edit().remove("crash").apply(); }
        Owner.apply(this); Kid.start(this);   // (Dec 30: Layan's phone: the house's word on her places, her place on if she said yes)
        Keep.woke(this, "her screen opened");   // build 72: her service and her ten minutes' bell (after his kill switch ended too)
        if (!Car.on(this)) AutoTap.tapState = AutoTap.keepOn(this);   // her updates confirm themselves (Huawei refused the device owner)
        long tapAt = Nas.prefs(this).getLong("tap_at", 0);
        if (tapAt > 0) {
            int tv = Nas.prefs(this).getInt("tap_v", 0);
            Diag.add(tv == Updater.mine(this) ? "update " + tv + " installed with no tap (AutoTap)" : "AutoTap tapped for " + tv + " but she runs " + Updater.mine(this));
            Nas.prefs(this).edit().remove("tap_at").remove("tap_v").apply();
        }
        immersive();
        if (!hasAll() && !own() && !Kind.carNew(this)) askAll();
        open(); ui.postDelayed(uiTick, 90_000);
        ui.postDelayed(upd, 30000);
        Ts.start(this);
        ui.postDelayed(tsPoll, 3000);
        ui.postDelayed(watchdog, 60_000);
        ui.postDelayed(feedTick, 3_000);
        ui.postDelayed(diag, crash.isEmpty() ? 20_000 : 2_500);   // she fell last time: told at once (falling again and again, 20 s never came)
        ui.postDelayed(diagCheck, 25_000);
        startLight();
        long gone = Nas.prefs(this).getLong("rendererGone", 0);
        if (gone > 0 && System.currentTimeMillis() - gone < 60_000) Diag.add("started again after the webview renderer died");
    }

    /** build 72: she fell three times in a row right after opening (each life under a minute and a half): her two eyes on black and
     *  nothing else running for 1, 2, 5, then 10 minutes, while a newer build is looked for; then, or at a touch, her page again.
     *  Android starts her again at once every time (that is what keeps her up), so without this a broken build would blink
     *  on his screen for ever */
    static boolean rested;
    private void rest() {
        final int n = BlackBox.shortLives, min = n <= 3 ? 1 : n == 4 ? 2 : n == 5 ? 5 : 10;
        Diag.add("she fell " + n + " times in a row right after opening: her page rests " + min + " min");
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
        android.widget.ImageView v = new android.widget.ImageView(this);
        v.setBackgroundColor(0xFF000000); v.setScaleType(android.widget.ImageView.ScaleType.CENTER_CROP); v.setImageResource(R.drawable.farida_wallpaper);
        final Runnable go = () -> { if (rested || isFinishing() || isDestroyed()) return; rested = true; BlackBox.fresh(); recreate(); };
        v.setOnClickListener(x -> go.run());
        setContentView(v); immersive();
        final Context app = getApplicationContext(); final int ack = Nas.prefs(this).getInt("ctl_seq", 0);
        bg.execute(() -> Diag.send(app, false, -1, upSince, ack));
        new Thread(() -> Updater.night(app), "rest-look").start();
        ui.postDelayed(go, min * 60_000L);
    }

    /** her own crash (Java) goes into the report of her next start before Android ends her */
    static boolean crashHooked;
    static Thread.UncaughtExceptionHandler crashTo(final android.content.Context app, final Thread.UncaughtExceptionHandler then) {
        return (t, e) -> {
            try {
                StackTraceElement[] st = e.getStackTrace();
                String w = BlackBox.brief(String.valueOf(e)) + (st.length > 0 ? " @" + st[0] : "");
                Nas.prefs(app).edit().putString("crash", w).commit();
                BlackBox.why("crash: " + w);
            } catch (Throwable ignored) { }
            // build 72: she ends at once and Android starts her again (what broke is in the black box and in Android's own log). Handed
            // to Android, the second crash within a minute waits behind its «keeps stopping» question for somebody's tap, and
            // she isn't started again at all
            try { android.os.Process.killProcess(android.os.Process.myPid()); } catch (Throwable ignored) { }
            if (then != null) then.uncaughtException(t, e);
        };
    }

    /** the car with no cable near it: where he is while the map is in front of her (arriving, «أنا فين») is a leave Android asks for alone, after the others; once */
    private boolean carPlace() {
        if (Build.VERSION.SDK_INT < 29 || !Kid.every(this) || !Car.on(this) || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED
            || checkSelfPermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED || Nas.prefs(this).getBoolean("bgAsked", false)) return false;
        Nas.prefs(this).edit().putBoolean("bgAsked", true).apply(); asking = true; requestPermissions(new String[]{Manifest.permission.ACCESS_BACKGROUND_LOCATION}, REQ); return true;
    }

    /** the one Farida in his car with no cable near it: all that the car's parts need, asked once together (install.ps1 gives them over the cable) */
    private static String[] carAsks() {
        java.util.ArrayList<String> l = new java.util.ArrayList<>(java.util.Arrays.asList(Manifest.permission.RECORD_AUDIO, Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.READ_CONTACTS, Manifest.permission.CALL_PHONE));
        if (Build.VERSION.SDK_INT >= 26) l.add(Manifest.permission.ANSWER_PHONE_CALLS);
        if (Build.VERSION.SDK_INT >= 33) l.add(Manifest.permission.POST_NOTIFICATIONS);
        return l.toArray(new String[0]);
    }

    @Override protected void onDestroy() {
        CarLeave.gone(this);
        if (counted) { counted = false; here = Math.max(0, here - 1); }
        ui.removeCallbacks(upd); ui.removeCallbacks(uiTick); ui.removeCallbacks(tsPoll); ui.removeCallbacks(diag); ui.removeCallbacks(diagCheck);
        ui.removeCallbacks(watchdog); ui.removeCallbacks(luxPush); ui.removeCallbacks(feedTick);
        try { unregisterReceiver(screen); } catch (Throwable ignored) { }
        try { if (sensors != null && light != null) sensors.unregisterListener(light); } catch (Throwable ignored) { }
        audioMode(false);
        try { if (web != null) { web.removeJavascriptInterface("FaridaNative"); web.destroy(); } } catch (Throwable ignored) { }
        super.onDestroy();
    }

    /** While she talks: the phone call's audio mode + the speaker, so the WebView's echo canceller hears her own voice. */
    static volatile boolean talking; static volatile long talkEnd;
    /** a talk of hers is open, or ended less than ms ago (the page opens and ends each one with audioMode) */
    static boolean talkedWithin(long ms) { return talking || System.currentTimeMillis() - talkEnd < ms; }
    /** build 133: the microphone as Android sees it: each recording that runs now (source, the input's type, sN = Android gives it silence), the mode, muted, and the box's inputs. Numbers only */
    static String micNow(Context c) {
        String s = micSeen(c); return Car.on(c) ? s + " ask." + asks + "." + grants + "." + (askAt == 0 ? "no" : String.valueOf((android.os.SystemClock.elapsedRealtime() - askAt) / 1000)) : s;
    }
    /** … and in his car where her page's own requests stand (Jan 1, 2027): how many reached the app, how many it said yes to at once, seconds since the last one */
    private static volatile int asks, grants; private static volatile long askAt;
    private static String micSeen(Context c) {
        try {
            AudioManager am = (AudioManager) c.getSystemService(AUDIO_SERVICE); if (am == null || Build.VERSION.SDK_INT < 24) return "-";
            StringBuilder b = new StringBuilder("m" + am.getMode() + (c.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED ? "" : " noperm") + (am.isMicrophoneMute() ? " muted" : "") + (inFront ? " front" : " behind"));
            for (android.media.AudioRecordingConfiguration r : am.getActiveRecordingConfigurations()) {
                AudioDeviceInfo d = r.getAudioDevice();
                b.append(" rec").append(r.getClientAudioSource()).append("/").append(d == null ? -1 : d.getType()).append(Build.VERSION.SDK_INT >= 29 ? "/s" + (r.isClientSilenced() ? 1 : 0) : "");
            }
            b.append(" in"); for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_INPUTS)) b.append(".").append(d.getType());
            return b.toString();
        } catch (Throwable t) { return "err " + t.getClass().getSimpleName(); }
    }
    void audioMode(boolean on) {
        if (on && Meet.on()) return;   // build 85: no talk opens in a meeting
        if (talking && !on) talkEnd = System.currentTimeMillis();
        talking = on;
        AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
        if (am == null) return;
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                if (on) {
                    am.setMode(AudioManager.MODE_IN_COMMUNICATION);
                    for (AudioDeviceInfo d : am.getAvailableCommunicationDevices())
                        if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) { am.setCommunicationDevice(d); break; }
                } else {
                    am.clearCommunicationDevice();
                    am.setMode(AudioManager.MODE_NORMAL);
                }
            } else {
                am.setMode(on ? AudioManager.MODE_IN_COMMUNICATION : AudioManager.MODE_NORMAL);
                am.setSpeakerphoneOn(on);
            }
        } catch (Exception e) { Log.w("Farida", "audio mode: " + e); }
    }

    /**
     * Her own loudness, asked for by voice («علي صوتك» / «وطي صوتك»): step 1 / -1 (a fifth of the way), 9 / -9 (all the way), 0 = only read. Her voice goes out
     * on the call's volume while her mic is open and on the media's otherwise, so both move together; never all the way to nothing. "now/was" in percent.
     */
    String loud(int step) {
        try {
            AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
            int[] all = { AudioManager.STREAM_VOICE_CALL, AudioManager.STREAM_MUSIC };
            int on = am.getMode() == AudioManager.MODE_IN_COMMUNICATION ? all[0] : all[1];
            double was = level(am, on), to = Math.max(.1, Math.min(1, was + step * .2));
            if (step != 0 && !Meet.on()) for (int s : all) {
                int hi = am.getStreamMaxVolume(s), v = (int) Math.round(to * hi), now = am.getStreamVolume(s);
                if (s == on && v == now) v += step > 0 ? 1 : -1;
                am.setStreamVolume(s, Math.max(1, Math.min(hi, v)), 0);
            }
            return Math.round(level(am, on) * 100) + "/" + Math.round(was * 100);
        } catch (Exception e) { Log.w("Farida", "loud: " + e); return ""; }
    }
    private static double level(AudioManager am, int s) { return am.getStreamVolume(s) / (double) Math.max(1, am.getStreamMaxVolume(s)); }

    // Her own paths at the NAS: the GETs of the page that need her key, and what the page may POST (all behind the NAS's own
    // gate). Dec 22: farida/think (her answers with no internet), farida/name, farida/heard, farida/stills.json and
    // farida/still/ were asked by the page and missing here, so her own app refused them (403) for days and nothing said it:
    // farida/tests/paths_test.js compares these lists with the page and with the NAS. A new path goes in here first.
    static final String[] MINE = { "farida/home.json", "farida/conf.json", "farida/hb", "farida/out", "farida/people", "farida/mind.json", "farida/events", "farida/event/",
            "farida/moves.json", "farida/apps.json", "farida/stills.json", "farida/still/", "farida/name", "farida/again", "farida/selftest", "farida/meet",
            "farida/meet/",   // build 85: a meeting's summary, on her own screen (meet.js)
            "farida/genie",   // build 154: «الجنية فريدة»: whom the house taught her, the pictures
            "farida/tickets.json", "farida/news.json", "farida/news/",   // build 146: his morning bulletin (news.js)
            "farida/carplace.json", "farida/carmap.json", "farida/carpin",   // build 139: he arrived (arrive.js; carpin.jpg)
            "farida/carmsg/",   // build 133: his own voice from the car (talk.js «play»)
            "farida/board/",   // build 100: her sentences of the stars, as sound
            "farida/board.json" };   // build 96: the stars board (board.js); 95 asked for it without her key, so the house refused it and her board stayed empty
    static final String[] POSTS = { "farida/cmd", "farida/devices", "farida/people", "farida/hear", "farida/talk", "farida/mind", "farida/pic",
            "farida/news",   // build 157: his thumbs on a story
            "farida/think", "farida/name", "farida/heard", "farida/selftest", "farida/voice",   // build 98: whose voice is it
            "farida/star", "farida/board", "farida/carmsg", "farida/genie", "farida/report" };   // build 100: a star won in the reading game (the house decides)
    static boolean mine(String path) { for (String m : MINE) if (path.startsWith(m)) return true; return false; }
    static boolean postable(String path) { for (String m : POSTS) if (m.equals(path)) return true; return false; }

    /** A page request for the NAS, answered from the NAS over the Wi-Fi (never the cameras' links: those stay native). */
    WebResourceResponse nas(String path) {
        if (path.startsWith("farida/cams.json")) return none(403);
        // build 22: an event's video plays natively (ClipActivity, home Wi-Fi only), never whole into the page's memory
        if (path.startsWith("farida/event/") && path.split("\\?", 2)[0].endsWith(".mp4")) return none(403);
        // Farida 2: her conf (the Gemini key from his phone), the heartbeat and the house's answers: only with her key
        boolean mine = mine(path);
        if (path.startsWith("farida/home.json")) path += (path.contains("?") ? "&" : "?") + "ts=" + Ts.word() + CarDebug.word(this);   // her Tailscale, for the NAS's log
        Nas.Res r = Nas.fetch(this, path, 30000, mine);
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
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "application/javascript";
        if (p.endsWith(".wasm")) return "application/wasm";   // onnxruntime-web compiles it streaming only with this type
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".wav")) return "audio/wav";
        return "application/octet-stream";
    }

    boolean has(String perm) { return Build.VERSION.SDK_INT < 23 || checkSelfPermission(perm) == PackageManager.PERMISSION_GRANTED; }

    boolean hasAll() {
        if (Build.VERSION.SDK_INT < 23) return true;
        return (Car.blind(this) || checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
                && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    /** Grant each waiting page request what Android allowed (the mic without the camera still lets her hear); never
     *  crash on a refusal: the page just goes on without it. */
    void answerPending() {
        for (PermissionRequest p : new java.util.ArrayList<>(pending)) {
            try {
                java.util.List<String> ok = new java.util.ArrayList<>();
                for (String res : p.getResources()) {
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res) && has(Manifest.permission.RECORD_AUDIO)) ok.add(res);
                    else if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res) && has(Manifest.permission.CAMERA)) ok.add(res);
                }
                if (ok.isEmpty()) p.deny(); else p.grant(ok.toArray(new String[0]));
            } catch (Exception e) { Log.w("Farida", "permission: " + e); }
        }
        pending.clear();
    }

    /** a device of the one Farida that isn't the home's tablet or the car: a person's (or one nobody is linked to yet). Jan 1, 2027, 23:43, his order of a first start: «يفتح الاول، و اختار نسخه …، و بعدها QR code، و بعد كده اربطه بشخص
     *  و علي اساسياته يبدا ياخد صلاحيات»: Android's questions come after the link, and only the one that what he opened for it needs (the page asks for her mic / her camera by his switches, kid.js) */
    private boolean own() { return Kid.every(this) && Kid.build(this); }
    private final java.util.Map<String, Long> askedFor = new java.util.HashMap<>();
    private void askFor() {
        java.util.Set<String> want = new java.util.LinkedHashSet<>(); long t = System.currentTimeMillis();
        for (PermissionRequest p : pending) for (String res : p.getResources()) {
            String x = PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res) ? Manifest.permission.RECORD_AUDIO : PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res) ? Manifest.permission.CAMERA : null;
            Long was = x == null ? null : askedFor.get(x); if (x != null && !has(x) && (was == null || t - was > 10 * 60 * 1000)) { want.add(x); askedFor.put(x, t); }
        }
        if (want.isEmpty()) { answerPending(); return; }
        asking = true; requestPermissions(want.toArray(new String[0]), REQ);
    }

    void askAll() {
        askedAt = System.currentTimeMillis();
        if (Build.VERSION.SDK_INT >= 23) asking = true;
        if (Build.VERSION.SDK_INT >= 23)
            requestPermissions(Kid.every(this) && Car.on(this) ? carAsks() : Car.blind(this) ? new String[]{Manifest.permission.RECORD_AUDIO} : new String[]{Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO}, REQ);
    }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] g) {
        if (Kid.onPermissions(this, code)) { if (web != null) web.evaluateJavascript("window.FaridaKid&&FaridaKid.placed&&FaridaKid.placed()", null); return; }
        if (code != REQ) return;
        asking = false;
        if (g.length == 0) Diag.add("permissions: Android's question was closed by something else");
        if (g.length == 0 && Kid.every(this) && Car.on(this) && !hasAll() && carAgain++ < 3) { ui.postDelayed(() -> { if (!asking && !hasAll() && !isFinishing()) askAll(); }, 4000); return; }   // (the car's first start: the question comes back)
        if (Kid.build(this) && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) try { startService(new Intent(this, KeepService.class)); } catch (Throwable ignored) { }   // (Android 14 lets her «microphone» service stand in front only once the mic is allowed: a new phone's first start came before it)
        if (own()) { if (!pending.isEmpty()) askFor(); return; }   // (what came meanwhile: her camera while her mic was asked for)
        if (!pending.isEmpty()) answerPending();
        else if (carPlace()) { }
        else if (hasAll() && web != null) web.reload();   // the page asked before Android did: start its camera / mic again
    }

    void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); covered = !f && up; if (f && web != null && Car.on(this) && !web.hasFocus()) web.requestFocus();   // (Jan 1, 2027: the box's WebView, 101, keeps a page's request for the microphone till the page itself has the focus: no touch since the start = never)
        if (f) immersive(); else if (up) { AutoTap.covered(); Front.covered(this); } }
    /** her face is up and a window that isn't hers has the focus over it (build 149: AutoTap looks whether it's Huawei's warning) */
    static volatile boolean covered;
    /** build 72: the screen is on and something that isn't hers covers her: he is in another app (Keep never jumps over it) */
    private boolean pageLater;
    @Override protected void onStart() { super.onStart(); up = true; carSeen(true); }
    /** his car (182): behind the map nobody sees her, and her eyes were still drawn there all the way (the page is kept «visible» for her ears): her drawing stops, nothing else of her */
    private void carSeen(boolean on) { if (Car.on(this) && web != null) web.evaluateJavascript("window.Face&&Face.onGlass&&Face.onGlass(" + on + ")", null); }
    @Override protected void onStop() {
        super.onStop(); covered = false;
        if (one == null || one.get() == this) up = false;
        carSeen(false);
        if (isFinishing() || isChangingConfigurations() || one == null || one.get() != this || screenOff || !interactive(this)) return;
        if (CamsActivity.live == null && !ClipActivity.busy()) { BlackBox.front(false); Away.gone(this); }
    }
    @Override protected void onResume() { super.onResume(); inFront = true; carSeen(true); Updater.front(this); if (Kid.build(this)) KidPlace.sync(this, true);   // (her place with «while using the app» alone: it begins again when she opens her, as the app of before did)
        final boolean back = Keep.behind > 0 && android.os.SystemClock.elapsedRealtime() - Keep.behind < 10_000; Keep.behind = 0;
        if (back) { touched = went = false; ui.postDelayed(() -> goBehind(0), 700); ui.postDelayed(() -> goBehind(99), 7000); } else BlackBox.front(true);
        if (Car.on(this)) Keep.service(this);   // build 133: from Android 11 on a service that was started in the dark (a start of the box) gives no microphone behind another app; asked for again while she is in front, it does
        // (his car: she came back by herself, the map comes back over her)
        if (!AutoTap.there(this) && Car.tablet(this)) ui.postDelayed(() -> { if (inFront && !hasWindowFocus()) { covered = true; Front.covered(this); } }, 4000); fullBright(); Away.back(this); if (pageLater) { pageLater = false; recreate(); return; } if (web == null) return; web.onResume(); web.evaluateJavascript("window.onNativeResume&&onNativeResume()", null); if (Car.on(this)) ui.postDelayed(() -> { if (inFront && hasAll()) CarLeave.ask(this); }, 3000); }
    /** build 134, his car: she goes behind the map once her microphone is open (a request made in the dark is never answered), 6 s at most; never when he touched her meanwhile: he wants her */
    private volatile boolean touched, went;
    @Override public void onUserInteraction() { super.onUserInteraction(); touched = true; touchAt = android.os.SystemClock.elapsedRealtime(); }
    private void goBehind(int n) {
        if (isFinishing() || !inFront || (n > 90 && went)) return;
        if (touched) { BlackBox.front(true); return; }
        if (n >= 11 || web == null) { went = true; moveTaskToBack(true); return; }   // (99: a page that answers nothing never keeps her over his map)
        web.evaluateJavascript("window.Ears&&!Ears.muted?String(Ears.state):''", (s) -> {
            if (s != null && (s.contains("on\"") && !s.contains("("))) { if (inFront && !touched && !isFinishing()) { went = true; moveTaskToBack(true); } }
            else ui.postDelayed(() -> goBehind(n + 1), 500);
        });
    }
    @Override protected void onPause() { inFront = false; if (web != null) web.evaluateJavascript("window.onNativePause&&onNativePause()", null); super.onPause(); }
    @Override public void onBackPressed() { if (!Car.tablet(this)) moveTaskToBack(true); /* her tablet: back does nothing */ }

    volatile String uiSaid = "same";
    class Bridge {
        /** A POST to the NAS (the WebView can't hand a request body to shouldInterceptRequest): the answer comes back
         *  on window.__nasCb(id, code, body). Only her own paths (POSTS); farida/people is a PUT (the backup of the
         *  people she knows, phase 2). */
        @JavascriptInterface public void nasPost(final String id, final String path, final String json) { nasPost(id, path, json, 0); }
        /** build 23: the answer comes back on window.__nasCb(id, code, body, err): code = the NAS's HTTP status, 0 = no
         *  way to it / it broke before any answer, -1 = no answer in time (it may have arrived; never sent again); err =
         *  why, with no address or key. waitMs = how long the page waits (its own timer): Java gives up 1.5 s before it,
         *  so the page hears why instead of its timer's guess (0 = each path's own time). */
        @JavascriptInterface public void nasPost(final String id, final String path, final String json, final int waitMs) {
            final boolean people = "farida/people".equals(path);
            final boolean ok = postable(path);
            final int most = "farida/devices".equals(path) ? 130000 : "farida/name".equals(path) ? 60000 : people || "farida/think".equals(path) ? 30000
                    : "farida/cmd".equals(path) ? 15000 : 20000;
            final int ms = waitMs > 0 ? Math.max(3000, Math.min(most, waitMs - 1500)) : most;
            new Thread(() -> {
                Nas.Res r = ok ? Nas.post(MainActivity.this, path, json, ms, people ? "PUT" : "POST") : new Nas.Res();
                if (!ok) { r.code = 403; r.err = "not her path"; }
                final String js = "window.__nasCb&&__nasCb(" + org.json.JSONObject.quote(id) + "," + r.code + "," + org.json.JSONObject.quote(r.text())
                        + "," + org.json.JSONObject.quote(r.err == null ? "" : r.err) + ")";
                runOnUiThread(() -> { if (web != null) web.evaluateJavascript(js, null); });
            }).start();
        }
        /** build 12: the name check's POST to Gemini from Java (Dec 20: the WebView's fetch to Google failed every time
         *  on the MatePad, status 0, at home and away). Only generativelanguage.googleapis.com; the answer comes back on
         *  window.__gemCb(id, code, body, err). Never blocks the page (a thread of its own). */
        @JavascriptInterface public void gemPost(final String id, final String url, final String json, final int timeoutMs) {
            new Thread(() -> {
                int code = 0; String body = "", err = "";
                java.net.HttpURLConnection h = null;
                try {
                    if (!url.startsWith("https://generativelanguage.googleapis.com/")) throw new SecurityException("host");
                    byte[] b = json.getBytes("UTF-8");
                    h = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                    int t = Math.max(3000, Math.min(timeoutMs, 30000));
                    h.setConnectTimeout(t); h.setReadTimeout(t); h.setDoOutput(true); h.setRequestMethod("POST");
                    h.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                    h.setFixedLengthStreamingMode(b.length);
                    try (java.io.OutputStream o = h.getOutputStream()) { o.write(b); }
                    code = h.getResponseCode();
                    java.io.InputStream in = code < 400 ? h.getInputStream() : h.getErrorStream();
                    if (in != null) {
                        java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(); byte[] buf = new byte[16384]; int n;
                        while ((n = in.read(buf)) > 0 && o.size() < 1 << 20) o.write(buf, 0, n);
                        in.close(); body = o.toString("UTF-8");
                    }
                } catch (Throwable e) {
                    code = 0; err = e.getClass().getSimpleName() + ": " + String.valueOf(e.getMessage()).replaceAll("AIza[0-9A-Za-z_\\-]{20,}", "<key>");
                } finally { if (h != null) h.disconnect(); }
                final String js = "window.__gemCb&&__gemCb(" + org.json.JSONObject.quote(id) + "," + code + "," + org.json.JSONObject.quote(body) + "," + org.json.JSONObject.quote(err) + ")";
                runOnUiThread(() -> { if (web != null) web.evaluateJavascript(js, null); });
            }).start();
        }
        /** build 14: her face / hand models in Android's ONNX Runtime (Onnx.java), for faces-worker.js in the page */
        @JavascriptInterface public String onnxLoad(String name) { return Onnx.load(MainActivity.this, String.valueOf(name)); }
        /** build 76: a line straight from her worker to the models (Onnx.line): the page itself never waits for a look */
        @JavascriptInterface public void modelsLine() { runOnUiThread(() -> { try { Onnx.line(web, ORIGIN); } catch (Throwable t) { Diag.add("models line: " + t); } }); }
        @JavascriptInterface public String onnxRun(String name, String feeds) { return Onnx.run(String.valueOf(name), String.valueOf(feeds)); }
        /** «صوريني» (photo.js): a JPEG (base64) into the tablet's Gallery, Pictures/Farida. Stays on the tablet. */
        @JavascriptInterface public String savePhoto(String b64) {
            try { return Photos.save(MainActivity.this, android.util.Base64.decode(b64, android.util.Base64.DEFAULT)); }
            catch (Throwable t) { Log.w("Farida", "photo: " + t); return "err " + t.getClass().getSimpleName(); }
        }
        /** build 86, her album (album.js): the photos she took; one into her trash (30 days there), and back */
        @JavascriptInterface public String photosList() { try { return Photos.list(MainActivity.this); } catch (Throwable t) { Diag.add("photos: " + t); return "err"; } }
        @JavascriptInterface public String photosGone() { try { return Photos.gone(MainActivity.this); } catch (Throwable t) { Diag.add("photos gone: " + t); return "[]"; } }
        @JavascriptInterface public String photoTrash(String id) { try { return Photos.trash(MainActivity.this, id); } catch (Throwable t) { Diag.add("photo trash: " + t); return "err " + t.getClass().getSimpleName(); } }
        @JavascriptInterface public String photoBack(String name) { try { return Photos.untrash(MainActivity.this, name); } catch (Throwable t) { Diag.add("photo back: " + t); return "err " + t.getClass().getSimpleName(); } }
        /** build 24 p3: her voice with no internet (Speak.java): the tablet's own speech engine */
        /** 24.28: Whisper on the tablet (Hear.java): a piece of speech in, the words out, idle on / off, the model */
        @JavascriptInterface public boolean hearPut(String b64, String who, double at) { return Hear.put(String.valueOf(b64), String.valueOf(who), (long) at); }
        @JavascriptInterface public String hearTake() { return Hear.take(); }
        @JavascriptInterface public void hearIdle(boolean on) { Hear.idle(on); }
        @JavascriptInterface public void hearFetch() { Hear.fetch(); }
        @JavascriptInterface public String hearState() { return Hear.state(); }
        @JavascriptInterface public String ttsState() { Speak.init(MainActivity.this); return Speak.state(); }
        @JavascriptInterface public boolean tts(String text) { Speak.init(MainActivity.this); return Speak.say(String.valueOf(text)); }
        @JavascriptInterface public void ttsStop() { Speak.stop(); }
        @JavascriptInterface public String loud(int step) { return MainActivity.this.loud(step); }
        @JavascriptInterface public void audioMode(boolean on) { runOnUiThread(() -> MainActivity.this.audioMode(on)); }
        @JavascriptInterface public String wifiAwake(boolean on) { return Keep.wifiAwake(MainActivity.this, on); }
        /** she is answering in writing (silent, or no minutes left): a talk too, though no sound is open */
        @JavascriptInterface public void stillTalking() { talkEnd = System.currentTimeMillis(); }
        @JavascriptInterface public void log(String line) { Log.i("Farida", "page: " + String.valueOf(line).replaceAll("AIza[0-9A-Za-z_\\-]{20,}", "<key>")); }
        @JavascriptInterface public boolean hasMic() {
            return Build.VERSION.SDK_INT < 23 || checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
        }
        @JavascriptInterface public void cams() { openCams(false, false); }   // the cameras live, natively (libVLC), over the clock
        @JavascriptInterface public void camsOn() { openCams(true, false); }   // build 78: his phone's button put them on: they stay until it puts them off
        /** build 105 (camkey.js; he said «طالما شغلت الكاميرات … تفضل شغاله لغايه لما اطلع من الشاشات بتاعت الكاميرات»): his face opened them: no idle close at all */
        @JavascriptInterface public void camsStay() { openCams(false, true); }
        /** build 105: the cameras' screen now, for the page (the stars board puts back only what is really up, as what it was): "" not up, "stay" his face opened it, "on" his phone's button,
         *  "ev" an event's own view, "his" asked for another way */
        @JavascriptInterface public String camsUp() {
            try { CamsActivity c = CamsActivity.live; return c == null || c.isFinishing() ? "" : c.stay ? "stay" : c.on ? "on" : c.his || c.events.isEmpty() ? "his" : "ev"; } catch (Exception e) { return ""; }
        }
        private void openCams(boolean on, boolean stay) {
            if (screenOff || Meet.on()) return;   // 22.5: asleep: nothing turns the screen on; build 85: nor covers a meeting
            runOnUiThread(() -> {
                CamsActivity c = CamsActivity.live;
                if (c != null && !c.isFinishing()) { c.on |= on; c.stay |= stay; c.mine(); return; }   // an event has them up already: his now
                startActivity(new Intent(MainActivity.this, CamsActivity.class).putExtra("on", on).putExtra("stay", stay));
            });
        }
        /** build 73 (Dec 23 «الكاميرات بتظهر كلها سوا»): an event is on: every camera live at once, like on the TV, muted; it closes
         *  with the event (CamsActivity). id = the event's window as the NAS named it. → "ok" (they are opening), "cams" (they
         *  are up already) or why not: "bad", "asleep" (he turned the screen off), "busy", "not home". No network here. */
        @JavascriptInterface public String camsEvent(String id) {
            if (id == null || !ClipActivity.ID.matcher(id).matches()) return "bad";
            if (screenOff) return "asleep";
            if (Meet.on()) return "busy";
            CamsActivity up = CamsActivity.live;
            if (up != null && !up.isFinishing()) return "cams";
            if (CamsActivity.busy() || ClipActivity.busy() || !inFront) return "busy";
            if (!ClipActivity.home(MainActivity.this, Nas.prefs(MainActivity.this).getString("nas", ""))) return "not home";
            CamsActivity.startAt = android.os.SystemClock.elapsedRealtime();
            runOnUiThread(() -> {
                try { startActivity(new Intent(MainActivity.this, CamsActivity.class).putExtra("event", id)); }
                catch (Throwable t) { CamsActivity.startAt = 0; Log.w("Farida", "event cameras: " + t.getClass().getSimpleName()); }
            });
            return "ok";
        }
        /** how the cameras' last view ended ("" until one did): {"ids", "his", "ok", "n", "of", "why", "s", "at"} */
        @JavascriptInterface public String camsResult() { return CamsActivity.lastResult; }
        @JavascriptInterface public void silent(boolean on) {   // «shh» (shush.js): no sound at all, the cameras' and the clips' too
            final boolean anew = on && !MainActivity.silent; MainActivity.silent = on;
            runOnUiThread(() -> {
                CamsActivity c = CamsActivity.live; if (c != null) { if (anew) c.tapped = false; c.sound(); }
                ClipActivity v = ClipActivity.live; if (v != null) v.sound();
            });
        }
        @JavascriptInterface public void camsClose() {   // by voice: the cameras (or a clip) go away, back to her
            runOnUiThread(() -> {
                CamsActivity c = CamsActivity.live; if (c != null) c.finish();
                ClipActivity v = ClipActivity.live; if (v != null) v.finish();
            });
        }
        /** build 22: who the house's cameras saw, as VIDEO while she is at home (seen.js; he asked Dec 20: «ولو جوه البيت
         *  تعرضلي الفيديو»): {"items": [{"id", "label", "time", "from", "till"}, ≤ 3], "sound": false} → ClipActivity
         *  (libVLC), each clip from the home-LAN NAS only. → "ok" (the player is starting) or a short reason: "bad",
         *  "busy" (a clip or the cameras are up, or her page isn't in front), "not home". Never any network here. */
        @JavascriptInterface public String clip(String json) {
            if (ClipActivity.parse(json) == null) return "bad";
            if (screenOff) return "asleep";   // 22.5: his power press: nothing turns the screen on
            if (Meet.on() || ClipActivity.busy() || CamsActivity.busy() || !inFront) return "busy";
            if (!ClipActivity.home(MainActivity.this, Nas.prefs(MainActivity.this).getString("nas", ""))) return "not home";
            ClipActivity.starting();
            runOnUiThread(() -> {
                try { startActivity(new Intent(MainActivity.this, ClipActivity.class).putExtra("json", json)); }
                catch (Throwable t) { ClipActivity.startAt = 0; Log.w("Farida", "clip start: " + t.getClass().getSimpleName()); }
            });
            return "ok";
        }
        /** Dec 23: the tablet's other apps (Apps.java, apps.js): what is on it and what is on its way, a look at the NAS's list (v = its
         *  version in her settings), one opened ("ok", "not yet", "asleep", "bad"), what is in front of her now, and her face again */
        @JavascriptInterface public String apps() { return Apps.state(MainActivity.this); }
        @JavascriptInterface public void appsLook(String v) { Apps.look(MainActivity.this, v); }
        @JavascriptInterface public String appOpen(String id, String find) { return Apps.open(MainActivity.this, String.valueOf(id), find); }
        /** build 121: "car" on his car's box, as the house said; else "" */
        /** in his car: "show" = her face over whatever is there, "hide" = behind it again, "called" = her name was heard (in front only when just the box's own
         *  home is there: over the map she is a voice), "" = only ask. → is her face in front now */
        @JavascriptInterface public boolean carFace(String how) {
            final MainActivity a = MainActivity.this; if (!Car.on(a)) return inFront;
            if ("show".equals(how) || ("called".equals(how) && Car.homeInFront(a))) { if (!inFront) runOnUiThread(() -> Keep.open(getApplicationContext(), true)); }
            else if ("hide".equals(how)) runOnUiThread(() -> moveTaskToBack(true));
            return inFront;
        }
        @JavascriptInterface public String role() { return Car.role(MainActivity.this); }
        /** Dec 30, Layan's phone (Kid.java): linked to her row in «أماكني», her code, her place's one yes */
        @JavascriptInterface public String kidOne() { Kid.moveLook(MainActivity.this); return Kid.moveState(MainActivity.this); }
        @JavascriptInterface public void kidMove() { ui.post(() -> Kid.move(MainActivity.this)); }
        @JavascriptInterface public void kidBye() { ui.post(() -> Kid.bye(MainActivity.this)); }
        @JavascriptInterface public boolean kidMayInstall() { return !Kid.build(MainActivity.this) || Kid.mayInstall(MainActivity.this); }
        @JavascriptInterface public void kidLeave() { if (Kid.build(MainActivity.this)) ui.post(() -> Kid.leave(MainActivity.this)); }
        @JavascriptInterface public void kidF(String f) { if (Kid.build(MainActivity.this)) Kid.follow(MainActivity.this, String.valueOf(f)); }
        @JavascriptInterface public String kidWho() { return Kid.who(MainActivity.this); }
        @JavascriptInterface public void kindAgain() { ui.post(() -> { if (!Kid.paired(MainActivity.this)) startActivity(new Intent(MainActivity.this, Pick.class).putExtra("again", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }); }   // (he chose the wrong kind: till it is linked)
        @JavascriptInterface public boolean kidPaired() { return Kid.paired(MainActivity.this); }
        /** the same with the page going on meanwhile (a look for the house over a whole Wi-Fi can take half a minute, and a page that waits for Java hears no finger): the answer comes to FaridaKid.linked */
        @JavascriptInterface public void kidPairGo(final String code) { new Thread(() -> { final String r = kidPair(code); page("window.FaridaKid&&FaridaKid.linked&&FaridaKid.linked(" + org.json.JSONObject.quote(r) + ")"); }, "kid-pair").start(); }
        @JavascriptInterface public String kidPair(String code) { if (!Kid.build(MainActivity.this) && !Kind.carNew(MainActivity.this)) return "no"; String r = Kid.pair(MainActivity.this, String.valueOf(code)); if (r.isEmpty() && Kid.tab(MainActivity.this)) { ui.post(() -> { Owner.apply(MainActivity.this); restartApp(); }); return "tablet"; } if (r.isEmpty()) { if (Car.on(MainActivity.this)) carIn(); else Kid.start(MainActivity.this); } return r; }   // (the tablet: all of her again, as it)
        /** his car's box: is it still to be linked? / the house let it in (by his code, or by the place he opened on his phone): her leaves are asked for from now, one at a time */
        @JavascriptInterface public boolean carNew() { return Kind.carNew(MainActivity.this); }
        @JavascriptInterface public void carIn() { final MainActivity a = MainActivity.this; if (!Car.on(a)) return; Nas.prefs(a).edit().putBoolean("carIn", true).commit(); ui.postDelayed(() -> { if (isFinishing() || isDestroyed()) return; if (!hasAll()) askAll(); else CarLeave.ask(a); }, 1500); }
        @JavascriptInterface public String kidPlace() { return Kid.build(MainActivity.this) ? Kid.place(MainActivity.this) : ""; }
        @JavascriptInterface public void kidAgree() { if (Kid.build(MainActivity.this)) ui.post(() -> Kid.agree(MainActivity.this)); }
        @JavascriptInterface public void carSet(String j) { CarDebug.fromHouse(MainActivity.this, String.valueOf(j)); }   // Jan 1, 2027: what he chose on his phone for the box
        @JavascriptInterface public boolean setRole(String r) {
            final MainActivity a = MainActivity.this; if (!Car.set(a, String.valueOf(r))) return false;
            runOnUiThread(() -> { try {
                if (Car.on(a)) { Owner.notHome(a); Wifi.stop(); mute(a, false); }
                else { Owner.apply(a); fullBright(); wallpaperOnce(getApplicationContext()); Wifi.start(a); }
            } catch (Throwable t) { Diag.add("role: " + t); } });
            return true;
        }
        @JavascriptInterface public String away() { return Away.id; }
        @JavascriptInterface public void comeBack(String why) { Away.home(MainActivity.this, String.valueOf(why)); }
        /** build 85: meeting mode (Meet.java): «ok» / «on» / «no mic» / «no room» / «busy» / «err: …»; «ok» / «off»; where it is now, the same words
         *  window.onMeet gets; and the meetings he deleted on his phone (their sound goes from the tablet too) */
        @JavascriptInterface public String meetStart(String by) { return Meet.start(MainActivity.this, String.valueOf(by)); }
        @JavascriptInterface public String meetStop(String why) { return Meet.stop(String.valueOf(why)); }
        @JavascriptInterface public String meetState() { return Meet.state(); }
        @JavascriptInterface public void meetDel(String ids) { Meet.delete(ids); }
        @JavascriptInterface public void meetAgain(String ids) { Meet.again(ids); }
        /** how the last clip player ended ("" until one did): {"ids", "ok", "why", "played", "at"}; the page reads it when
         *  she resumes and shows the still instead when ok is false */
        @JavascriptInterface public String clipResult() { return ClipActivity.lastResult; }
        @JavascriptInterface public void update(int v) { Updater.offer(MainActivity.this, v); }
        @JavascriptInterface public String upd() { return Updater.far(); }   // Dec 31: upd.js
        @JavascriptInterface public String updateNow(int v) { return Updater.now(MainActivity.this, v); }   // Dec 22: his tap on her build number
        @JavascriptInterface public String updateTap() { return Updater.tapped(MainActivity.this); }   // Jan 2, 2027: a finger on it, here: mobile data too
        /** 22.5: the screen is on (his power press turned it off = she sleeps) */
        /** build 133, his car only: Android silences her microphone behind the map: in front for a moment (onResume asks for the service again and she goes behind). Once in 10 minutes at most */
        @JavascriptInterface public boolean micFront() {
            long t = android.os.SystemClock.elapsedRealtime(); if (!Car.on(MainActivity.this) || inFront || (micFrontAt > 0 && t - micFrontAt < 600_000)) return false;
            micFrontAt = t; runOnUiThread(() -> { Keep.behind = android.os.SystemClock.elapsedRealtime(); Keep.open(MainActivity.this, true); }); return true;
        }
        @JavascriptInterface public String micNow() { return MainActivity.micNow(MainActivity.this); }
        /** his car (Jan 1, 2027: 47 min of «the mic doesn't answer»): the microphone recorded by the app itself (MicFeed), for the page whose own request nobody answers: window.__micPcm(base64) ten times a
         *  second (it gives 1 while it is wanted), window.__micWord("ok <ms>" | "err <where> …" | "stuck <where>") */
        @JavascriptInterface public boolean micFeed(boolean on) {
            if (!Car.on(MainActivity.this)) return false; if (!on) { MicFeed.stop(); return true; }
            return MicFeed.go(getApplicationContext(), new MicFeed.Out() {
                @Override public void pcm(String b, MicFeed.Took took) { runOnUiThread(() -> { if (web == null || isDestroyed()) { took.is(false); return; } web.evaluateJavascript("window.__micPcm?window.__micPcm('" + b + "'):0", (r) -> took.is("1".equals(r))); }); }
                @Override public void word(String w) { runOnUiThread(() -> { if (web != null && !isDestroyed()) web.evaluateJavascript("window.__micWord&&window.__micWord('" + w.replaceAll("[^A-Za-z0-9 .-]", "") + "')", null); }); }
            });
        }
        @JavascriptInterface public boolean screenOn() { return !screenOff; }
        @JavascriptInterface public boolean owner() { return Owner.is(MainActivity.this); }
        /** his car: why the house is silent, in codes («Running · same · dial-late»); "" = it answers, or nothing was tried yet */
        /** his car: is her window on the screen at all? (a page that loads while she is behind the map) */
        @JavascriptInterface public boolean carSeen() { return !Car.on(MainActivity.this) || up; }
        @JavascriptInterface public String houseWhy() { return Ts.silent; }
        /** his car: a line to Google didn't open: where the way stops (its name, the address, the handshake), one line in the box's numbers */
        @JavascriptInterface public void googleWhy() { CarStats.google(MainActivity.this); }
        @JavascriptInterface public String tsState() { return Ts.last; }   // the newest /state of her Tailscale (no call)
        @JavascriptInterface public int version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { return 0; }
        }
        /** (build ≤ 7 dimmed the screen at night / asleep.) Dec 20 he said: the screen at full brightness ALWAYS, also
         *  while she sleeps; her night and sleep are drawn in the page. Whatever the page asks, the window stays at 1.0. */
        @JavascriptInterface public void brightness(float v) { runOnUiThread(MainActivity.this::fullBright); }
        /** the page is up (index.html's last script): the 60 s watchdog stands down */
        @JavascriptInterface public void ready(String info) {
            if (!pageReady) Log.i("Farida", "page ready: " + Diag.mask(String.valueOf(info)));
            pageReady = true;
            if (String.valueOf(info).contains("\"miss\":\"\"")) UiPack.ok(MainActivity.this);
            else if (UiPack.on()) runOnUiThread(() -> { UiPack.strike(MainActivity.this, "a part of her is missing"); uiOpen(); });   // (once more, then the APK's own)
        }
        /** Dec 30: the number of the page on her screen (the report's, never on the screen: he wants «الإصدار N» alone) */
        @JavascriptInterface public int uiVer() { return UiPack.now(MainActivity.this); }
        /** his tap on her number, with no newer app: a newer page now. "look" = asking, then uiLooked() says "new" (it opens at once) | "same" */
        @JavascriptInterface public String uiNow() {
            uiSaid = "look";
            new Thread(() -> { UiPack.look(getApplicationContext()); final boolean w = UiPack.waits(MainActivity.this) && !Meet.on(); uiSaid = w ? "new" : "same"; if (w) ui.postDelayed(MainActivity.this::uiOpen, 2500); }, "ui-now").start();
            return "look";
        }
        @JavascriptInterface public String uiLooked() { return uiSaid; }
        /** the page's own errors (window.onerror, unhandled promise refusals, a subsystem that failed to start) */
        @JavascriptInterface public void pageError(String line) { Diag.add("page: " + line); }
        /** her report now (the page found something worth saying, or a test) */
        @JavascriptInterface public void diagNow() { runOnUiThread(() -> { if (System.currentTimeMillis() - diagAt > 10_000) diag.run(); }); }
        @JavascriptInterface public float lux() { return lux; }
        @JavascriptInterface public String net() { return netType; }        // (cached, like everything a bridge call returns)
        @JavascriptInterface public String webview() { return wvName; }
        /** build 8: battery {level, charging, plugged, temp}, net {type wifi|cell|eth|none, via lan|ts|none}, mob (bytes
         *  over mobile data today), lux: the cached JSON (made every 30 s off the UI thread; nothing computed here) */
        @JavascriptInterface public String diag() { return feed; }
        /** build 23, his hidden kill switch (a long press on her build number, app.js): her app closes until he taps her
         *  icon, the tablet restarts or an update installs (Quit.java). Her own timers stop first so nothing restarts a
         *  part of her while she goes. */
        @JavascriptInterface public void quit() {
            runOnUiThread(() -> {
                ui.removeCallbacks(upd); ui.removeCallbacks(uiTick); ui.removeCallbacks(tsPoll); ui.removeCallbacks(diag); ui.removeCallbacks(diagCheck);
                ui.removeCallbacks(watchdog); ui.removeCallbacks(feedTick); ui.removeCallbacks(luxPush);
                Quit.now(MainActivity.this, upSince, lux);
            });
        }
    }
}
