package com.claudecall;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

/** The API the web UI calls as window.Native.* */
public class JsBridge {
    private final WebActivity a;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private TextToSpeech tts;
    private boolean ttsReady;
    private SpeechRecognizer rec;

    JsBridge(WebActivity a) { this.a = a; }

    private Runnable safe(Runnable r) {
        return () -> { try { r.run(); } catch (Throwable e) { a.emit("native-error", String.valueOf(e)); } };
    }
    private void post(Runnable r) { ui.post(safe(r)); }

    // ----- «وريه»: the phone's screen as pictures for the voice in a call (Dec 13) -----
    @JavascriptInterface public String updProg() { return Updater.progJson(); }   // (Dec 31: the page's «فريدة الجديدة بتنزل» screen)
    @JavascriptInterface public void startScreen() { post(() -> ScreenShare.ask(a)); }
    @JavascriptInterface public void stopScreen() { post(() -> ScreenShare.stop(a.getApplicationContext())); }

    // ----- info & settings -----
    // Dec 26 (he said «تستخدمها مع كل ال apps و تبقي معلومات مشتركه فالعقل الرئيسي»): his place goes to the NAS, which answers only the word
    // (البيت / الشغل / المحل / بره); the phone keeps nothing of it but the last fix in memory
    private static volatile android.location.Location fix;
    private boolean placeOk() {
        return a.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED
            || a.checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED;
    }
    @JavascriptInterface public void askPlace() {
        post(() -> a.requestPermissions(new String[] { android.Manifest.permission.ACCESS_FINE_LOCATION, android.Manifest.permission.ACCESS_COARSE_LOCATION }, 11));
    }
    /** a fresh fix in the background (the next lastPlace() sees it) */
    @JavascriptInterface public void placeNow() {
        if (!placeOk()) return;
        post(() -> {
            try {
                android.location.LocationManager lm = a.getSystemService(android.location.LocationManager.class);
                for (String pr : new String[] { "network", "gps" }) {
                    if (!lm.isProviderEnabled(pr)) continue;
                    if (Build.VERSION.SDK_INT >= 30) lm.getCurrentLocation(pr, null, a.getMainExecutor(), l -> { if (l != null && (fix == null || l.getTime() >= fix.getTime())) fix = l; });
                    else lm.requestSingleUpdate(pr, new android.location.LocationListener() {
                        @Override public void onLocationChanged(android.location.Location l) { fix = l; }
                        // (before API 30 these have no default body: a call without them would crash)
                        @Override public void onStatusChanged(String p, int st, Bundle b) { }
                        @Override public void onProviderEnabled(String p) { }
                        @Override public void onProviderDisabled(String p) { } }, Looper.getMainLooper());
                }
            } catch (SecurityException | IllegalArgumentException ignored) { }
        });
    }
    /** {la, lo, acc (m), age (s)} of the freshest fix, or "" (no permission, none yet) */
    @JavascriptInterface public String lastPlace() {
        if (!placeOk()) return "";
        android.location.Location best = fix;
        try {
            android.location.LocationManager lm = a.getSystemService(android.location.LocationManager.class);
            for (String pr : lm.getProviders(true)) { android.location.Location l = lm.getLastKnownLocation(pr); if (l != null && (best == null || l.getTime() > best.getTime())) best = l; }
        } catch (SecurityException | IllegalArgumentException ignored) { }
        if (best == null) return "";
        try {
            return new JSONObject().put("la", best.getLatitude()).put("lo", best.getLongitude()).put("acc", Math.round(best.getAccuracy()))
                .put("age", Math.max(0, (System.currentTimeMillis() - best.getTime()) / 1000)).toString();
        } catch (Exception e) { return ""; }
    }
    /** Dec 28: «Allow all the time» (the phone tells the house where he is with the app closed): Android 11+ only from its settings */
    private boolean placeAlways() { return Build.VERSION.SDK_INT < 29 || a.checkSelfPermission(android.Manifest.permission.ACCESS_BACKGROUND_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED; }
    @JavascriptInterface public void askPlaceAlways() {
        if (!placeOk()) { askPlace(); return; }
        if (Build.VERSION.SDK_INT >= 30) post(() -> { try { a.startActivity(new android.content.Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + a.getPackageName()))); } catch (Exception ignored) { } });
        else if (Build.VERSION.SDK_INT >= 29) post(() -> a.requestPermissions(new String[] { android.Manifest.permission.ACCESS_BACKGROUND_LOCATION }, 12));
    }
    @JavascriptInterface public void setPlaceShare(boolean on) { Prefs.setPlaceShare(a, on); ListenService.placeChanged(); if (on) PlaceWatch.start(a); else PlaceWatch.stop(a); }
    @JavascriptInterface public void placeWatchAgain() { ListenService.placeChanged(); if (!PlaceWatch.on()) PlaceWatch.start(a); }
    @JavascriptInterface public String getState() {
        JSONObject j = new JSONObject();
        try {
            j.put("server", Prefs.server(a));
            j.put("channel", Prefs.channel(a));
            j.put("enabled", Prefs.enabled(a));
            j.put("status", Prefs.enabled(a) ? ListenService.status : Prefs.t("متوقف", "Stopped"));
            j.put("hasGeminiKey", !Prefs.geminiKey(a).isEmpty());
            j.put("versionCode", Updater.currentVersion(a));
            j.put("uiVersion", WebSync.localVersion(a));
            j.put("batteryOk", a.getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(a.getPackageName()));
            j.put("installer", Updater.installer(a));
            j.put("updWaiting", Updater.pending != null ? Updater.pendingCode : 0);
            j.put("sdk", android.os.Build.VERSION.SDK_INT);
            j.put("upLast", a.getSharedPreferences("cc", android.content.Context.MODE_PRIVATE).getString("upLast", ""));
            j.put("placeOk", placeOk());
            j.put("placeAlways", placeOk() && placeAlways());
            j.put("placeShare", Prefs.placeShare(a));
            j.put("placeWatch", PlaceWatch.stats());
            try { j.getJSONObject("placeWatch").put("fg", ListenService.placeFg); } catch (Exception ignored) { }
            boolean fs = true;
            if (Build.VERSION.SDK_INT >= 34) fs = a.getSystemService(android.app.NotificationManager.class).canUseFullScreenIntent();
            j.put("fullScreenOk", fs);
            j.put("popUpOk", ListenService.canPopUp(a));
            j.put("installOk", a.getPackageManager().canRequestPackageInstalls());
            j.put("queue", ListenService.queue.size());
            j.put("home", Lan.homeSure(a));   // Dec 30: on the house Wi-Fi = the LAN door only (the page asks no ntfy / Tailscale then)
        } catch (Exception ignored) { }
        return j.toString();
    }
    @JavascriptInterface public void saveSettings(String server, String channel) { Prefs.save(a, server, channel); }
    @JavascriptInterface public String getGeminiKey() { return Prefs.geminiKey(a); }
    @JavascriptInterface public void setGeminiKey(String k) { Prefs.setGeminiKey(a, k); }
    @JavascriptInterface public void start() { Prefs.setEnabled(a, true); ListenService.stop(a); ListenService.start(a); }
    @JavascriptInterface public void stop() { Prefs.setEnabled(a, false); ListenService.stop(a); }
    @JavascriptInterface public void copy(String t) {
        a.getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("cc", t));
    }
    @JavascriptInterface public void openBattery() {
        a.startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + a.getPackageName())));
    }
    @JavascriptInterface public void openFullScreen() {
        if (Build.VERSION.SDK_INT >= 34)
            a.startActivity(new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + a.getPackageName())));
    }
    @JavascriptInterface public void openInstall() {
        a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName())));
    }
    @JavascriptInterface public void openPopUp() {
        a.startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + a.getPackageName())));
    }
    // ----- general abilities (Dec 30, he said «… بس الحاجات الضرورية جدا جدا APK»): added once, so that a new feature of the
    // page needs no new APK. A CALL never goes through notify (a call is a call only: ListenService rings it).
    private java.util.Set<String> declared() {
        java.util.Set<String> d = new java.util.HashSet<>();
        try { String[] p = a.getPackageManager().getPackageInfo(a.getPackageName(), android.content.pm.PackageManager.GET_PERMISSIONS).requestedPermissions; if (p != null) d.addAll(Arrays.asList(p)); } catch (Exception ignored) { }
        return d;
    }
    private static String fullPerm(String p) { return p.contains(".") ? p : "android.permission." + p; }
    /** what this APK can do for the page: {v, api, can: [...], perms: {NAME: granted}} */
    @JavascriptInterface public String nativeInfo() {
        try {
            JSONObject o = new JSONObject(), g = new JSONObject();
            for (String p : declared()) g.put(p.replace("android.permission.", ""), a.checkSelfPermission(p) == android.content.pm.PackageManager.PERMISSION_GRANTED);
            o.put("v", Updater.currentVersion(a)).put("api", Build.VERSION.SDK_INT).put("perms", g)
             .put("can", new org.json.JSONArray(Arrays.asList("nativeInfo", "perm", "intent", "notify", "unnotify", "pref", "setPref", "onNative")));
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }
    /** asks for permissions this APK declares ("CAMERA,ACTIVITY_RECOGNITION"); the answer comes as onNative("perm", {NAME: bool}) */
    @JavascriptInterface public void perm(String list) {
        java.util.Set<String> d = declared(); ArrayList<String> want = new ArrayList<>();
        for (String p : (list == null ? "" : list).split(",")) { String f = fullPerm(p.trim()); if (!p.trim().isEmpty() && d.contains(f) && !f.endsWith("ACCESS_BACKGROUND_LOCATION")) want.add(f); }   // (background location has its own way: askPlaceAlways)
        if (want.isEmpty()) { a.emit("perm", "{}"); return; }
        post(() -> a.requestPermissions(want.toArray(new String[0]), 21));
    }
    /** opens an Android page, from a short list (the page comes from the house's Wi-Fi too: nothing that calls, deletes, installs
     *  or reads files): {action: an android.settings.* one | VIEW (https, geo, market) | SEND (text), pkg?: true = this app's own
     *  "package:" uri, data?, text?, extras?: {k: string | number | boolean}}. The result comes as onNative("intent", "ok" | why). */
    @JavascriptInterface public boolean intent(String json) {
        try {
            JSONObject o = new JSONObject(json);
            String act = o.optString("action", Intent.ACTION_VIEW), data = o.optBoolean("pkg") ? "package:" + a.getPackageName() : o.optString("data", "");
            Intent i;
            if (act.startsWith("android.settings.") && act.matches("[A-Za-z0-9_.]+")) { i = new Intent(act); if (!data.isEmpty()) { if (!data.startsWith("package:")) return false; i.setData(Uri.parse(data)); } }
            else if (Intent.ACTION_VIEW.equals(act) || "VIEW".equals(act)) {
                Uri u = Uri.parse(data); String sc = u.getScheme() == null ? "" : u.getScheme().toLowerCase(Locale.ROOT);
                if (!(sc.equals("https") && u.getHost() != null || sc.equals("geo") || sc.equals("market"))) return false;
                i = new Intent(Intent.ACTION_VIEW, u);
            } else if (Intent.ACTION_SEND.equals(act) || "SEND".equals(act)) {
                i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, o.optString("text", ""));
                i = Intent.createChooser(i, null);
            } else return false;
            JSONObject ex = o.optJSONObject("extras");
            if (ex != null) for (java.util.Iterator<String> it = ex.keys(); it.hasNext(); ) {
                String k = it.next(); Object v = ex.opt(k);
                if (v instanceof Boolean) i.putExtra(k, (Boolean) v); else if (v instanceof Integer) i.putExtra(k, (Integer) v);
                else if (v instanceof Number) i.putExtra(k, ((Number) v).longValue()); else i.putExtra(k, String.valueOf(v));
            }
            final Intent go = i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ui.post(() -> { try { a.startActivity(go); a.emit("intent", "ok"); } catch (Throwable e) { a.emit("intent", String.valueOf(e)); } });
            return true;
        } catch (Exception e) { return false; }
    }
    /** a quiet notice of the page's own (never a call, refused while one is on): {id, title, text, route?: the page it opens} */
    @JavascriptInterface public boolean notify(String json) {
        try {
            // a call is a call only (he said Dec 30 «عايز ألغي الرسايل ديّة»): nothing of the page shows while one rings or talks
            if (ListenService.callActive || !ListenService.queue.isEmpty() || CallActivity.shown) return false;
            JSONObject o = new JSONObject(json);
            String ch = ListenService.CH_NEWS;
            ListenService.newsChannel(a);
            Intent tap = new Intent(a, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("route", o.optString("route", "home"));
            String id = o.optString("id", "page");
            android.app.PendingIntent pi = android.app.PendingIntent.getActivity(a, ("pg" + id).hashCode(), tap, android.app.PendingIntent.FLAG_IMMUTABLE | android.app.PendingIntent.FLAG_UPDATE_CURRENT);
            android.app.Notification n = new android.app.Notification.Builder(a, ch).setSmallIcon(android.R.drawable.ic_dialog_info)
                    .setContentTitle(o.optString("title", "فريدة")).setContentText(o.optString("text", ""))
                    .setStyle(new android.app.Notification.BigTextStyle().bigText(o.optString("text", "")))
                    .setContentIntent(pi).setAutoCancel(true).build();
            a.getSystemService(android.app.NotificationManager.class).notify(("pg" + id).hashCode(), n); return true;
        } catch (Exception e) { return false; }
    }
    @JavascriptInterface public void unnotify(String id) { try { a.getSystemService(android.app.NotificationManager.class).cancel(("pg" + id).hashCode()); } catch (Exception ignored) { } }
    /** the page's own small settings, kept by Android (they outlive a cleared WebView) */
    @JavascriptInterface public String pref(String k) { return a.getSharedPreferences("ccweb", Context.MODE_PRIVATE).getString(String.valueOf(k), null); }
    @JavascriptInterface public void setPref(String k, String v) {
        android.content.SharedPreferences.Editor e = a.getSharedPreferences("ccweb", Context.MODE_PRIVATE).edit();
        if (v == null) e.remove(String.valueOf(k)); else e.putString(String.valueOf(k), v); e.apply();
    }
    @JavascriptInterface public void openUrl(String u) { a.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(u))); }
    @JavascriptInterface public void checkUpdate() { Updater.checkAsync(a, true); a.refreshUi(true); }
    @JavascriptInterface public void refreshUi() { a.refreshUi(true); }
    @JavascriptInterface public void testCall(int delayMs) {
        Question q = new Question();
        q.id = "test-" + System.currentTimeMillis();
        q.title = "Claude";
        q.text = Prefs.t("دي مكالمة تجربة. Claude خلّص تعديل الواجهة وعايز يرفعها على GitHub. أرفعها؟", "This is a test call. Claude finished the UI change and wants to push it to GitHub. Push it?");
        q.options = new ArrayList<>(Arrays.asList(Prefs.t("أيوه", "Yes"), Prefs.t("لأ", "No")));
        ListenService.queue.add(q);
        ui.postDelayed(safe(() -> ListenService.ring(a.getApplicationContext())), delayMs);
    }

    // ----- call -----
    @JavascriptInterface public String getQuestion() {
        Question q = ListenService.queue.peek();
        return q == null ? "" : q.toJson().toString();
    }
    @JavascriptInterface public boolean isAirplane() { return CallRules.airplane(a); }
    @JavascriptInterface public String getCallers() { return CallRules.callers(a); }
    @JavascriptInterface public String takeBlocked() { return CallRules.takeBlocked(a); }
    @JavascriptInterface public String getRules() { return CallRules.rules(a); }
    @JavascriptInterface public void setRules(String json) { CallRules.setRules(a, json); }
    @JavascriptInterface public void stopRinging() { ListenService.cancelRing(a); }
    /** The hello is made (held until he answers): the phone may ring now. */
    @JavascriptInterface public void helloReady() { ListenService.helloReady(); }
    @JavascriptInterface public void sendAnswer(String id, String answer, String decision, String via) {
        Net.sendAnswer(a, id, answer, decision, via);
    }
    /** Ends the call screen. The question always leaves the queue: a missed call (remove=false) is already
     *  in the log, and keeping it at the head made the phone ring it again every 1.5 s for 10 minutes. */
    @JavascriptInterface public void endCall(boolean remove) {
        post(() -> {
            Question q = ListenService.queue.peek();
            if (q != null) ListenService.queue.remove(q);
            ListenService.cancelRing(a);
            ListenService.setCall(false);
            setSpeaker(false);
            if (!ListenService.queue.isEmpty())
                ui.postDelayed(safe(() -> ListenService.ring(a.getApplicationContext())), 1500);
            // the call lives in its own task: closing it goes back to whatever you had open, not to the app
            if (a instanceof CallActivity) a.finishAndRemoveTask(); else a.finish();
        });
    }
    // ----- call waiting -----
    /** The calls waiting behind the one on screen, oldest first. */
    @JavascriptInterface public String getWaiting() {
        org.json.JSONArray arr = new org.json.JSONArray();
        Question head = a instanceof CallActivity ? ListenService.queue.peek() : null;   // a call you made isn't in the queue
        for (Question x : ListenService.queue) if (x != head) arr.put(x.toJson());
        return arr.toString();
    }
    /** Answer a waiting call from the card on the call screen, without leaving the call you're on. */
    @JavascriptInterface public void answerWaiting(String id, String answer, String decision, String via) {
        Net.sendAnswer(a, id, answer, decision, via);
        Question head = a instanceof CallActivity ? ListenService.queue.peek() : null;
        ListenService.queue.removeIf(x -> x != head && x.id.equals(id));
    }
    /** Take the waiting call now. keepCurrent: the call on screen wasn't answered yet, so it rings again after. */
    @JavascriptInterface public void switchTo(String id, boolean keepCurrent) {
        post(() -> {
            Question target = null;
            for (Question x : ListenService.queue) if (x.id.equals(id)) target = x;
            if (target == null) { if (a instanceof CallActivity) endCall(true); return; }
            boolean inCall = a instanceof CallActivity;
            Question head = inCall ? ListenService.queue.peek() : null;
            ListenService.queue.remove(target);
            if (head != null && head != target) {
                ListenService.queue.remove(head);
                if (keepCurrent) { head.receivedAt = System.currentTimeMillis(); ListenService.queue.addLast(head); }
            }
            ListenService.queue.addFirst(target);
            ListenService.cancelRing(a);
            setSpeaker(false);
            ListenService.lastRingAt = System.currentTimeMillis();   // the closing screen must not end the new call
            Context app = a.getApplicationContext();
            if (ListenService.dialPage == a) ListenService.dialPage = null;
            if (inCall) a.finishAndRemoveTask();   // a call you made lives in the app's own page: leave it, just open the new call
            ui.postDelayed(safe(() -> app.startActivity(new Intent(app, CallActivity.class).putExtra("autoAnswer", true)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))), 400);
        });
    }
    /** The page is on a call you made: new calls show on it as «waiting». Off: any call left waiting rings now. */
    @JavascriptInterface public void setDialing(boolean on) {
        post(() -> {
            if (on) { ListenService.dialPage = a; return; }
            if (ListenService.dialPage == a) ListenService.dialPage = null;
            if (!ListenService.queue.isEmpty() && !ListenService.callActive)
                ui.postDelayed(safe(() -> ListenService.ring(a.getApplicationContext())), 1500);
        });
    }
    /** «بعدين» on a call that came while you were on another one: close the screen, ring again when you're free. */
    @JavascriptInterface public void later() {
        post(() -> {
            ListenService.cancelRing(a);
            ListenService.setCall(false);
            Context app = a.getApplicationContext();
            if (a instanceof CallActivity) a.finishAndRemoveTask(); else a.finish();
            ListenService.retryWhenFree(app);
        });
    }

    /** «رنّ تاني بعد 5 دقايق» on the ringing screen (like a phone's «remind me»). */
    /** The home secret lives in the web UI; the notification watcher needs it too, to sign what it sends. */
    @JavascriptInterface public void setHomeSecret(String s) { Prefs.setHomeSecret(a, s); }
    // the house without internet: the page (https) can't fetch the NAS's http server, so it asks through here;
    // the answer comes back as window.__lanCb(id, code, text)
    @JavascriptInterface public void setLanBase(String u) { if (u != null && u.matches("^http://[\\d.]+:\\d+$")) Prefs.setLanBase(a, u); }
    @JavascriptInterface public void lanFetch(String id, String url, String body) {
        new Thread(() -> {
            String[] r = Lan.fetch(url, body, 8000);
            a.runOnUiThread(() -> { if (!a.isDestroyed()) a.js("window.__lanCb&&window.__lanCb(" + JSONObject.quote(id) + "," + r[0] + "," + JSONObject.quote(r[1]) + ")"); });
        }).start();
    }
    @JavascriptInterface public String getLanBase() { return Prefs.lanBase(a); }
    /** Tailscale inside the app (Dec 15): its state as JSON, a login (opens Tailscale's page once), a logout. */
    @JavascriptInterface public String tsState() {
        if (Lan.homeSure(a)) { Ts.sleepAtHome(a); return "{\"state\":\"Asleep\"}"; }   // (Jan 2: home = asleep, his rule 1)
        Ts.startIfAway(a.getApplicationContext());
        String s = Ts.state();
        try { return Ts.lastRestart.isEmpty() ? s : new JSONObject(s).put("restarted", Ts.lastRestart).toString(); } catch (Exception e) { return s; }
    }
    @JavascriptInterface public void tsLogin() {
        try { String u = new JSONObject(Ts.state()).optString("url"); if (u.startsWith("https://")) a.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(u))); }
        catch (Exception ignored) { }
    }
    @JavascriptInterface public void tsLogout() { new Thread(Ts::logout).start(); }
    @JavascriptInterface public void tsRetry() { Ts.retry(a.getApplicationContext()); }
    /** The NAS's Tailscale address (heartbeat `ts`): used by Lan.fetch when the Wi-Fi address doesn't answer. */
    @JavascriptInterface public void setTsBase(String u) { if (u != null && u.matches("^http://100\\.[\\d.]+:\\d+$")) Prefs.setTsBase(a, u); }
    /** Looks for the NAS on the home Wi-Fi; the answer comes as window.__lanCb(id, 200, base) ("" = not found). */
    @JavascriptInterface public void findNas(String id) {
        new Thread(() -> {
            String b = Lan.find(a, 8973);
            a.runOnUiThread(() -> { if (!a.isDestroyed()) a.js("window.__lanCb&&window.__lanCb(" + JSONObject.quote(id) + ",200," + JSONObject.quote(b) + ")"); });
        }).start();
    }
    @JavascriptInterface public boolean tagWatchAllowed() { return TagWatch.allowed(a); }
    @JavascriptInterface public void openTagWatchSettings() {
        post(() -> { try { a.startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)); } catch (Exception ignored) { } });
    }

    @JavascriptInterface public void snooze(String id, int minutes) {
        post(() -> {
            ListenService.cancelRing(a);
            ListenService.setCall(false);
            Context app = a.getApplicationContext();
            if (a instanceof CallActivity) a.finishAndRemoveTask(); else a.finish();
            ListenService.snooze(app, id, Math.max(1, minutes) * 60_000L);
        });
    }

    /** Ring-back while a call you made connects: played by Android on the call's own audio stream, so it keeps
     *  ringing while the microphone starts and the audio switches to call mode (WebView audio stopped there). */
    private static android.media.ToneGenerator rb;
    @JavascriptInterface public void ringback(boolean on) {
        post(() -> {
            try {
                if (rb != null) { rb.stopTone(); rb.release(); rb = null; }
                if (on) { rb = new android.media.ToneGenerator(AudioManager.STREAM_VOICE_CALL, 80); rb.startTone(android.media.ToneGenerator.TONE_SUP_RINGTONE, 30000); }
            } catch (Exception ignored) { }
        });
    }
    /** After a call you made from the app: back to the phone's own screen (or the app you came from). */
    @JavascriptInterface public void leaveApp() { post(() -> a.moveTaskToBack(true)); }
    @JavascriptInterface public void vibrate(int ms) {
        Vibrator v = a.getSystemService(Vibrator.class);
        if (v != null) v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
    }
    @JavascriptInterface public void setSpeaker(boolean on) {
        CallActivity.speakerChanged(on);   // speaker on = no screen-off by the proximity sensor
        AudioManager am = a.getSystemService(AudioManager.class);
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                if (on) {
                    am.setMode(AudioManager.MODE_IN_COMMUNICATION);
                    List<AudioDeviceInfo> ds = am.getAvailableCommunicationDevices();
                    for (AudioDeviceInfo d : ds) if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) { am.setCommunicationDevice(d); break; }
                } else {
                    am.clearCommunicationDevice();
                    am.setMode(AudioManager.MODE_NORMAL);
                }
            } else {
                am.setMode(on ? AudioManager.MODE_IN_COMMUNICATION : AudioManager.MODE_NORMAL);
                am.setSpeakerphoneOn(on);
            }
        } catch (Exception ignored) { }
    }
    @JavascriptInterface public void boostVolume() {
        AudioManager am = a.getSystemService(AudioManager.class);
        int max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
        if (am.getStreamVolume(AudioManager.STREAM_MUSIC) < max * 2 / 3)
            am.setStreamVolume(AudioManager.STREAM_MUSIC, max * 2 / 3, 0);
    }

    /** The app's language (he asked Dec 16): "en" or "ar"; native texts, the phone's own voice and listening follow it. */
    @JavascriptInterface public void setLang(String l) { Prefs.setLang(a, l); try { ListenService.createChannels(a); } catch (Exception e) {} post(() -> { if (tts != null && ttsReady) ttsLocale(); }); }
    private void ttsLocale() {
        if (Prefs.en(a)) { if (tts.setLanguage(Locale.UK) < 0) tts.setLanguage(Locale.US); }
        else if (tts.setLanguage(new Locale("ar", "EG")) < 0) tts.setLanguage(new Locale("ar"));
    }

    // ----- fallback voice (on-device) -----
    @JavascriptInterface public void speak(String text) {
        post(() -> {
            if (tts == null) {
                tts = new TextToSpeech(a, s -> {
                    if (s == TextToSpeech.SUCCESS) {
                        ttsLocale();
                        ttsReady = true;
                        doSpeak(text);
                    } else a.emit("tts-done", "error");
                });
            } else if (ttsReady) doSpeak(text);
        });
    }
    private void doSpeak(String text) {
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String u) { }
            @Override public void onDone(String u) { a.emit("tts-done", "ok"); }
            @Override public void onError(String u) { a.emit("tts-done", "error"); }
        });
        Bundle p = new Bundle();
        p.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC);
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, p, "u");
    }
    @JavascriptInterface public void stopSpeaking() { post(() -> { if (tts != null) tts.stop(); }); }

    @JavascriptInterface public void listen() {
        post(() -> {
            if (!SpeechRecognizer.isRecognitionAvailable(a)) { a.emit("listen-error", "unavailable"); return; }
            if (rec != null) rec.destroy();
            rec = SpeechRecognizer.createSpeechRecognizer(a);
            rec.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle p) { a.emit("listening", ""); }
                @Override public void onBeginningOfSpeech() { }
                @Override public void onRmsChanged(float v) { a.emit("rms", String.valueOf(v)); }
                @Override public void onBufferReceived(byte[] b) { }
                @Override public void onEndOfSpeech() { }
                @Override public void onEvent(int t, Bundle p) { }
                @Override public void onPartialResults(Bundle p) {
                    ArrayList<String> r = p.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (r != null && !r.isEmpty()) a.emit("partial", r.get(0));
                }
                @Override public void onResults(Bundle p) {
                    ArrayList<String> r = p.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (r == null || r.isEmpty() || r.get(0).trim().isEmpty()) a.emit("listen-error", "nomatch");
                    else a.emit("heard", r.get(0).trim());
                }
                @Override public void onError(int e) { a.emit("listen-error", String.valueOf(e)); }
            });
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Prefs.en(a) ? "en-US" : "ar-EG");
            i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            rec.startListening(i);
        });
    }
    @JavascriptInterface public void stopListening() { post(() -> { if (rec != null) rec.cancel(); }); }

    void release() {
        if (rec != null) rec.destroy();
        if (tts != null) tts.shutdown();
    }
}
