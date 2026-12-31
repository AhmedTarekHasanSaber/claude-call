package com.claudecall.farida;

import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.ResolveInfo;
import android.media.AudioManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.BatteryManager;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

/**
 * Her failures reach the NAS by themselves, for good (build 8, Dec 20: «فريده بكلمها مش بترد» and build 7's page went
 * quiet while adb was closed, so nobody could read logcat). Lines come from the WebView's console (errors, warnings),
 * the page's own window.onerror / unhandledrejection (FaridaNative.pageError), and the «page never said ready» watchdog;
 * they wait in a small ring and go to the NAS (POST farida/diag, the same gate as her other paths, home Wi-Fi or her
 * Tailscale on mobile data) with what she runs on: the WebView package + version, Android, the network type, the
 * battery, charging, whether she is device owner and the default HOME, the room's light. Keys, addresses and MACs are
 * masked here (and again on the NAS); never a name, never a picture. The NAS's answer carries her control channel
 * («house farida reload|restart» while adb can't reach her).
 */
final class Diag {
    static final String TAG = "Farida";
    static final int MAX = 40;
    private static final ArrayDeque<String> ring = new ArrayDeque<>();
    private static final Map<String, Long> recent = new HashMap<>();   // the same line again within 10 min: not again
    static volatile long added;
    private static File kept;   // the lines the NAS hasn't got yet (build 72: they died with her, just when they mattered)

