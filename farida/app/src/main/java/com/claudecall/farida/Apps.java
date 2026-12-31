package com.claudecall.farida;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.media.AudioManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.StatFs;
import android.os.SystemClock;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;

/**
 * The tablet's other apps (Dec 23, he said: «نزل plex علي التابلت عشان لو العيال عايزه تتفرج علي فيلم عليه و شوف البرامج المهمه
 * نزلها برضو / بس خلي بالك مفيش google play … انت نزلها apk و ابعتها و سطبها عالتاب»). The tablet is a Huawei with no Google Play, so
 * she, its owner app, takes each one from its own maker and installs it with nobody touching anything:
 *  - WHAT may be put on it is compiled in here (MAY): the package with its maker's signature. The NAS's list
 *    (home-agent/farida_apps.py) only says which version, from where, and what he doesn't want any more;
 *  - straight from the maker into a file of hers (it goes on from where it stopped), checked (package, version, signature, and
 *    the file's own sum when it is known), handed to Android's installer, then deleted. Nothing passes through the NAS's disks;
 *  - only on the house's Wi-Fi, one at a time, never during a talk of hers or under a film; what was refused rests 20 min, an
 *    hour, then 6 hours; what he removed by hand stays removed.
 * Her screen «البرامج» (apps.js) opens them, and while one is in front she rests (Away).
 */
final class Apps {
    static final String TAG = "Farida";
    /** id, its two letters in her report, package, its maker's certificate (SHA-256). Read on Dec 23 from the makers' own files; Plex's, Shahid's and
     *  Amazon's are also the ones their sites name (.well-known/assetlinks.json), VLC's is the one of videolan.org's own download */
    static final String[][] MAY = {
            {"plex", "pl", "com.plexapp.android", "822cd1246884be960e0f2667eb8afc5f7df08920363c2f16742933bfeb5717c6"},
            {"shahid", "sh", "net.mbc.shahid.hms", "b09fc5d60d34720c172f3bd88cd85178f5fec3f8ac243796cc2e354c8eb0b649"},
            {"prime", "pr", "com.amazon.avod.thirdpartyclient", "2f19adeb284eb36f7f07786152b9a1d14b21653203ad0b04ebbf9c73ab6d7625"},
            {"games", "gc", "net.gcompris.full", "95f3d424a1d80a260a8e6832f1b98abff4a72a86012acf85c8f524cfcb2dc7ee"},
            {"vlc", "vl", "org.videolan.vlc", "c8768d2cea0c4b622e419b4b4715981946821e4ebc035fb41776cad395a7f68e"},
    };
    /** what has no app for a tablet without Google: its own site, full screen (WebActivity) */
    static final String WEB = "youtube";
    static final String LIST0 = "{\"v\":\"\",\"apps\":[],\"off\":[]}";
    private static final long MOST = 400L << 20;

    static volatile boolean busy;
    private static volatile String doing = "", step = "", why = "";
    private static volatile int pct;
    private static volatile long lookAt, toldAt;
    /** the installer's answers, by app (AppsReceiver) */
    private static final Map<String, Integer> SAID = new HashMap<>();

    private Apps() { }

    static String[] may(String id) { for (String[] m : MAY) if (m[0].equals(id)) return m; return null; }
    /** the app under this name, or, when nobody knows which one it was, every one of hers that is on the tablet */
    static java.util.List<String> these(Context c, String id) {
        java.util.List<String> l = new java.util.ArrayList<>(); String[] one = may(id);
        for (String[] m : MAY) if (m[2] != null && !m[2].isEmpty() && (one == null || one == m) && has(c, m[2]) > 0) l.add(m[2]);
        return l;
    }

    /** the version on the tablet, 0 = not there */
    static long has(Context c, String pkg) {
        try {
            PackageInfo p = c.getPackageManager().getPackageInfo(pkg, 0);
            return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
        } catch (PackageManager.NameNotFoundException e) { return 0; }
    }

