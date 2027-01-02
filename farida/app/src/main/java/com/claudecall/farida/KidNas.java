package com.claudecall.farida;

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
final class KidNas {
    static final int PORT = 8973;
    private static final Object LOCK = new Object();
    private static long lastFind;
    private static String lastFound = "";   // (what the last look found on this network: "" = no house here)

    static final class Res { int code; String text = ""; String via = ""; boolean sent; }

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

    static Res call(Context c, String method, String path, String body) {
        String lan = prefs(c).getString("nas", ""), raw = prefs(c).getString("ts", ""), pre = local24();
        if (Kind.tv(c)) raw = ""; else if (raw.isEmpty()) raw = Nas.tsOwn(c);   // (Jan 1, 2027: a device that was never at home knows the address her APK came with)
        if (lan.isEmpty() && pre != null && !prefs(c).getBoolean("paired", false)) lan = find(c);   // (being linked on a Wi-Fi: the house is looked for there first, his rule «at home never through Tailscale»)
        if (pre == null || !lan.startsWith("http://" + pre)) lan = "";   // the home Wi-Fi door only on the same /24 it was found on
        // his rule (Dec 30): on the house Wi-Fi the LAN door alone, never Tailscale; Tailscale only on mobile data or another Wi-Fi
        if (!lan.isEmpty()) {
            Res r0 = http(c, lan + path, method, body, 2500);
            if (r0.code > 0) { r0.via = "lan"; return r0; }
            if (r0.sent) { r0.via = "none"; return r0; }
            String f0 = find(c);
            if (!f0.isEmpty()) { r0 = http(c, f0 + path, method, body, 2500); r0.via = r0.code > 0 ? "lan" : "none"; return r0; }
            // no house anywhere on this Wi-Fi: the same /24 somewhere else, not hers, so her Tailscale below (Koky's app had this)
        }
        String own = raw.isEmpty() ? "" : Ts.base(raw);   // the app's own Tailscale (build 6), then the Tailscale app's way (the raw address)
        String[] tries = {"", own, raw};
        Res r = null;
        for (int k = 0; k < tries.length; k++) {
            String b = tries[k];
            if (b.isEmpty()) continue;
            r = http(c, b + path, method, body, k > 0 ? 10000 : 2500);
            if (k == 1) { if (r.code > 0) Ts.reached(); else Ts.missed(); }
            if (r.code > 0) { r.via = k > 0 ? "ts" : "lan"; return r; }
            if (r.sent) { r.via = "none"; return r; }   // a change that may have reached the house is never sent twice
        }
        String f = find(c);
        if (!f.isEmpty() && !f.equals(lan)) { r = http(c, f + path, method, body, 2500); if (r.code > 0) { r.via = "lan"; return r; } }
        if (r == null) { r = new Res(); }
        r.via = "none";
        return r;
    }

    static Res http(Context c, String url, String method, String body, int ms) {
        Res r = new Res();
        HttpURLConnection h = null;
        try {
            h = TsWay.open(url);
            h.setConnectTimeout(ms); h.setReadTimeout(ms + 4000);
            h.setRequestMethod("POST".equals(method) ? "POST" : "GET");
            if (url.contains("/board/") || url.contains("/pal/")) { h.setRequestProperty("X-Board-Key", key(c)); h.setRequestProperty("X-Board-V", String.valueOf(build(c))); h.setRequestProperty("X-Board-P", KidPlace.word(c)); h.setRequestProperty("X-Board-App", Kid.who(c)); }   // (which app: the house can tell a child's phone from Heba's)   // (its build: the house says which one her phone has)   // its key to the board alone, never to the Wi-Fi's search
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
                while ((n = in.read(buf)) > 0 && o.size() < 512 * 1024) o.write(buf, 0, n);
                in.close(); r.text = o.toString("UTF-8");
            }
        } catch (Exception e) { r.code = 0; }
        finally { if (h != null) h.disconnect(); }
        return r;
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

    /** he pressed «اربطيني» again: a look that found nothing isn't taken for an answer (Jan 1, 2027: three minutes of «مش لاقية البيت» whatever he did meanwhile) */
    static void fresh() { synchronized (LOCK) { lastFind = 0; } }

    /** asks /cc/ping on the phone's /24, 64 at a time, at most once in 30 s; the NAS's Tailscale address comes with its answer */
    static String find(Context c) {
        String pre = local24();
        if (pre == null) return "";
        synchronized (LOCK) {
            long now = System.currentTimeMillis();
            if (now - lastFind < 180000) return lastFound;
            lastFind = now;
            final String[] found = {""}, said = {""};
            java.util.concurrent.ExecutorService ex = java.util.concurrent.Executors.newFixedThreadPool(64);
            for (int i = 1; i < 255; i++) {
                final String b = "http://" + pre + i + ":" + PORT;
                ex.execute(() -> {
                    if (!found[0].isEmpty()) return;
                    Res r = http(c, b + "/cc/ping", "GET", null, 1500);
                    if (r.code == 200 && r.text.contains("\"ok\"") && r.text.contains("\"agent\"")) synchronized (found) {
                        if (found[0].isEmpty()) found[0] = b;
                        try {
                            String ts = new org.json.JSONObject(r.text).optString("ts", "");
                            if (ts.matches("http://100\\.[0-9.]+:[0-9]+")) said[0] = ts;
                        } catch (Exception ignored) { }
                    }
                });
            }
            ex.shutdown();
            try { ex.awaitTermination(20, java.util.concurrent.TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
            ex.shutdownNow();
            lastFound = found[0];
            String have = prefs(c).getString("ts", "");   // (the first house's address is kept; another one takes its place only when the kept one no longer answers as the house and the new one does: Nas.tsTake)
            if (!said[0].isEmpty() && !said[0].equals(have) && (have.isEmpty() || !Nas.house(have) && Nas.house(said[0]))) prefs(c).edit().putString("ts", said[0]).apply();
            if (!found[0].isEmpty()) prefs(c).edit().putString("nas", found[0]).apply();
            return found[0];
        }
    }
}
