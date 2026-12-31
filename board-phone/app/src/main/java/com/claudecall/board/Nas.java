package com.claudecall.board;

import android.content.Context;
import android.content.SharedPreferences;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.URL;
import java.security.SecureRandom;
import java.util.Collections;

/** The NAS on the home Wi-Fi (its LAN door, found by /cc/ping on the phone's own /24 and kept), else its Tailscale address
 *  (what /cc/ping told) when the phone has the Tailscale app on. Never the outside door: the board is the house's. */
final class Nas {
    static final int PORT = 8973;
    private static final Object LOCK = new Object();
    private static long lastFind;

    static final class Res { int code; String text = ""; String via = ""; boolean sent; byte[] bin; }

    static final long MAX_APK = 150L * 1024 * 1024;   // (Dec 30: the one-for-all build is ~80 MB; was 40 MB in memory)
    static final long SPARE = 50L * 1024 * 1024;      // left free on the phone after the file
    static volatile long dlGot, dlTotal;               // (Dec 31: the new build coming down, for «فريدة الجديدة بتنزل» and its percent)

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("board", Context.MODE_PRIVATE); }

    /** its own random key (made once, kept on the phone only) */
    static String key(Context c) {
        String k = prefs(c).getString("key", "");
        if (k.matches("[0-9a-f]{64}")) return k;
        byte[] b = new byte[32]; new SecureRandom().nextBytes(b);
        StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x & 0xff));
        prefs(c).edit().putString("key", s.toString()).apply();
        return s.toString();
    }

    static int build(Context c) { try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode; } catch (Exception e) { return 0; } }

    static Res call(Context c, String method, String path, String body) { return call(c, method, path, body, false); }

    /** bin: the answer's bytes whole (its own new build from the house, Dec 29: never the internet on the home Wi-Fi) */
    static Res call(Context c, String method, String path, String body, boolean bin) { return call(c, method, path, body, bin, null); }

    /** to: a big file written to disk piece by piece, resumed from what it holds (Range), never whole in memory */
    static Res call(Context c, String method, String path, String body, boolean bin, java.io.File to) {
        if (to != null) bin = true;
        String lan = prefs(c).getString("nas", ""), raw = prefs(c).getString("ts", ""), pre = local24();
        if (pre == null || !lan.startsWith("http://" + pre)) lan = "";   // the home Wi-Fi door only on the same /24 it was found on
        Res r = null;
        // his rule 1 (Dec 30): on the house Wi-Fi straight to the house, never Tailscale; Tailscale only when this Wi-Fi isn't the house's
        if (!lan.isEmpty()) {
            r = http(c, lan + path, method, body, 2500, bin, to);
            if (r.code > 0) { r.via = "lan"; return r; }
            if (r.sent) { r.via = "none"; return r; }   // a change that may have reached the house is never sent twice
        }
        if (pre != null && !notHouse(c, pre)) {   // (no door known here, or it stopped answering: is the house on this Wi-Fi?)
            String f = find(c, true);
            if (f.startsWith("http://" + pre) && !f.equals(lan)) {
                r = http(c, f + path, method, body, 2500, bin, to);
                if (r.code > 0) { r.via = "lan"; return r; }
                if (r.sent) { r.via = "none"; return r; }
            }
        }
        String own = raw.isEmpty() ? "" : Ts.base(raw);   // the app's own Tailscale (build 6), then the Tailscale app's way (the raw address)
        String[] tries = {own, raw};
        for (int k = 0; k < tries.length; k++) {
            String b = tries[k];
            if (b.isEmpty()) continue;
            r = http(c, b + path, method, body, 10000, bin, to);
            if (k == 0 && !bin) { if (r.code > 0) Ts.reached(); else Ts.missed(); }
            if (r.code > 0) { r.via = "ts"; return r; }
            if (r.sent || bin) { r.via = "none"; return r; }   // (never twice; a big file cut on its way is not fetched again the other way)
        }
        if (r == null) { r = new Res(); }
        r.via = "none";
        return r;
    }

    /** this Wi-Fi (its /24) was looked over in the last hour and the house isn't on it */
    static boolean notHouse(Context c, String pre) {
        return pre.equals(prefs(c).getString("nh", "")) && System.currentTimeMillis() - prefs(c).getLong("nhAt", 0) < 3600_000;
    }

    /** the door at b proves it is the house (Dec 30): HMAC(her phone's own secret, "hi|"+nonce); with no secret yet, any house-like answer */
    static boolean proves(Context c, String b) {
        String uk = prefs(c).getString("uk", "");
        if (!uk.matches("[0-9a-f]{64}")) return true;
        byte[] nb = new byte[16]; new SecureRandom().nextBytes(nb);
        StringBuilder n = new StringBuilder(); for (byte x : nb) n.append(String.format("%02x", x & 0xff));
        Res r = http(c, b + "/board/hi?n=" + n, "GET", null, 2500);
        if (r.code != 200) return false;
        try {
            String p = new org.json.JSONObject(r.text).optString("p", "");
            return p.matches("[0-9a-f]{64}") && java.security.MessageDigest.isEqual(p.getBytes("UTF-8"), Ui.hmac(uk, "hi|" + n).getBytes("UTF-8"));
        } catch (Exception e) { return false; }
    }

    static Res http(Context c, String url, String method, String body, int ms) { return http(c, url, method, body, ms, false); }

    static Res http(Context c, String url, String method, String body, int ms, boolean bin) { return http(c, url, method, body, ms, bin, null); }

    static Res http(Context c, String url, String method, String body, int ms, boolean bin, java.io.File to) {
        Res r = new Res();
        HttpURLConnection h = null;
        try {
            h = (HttpURLConnection) new URL(url).openConnection();
            h.setConnectTimeout(ms); h.setReadTimeout(ms + 4000);
            if (to != null) { r.code = toFile(h, to); return r; }
            h.setRequestMethod("POST".equals(method) ? "POST" : "GET");
            if (url.contains("/board/")) { h.setRequestProperty("X-Board-Key", key(c)); h.setRequestProperty("X-Board-V", String.valueOf(build(c))); h.setRequestProperty("X-Board-P", Place.word(c)); }   // (its build: the house says which one her phone has)   // its key to the board alone, never to the Wi-Fi's search
            if ("POST".equals(method)) {
                byte[] b = (body == null ? "{}" : body).getBytes("UTF-8");
                h.setDoOutput(true); h.setRequestProperty("Content-Type", "application/json");
                h.setFixedLengthStreamingMode(b.length);
                try (OutputStream o = h.getOutputStream()) { o.write(b); }
                r.sent = true;
            }
            r.code = h.getResponseCode();
            InputStream in = r.code >= 400 ? h.getErrorStream() : h.getInputStream();
            if (in != null) {
                ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n;
                int max = bin ? 40 * 1024 * 1024 : 512 * 1024;
                while ((n = in.read(buf)) > 0 && o.size() < max) o.write(buf, 0, n);
                in.close(); if (bin && r.code == 200) r.bin = o.toByteArray(); else r.text = o.toString("UTF-8");
            }
        } catch (Exception e) { r.code = 0; }
        finally { if (h != null) h.disconnect(); }
        return r;
    }

    /** GET into the file `to`, going on from its length (Range: bytes=N-); 200 = the whole file there, 0 = cut (what came is kept).
     *  A server that ignores Range (200 to a Range) starts it again from the start. Refused when it is too big or the phone too full. */
    static int toFile(HttpURLConnection h, java.io.File to) throws Exception {
        long have = to.exists() ? to.length() : 0;
        if (have > 0) h.setRequestProperty("Range", "bytes=" + have + "-");
        h.setRequestProperty("Accept-Encoding", "identity");
        int code = h.getResponseCode();
        if (code == 416) return 200;   // (it holds the whole file already: its sha256 says if it is right)
        boolean append = code == 206;
        if (code != 200 && !append) return code;   // (the house answered: never another way on its Wi-Fi)
        if (append && !String.valueOf(h.getHeaderField("Content-Range")).startsWith("bytes " + have + "-")) { to.delete(); return 0; }   // (not the piece asked for: from the start next time)
        long len = h.getContentLengthLong(), total = len < 0 ? -1 : (append ? have : 0) + len;
        if (total > MAX_APK) throw new Exception("too big");
        java.io.File dir = to.getAbsoluteFile().getParentFile();
        if (len > 0 && dir != null && dir.getUsableSpace() < len + total + SPARE) throw new Exception("no room");   // (the installer makes its own copy too)
        if (!append) have = 0;
        dlGot = have; dlTotal = Math.max(0, total);
        try (InputStream in = h.getInputStream(); java.io.FileOutputStream o = new java.io.FileOutputStream(to, append)) {
            byte[] b = new byte[65536]; int n; long got = have;
            while ((n = in.read(b)) > 0) {
                got += n; if (got > MAX_APK) throw new Exception("too big");
                o.write(b, 0, n); dlGot = got;
            }
            o.getFD().sync();
            if (total > 0 && got < total) return 0;   // (cut short: the rest next time)
        }
        return 200;
    }

    /** the phone is on a Wi-Fi now (not mobile data, not its own hotspot over mobile data) */
    static boolean onWifi(Context c) {
        try {
            android.net.ConnectivityManager cm = (android.net.ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
            android.net.NetworkCapabilities nc = cm.getNetworkCapabilities(cm.getActiveNetwork());
            return nc != null && nc.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI);
        } catch (Exception e) { return false; }
    }

    /** "a.b.c." of the phone's own Wi-Fi address (a private one), null on mobile data */
    static String local24() {
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                String nm = n.getName();
                if (!(nm.startsWith("wlan") || nm.startsWith("eth") || nm.startsWith("ap"))) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                    String ip = a.getHostAddress();
                    return ip.substring(0, ip.lastIndexOf('.') + 1);
                }
            }
        } catch (Exception ignored) { }
        return null;
    }

    /** the house's Tailscale address said by a Wi-Fi answer (Dec 30, Koky's `tsTake`): the first one is kept; a different one
     *  replaces it only when the kept one no longer answers as the house through the app's own Tailscale and the new one does
     *  (anybody on a Wi-Fi could otherwise write a wrong 100.x and cut her way home from outside) */
    static void tsTake(Context c, String said) {
        if (said == null || said.isEmpty()) return;
        String have = prefs(c).getString("ts", "");
        if (said.equals(have)) return;
        if (have.isEmpty()) { prefs(c).edit().putString("ts", said).apply(); return; }
        if (house(c, have)) return;
        if (house(c, said)) prefs(c).edit().putString("ts", said).apply();
    }
    private static boolean house(Context c, String ts) {
        String b = Ts.base(ts);
        if (b.isEmpty()) return false;
        Res r = http(c, b + "/cc/ping", "GET", null, 8000);
        return r.code == 200 && r.text.contains("\"ok\"") && r.text.contains("\"agent\"");
    }

    /** asks /cc/ping on the phone's /24, 64 at a time, at most once in 30 s; the NAS's Tailscale address comes with its answer */
    static String find(Context c) { return find(c, false); }

    static String find(Context c, boolean fresh) {
        String pre = local24();
        if (pre == null) return "";
        synchronized (LOCK) {
            long now = System.currentTimeMillis();
            if (now - lastFind < 180000) { String s0 = prefs(c).getString("nas", ""); return fresh && !s0.startsWith("http://" + pre) ? "" : s0; }
            lastFind = now;
            final String[] found = {""}, tsSaid = {""};
            java.util.concurrent.ExecutorService ex = java.util.concurrent.Executors.newFixedThreadPool(64);
            for (int i = 1; i < 255; i++) {
                final String b = "http://" + pre + i + ":" + PORT;
                ex.execute(() -> {
                    if (!found[0].isEmpty()) return;
                    Res r = http(c, b + "/cc/ping", "GET", null, 1500);
                    if (r.code == 200 && r.text.contains("\"ok\"") && r.text.contains("\"agent\"") && proves(c, b)) synchronized (found) {   // (a door that can't prove it is the house is no door)
                        if (found[0].isEmpty()) {
                            found[0] = b;
                            try {
                                String ts = new org.json.JSONObject(r.text).optString("ts", "");
                                if (ts.matches("http://100\\.[0-9.]+:[0-9]+")) tsSaid[0] = ts;
                            } catch (Exception ignored) { }
                        }
                    }
                });
            }
            ex.shutdown();
            try { ex.awaitTermination(20, java.util.concurrent.TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
            ex.shutdownNow();
            if (!found[0].isEmpty()) prefs(c).edit().putString("nas", found[0]).remove("nh").apply();
            else prefs(c).edit().putString("nh", pre).putLong("nhAt", now).apply();   // (not the house's Wi-Fi: Tailscale at once for an hour)
            tsTake(c, tsSaid[0]);
            return found[0];
        }
    }
}