    private static JSONObject list(Context c) {
        try { return new JSONObject(Nas.prefs(c).getString("apps_list", LIST0)); } catch (Exception e) { return new JSONObject(); }
    }
    private static Set<String> hers(Context c) { return new LinkedHashSet<>(Nas.prefs(c).getStringSet("apps_hers", new LinkedHashSet<String>())); }
    private static void hers(Context c, String id, boolean put) {
        Set<String> s = hers(c); if (put) s.add(id); else s.remove(id);
        Nas.prefs(c).edit().putStringSet("apps_hers", s).commit();
    }

    /** one app's state: on | no | get | wait | inst | ask | err | gone (he removed it by hand) */
    private static String stateOf(Context c, String id, long least) {
        if (WEB.equals(id)) return "on";
        String[] m = may(id); if (m == null) return "no";
        if (id.equals(doing) && has(c, m[2]) == 0) return step;
        if (has(c, m[2]) > 0) return "on";
        if (asked(c, id)) return "ask";
        if (Nas.prefs(c).getInt("apps_bad_n_" + id, 0) > 0) return "err";
        return hers(c).contains(id) ? "gone" : "no";
    }

    /** what her page shows: {"v", "apps": [{"id", "name", "state", "pct", "web"}], "why"} in the NAS's order (her last copy of it) */
    static String state(Context c) {
        JSONObject o = new JSONObject();
        try {
            JSONObject l = list(c); JSONArray a = l.optJSONArray("apps"), out = new JSONArray();
            for (int i = 0; a != null && i < a.length(); i++) {
                JSONObject x = a.getJSONObject(i); String id = x.optString("id");
                if (!WEB.equals(id) && may(id) == null) continue;
                JSONObject y = new JSONObject().put("id", id).put("name", x.optString("name", id)).put("state", stateOf(c, id, x.optLong("code")));
                if (id.equals(doing)) y.put("pct", pct);
                out.put(y);
            }
            o.put("v", l.optString("v")).put("apps", out).put("why", why);
        } catch (Exception e) { Log.w(TAG, "apps state: " + e); }
        return o.toString();
    }

    /** for her report to the NAS (≤ 40 letters): «pl.on sh.40% pr.no gc.err vl.wait» */
    static String word(Context c) {
        StringBuilder b = new StringBuilder();
        try {
            for (String[] m : MAY) {
                String s = stateOf(c, m[0], 0);
                b.append(b.length() == 0 ? "" : " ").append(m[1]).append('.').append("get".equals(s) ? pct + "%" : s.isEmpty() ? "wait" : s);
            }
        } catch (Throwable t) { return ""; }
        return b.length() > 40 ? b.substring(0, 40) : b.toString();
    }
    /** GB free / in all */
    static String disk(Context c) {
        try { StatFs s = new StatFs(c.getFilesDir().getPath()); return s.getAvailableBytes() / 1_000_000_000L + "/" + s.getTotalBytes() / 1_000_000_000L + "GB"; }
        catch (Throwable t) { return ""; }
    }

    /** her page shows what changed (at most once a second while a download goes on) */
    static void tell(Context c, boolean now) {
        long t = SystemClock.elapsedRealtime();
        if (!now && t - toldAt < 1000) return;
        toldAt = t;
        final String js = "window.onApps&&onApps(" + state(c) + ")";
        MainActivity.page(js);
    }