    /** at her app's first breath (App): what her last run couldn't say any more, with its time */
    static void open(Context c) {
        File f = new File(c.getFilesDir(), "diag.txt");
        List<String> was = new ArrayList<>();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(f), "UTF-8"))) {
            String l; while ((l = r.readLine()) != null) if (!l.isEmpty()) { was.add(l); if (was.size() > 15) was.remove(0); }   // the newest 15
        } catch (Exception ignored) { }
        synchronized (ring) {
            kept = f;
            for (String l : was) ring.addLast(l);
            keep();
        }
    }
    private static int grown;   // lines added to the file since it was last written anew
    /** the file = the ring (its lock held) */
    private static void keep() {
        if (kept == null) return;
        grown = 0;
        try {
            if (ring.isEmpty()) { kept.delete(); return; }
            StringBuilder b = new StringBuilder(); for (String l : ring) b.append(l).append('\n');
            try (FileOutputStream o = new FileOutputStream(kept)) { o.write(b.toString().getBytes("UTF-8")); }
        } catch (Throwable t) { Log.w(TAG, "diag keep: " + t); }
    }
    private static void append(String m) {
        if (kept == null) return;
        if (++grown > 150) { keep(); return; }   // (no NAS for hours: the file stays small; the ring has the newest 40, this one too)
        try (FileOutputStream o = new FileOutputStream(kept, true)) { o.write(("(" + BlackBox.hm(System.currentTimeMillis()) + ") " + m + "\n").getBytes("UTF-8")); }
        catch (Throwable t) { Log.w(TAG, "diag append: " + t); }
    }

    static String mask(String s) {
        if (s == null) return "";
        s = s.replaceAll("AIza[0-9A-Za-z_\\-]{20,}", "<key>")
             .replaceAll("(?i)(^|[^A-Za-z0-9_])((?:key|k|token|sig|auth|access_token|secret|password|pass)[\"']?\\s*[=:]\\s*[\"']?)[^<&\\s\"',;)}\\]][^&\\s\"',;)}\\]]*", "$1$2<x>")
             .replaceAll("\\b\\d{1,3}(?:\\.\\d{1,3}){3}\\b", "<ip>")
             .replaceAll("\\b(?:[0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}\\b", "<mac>")
             .replaceAll("\\b[0-9a-f]{32,}\\b", "<hex>")
             .replaceAll("[\\x00-\\x1f\\x7f]+", " ").trim();
        return s.length() > 300 ? s.substring(0, 300) : s;
    }

    /** a line for the NAS (and logcat) */
    static void add(String line) {
        String m = mask(line);
        if (m.isEmpty()) return;
        long now = System.currentTimeMillis();
        String k = m.replaceAll("\\d+", "#");
        synchronized (ring) {
            Long t = recent.get(k);
            if (t != null && now - t < 10 * 60_000) return;
            recent.put(k, now);
            if (recent.size() > 200) for (Iterator<Map.Entry<String, Long>> it = recent.entrySet().iterator(); it.hasNext(); )
                if (now - it.next().getValue() > 10 * 60_000) it.remove();
            if (ring.size() >= MAX) ring.pollFirst();
            ring.addLast(m);
            append(m);
            added = now;
        }
        Log.w(TAG, "diag: " + m);
    }

    static JSONArray take() {
        JSONArray a = new JSONArray();
        synchronized (ring) { while (!ring.isEmpty()) a.put(ring.pollFirst()); }
        return a;
    }

    /** a report that couldn't be sent: its lines wait for the next one (oldest dropped past MAX) */
    static void putBack(JSONArray a) {
        synchronized (ring) {
            for (int i = a.length() - 1; i >= 0; i--) { if (ring.size() >= MAX) break; ring.addFirst(a.optString(i)); }
        }
    }

    // ---- what she runs on
    static String[] webview(Context c) {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                PackageInfo p = WebView.getCurrentWebViewPackage();
                if (p != null) return new String[]{p.packageName, String.valueOf(p.versionName)};
            }
        } catch (Throwable ignored) { }
        return new String[]{"?", "?"};
    }

    static String net(Context c) {
        try {
            ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return "?";
            Network n = cm.getActiveNetwork();
            NetworkCapabilities nc = n == null ? null : cm.getNetworkCapabilities(n);
            if (nc == null) return "none";
            if (nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) return "wifi";
            if (nc.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) return "eth";
            if (nc.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) return "cellular";
            if (nc.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) return "vpn";
            return "other";
        } catch (Throwable t) { return "?"; }
    }

    /** on SOME Wi-Fi or cable (never mobile data). Not "home": an office Wi-Fi is one too; home = Nas.onNetOf (the NAS's /24) */
    static boolean localNet(Context c) {
        String n = net(c);
        return "wifi".equals(n) || "eth".equals(n) || "?".equals(n);
    }

    static boolean isHome(Context c) {
        try {
            Intent h = new Intent(Intent.ACTION_MAIN); h.addCategory(Intent.CATEGORY_HOME);
            ResolveInfo r = c.getPackageManager().resolveActivity(h, android.content.pm.PackageManager.MATCH_DEFAULT_ONLY);
            return r != null && r.activityInfo != null && c.getPackageName().equals(r.activityInfo.packageName);
        } catch (Throwable t) { return false; }
    }

    /** build 128: which Wi-Fi this is, as ten letters made of its router, its name servers and its domain (never its name or place: that needs the location permission, which she
     *  doesn't have on the tablet). Stays on the tablet: her page tells home, his work and other places apart by it (office.js) */
    static String netId(Context c) {
        try {
            if (!"wifi".equals(net(c))) return "";
            ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
            android.net.LinkProperties lp = null;
            for (Network n : cm.getAllNetworks()) {   // the Wi-Fi itself, not a VPN over it
                NetworkCapabilities nc = cm.getNetworkCapabilities(n);
                if (nc != null && nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) && !nc.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) {
                    if (!nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED)) return "";   // a phone's hotspot goes where he goes: it is no place
                    lp = cm.getLinkProperties(n); break; }
            }
            if (lp == null) return "";
            StringBuilder s = new StringBuilder();
            for (android.net.RouteInfo r : lp.getRoutes()) if (r.isDefaultRoute() && r.getGateway() instanceof java.net.Inet4Address) s.append(r.getGateway().getHostAddress()).append('|');
            for (java.net.InetAddress d : lp.getDnsServers()) if (d instanceof java.net.Inet4Address) s.append(d.getHostAddress()).append(',');
            s.append('|').append(lp.getDomains());
            for (android.net.LinkAddress a : lp.getLinkAddresses()) if (a.getAddress() instanceof java.net.Inet4Address) s.append('/').append(a.getPrefixLength());
            try { s.append('|').append(((android.net.wifi.WifiManager) c.getApplicationContext().getSystemService(Context.WIFI_SERVICE)).getDhcpInfo().leaseDuration); } catch (Throwable t) { /* without it */ }   // (many routers have the same address: the lease tells more of them apart)
            if (s.length() < 8) return "";
            byte[] h = java.security.MessageDigest.getInstance("SHA-256").digest(s.toString().getBytes("UTF-8"));
            StringBuilder o = new StringBuilder("n");
            for (int i = 0; i < 5; i++) o.append(String.format("%02x", h[i]));
            return o.toString();
        } catch (Throwable t) { return ""; }
    }

    /** how good the Wi-Fi is where she stands: " w-58/144M/5G", told with the loudness (Dec 23: is the way to Google what makes her late?) */
    static String wifi(Context c) {
        try {
            android.net.wifi.WifiInfo w = ((android.net.wifi.WifiManager) c.getApplicationContext().getSystemService(Context.WIFI_SERVICE)).getConnectionInfo();
            return w == null || w.getLinkSpeed() <= 0 ? "" : " w" + w.getRssi() + "/" + w.getLinkSpeed() + "M/" + (w.getFrequency() > 4000 ? "5G" : "2G");
        } catch (Throwable t) { return ""; }
    }

    static JSONObject dev(Context a, boolean ready, float lux, long upSince) {
        JSONObject d = new JSONObject();
        try {
            String[] wv = webview(a);
            d.put("v", Updater.mine(a)); d.put("ui", UiPack.now(a)); d.put("wvpkg", wv[0]); d.put("wv", wv[1]);
            d.put("sdk", Build.VERSION.SDK_INT); d.put("rel", Build.VERSION.RELEASE); d.put("model", Build.MODEL);
            d.put("net", net(a)); d.put("ts", Ts.word());
            Intent b = a.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (b != null) {
                int lv = b.getIntExtra(BatteryManager.EXTRA_LEVEL, -1), sc = b.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
                if (lv >= 0 && sc > 0) d.put("bat", Math.round(lv * 100f / sc));
                d.put("chg", b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0 ? 1 : 0);
            }
            d.put("on", MainActivity.interactive(a) ? 1 : 0);   // the screen: 0 = he turned it off (she sleeps for real)
            AudioManager am = (AudioManager) a.getSystemService(Context.AUDIO_SERVICE);   // how loud he keeps her: her voice goes out on the call's volume while her mic is open
            if (Car.on(a)) d.put("mic", MainActivity.micNow(a));   // build 133: who holds the box's microphone, and whether Android gives her silence
            if (am != null) d.put("vol", "v" + am.getStreamVolume(AudioManager.STREAM_VOICE_CALL) + "/" + am.getStreamMaxVolume(AudioManager.STREAM_VOICE_CALL)
                    + " m" + am.getStreamVolume(AudioManager.STREAM_MUSIC) + "/" + am.getStreamMaxVolume(AudioManager.STREAM_MUSIC) + " mode" + am.getMode() + wifi(a));
            if (!Wifi.word.isEmpty()) d.put("wf", Wifi.word);
            d.put("owner", Owner.is(a) ? 1 : 0); d.put("home", isHome(a) ? 1 : 0);
            if (lux >= 0) d.put("lux", Math.round(lux));
            d.put("ready", ready ? 1 : 0); d.put("up", (System.currentTimeMillis() - upSince) / 1000);
            int[] m = BlackBox.memory(a); d.put("mem", m[0] + "/" + m[1] + (MainActivity.here > 0 ? "" : " no face"));   // MB free / all
            try {
                d.put("scr", Settings.System.getInt(a.getContentResolver(), Settings.System.SCREEN_OFF_TIMEOUT, -1) / 1000);
                d.put("bright", (Settings.System.getInt(a.getContentResolver(), Settings.System.SCREEN_BRIGHTNESS_MODE, -1) == 1 ? "auto" : "manual")
                        + Settings.System.getInt(a.getContentResolver(), Settings.System.SCREEN_BRIGHTNESS, -1));
            } catch (Throwable ignored) { }
            d.put("upd", Updater.state); if (Kid.build(a)) d.put("src", (Kid.mayInstall(a) ? "1" : "0") + (Updater.asks(a) ? ".asks" : ""));   // Dec 31: may she put her own build on, and does Android ask
            d.put("apps", Apps.word(a)); d.put("dsk", Apps.disk(a));   // Dec 23: the tablet's other apps, and GB free / in all
            d.put("plc", HisPlaces.state(a));   // build 147: «3.ok.fix.in»: places known . may she look . a fresh fix . in one of them (never which)
            d.put("meet", Meet.word());   // build 85: «on.12m.p24.u22» (minutes, pieces, written down at home), «off.3» (still waiting to go)
            d.put("tap", AutoTap.tapState);   // on | listed | turned on | off (the NAS turns it on over adb) | err
            d.put("via", Nas.via);   // how the NAS was reached last: lan | ts | none
            long mob = mobileToday(a); if (mob >= 0) d.put("mob", mob / (1024 * 1024));   // MB over mobile data today
            long all = allToday(a); if (all >= 0) d.put("all", all / (1024 * 1024));   // MB she used today, Wi-Fi + mobile
        } catch (Throwable t) { Log.w(TAG, "diag dev: " + t); }
        return d;
    }

    /** bytes over mobile data since local midnight (the counter Android keeps since boot, with a baseline per day) */
    static long mobileToday(Context c) {
        try {
            long rx = android.net.TrafficStats.getMobileRxBytes(), tx = android.net.TrafficStats.getMobileTxBytes();
            if (rx < 0 || tx < 0) return -1;
            return today(c, "mob", rx + tx);
        } catch (Throwable t) { return -1; }
    }
    /** everything SHE pulled and sent since local midnight, Wi-Fi and mobile data (her app's own counter: her page, the
     *  cameras, updates, her Tailscale; he said Dec 20 «مطلعالي ٠ ميجا داتا … مش بتحسب سحبت انترنت النهارده قد ايه») */
    static long allToday(Context c) {
        try {
            int uid = android.os.Process.myUid();
            long rx = android.net.TrafficStats.getUidRxBytes(uid), tx = android.net.TrafficStats.getUidTxBytes(uid);
            if (rx < 0 || tx < 0) return -1;
            return today(c, "all", rx + tx);
        } catch (Throwable t) { return -1; }
    }
    /** a since-boot counter → today's part (a baseline per local day; a restart mid-day keeps what was counted) */
    static synchronized long today(Context c, String k, long cur) {
        android.content.SharedPreferences p = Nas.prefs(c);
        String day = new java.text.SimpleDateFormat("yyyyMMdd", java.util.Locale.US).format(new java.util.Date());
        long base = p.getLong(k + "_base", -1), last = p.getLong(k + "_last", -1), acc = p.getLong(k + "_acc", 0);
        boolean newDay = !day.equals(p.getString(k + "_day", ""));
        if (newDay || base < 0) { base = cur; last = cur; acc = 0; }
        else if (cur < last) { acc += Math.max(0, last - base); base = 0; }   // the tablet restarted: its counter began again
        if (cur != last || newDay)
            p.edit().putString(k + "_day", day).putLong(k + "_base", base).putLong(k + "_last", cur).putLong(k + "_acc", acc).apply();
        return acc + Math.max(0, cur - base);
    }

    /** the page's cheap native feed (build 8; FaridaNative.diag(), computed on a background thread every 30 s and kept):
     *  {bat: {level, charging, plugged, temp}, net: {type, via}, mob (bytes today), lux, t} */
    static String feed(Context c, float lux) {
        JSONObject o = new JSONObject();
        try {
            JSONObject bat = new JSONObject();
            Intent b = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (b != null) {
                int lv = b.getIntExtra(BatteryManager.EXTRA_LEVEL, -1), sc = b.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
                int pl = b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0), st = b.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
                if (lv >= 0 && sc > 0) bat.put("level", Math.round(lv * 100f / sc));
                bat.put("charging", st == BatteryManager.BATTERY_STATUS_CHARGING || st == BatteryManager.BATTERY_STATUS_FULL);
                bat.put("plugged", pl == BatteryManager.BATTERY_PLUGGED_AC ? "ac" : pl == BatteryManager.BATTERY_PLUGGED_USB ? "usb"
                        : pl == BatteryManager.BATTERY_PLUGGED_WIRELESS ? "wireless" : "none");
                int t = b.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, Integer.MIN_VALUE);
                if (t != Integer.MIN_VALUE) bat.put("temp", t / 10.0);
            }
            o.put("bat", bat);
            String n = net(c);
            o.put("net", new JSONObject().put("type", "cellular".equals(n) ? "cell" : n).put("via", Nas.via).put("at", Nas.lanAt).put("id", netId(c)));
            o.put("mob", mobileToday(c));
            o.put("all", allToday(c));
            o.put("lux", lux < 0 ? -1 : Math.round(lux));
            o.put("t", System.currentTimeMillis());
        } catch (Throwable t) { Log.w(TAG, "feed: " + t); }
        return o.toString();
    }

    /** the lines taken off the end one by one, in their own order again */
    private static JSONArray back(JSONArray a) { JSONArray b = new JSONArray(); for (int i = a.length() - 1; i >= 0; i--) b.put(a.opt(i)); return b; }

    /** One report to the NAS. → the control command it holds for her ("" = none), or null when the NAS didn't answer. */
    static int utf8(String s) { try { return s.getBytes("UTF-8").length; } catch (Exception e) { return s.length() * 3; } }

    static String[] send(Context a, boolean ready, float lux, long upSince, int ack) {
        JSONArray errs = take(), later = new JSONArray();
        try {
            JSONObject o = new JSONObject();
            o.put("dev", dev(a, ready, lux, upSince)); o.put("errors", errs); o.put("ack", ack);
            String body = o.toString();
            while (utf8(body) > 7000 && errs.length() > 0) { later.put(errs.remove(errs.length() - 1)); o.put("errors", errs); body = o.toString(); }   // the NAS takes ≤ 8 KB (bytes: Arabic is 2 a letter)
            Nas.Res r = Nas.post(a, "farida/diag", body, 20000);
            if (r.code != 200) { putBack(back(later)); putBack(errs); return null; }
            synchronized (ring) { putBack(back(later)); keep(); }   // the NAS has these; what didn't fit goes with the next one
            errs = new JSONArray(); later = new JSONArray();
            JSONObject ans = new JSONObject(r.text());
            Nas.learnLan(a, ans.optString("lan", ""));   // where the NAS is on the house's Wi-Fi (never searched for away)
            JSONObject ctl = ans.optJSONObject("ctl");
            if (ctl == null) return new String[]{"0", ""};
            return new String[]{String.valueOf(ctl.optInt("seq", 0)), ctl.optString("cmd", "")};
        } catch (Throwable t) { if (later.length() > 0) putBack(back(later)); putBack(errs); Log.w(TAG, "diag send: " + t); return null; }
    }
}
