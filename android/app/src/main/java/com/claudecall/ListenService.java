package com.claudecall;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ConcurrentLinkedDeque;

public class ListenService extends Service {
    public static final String CH_SERVICE = "service2";   // new id: an old channel keeps its old lock-screen setting
    public static final String CH_CALL = "calls_v1";
    public static final String CH_QUIET = "calls_quiet_v1"; static final String CH_NEWS = "news";   // the call screen opens by itself: no pop-up bar
    public static final String CH_WAIT = "calls_waiting_v1";  // you're on another call: a silent pop-up, we beep ourselves
    private static android.media.Ringtone tone;
    /** When the last ring started: a call screen that closes later must not stop a newer ring. */
    static volatile long lastRingAt;
    // the same Vibrator that started buzzing must stop it: one from another Context is ignored by Android
    private static android.os.Vibrator buzzer;
    private static final android.os.Handler main = new android.os.Handler(android.os.Looper.getMainLooper());
    public static final int NOTIF_SERVICE = 1;
    public static final int NOTIF_CALL = 2;
    /** Questions waiting to be answered, oldest first. */
    public static final ConcurrentLinkedDeque<Question> queue = new ConcurrentLinkedDeque<>();
    public static volatile boolean callActive = false;
    /** Jan 2: how long the calls lasted, for the device numbers («call» seconds a line) */
    static volatile long callOnAt, callMs;
    public static synchronized void setCall(boolean on) {
        long n = android.os.SystemClock.elapsedRealtime();
        if (on && !callActive) callOnAt = n; else if (!on && callActive && callOnAt > 0) { callMs += n - callOnAt; callOnAt = 0; }
        callActive = on;
    }
    static synchronized long callMsNow() { return callMs + (callActive && callOnAt > 0 ? android.os.SystemClock.elapsedRealtime() - callOnAt : 0); }
    /** You called the house from the app: that page shows new calls as «waiting» instead of a screen over it. */
    public static volatile WebActivity dialPage = null;
    public static volatile String status = "متوقف";

    private volatile boolean running;
    private Thread worker;
    private volatile HttpURLConnection current;

    private static volatile Notification notif;
    static volatile boolean placeFg; private static volatile ListenService self;
    /** Dec 28 night (the tablet thread: «بابا داخل على …» ~5 km before needs a fix every 2 minutes while he drives; a specialUse
     *  service gets the place only a few times an hour in the background): the running service ALSO becomes a location one,
     *  only when Android allows it (his place switch, the permission «Allow all the time»: without it Android 14 throws).
     *  Any refusal leaves it exactly as it was (specialUse), so the calls never depend on it. Called again when he allows it. */
    static void withPlace(Service s) {
        boolean on = false;
        if (Build.VERSION.SDK_INT >= 34 && s != null && notif != null && Prefs.enabled(s) && Prefs.placeShare(s) && PlaceWatch.ok(s)) {
            try { s.startForeground(NOTIF_SERVICE, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE | ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION); on = true; if (PlaceWatch.lastErr.startsWith("no location service")) PlaceWatch.lastErr = ""; }
            catch (Throwable e) { PlaceWatch.lastErr = "no location service: " + e.getClass().getSimpleName() + (s instanceof Service && ListenService.dialPage == null ? " (in the background)" : ""); }
        }
        placeFg = on;
    }
    /** from anywhere (the JS bridge's thread too): always done on the main thread, once the service is still the live one */
    static void placeChanged() { new android.os.Handler(android.os.Looper.getMainLooper()).post(ListenService::placeChangedMain); }
    private static void placeChangedMain() { ListenService me = self; if (me != null && notif != null) { boolean was = placeFg; if (Prefs.placeShare(me) && PlaceWatch.ok(me)) { withPlace(me); if (placeFg != was) PlaceWatch.start(me); } else if (placeFg) {
        try { me.startForeground(NOTIF_SERVICE, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); placeFg = false; } catch (Throwable ignored) { } } } }

    public static void start(Context c) {
        Intent i = new Intent(c, ListenService.class);
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
    }
    public static void stop(Context c) { c.stopService(new Intent(c, ListenService.class)); }