    // ------------------------------------------------------------------------------------------------ opening
    /** → "ok", "not yet" (it isn't on the tablet), "asleep" (he turned the screen off), "bad". find: what to look for in it (YouTube only) */
    static String open(Context c0, String id, String find) {
        final Context c = c0.getApplicationContext();
        if (MainActivity.screenOff || !MainActivity.interactive(c) || Meet.on()) return "asleep";   // (build 85: nothing opens over a meeting)
        Intent i;
        if (WEB.equals(id)) i = new Intent(c, WebActivity.class).putExtra("find", find == null ? "" : find.length() > 120 ? find.substring(0, 120) : find);
        else {
            String[] m = may(id); if (m == null) return "bad";
            i = c.getPackageManager().getLaunchIntentForPackage(m[2]);
            if (i == null) return "not yet";
        }
        Away.next(id); if (may(id) != null) Away.held(c, may(id)[2], false);
        new Handler(Looper.getMainLooper()).post(() -> {   // the cameras or a clip over her: closed first
            CamsActivity cm = CamsActivity.live; if (cm != null) cm.off();
            ClipActivity v = ClipActivity.live; if (v != null) v.finish();
        });
        try { c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); Away.look(c); return "ok"; }
        catch (Throwable t) { Diag.add("apps: " + id + " didn't open: " + t.getClass().getSimpleName()); return "bad"; }
    }

    private static final Map<String, byte[]> ICONS = new HashMap<>();
    /** an app's own icon (null = not on the tablet), for app-icon/<id>.png in her page */
    static byte[] icon(Context c, String id) {
        String[] m = may(id); if (m == null) return null;
        long v = has(c, m[2]); if (v == 0) return null;
        synchronized (ICONS) {
            byte[] b = ICONS.get(id + v); if (b != null) return b;
            try {
                Drawable d = c.getPackageManager().getApplicationIcon(m[2]);
                Bitmap p = Bitmap.createBitmap(192, 192, Bitmap.Config.ARGB_8888);
                d.setBounds(0, 0, 192, 192); d.draw(new Canvas(p));
                ByteArrayOutputStream o = new ByteArrayOutputStream(); p.compress(Bitmap.CompressFormat.PNG, 100, o); p.recycle();
                b = o.toByteArray(); ICONS.put(id + v, b); return b;
            } catch (Throwable t) { return null; }
        }
    }

    // ------------------------------------------------------------------------------------------------ installing
    /** the NAS's list says v now (her page reads it with her settings); null = just look. A list that changed is read within a minute, else every 20 min */
    static synchronized void look(Context c0, String v) {
        final Context c = c0.getApplicationContext();
        if (Kid.build(c)) { listOnly(c, v); return; }   // (Dec 31: a person's own phone: what is on it is known, nothing is ever put on it)
        if (busy || Meet.on() || !Car.tablet(c)) return;   // (the tablet's apps are the tablet's: none on the car's box)
        if (!Owner.is(c)) { if (why.isEmpty()) { why = "she isn't the tablet's owner"; Diag.add("apps: " + why + ": each one would ask on the screen"); } return; }
        boolean other = v != null && !v.isEmpty() && !v.equals(Nas.prefs(c).getString("apps_v", ""));
        long now = SystemClock.elapsedRealtime();
        if (lookAt != 0 && now - lookAt < (other ? 60_000 : 20 * 60_000)) return;
        lookAt = now; busy = true;
        new Thread(() -> {
            try { round(c); } catch (Throwable t) { Diag.add("apps: " + BlackBox.brief(String.valueOf(t))); }
            finally { busy = false; doing = ""; step = ""; tell(c, true); }
        }, "apps").start();
    }

    private static void listOnly(Context c, String v) {
        long now = SystemClock.elapsedRealtime();
        if (busy || v == null || v.isEmpty() || (v.equals(Nas.prefs(c).getString("apps_v", "")) && lookAt != 0) || (lookAt != 0 && now - lookAt < 60_000)) return;
        lookAt = now; busy = true;
        new Thread(() -> {
            try {
                Nas.Res r = Nas.fetch(c, "farida/apps.json", 15000, true);
                if (r.code == 200) { JSONObject l = new JSONObject(r.text()); if (l.optJSONArray("apps") != null) Nas.prefs(c).edit().putString("apps_list", l.toString()).putString("apps_v", l.optString("v")).apply(); }
            } catch (Throwable t) { Diag.add("apps: the list: " + t.getClass().getSimpleName()); }
            finally { busy = false; tell(c, true); }
        }, "apps-list").start();
    }

    /** why nothing is taken now ("" = go on): her talk, a film, and her own update come first; and only the house's Wi-Fi */
    private static String held(Context c) {
        if (Meet.on()) return "a meeting is on";
        if (MainActivity.talkedWithin(20_000)) return "she is talking";
        if (Away.on()) return "an app is open";
        if (Updater.busy) return "her own update";
        if (!MainActivity.interactive(c) && !Keep.plugged(c)) return "asleep on the battery";
        if (!ClipActivity.home(c, Nas.prefs(c).getString("nas", ""))) return "not on the house's Wi-Fi";
        return "";
    }
    private static void hold(Context c) throws InterruptedException {
        String h;
        while (!(h = held(c)).isEmpty()) { if (!"wait".equals(step) || !h.equals(why)) { step = "wait"; why = h; tell(c, true); } Thread.sleep(3000); }
        why = "";
    }

    private static void round(Context c) throws Exception {
        if (!ClipActivity.home(c, Nas.prefs(c).getString("nas", ""))) return;
        Nas.Res r = Nas.fetch(c, "farida/apps.json", 15000, true);
        if (r.code != 200) { why = "the NAS answered " + r.code; return; }
        JSONObject l = new JSONObject(r.text()); SharedPreferences p = Nas.prefs(c);
        String v = l.optString("v"), was = p.getString("apps_v", "");
        if (!l.toString().equals(p.getString("apps_list", ""))) p.edit().putString("apps_list", l.toString()).apply();
        if (!v.equals(was)) { SharedPreferences.Editor e = p.edit().putString("apps_v", v); for (String[] m : MAY) for (String k : new String[]{m[0], "off-" + m[0]}) e.remove("apps_bad_n_" + k).remove("apps_bad_t_" + k).remove("apps_ask_" + k); e.commit(); quietNotices(c); }
        JSONArray off = l.optJSONArray("off"), a = l.optJSONArray("apps");
        tell(c, true); leftovers(c, a);
        for (int i = 0; off != null && i < off.length(); i++) {   // what he doesn't want any more: only what she put there herself
            String id = off.optString(i); String[] m = may(id);
            if (m == null || !hers(c).contains(id)) continue;
            if (has(c, m[2]) == 0) hers(c, id, false);
            else if (!rests(c, "off-" + id)) { hold(c); remove(c, id, m[2]); }
        }
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject x = a.getJSONObject(i); String id = x.optString("id"); String[] m = may(id); long least = x.optLong("code", 0);
            if (m == null || !m[2].equals(x.optString("pkg")) || least <= 0) continue;
            long here = has(c, m[2]);
            if (here >= least || (here == 0 && hers(c).contains(id)) || rests(c, id)) continue;
            doing = id; pct = 0; step = "wait";
            try { hold(c); one(c, id, m, least, x.optInt("mb", 100)); if (here == 0) hers(c, id, true); p.edit().remove("apps_bad_n_" + id).apply(); Diag.add("app " + id + ": installed (" + has(c, m[2]) + ")"); }
            catch (Asks e) { p.edit().putLong("apps_ask_" + id, System.currentTimeMillis()).apply(); why = id + ": Android asks"; Diag.add("app " + id + ": Android asks on the screen and nobody answered; its file is kept"); }
            catch (Exception e) { bad(c, id); why = id + ": " + e.getMessage(); Diag.add("app " + id + ": " + BlackBox.brief(String.valueOf(e.getMessage()))); }
            doing = ""; step = ""; tell(c, true);
        }
    }

    /** Android's question stayed on the screen with no answer: nothing failed, the file stays, and it is asked again after 6 hours */
    private static final class Asks extends Exception { Asks() { super("asks"); } }
    private static boolean asked(Context c, String id) { return System.currentTimeMillis() - Nas.prefs(c).getLong("apps_ask_" + id, 0) < 6 * 3_600_000L; }

    /** the version of it he wants on the tablet, 0 = not on the list */
    private static long least(JSONArray a, String id) {
        for (int i = 0; a != null && i < a.length(); i++) { JSONObject x = a.optJSONObject(i); if (x != null && id.equals(x.optString("id"))) return x.optLong("code", 0); }
        return 0;
    }
    /** he may have said «off» while it came down; the NAS not answering now changes nothing */
    private static boolean wanted(Context c, String id) {
        try { Nas.Res r = Nas.fetch(c, "farida/apps.json", 15000, true); return r.code != 200 || least(new JSONObject(r.text()).optJSONArray("apps"), id) > 0; } catch (Exception e) { return true; }
    }

    /** an installation her restart cut in the middle leaves its file with Android's installer (up to 190 MB): given back; and a file of hers nobody waits for any more goes */
    private static void leftovers(Context c, JSONArray a) {
        for (String[] m : MAY) {
            File f = file(c, m[0]); long want = f.exists() ? least(a, m[0]) : -1;
            if (want == 0 || (want > 0 && has(c, m[2]) >= want)) f.delete();
        }
        try {
            PackageInstaller pi = c.getPackageManager().getPackageInstaller();
            for (PackageInstaller.SessionInfo s : pi.getMySessions())
                for (String[] m : MAY) if (m[2].equals(s.getAppPackageName())) try { pi.abandonSession(s.getSessionId()); Diag.add("app " + m[0] + ": an old installation given up"); } catch (Exception done) { /* it just ended */ }
        } catch (Throwable t) { Diag.add("apps: old installations: " + t.getClass().getSimpleName()); }
    }

    private static File file(Context c, String id) { return new File(c.getFilesDir(), "app-" + id + ".apk"); }
    private static boolean rests(Context c, String id) {
        if (asked(c, id)) return true;
        int n = Nas.prefs(c).getInt("apps_bad_n_" + id, 0);
        return n > 0 && System.currentTimeMillis() - Nas.prefs(c).getLong("apps_bad_t_" + id, 0) < (n == 1 ? 20 : n == 2 ? 60 : 360) * 60_000L;
    }
    private static void bad(Context c, String id) {
        SharedPreferences p = Nas.prefs(c); int n = p.getInt("apps_bad_n_" + id, 0) + 1;
        p.edit().putInt("apps_bad_n_" + id, n).putLong("apps_bad_t_" + id, System.currentTimeMillis()).apply();
        if (n % 3 == 0) file(c, id).delete();   // (a part that never comes to its end: from the beginning)
    }

    private static void one(Context c, String id, String[] m, long least, int mb) throws Exception {
        long room = new StatFs(c.getFilesDir().getPath()).getAvailableBytes();
        if (room < mb * 2_200_000L + 500_000_000L) throw new Exception("no room: " + room / 1_000_000 + " MB free");
        File f = file(c, id);
        for (int go = 0; ; go++) {
            boolean part = f.length() > 0;
            String sha = fetch(c, id, f), no;
            no = check(c, f, m, least, sha);
            if (no.isEmpty()) break;
            f.delete();   // (a part left from another version of it: once more, from its beginning)
            if (!part || go > 0) throw new Exception(no);
        }
        long t0 = SystemClock.elapsedRealtime();
        while (Meet.on() || (MainActivity.talkedWithin(60_000) && SystemClock.elapsedRealtime() - t0 < 20 * 60_000)) { step = "wait"; tell(c, true); Thread.sleep(3000); }   // (installing makes the tablet slow for some seconds)
        if (!wanted(c, id)) { f.delete(); throw new Exception("not wanted any more"); }
        hold(c); step = "inst"; tell(c, true);
        boolean keep = false;
        try { label = labelOf(c, f); install(c, id, m[2], f, least); } catch (Asks e) { keep = true; throw e; } finally { label = ""; if (!keep) f.delete(); }
    }

    /** the name of the app Android may be asking about just now (the file was checked before): AutoTap answers that question too, for this one only */
    static volatile String label = "";
    static boolean asks() { return "ask".equals(step) && !label.isEmpty(); }
    private static String labelOf(Context c, File f) {
        try {
            PackageManager pm = c.getPackageManager(); PackageInfo p = pm.getPackageArchiveInfo(f.getPath(), 0);
            p.applicationInfo.sourceDir = p.applicationInfo.publicSourceDir = f.getPath();
            return String.valueOf(pm.getApplicationLabel(p.applicationInfo)).trim();
        } catch (Throwable t) { return ""; }
    }

    /** the Wi-Fi itself: a file of 190 MB never goes over the SIM, whatever network Android prefers meanwhile. null = no Wi-Fi now */
    static Network wifi(Context c) {
        ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm != null) for (Network n : cm.getAllNetworks()) { NetworkCapabilities k = cm.getNetworkCapabilities(n); if (k != null && (k.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) || k.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET))) return n; }
        return null;
    }

    /** where the file is, asked just before (a mirror's link lives a short while) */
    private static JSONObject link(Context c, String id) throws Exception {
        Nas.Res r = Nas.fetch(c, "farida/apps.json?url=" + id, 40000, true);
        if (r.code != 200) throw new Exception("the NAS answered " + r.code);
        JSONObject l = new JSONObject(r.text()).optJSONObject("link");
        if (l == null || l.optString("url").isEmpty()) throw new Exception(l == null ? "no link" : l.optString("why", "no link"));
        String u = l.optString("url");
        if (!u.startsWith("https://") && !u.startsWith(Nas.prefs(c).getString("nas", "?") + "/")) throw new Exception("a link that isn't https");
        return l;
    }

    /** its file, going on from where it stopped (after a restart of hers too); it stops while she talks or a film is on. → the sum it should have ("" = not known) */
    private static String fetch(Context c, String id, File f) throws Exception {
        JSONObject l = link(c, id); int cuts = 0;
        while (true) {
            hold(c); step = "get"; tell(c, true);
            long have = f.length(), all; boolean whole = false;
            Network net = wifi(c); if (net == null) { Thread.sleep(3000); continue; }   // (hold() says the rest: it isn't at home then)
            HttpURLConnection h = (HttpURLConnection) net.openConnection(new URL(l.getString("url")));
            h.setConnectTimeout(20000); h.setReadTimeout(60000); h.setUseCaches(false); h.setRequestProperty("User-Agent", "Farida"); h.setRequestProperty("Accept-Encoding", "identity");
            if (have > 0) h.setRequestProperty("Range", "bytes=" + have + "-");
            try {
                int code = h.getResponseCode();
                if (code == 416 && have > 0) return l.optString("sha");   // all of it is here already
                if (code != 200 && code != 206) throw new Exception("the maker's server answered " + code);
                if (String.valueOf(h.getContentType()).startsWith("text/")) throw new Exception("a page came instead of the file");
                boolean on = code == 206 && have > 0; if (!on) have = 0;
                all = h.getContentLengthLong() > 0 ? have + h.getContentLengthLong() : 0;
                try (InputStream in = h.getInputStream(); OutputStream out = new FileOutputStream(f, on)) {
                    byte[] b = new byte[1 << 16]; int n; long seen = SystemClock.elapsedRealtime();
                    while ((n = in.read(b)) > 0) {
                        out.write(b, 0, n); have += n;
                        if (have > MOST) { f.delete(); throw new Exception("too big"); }
                        if (all > 0) { int q = (int) (have * 100 / all); if (q != pct) { pct = q; tell(c, false); } }
                        if (MainActivity.talkedWithin(1000) || Away.on() || Meet.on()) break;
                        if (SystemClock.elapsedRealtime() - seen > 10_000) { seen = SystemClock.elapsedRealtime(); if (!held(c).isEmpty()) break; }
                    }
                    whole = n <= 0 && (all == 0 || have >= all);
                }
                if (whole) return l.optString("sha");
                if (held(c).isEmpty() && ++cuts > 8) throw new Exception("cut again and again at " + (have >> 20) + " MB");
            } catch (IOException e) {
                if (++cuts > 8) throw new Exception("cut at " + (f.length() >> 20) + " MB: " + BlackBox.brief(String.valueOf(e)));
                Thread.sleep(4000L * cuts); if (cuts % 3 == 0) l = link(c, id);
            } finally { h.disconnect(); }
        }
    }

    /** is it the very app, from its very maker? "" = yes */
    static String check(Context c, File f, String[] m, long least, String sha) throws Exception {
        if (sha != null && !sha.isEmpty() && !Updater.sha256(f).equals(sha)) return "not the file it should be";
        // (GET_SIGNATURES too: only with it does Android 9 / 10 read, and check, the certificates of a file)
        PackageInfo p = c.getPackageManager().getPackageArchiveInfo(f.getPath(), PackageManager.GET_SIGNATURES | (Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : 0));
        if (p == null) return "not an app Android can read";
        if (!m[2].equals(p.packageName)) return "another app came: " + p.packageName;
        long v = Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
        if (v < least) return "an older one came: " + v;
        Signature[] s = Build.VERSION.SDK_INT >= 28 && p.signingInfo != null ? p.signingInfo.getApkContentsSigners() : p.signatures;
        if (s == null || s.length != 1) return "signed by " + (s == null ? 0 : s.length);
        StringBuilder hx = new StringBuilder();
        for (byte b : java.security.MessageDigest.getInstance("SHA-256").digest(s[0].toByteArray())) hx.append(String.format("%02x", b));
        return hx.toString().equals(m[3]) ? "" : "signed by somebody else";
    }

    private static PendingIntent answer(Context c, int n, String id, String what) {
        Intent i = new Intent(c, AppsReceiver.class).setAction("app." + what + "." + id).putExtra("id", id).putExtra("what", what);
        return PendingIntent.getBroadcast(c, n, i, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
    }
    private static void install(Context c, String id, String pkg, File f, long least) throws Exception {
        PackageInstaller pi = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        sp.setAppPackageName(pkg); sp.setSize(f.length());
        if (Build.VERSION.SDK_INT >= 31) sp.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int n = pi.createSession(sp); boolean ok = false;
        synchronized (SAID) { SAID.remove(id); }
        try (PackageInstaller.Session s = pi.openSession(n)) {
            try (InputStream in = new FileInputStream(f); OutputStream out = s.openWrite("app.apk", 0, f.length())) {
                byte[] b = new byte[1 << 16]; int k; while ((k = in.read(b)) > 0) out.write(b, 0, k);
                s.fsync(out);
            }
            s.commit(answer(c, n, id, "in").getIntentSender()); ok = true;
        } finally { if (!ok) try { pi.abandonSession(n); } catch (Exception ignored) { } }
        int st = said(id, 10 * 60_000);
        if (st == PackageInstaller.STATUS_SUCCESS || has(c, pkg) >= least) return;   // (an update that was refused leaves the older one there: not done)
        if (st == -1000) try { pi.abandonSession(n); } catch (Exception ignored) { }
        if (st == -1000 && "ask".equals(step)) throw new Asks();
        throw new Exception(st == -1000 ? "the installer said nothing" : "the installer said " + st);
    }
    private static void remove(Context c, String id, String pkg) throws Exception {
        synchronized (SAID) { SAID.remove(id); }
        c.getPackageManager().getPackageInstaller().uninstall(pkg, answer(c, 5000 + id.hashCode() % 1000, id, "out").getIntentSender());
        int st = said(id, 2 * 60_000);
        if (has(c, pkg) == 0) hers(c, id, false); else bad(c, "off-" + id);
        Diag.add("app " + id + ": " + (has(c, pkg) == 0 ? "taken away" : "not taken away (" + st + ")"));
    }
    private static int said(String id, long ms) throws InterruptedException {
        long end = SystemClock.elapsedRealtime() + ms;
        synchronized (SAID) {
            while (!SAID.containsKey(id)) { long left = end - SystemClock.elapsedRealtime(); if (left <= 0) return -1000; SAID.wait(left); }
            return SAID.get(id);
        }
    }
    /** the installer's answer (AppsReceiver) */
    static void said(Context c, String id, int st, String msg) {
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) { step = "ask"; tell(c, true); Diag.add("app " + id + ": Android asks on the screen"); return; }
        if (st != PackageInstaller.STATUS_SUCCESS) Diag.add("app " + id + ": the installer said " + st + " " + (msg == null ? "" : msg));
        synchronized (SAID) { SAID.put(id, st); SAID.notifyAll(); }
    }

    /** the apps' notices make no sound on her tablet (she is asleep at night with the screen on). Once: he can turn them up again */
    private static void quietNotices(Context c) {
        SharedPreferences p = Nas.prefs(c); if (p.getBoolean("apps_hush", false)) return;
        try { ((AudioManager) c.getSystemService(Context.AUDIO_SERVICE)).setStreamVolume(AudioManager.STREAM_NOTIFICATION, 0, 0); }
        catch (Throwable t) { Diag.add("apps: the notices' sound: " + t.getClass().getSimpleName()); }
        p.edit().putBoolean("apps_hush", true).apply();
    }
}
