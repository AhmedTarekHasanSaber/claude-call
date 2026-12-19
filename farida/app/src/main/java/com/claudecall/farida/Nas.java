package com.claudecall.farida;

import android.content.Context;
import android.content.SharedPreferences;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.SecureRandom;

/**
 * The house's NAS on the home Wi-Fi: found by itself (no address to type, like the phone app's Lan.find), and the one
 * place Farida takes everything from (weather, cameras, her own updates). The tablet never calls the internet itself.
 */
final class Nas {
    static final int PORT = 8973;
    private static final Object LOCK = new Object();
    private static long lastFind;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("farida", Context.MODE_PRIVATE); }

    /** The NAS base: the home Wi-Fi first ("http://a.b.c.d:8973", found again when the saved one stops answering), else
     *  the NAS's Tailscale address through her own node (Dec 19: the tablet goes out with him; Ts). "" = neither. */
    static String base(Context c) {
        String b = prefs(c).getString("nas", "");
        if (!b.isEmpty()) return b;
        String t = tsBase(c);
        if (t.isEmpty()) return find(c);
        // out of the house: Tailscale at once, and the Wi-Fi looked at again in the background (home again?)
        if (System.currentTimeMillis() - lastFind > 3 * 60_000) { final Context a = c.getApplicationContext(); new Thread(() -> find(a)).start(); }
        return t;
    }

    /** The NAS's address on his tailnet: what the NAS said in /cc/ping ("ts"), else config.json's nasTailscale (the
     *  phone app's own file, copied into her assets at build time). */
    static String tsTarget(Context c) {
        String t = prefs(c).getString("ts", "");
        if (t.matches("http://100\\.[0-9.]+:[0-9]+")) return t;
        try (InputStream in = c.getAssets().open("voice/config.json")) {
            ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n;
            while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
            t = new org.json.JSONObject(o.toString("UTF-8")).optString("nasTailscale", "");
            return t.matches("http://100\\.[0-9.]+:[0-9]+") ? t : "";
        } catch (Exception e) { return ""; }
    }

    static String tsBase(Context c) { return Ts.base(tsTarget(c)); }

    static boolean viaTs(String base) { return base.startsWith("http://127.0.0.1:"); }

    /** Her own random key (made once): the NAS gives the cameras' links only to the tablet it paired with. */
    static String key(Context c) {
        SharedPreferences p = prefs(c);
        String k = p.getString("key", "");
        if (k.length() < 32) {
            byte[] r = new byte[32];
            new SecureRandom().nextBytes(r);
            StringBuilder sb = new StringBuilder();
            for (byte x : r) sb.append(String.format("%02x", x));
            k = sb.toString();
            p.edit().putString("key", k).apply();
        }
        return k;
    }

    /** Asks /cc/ping on every address of the tablet's own /24, 64 at a time; at most once a minute. */
    static String find(Context c) {
        synchronized (LOCK) {
            String saved = prefs(c).getString("nas", "");
            if (!saved.isEmpty() && System.currentTimeMillis() - lastFind < 60000) return saved;
            if (System.currentTimeMillis() - lastFind < 60000) return "";
            lastFind = System.currentTimeMillis();
            String pre = null;
            try {
                for (java.net.NetworkInterface ni : java.util.Collections.list(java.net.NetworkInterface.getNetworkInterfaces())) {
                    if (!ni.isUp() || ni.isLoopback()) continue;
                    for (java.net.InetAddress a : java.util.Collections.list(ni.getInetAddresses())) {
                        if (!(a instanceof java.net.Inet4Address) || !a.isSiteLocalAddress()) continue;
                        String ip = a.getHostAddress();
                        if (ni.getName().startsWith("wlan") || pre == null) pre = ip.substring(0, ip.lastIndexOf('.') + 1);
                    }
                }
            } catch (Exception ignored) { }
            if (pre == null) return "";
            final String p = pre;
            final String[] found = {""};
            java.util.concurrent.ExecutorService ex = java.util.concurrent.Executors.newFixedThreadPool(64);
            for (int i = 1; i < 255; i++) {
                final String b = "http://" + p + i + ":" + PORT;
                ex.execute(() -> {
                    if (!found[0].isEmpty()) return;
                    Res r = get(b + "/cc/ping", 1500, null);
                    if (r.code == 200 && r.text().contains("\"ok\"")) synchronized (found) {
                        if (found[0].isEmpty()) found[0] = b;
                        try {   // the NAS's own Tailscale address, for when she is out of the house
                            String ts = new org.json.JSONObject(r.text()).optString("ts", "");
                            if (ts.matches("http://100\\.[0-9.]+:[0-9]+")) prefs(c).edit().putString("ts", ts).apply();
                        } catch (Exception ignored) { }
                    }
                });
            }
            ex.shutdown();
            try { ex.awaitTermination(20, java.util.concurrent.TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
            ex.shutdownNow();
            if (!found[0].isEmpty()) prefs(c).edit().putString("nas", found[0]).apply();
            return found[0];
        }
    }

    /** The saved address stopped answering: forget it so the next call looks again. */
    static void forget(Context c, String b) {
        if (b.equals(prefs(c).getString("nas", ""))) prefs(c).edit().remove("nas").apply();
    }

    static final class Res {
        int code; byte[] body = new byte[0]; String type = "application/json";
        boolean ts;   // answered (or not) over Tailscale, out of the house
        String text() { try { return new String(body, "UTF-8"); } catch (Exception e) { return ""; } }
    }

    static Res get(String url, int timeoutMs, String key) {
        Res r = new Res();
        HttpURLConnection h = null;
        try {
            h = (HttpURLConnection) new URL(url).openConnection();
            h.setConnectTimeout(Math.min(timeoutMs, 4000)); h.setReadTimeout(timeoutMs);
            h.setUseCaches(false);
            if (key != null) h.setRequestProperty("X-Farida-Key", key);
            r.code = h.getResponseCode();
            if (h.getContentType() != null) r.type = h.getContentType();
            InputStream in = r.code < 400 ? h.getInputStream() : h.getErrorStream();
            if (in != null) {
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                byte[] buf = new byte[16384]; int n;
                while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
                in.close();
                r.body = o.toByteArray();
            }
        } catch (Exception e) {
            r.code = 0;
        } finally {
            if (h != null) h.disconnect();
        }
        return r;
    }

    /** A JSON POST to the NAS (Farida 2: /farida/cmd, /farida/devices), with her key. code 0 = no answer. */
    static Res post(Context c, String path, String json, int timeoutMs) { return post(c, path, json, timeoutMs, "POST"); }

    /** The same with another method (PUT /farida/people, phase 2). */
    static Res post(Context c, String path, String json, int timeoutMs, String method) {
        String b = base(c);
        Res r = new Res();
        if (b.isEmpty()) return r;
        HttpURLConnection h = null;
        try {
            byte[] body = (json == null ? "{}" : json).getBytes("UTF-8");
            h = (HttpURLConnection) new URL(b + "/" + path).openConnection();
            h.setConnectTimeout(Math.min(timeoutMs, 4000)); h.setReadTimeout(timeoutMs);
            h.setUseCaches(false); h.setDoOutput(true); h.setRequestMethod(method);
            h.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            h.setRequestProperty("X-Farida-Key", key(c));
            h.setFixedLengthStreamingMode(body.length);
            try (java.io.OutputStream o = h.getOutputStream()) { o.write(body); }
            r.code = h.getResponseCode();
            if (h.getContentType() != null) r.type = h.getContentType();
            InputStream in = r.code < 400 ? h.getInputStream() : h.getErrorStream();
            if (in != null) {
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                byte[] buf = new byte[16384]; int n;
                while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
                in.close();
                r.body = o.toByteArray();
            }
        } catch (Exception e) {
            r.code = 0;
        } finally {
            if (h != null) h.disconnect();
        }
        r.ts = viaTs(b);
        if (r.code == 0) { if (r.ts) Ts.forgetForward(); else forget(c, b); }   // the next call looks again (a POST is never sent twice by itself)
        return r;
    }

    /** A path on the NAS (e.g. "farida/home.json?v=1"); looks for the NAS again once when the saved one is gone. */
    static Res fetch(Context c, String path, int timeoutMs, boolean withKey) {
        String b = base(c), k = withKey ? key(c) : null;
        if (b.isEmpty()) return new Res();
        Res r = get(b + "/" + path, timeoutMs, k);
        r.ts = viaTs(b);
        if (r.code == 0 && r.ts) Ts.forgetForward();
        if (r.code == 0 && !r.ts) {   // the Wi-Fi NAS stopped answering: Tailscale (out of the house?), else look again
            forget(c, b);
            String t = tsBase(c);
            String b2 = t.isEmpty() ? find(c) : t;
            if (!b2.isEmpty() && !b2.equals(b)) { r = get(b2 + "/" + path, timeoutMs, k); r.ts = viaTs(b2); }
        }
        return r;
    }
}