    public static void createChannels(Context c) {
        Prefs.en(c);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel s = new NotificationChannel(CH_SERVICE, Prefs.t("فريدة شغالة", "Farida is on"), NotificationManager.IMPORTANCE_MIN);
        s.setLockscreenVisibility(Notification.VISIBILITY_SECRET);   // never on the lock screen
        s.setShowBadge(false);
        nm.createNotificationChannel(s);
        try { nm.deleteNotificationChannel("service"); } catch (Exception ignored) { }
        NotificationChannel call = new NotificationChannel(CH_CALL, Prefs.t("مكالمات Claude", "Claude calls"), NotificationManager.IMPORTANCE_HIGH);
        call.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        call.enableVibration(true);
        call.setVibrationPattern(new long[]{0, 1000, 800, 1000, 800, 1000});
        call.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        call.setBypassDnd(true);
        nm.createNotificationChannel(call);
        NotificationChannel quiet = new NotificationChannel(CH_QUIET, Prefs.t("مكالمة شغالة", "Call in progress"), NotificationManager.IMPORTANCE_LOW);
        quiet.setSound(null, null);
        quiet.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(quiet);
        NotificationChannel wait = new NotificationChannel(CH_WAIT, Prefs.t("مكالمة منتظرة", "Call waiting"), NotificationManager.IMPORTANCE_HIGH);
        wait.setSound(null, null);
        wait.enableVibration(false);
        wait.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(wait);
    }

    /** You're already on a call (the phone's own, WhatsApp, ...): a new one must not ring over it. */
    static boolean phoneBusy(Context c) {
        try {
            int m = c.getSystemService(android.media.AudioManager.class).getMode();
            if (m == android.media.AudioManager.MODE_IN_CALL || (Build.VERSION.SDK_INT >= 30 && m == android.media.AudioManager.MODE_CALL_SCREENING)) return true;
            // "communication" mode is also what our own calls set: it only means busy if someone else is using the mic (Teams, WhatsApp…)
            if (m != android.media.AudioManager.MODE_IN_COMMUNICATION || callActive) return false;
            return !c.getSystemService(android.media.AudioManager.class).getActiveRecordingConfigurations().isEmpty();
        } catch (Exception e) { return false; }
    }

    /** Call waiting: two soft beeps in the call you're on and a short buzz, like the phone does. */
    static void waitingBeep(Context c) {
        try {
            android.media.ToneGenerator t = new android.media.ToneGenerator(android.media.AudioManager.STREAM_VOICE_CALL, 70);
            t.startTone(android.media.ToneGenerator.TONE_SUP_CALL_WAITING, 1200);
            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> { try { t.release(); } catch (Exception ignored) { } }, 1600);
        } catch (Exception ignored) { }
        try {
            android.os.Vibrator v = c.getApplicationContext().getSystemService(android.os.Vibrator.class);
            if (v != null) v.vibrate(android.os.VibrationEffect.createWaveform(new long[]{0, 150, 120, 150}, -1));
        } catch (Exception ignored) { }
    }

    /** «بعدين» on a waiting call: ring it again as soon as you are free (no call on), for as long as it is fresh. */
    private static final android.os.Handler waitH = new android.os.Handler(android.os.Looper.getMainLooper());
    static void retryWhenFree(Context c) {
        Context app = c.getApplicationContext();
        waitH.removeCallbacksAndMessages(null);
        waitH.postDelayed(new Runnable() { @Override public void run() {
            long now = System.currentTimeMillis();
            queue.removeIf(x -> now - x.receivedAt > 10 * 60 * 1000L);
            if (queue.isEmpty()) return;
            if (callActive || phoneBusy(app)) { waitH.postDelayed(this, 4000); return; }
            ring(app);
        } }, 4000);
    }

    /** «رنّ تاني بعد 5 دقايق»: take the call out of the queue and bring it back (fresh, first in line) later. */
    private static final android.os.Handler snoozeH = new android.os.Handler(android.os.Looper.getMainLooper());
    static void snooze(Context c, String id, long ms) {
        Context app = c.getApplicationContext();
        Question q = null;
        for (Question x : queue) if (x.id.equals(id)) { q = x; break; }
        if (q == null) return;
        queue.remove(q);
        final Question s = q;
        snoozeH.postDelayed(() -> {
            s.receivedAt = System.currentTimeMillis();   // a snoozed call doesn't expire while it waits
            queue.addFirst(s);
            if (callActive || phoneBusy(app)) retryWhenFree(app); else ring(app);
        }, ms);
        if (!queue.isEmpty()) retryWhenFree(app);   // anything else waiting still rings now
    }

    /** "Display over other apps" lets us open the full call screen ourselves, like the real dialer. */
    static boolean canPopUp(Context c) { return android.provider.Settings.canDrawOverlays(c); }

    private static void startTone(Context c) {
        stopTone();
        try {
            tone = RingtoneManager.getRingtone(c, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE));
            tone.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            if (Build.VERSION.SDK_INT >= 28) tone.setLooping(true);
            tone.play();
        } catch (Exception ignored) { }
        try {
            if (buzzer != null) buzzer.cancel();
            buzzer = c.getApplicationContext().getSystemService(android.os.Vibrator.class);
            // 60 s of ring pattern, never endless: if anything goes wrong it still stops by itself
            long[] p = new long[67]; p[0] = 0;
            for (int i = 1; i < p.length; i++) p[i] = (i % 2 == 1) ? 1000 : 800;
            if (buzzer != null) buzzer.vibrate(android.os.VibrationEffect.createWaveform(p, -1));
        } catch (Exception ignored) { }
        Context app = c.getApplicationContext();
        main.removeCallbacksAndMessages(null);
        main.postDelayed(() -> cancelRing(app), 60000);
    }
    private static Notification lastRing;
    static boolean isRinging() { return tone != null || buzzer != null; }
    /** Volume or power key while it rings: quiet, like the phone's own calls. The call stays on the screen. */
    static void silence(Context c) {
        stopFlip(c);
        if (!isRinging() && lastRing == null) return;
        stopTone();
        try { if (buzzer != null) buzzer.cancel(); buzzer = null; } catch (Exception ignored) { }
        try { android.os.Vibrator v = c.getApplicationContext().getSystemService(android.os.Vibrator.class); if (v != null) v.cancel(); } catch (Exception ignored) { }
        Notification n = lastRing; lastRing = null;
        if (n != null && !CallActivity.shown) try {   // the notification's own (insistent) sound: post it again on the quiet channel
            Notification q = Notification.Builder.recoverBuilder(c, n).setChannelId(CH_QUIET).build();
            q.flags &= ~Notification.FLAG_INSISTENT;
            c.getSystemService(NotificationManager.class).notify(NOTIF_CALL, q);
        } catch (Exception ignored) { }
    }
    // Turn the phone face down while it rings: silence, like Samsung's «اقلب للكتم».
    private static android.hardware.SensorEventListener flip;
    private static void startFlip(Context c) {
        stopFlip(c);
        Context app = c.getApplicationContext();
        android.hardware.SensorManager sm = app.getSystemService(android.hardware.SensorManager.class);
        if (sm == null) return;
        android.hardware.Sensor g = sm.getDefaultSensor(android.hardware.Sensor.TYPE_GRAVITY);
        if (g == null) g = sm.getDefaultSensor(android.hardware.Sensor.TYPE_ACCELEROMETER);
        if (g == null) return;
        flip = new android.hardware.SensorEventListener() {
            boolean wasUp; long downSince;
            @Override public void onSensorChanged(android.hardware.SensorEvent e) {
                float z = e.values[2];
                if (z > 3) { wasUp = true; downSince = 0; return; }   // it must be turned over, not already lying face down
                if (wasUp && z < -8) {
                    if (downSince == 0) downSince = System.currentTimeMillis();
                    else if (System.currentTimeMillis() - downSince > 400) { silence(app); }
                } else downSince = 0;
            }
            @Override public void onAccuracyChanged(android.hardware.Sensor s, int a) { }
        };
        sm.registerListener(flip, g, android.hardware.SensorManager.SENSOR_DELAY_UI);
    }
    private static void stopFlip(Context c) {
        if (flip == null) return;
        try { c.getApplicationContext().getSystemService(android.hardware.SensorManager.class).unregisterListener(flip); } catch (Exception ignored) { }
        flip = null;
    }

    private final android.content.BroadcastReceiver screenOff = new android.content.BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) { silence(c); }
    };
    private static void stopTone() {
        try { if (tone != null) tone.stop(); } catch (Exception ignored) { }
        tone = null;
    }

    @Override public void onCreate() {
        self = this;
        super.onCreate();
        createChannels(this);
        try { registerReceiver(screenOff, new android.content.IntentFilter(Intent.ACTION_SCREEN_OFF)); } catch (Exception ignored) { }
        Notification n = new Notification.Builder(this, CH_SERVICE)
                .setSmallIcon(android.R.drawable.sym_action_call)
                .setContentTitle(Prefs.t("فريدة شغالة", "Farida is on"))
                .setContentText(Prefs.t("مستني مكالمات", "Waiting for calls"))   // no channel name: it is a secret
                .setVisibility(Notification.VISIBILITY_SECRET)
                .setShowWhen(false)
                .setOngoing(true)
                .setContentIntent(PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE))
                .build();
        notif = n;
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(NOTIF_SERVICE, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(NOTIF_SERVICE, n);
        } catch (Exception e) {
            status = Prefs.t("Android منع الخدمة: ", "Android stopped the service: ") + e.getClass().getSimpleName();
            stopSelf();
            return;
        }
        withPlace(this);
        PlaceWatch.start(this);   // Dec 28: his place to the house by itself (after startForeground: it never stops the service)
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (worker == null || !worker.isAlive()) {
            running = true;
            worker = new Thread(this::loop, "ntfy-listener");
            worker.start();
            new Thread(this::lanLoop, "lan-listener").start();
        }
        Ts.startIfAway(this);   // Tailscale inside the app: lives as long as this listener (Dec 15)
        watchNet();
        return START_STICKY;
    }

    @Override public void onDestroy() {
        if (self == this) self = null; placeFg = false;
        PlaceWatch.stop(this);
        try { unregisterReceiver(screenOff); } catch (Exception ignored) { }
        try { if (netCb != null) getSystemService(android.net.ConnectivityManager.class).unregisterNetworkCallback(netCb); } catch (Exception ignored) { }
        netCb = null;
        running = false;
        status = Prefs.t("متوقف", "Stopped");
        try { if (current != null) current.disconnect(); } catch (Exception ignored) { }
        if (worker != null) worker.interrupt();
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    private void loop() {
        int backoff = 2;
        while (running) {
            // home (Dec 30, his rules 1-2): no ntfy while the house answers on the Wi-Fi (lanLoop rings its calls); only when it
            // has said nothing there for 2 minutes is ntfy opened, so a call can still ring
            if (Lan.atHome(this) && System.currentTimeMillis() - lanSeenAt < 30_000) {   // (the NAS sends to ntfy after 12-30 s the phone didn't take it)
                status = Prefs.t("على واي فاي البيت · بكلّم الـ NAS جوّه ✅", "On the home Wi-Fi · talking to the NAS inside ✅");
                try { Thread.sleep(5000); } catch (InterruptedException ie) { break; }
                continue;
            }
            try {
                String url = Prefs.server(this) + "/" + Prefs.channel(this) + "-q," + Prefs.channel(this) + "-hb/json?since=" + Prefs.since(this);   // (Dec 30: the heartbeat too, for the meeting's dnd while away)
                status = Prefs.t("بيتصل بالسيرفر…", "Connecting to the server…");
                HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
                current = h;
                h.setConnectTimeout(20000);
                h.setReadTimeout(90000); // ntfy sends keepalive every ~45s
                if (h.getResponseCode() != 200) throw new Exception("HTTP " + h.getResponseCode());
                status = Prefs.t("متصل ومستني أسئلة ✅", "Connected, waiting for questions ✅");
                backoff = 2;
                try (BufferedReader r = new BufferedReader(new InputStreamReader(h.getInputStream(), StandardCharsets.UTF_8))) {
                    String line;
                    while (running && (line = r.readLine()) != null) {
                        if (line.trim().isEmpty()) continue;
                        Updater.checkAsync(this, false); // throttled
                        WebSync.syncThrottled(this);
                        JSONObject ev = new JSONObject(line);
                        if (!"message".equals(ev.optString("event"))) continue;
                        if (ev.optString("topic").endsWith("-hb")) {   // the house's heartbeat: only its meeting flag is used here
                            try { JSONObject hb = new JSONObject(ev.optString("message", "{}")); if (hb.has("dnd")) dndUntil = hb.optLong("dnd", 0); } catch (Exception ignored) { }
                            continue;
                        }
                        Prefs.setSince(this, ev.optString("id"));
                        long ageSec = System.currentTimeMillis() / 1000 - ev.optLong("time", 0);
                        if (ageSec > Prefs.n("q_max_age_s", 600, 60, 3600)) continue; // too old, the asker has given up
                        Question q0 = Question.fromNtfy(ev);
                        if (!q0.cancel && !firstTime(q0.id)) continue;   // already rung from the Wi-Fi
                        onQuestion(q0);
                    }
                }
            } catch (Exception e) {
                if (!running) break;
                if (Lan.homeSure(this)) continue;   // closed on purpose: the house answers inside
                status = Prefs.t("مفيش اتصال، هحاول تاني… (", "No connection, trying again… (") + e.getMessage() + ")";
                try { Thread.sleep(backoff * 1000L); } catch (InterruptedException ie) { break; }
                backoff = Math.min(backoff * 2, 60);
            }
        }
    }

    // The house without internet: while ntfy can't be reached, the NAS's calls are read from its own server on the
    // home Wi-Fi every 5 s (it keeps what it sent, /cc/out/q), so the house still rings.
    private final java.util.Set<String> lanSeen = new java.util.HashSet<>();
    private int lanMiss; private volatile long lanSince;
    /** Inside the house nothing goes out (he asked, Dec 12): every 5 s the NAS is asked on the Wi-Fi for its calls
     *  (/cc/out/q). While it answers, the NAS keeps the calls (and the answers to his taps, and its heartbeat) off ntfy
     *  (ntfy.LOCAL_FIRST on the NAS) and sends them out only when the phone didn't take them (away, app killed). */
    private void lanLoop() {
        double since = System.currentTimeMillis() / 1000.0 - 600;
        while (running) {
            try { Thread.sleep(5000); } catch (InterruptedException e) { return; }
            if (Prefs.lanBase(this).isEmpty() && !Prefs.homeSecret(this).isEmpty()
                    && System.currentTimeMillis() - lastFind > 5 * 60_000) { lastFind = System.currentTimeMillis(); Lan.find(this, 8973); }
            org.json.JSONArray items = Lan.out(this, "q", since - 60);
            if (items == null) { lanUp = false; lanSince = 0; if (++lanMiss == 3 || lanMiss % 12 == 0) Ts.wake(this, "the house's Wi-Fi silent"); continue; }   // (left the house: Tailscale wakes)
            lanUp = true; lanMiss = 0; boolean inHome = Lan.atHome(this);   // (an answer through Tailscale away is not «home»: the calls are still read, Tailscale stays)
            if (inHome) { lanSeenAt = System.currentTimeMillis(); if (lanSince == 0) lanSince = lanSeenAt; else if (lanSeenAt - lanSince > 60_000) Ts.sleepAtHome(this); } else lanSince = 0;   // (home a minute: Tailscale sleeps, his rule 1)
            Updater.checkAsync(this, false); WebSync.syncThrottled(this);   // (both throttled: at home ntfy is closed, so they are woken here)
            if (Lan.atHome(this)) try { HttpURLConnection h = current; if (h != null) h.disconnect(); } catch (Exception ignored) { }   // home: close ntfy (the loop waits)
            status = Prefs.t("على واي فاي البيت · بكلّم الـ NAS جوّه ✅", "On the home Wi-Fi · talking to the NAS inside ✅");
            since = Math.max(since, System.currentTimeMillis() / 1000.0 - 600);
            for (int i = 0; i < items.length(); i++) {
                JSONObject it = items.optJSONObject(i); if (it == null) continue;
                JSONObject m = it.optJSONObject("m"); if (m == null) continue;
                String id = m.optString("id");
                since = Math.max(since, it.optDouble("t", since));
                if (id.isEmpty()) continue;
                try {
                    Question q = Question.fromNtfy(new JSONObject().put("id", id).put("message", m.toString()));
                    if (!q.cancel && !firstTime(q.id)) continue;
                    if (q.cancel && !firstTime("x-" + q.id)) continue;   // the NAS keeps it: don't act on it every 5 s
                    onQuestion(q);
                } catch (Exception ignored) { }
            }
        }
    }

    /** One call can come both ways (on the Wi-Fi and, if the phone was slow, from ntfy): ring it once. */
    private synchronized boolean firstTime(String id) {
        if (lanSeen.size() > 500) lanSeen.clear();
        return lanSeen.add(id);
    }
    static volatile boolean lanUp; static volatile long lanSeenAt;

    /** Dec 21: the app's Tailscale got stuck when the phone left the home Wi-Fi for mobile data. A new network (Wi-Fi ↔
     *  mobile data) starts it afresh, and the home Wi-Fi address is tried again at once. */
    private android.net.ConnectivityManager.NetworkCallback netCb;
    private void watchNet() {
        if (netCb != null) return;
        final Context app = getApplicationContext();
        netCb = new android.net.ConnectivityManager.NetworkCallback() {
            android.net.Network last;
            @Override public void onLinkPropertiesChanged(android.net.Network n, android.net.LinkProperties lp) { Lan.homeAt = 0; }
            @Override public void onLost(android.net.Network n) { Lan.homeAt = 0; lanSince = 0; }
            @Override public void onAvailable(android.net.Network n) {
                Lan.homeAt = 0;
                boolean changed = last != null && !n.equals(last);
                last = n; lanSince = 0;
                if (!changed) return;
                Lan.lanBadUntil = 0;
                new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> Ts.restart(app, "network changed", 30_000), 4000);
            }
        };
        try { getSystemService(android.net.ConnectivityManager.class).registerDefaultNetworkCallback(netCb); } catch (Exception e) { netCb = null; }
    }
    private long lastFind;

    /** Dec 30 (he said «ضيفلي زرار share لما ادوس عليه يفتحلي اللينك بتاع مصدر الخبر علي الموبايل عشان اقراه», on the tablet's
     *  morning news): the link opens by itself when the phone is unlocked and may pop up; else a quiet notification, a tap opens it.
     *  https only; never a ring, a call screen, a missed call or an answer back. */
    static void newsChannel(Context c) {   // a quiet one: the news, and the page's own notices (Native.notify)
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(CH_NEWS, Prefs.t("أخبار فريدة", "Farida's news"), NotificationManager.IMPORTANCE_DEFAULT);
        ch.setSound(null, null); ch.enableVibration(false); nm.createNotificationChannel(ch);   // (again each time: only its name changes, from native.json)
    }
    static void openLink(Context c, Question q) {
        try {
            String u = q.raw.optString("open", "");
            if (!u.startsWith("https://") || u.length() > 2000) return;
            android.net.Uri uri = android.net.Uri.parse(u);
            if (uri.getHost() == null || uri.getHost().isEmpty()) return;
            Intent v = new Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            long at = q.raw.optLong("at", 0);
            boolean fresh = at <= 0 || System.currentTimeMillis() / 1000 - at < Prefs.n("open_link_s", 600, 30, 3600);
            android.app.KeyguardManager km = c.getSystemService(android.app.KeyguardManager.class);
            boolean locked = km != null && km.isKeyguardLocked();
            if (fresh && !locked && canPopUp(c)) { try { c.startActivity(v); return; } catch (Exception ignored) { } }
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            newsChannel(c);
            String t = q.raw.optString("title", "");
            PendingIntent pi = PendingIntent.getActivity(c, q.id.hashCode(), v, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            Notification n = new Notification.Builder(c, CH_NEWS).setSmallIcon(android.R.drawable.ic_menu_view)
                    .setContentTitle(t.isEmpty() ? Prefs.t("خبر من فريدة", "News from Farida") : t)
                    .setContentText(Prefs.t("دوس عشان تقراه", "Tap to read it") + " · " + uri.getHost())
                    .setContentIntent(pi).setAutoCancel(true).build();
            nm.notify(("news" + q.id).hashCode(), n);
        } catch (Exception ignored) { }
    }

    private void onQuestion(Question q) {
        if (q.cancel) { decidedElsewhere(q.id); return; }
        if (q.raw.has("dnd")) dndUntil = q.raw.optLong("dnd", 0);   // (the call after a meeting says dnd 0: it rings even if an old flag stayed)
        if (q.raw.optBoolean("update")) { Updater.checkAsync(this, false, true); return; }   // a new APK was just published
        if (q.raw.has("open")) { openLink(this, q); return; }   // Dec 30: a news link from her morning brief: never a ring
        for (Question x : queue) if (x.id.equals(q.id)) return;
        if (!CallRules.allow(this, q)) {   // blocked: tell the caller right away so it falls back (e.g. the laptop prompt)
            new Thread(() -> { try { Net.sendAnswer(this, q.id, "__blocked__", "", "blocked"); } catch (Exception ignored) { } }).start();
            return;
        }
        queue.add(q);
        WebActivity dial = dialPage;
        if (!callActive && dial != null && !dial.isDestroyed()) { waitingBeep(this); dial.emit("waiting", q.id); return; }
        if (!callActive) { ring(this); return; }
        // already on a Claude call: call waiting. Beep and show it on the call screen, don't ring over the call.
        waitingBeep(this);
        CallActivity cur = CallActivity.current;
        if (cur != null) cur.emit("waiting", q.id);
    }

    /** The question was answered on the computer (or gave up): stop ringing, or close the open call. */
    private void decidedElsewhere(String id) {
        Question head = queue.peek();
        boolean isHead = head != null && head.id.equals(id);
        CallActivity call = CallActivity.current;
        if (isHead && callActive && call != null) { call.emit("cancelled", id); return; }  // the page ends the call itself
        queue.removeIf(x -> x.id.equals(id));
        if (!isHead && call != null) call.emit("waiting", id);
        WebActivity dial = dialPage;
        if (dial != null && !dial.isDestroyed()) dial.emit("waiting", id);   // a waiting call was decided elsewhere: take it off the screen
        if (isHead) { cancelRing(this); if (!queue.isEmpty() && !callActive) ring(this); }
    }

    static long helloWaitMs() { return Prefs.n("hello_wait_ms", 8000, 2000, 20000); }
    private static Runnable pendingRing;
    /** The call screen has Claude's hello ready (or can't make one): ring now. */
    static void helloReady() {
        main.post(() -> { Runnable r = pendingRing; if (r != null) { main.removeCallbacks(r); r.run(); } });
    }
    /** Still waiting for the hello before ringing (the call screen is open but silent). */
    static boolean ringPending() { return pendingRing != null; }

    /** Shows the incoming-call notification (full screen when locked) for the head of the queue. */
    // Dec 30 (he asked: in meeting mode no call or ring from Farida): the house says until when (`dnd`, epoch seconds, in its /cc/out/q
    // answer, moved on while the meeting goes); a call meanwhile waits in the queue (it doesn't expire) and rings after. A call the
    // house cancels meanwhile leaves the queue (decidedElsewhere), so nothing rings twice.
    static volatile long dndUntil;
    static boolean inMeeting() { return dndUntil * 1000L > System.currentTimeMillis(); }
    private static final android.os.Handler dndH = new android.os.Handler(android.os.Looper.getMainLooper());
    public static void ring(Context c) {
        long now = System.currentTimeMillis();
        if (inMeeting()) {
            for (Question x : queue) x.receivedAt = now;   // (held: fresh when the meeting ends)
            final Context app = c.getApplicationContext();
            dndH.removeCallbacksAndMessages(null); dndH.postDelayed(() -> ring(app), 30_000);
            return;
        }
        queue.removeIf(x -> now - x.receivedAt > 10 * 60 * 1000L);
        Question q = queue.peek();
        if (q == null) return;
        lastRingAt = System.currentTimeMillis();
        PowerManager pm = c.getSystemService(PowerManager.class);
        try { pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "claudecall:ring").acquire(10000); } catch (Exception ignored) { }

        boolean busy = phoneBusy(c);   // on another call: call waiting, not a ring
        Intent full = new Intent(c, CallActivity.class).putExtra("busy", busy).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent fullPi = PendingIntent.getActivity(c, 1, full, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Intent ans = new Intent(c, CallActivity.class).putExtra("autoAnswer", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent ansPi = PendingIntent.getActivity(c, 2, ans, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);

        boolean popUp = canPopUp(c);
        Notification n = new Notification.Builder(c, busy ? CH_WAIT : popUp ? CH_QUIET : CH_CALL)
                .setSmallIcon(android.R.drawable.sym_action_call)
                .setContentTitle("📞 " + q.title + Prefs.t(" بيتصل بيك", " is calling you"))
                .setContentText(("report".equals(q.topic) ? Prefs.t("تقرير: ", "Report: ") : "alert".equals(q.topic) ? Prefs.t("عطل: ", "Fault: ") : "info".equals(q.topic) ? Prefs.t("تنبيه: ", "Notice: ") : Prefs.t("قرار: ", "Decision: ")) + (q.text == null ? "" : q.text))
                .setStyle(new Notification.BigTextStyle().bigText(q.text == null ? "" : q.text))
                .setCategory(Notification.CATEGORY_CALL)
                .setFullScreenIntent(fullPi, true)
                .setContentIntent(fullPi)
                .addAction(new Notification.Action.Builder(null, Prefs.t("ردّ", "Answer"), ansPi).build())
                .setOngoing(true)
                .setAutoCancel(false)
                .setTimeoutAfter(60000)
                .build();
        if (busy) {   // on a phone call or a Teams/WhatsApp meeting: don't break in. Leave a missed call; tap it when free.
            missWhileBusy(c, q);
            return;
        }
        n.flags |= Notification.FLAG_INSISTENT;
        lastRing = n;
        startFlip(c);
        if (popUp) {   // open the whole call screen, no bar at the top; ring only once Claude's hello is ready
            // (he said Dec 12: the first words came ~20 s after he answered; make the greeting first, then ring)
            final Notification fn = n; final Context app = c.getApplicationContext();
            pendingRing = () -> {
                pendingRing = null;
                if (lastRing != fn) return;   // answered, cancelled or decided elsewhere meanwhile
                startTone(app);
                if (!CallActivity.shown) try { app.getSystemService(NotificationManager.class).notify(NOTIF_CALL, fn); } catch (Exception ignored) { }   // the screen didn't come up: the bar rings it instead
            };
            try { c.startActivity(full); } catch (Exception ignored) { }
            main.postDelayed(pendingRing, helloWaitMs());   // never wait longer than this for the hello
            return;
        }
        try { c.getSystemService(NotificationManager.class).notify(NOTIF_CALL, n); }
        catch (Exception e) { // no notification permission: open the call screen directly
            try { c.startActivity(full); } catch (Exception ignored) { }
        }
    }

    /** Missed while busy: kept (also on disk) until you tap the notification, which calls it back and goes on. */
    static void missWhileBusy(Context c, Question q) {
        queue.remove(q);
        try {
            android.content.SharedPreferences sp = c.getSharedPreferences("cc", Context.MODE_PRIVATE);
            JSONObject all = new JSONObject(sp.getString("missedBusy", "{}"));
            all.put(q.id, q.toJson());
            sp.edit().putString("missedBusy", all.toString()).apply();
            Intent back = new Intent(c, CallActivity.class).putExtra("autoAnswer", true).putExtra("missedId", q.id)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            PendingIntent pi = PendingIntent.getActivity(c, q.id.hashCode(), back, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            Notification m = new Notification.Builder(c, CH_WAIT)
                    .setSmallIcon(android.R.drawable.sym_call_missed)
                    .setContentTitle(Prefs.t("مكالمة فايتة من ", "Missed call from ") + q.title)
                    .setContentText(Prefs.t("كنت مشغول. دوس لما تفضى وهو يكمّلك", "You were busy. Tap when you're free and it will carry on"))   // Dec 30: a call is a call only, never its words in a notice
                    .setCategory(Notification.CATEGORY_MISSED_CALL)
                    .setContentIntent(pi).setAutoCancel(true).build();
            c.getSystemService(NotificationManager.class).notify(("busy" + q.id).hashCode(), m);
        } catch (Exception ignored) { }
        if (!queue.isEmpty()) ring(c);   // anything else waiting gets the same
    }
    /** Tapped a missed call: put it back first in line, fresh, so the call screen answers it. */
    static boolean restoreMissed(Context c, String id) {
        try {
            android.content.SharedPreferences sp = c.getSharedPreferences("cc", Context.MODE_PRIVATE);
            JSONObject all = new JSONObject(sp.getString("missedBusy", "{}"));
            JSONObject j = all.optJSONObject(id);
            if (j == null) return false;
            all.remove(id);
            sp.edit().putString("missedBusy", all.toString()).apply();
            c.getSystemService(NotificationManager.class).cancel(("busy" + id).hashCode());
            queue.removeIf(x -> x.id.equals(id));
            j.put("callback", true);   // the page tells Claude he's the one calling back
            Question q = Question.fromNtfy(new JSONObject().put("id", id).put("message", j.toString()));
            q.receivedAt = System.currentTimeMillis();
            queue.addFirst(q);
            return true;
        } catch (Exception e) { return false; }
    }
    public static void cancelRing(Context c) {
        lastRing = null;
        stopFlip(c);
        stopTone();
        main.removeCallbacksAndMessages(null);
        pendingRing = null;
        try { if (buzzer != null) buzzer.cancel(); buzzer = null; } catch (Exception ignored) { }
        try { android.os.Vibrator v = c.getApplicationContext().getSystemService(android.os.Vibrator.class); if (v != null) v.cancel(); } catch (Exception ignored) { }
        c.getSystemService(NotificationManager.class).cancel(NOTIF_CALL);
    }
}
