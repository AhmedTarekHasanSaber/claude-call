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

    /** where the last NAS answer came from: "lan" (the home Wi-Fi), "ts" (Tailscale: out of the house) or "none";
     *  a cached fact for her heartbeat and the page (build 8) */
    static volatile String via = "none";
    static volatile long viaAt;
    /** the house's Wi-Fi address didn't answer on this network: Tailscale only for 10 min (Dec 20: his office's Wi-Fi
     *  is a Wi-Fi too, and may even use the house's numbers) */
    private static volatile long lanFailAt;
    private static volatile String lanFailNet = "";
    private static volatile long emptyScanAt;
    private static volatile String emptyScan24 = "";

    /** The NAS base: the house's Wi-Fi address when she is on a network with the house's numbers and it answered lately
     *  ("http://a.b.c.d:8973"), else the NAS's Tailscale address through her own node (Dec 19: the tablet goes out with
     *  him; Ts); a search of the Wi-Fi only when there is no Tailscale at all (the first setup at home). "" = neither.
     *  Called on background threads only (never from a JS bridge method: a search can take 20 s). */
    static String base(Context c) {
        try { Ts.netIs(netId(c)); } catch (Throwable ignored) { }
        String b = prefs(c).getString("nas", "");
        if (!b.isEmpty() && prefs(c).getString("home24", "").isEmpty()) {   // (builds ≤ 7 saved only the address)
            String p24 = net24(b);
            if (p24 != null) prefs(c).edit().putString("home24", p24).apply();
        }
        boolean here = !b.isEmpty() && onNetOf(c, b);
        if (here && !lanFailedHere(c)) return b;
        String t = tsBase(c);
        if (!t.isEmpty()) return t;
        if (here) return b;          // no Tailscale: the Wi-Fi address is all there is
        return find(c);              // no address yet (or another network) and no Tailscale: look on this Wi-Fi
    }

    /** "a.b.c." of an "http://a.b.c.d:port" address */
    static String net24(String b) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("^http://(\\d+\\.\\d+\\.\\d+\\.)\\d+:").matcher(b == null ? "" : b);
        return m.find() ? m.group(1) : null;
    }

    /** the tablet's own /24 on its Wi-Fi / cable ("a.b.c."), null on mobile data or when it can't be read. Local only. */
    static String local24() {
        String pre = null;
        try {
            for (java.net.NetworkInterface ni : java.util.Collections.list(java.net.NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                String nn = ni.getName();
                if (nn.startsWith("rmnet") || nn.startsWith("ccmni") || nn.startsWith("tun") || nn.startsWith("ppp")) continue;   // mobile data / VPN: not the house
                for (java.net.InetAddress a : java.util.Collections.list(ni.getInetAddresses())) {
                    if (!(a instanceof java.net.Inet4Address) || !a.isSiteLocalAddress()) continue;
                    String ip = a.getHostAddress();
                    if (nn.startsWith("wlan") || nn.startsWith("eth") || pre == null) pre = ip.substring(0, ip.lastIndexOf('.') + 1);
                }
            }
        } catch (Exception ignored) { }
        return pre;
    }

    /** on a Wi-Fi / cable whose numbers are the saved NAS address's (mobile data or another network: no) */
    static boolean onNetOf(Context c, String b) {
        if (!Diag.localNet(c)) return false;
        String pre = local24(), want = net24(b);
        return pre != null && pre.equals(want);
    }

    private static String netId(Context c) { return Diag.net(c) + "|" + local24(); }
    private static boolean lanFailedHere(Context c) {
        return System.currentTimeMillis() - lanFailAt < 10 * 60_000 && netId(c).equals(lanFailNet);
    }
    static void lanFailed(Context c) { lanFailAt = System.currentTimeMillis(); lanFailNet = netId(c); }

    /** the NAS said where it is on the house's Wi-Fi (its answer to her report, which comes over Tailscale too) */
    static void learnLan(Context c, String lan) {
        if (lan == null || !lan.matches("http://(10|172|192)\\.[0-9.]+:" + PORT)) return;
        String p24 = net24(lan);
        if (p24 == null) return;
        SharedPreferences p = prefs(c);
        if (lan.equals(p.getString("nas", "")) && p24.equals(p.getString("home24", ""))) return;
        p.edit().putString("nas", lan).putString("home24", p24).apply();
        lanFailAt = 0;
    }

    static void saw(Res r) { if (r.code > 0) { via = r.ts ? "ts" : "lan"; viaAt = System.currentTimeMillis(); } else if (System.currentTimeMillis() - viaAt > 10 * 60_000) via = "none"; }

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

    /** Asks /cc/ping on every address of the tablet's own /24, 64 at a time. Only on a Wi-Fi / a cable (on mobile data
     *  the /24 is the carrier's), only when she has no Tailscale way to the NAS (base / fetch decide), at most once a
     *  minute, and a network where it found nothing isn't searched again for 30 min (Dec 20: a Wi-Fi that isn't the
     *  house's, like his office's, is never searched over and over; the NAS tells her its address itself, Diag). */
    static String find(Context c) {
        if (!Diag.localNet(c)) return "";
        String pre = local24();
        if (pre == null) return "";
        synchronized (LOCK) {
            long now = System.currentTimeMillis();
            if (now - lastFind < 60000) return prefs(c).getString("nas", "");
            if (pre.equals(emptyScan24) && now - emptyScanAt < 30 * 60_000) return "";
            // another Wi-Fi than the house's: never searched once she knows the house's numbers and has a Tailscale way
            String home24 = prefs(c).getString("home24", "");
            if (!home24.isEmpty() && !home24.equals(pre) && !tsTarget(c).isEmpty()) return "";
            lastFind = now;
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
            if (!found[0].isEmpty()) { prefs(c).edit().putString("nas", found[0]).putString("home24", p).apply(); lanFailAt = 0; }
            else { emptyScan24 = p; emptyScanAt = System.currentTimeMillis(); }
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
        if (r.code == 0) { if (r.ts) Ts.forgetForward(); else lanFailed(c); }   // the next call goes the other way (a POST is never sent twice by itself)
        saw(r);
        return r;
    }

    /** A path on the NAS (e.g. "farida/home.json?v=1"); looks for the NAS again once when the saved one is gone. */
    static Res fetch(Context c, String path, int timeoutMs, boolean withKey) {
        String b = base(c), k = withKey ? key(c) : null;
        // the cameras answer on the house's Wi-Fi only: there, always the Wi-Fi address (even right after a miss)
        String saved = prefs(c).getString("nas", "");
        if (path.startsWith("farida/cams.json") && !saved.isEmpty() && onNetOf(c, saved)) b = saved;
        if (b.isEmpty()) { saw(new Res()); return new Res(); }
        Res r = get(b + "/" + path, timeoutMs, k);
        r.ts = viaTs(b);
        if (r.code == 0 && r.ts) { Ts.forgetForward(); Ts.missed(); }
        else if (r.ts) Ts.reached();
        if (r.code == 0 && !r.ts) {   // the Wi-Fi NAS didn't answer: Tailscale (out of the house?), else look on this Wi-Fi
            lanFailed(c);
            String t = tsBase(c);
            String b2 = t;
            if (t.isEmpty()) { forget(c, b); b2 = find(c); }
            if (!b2.isEmpty() && !b2.equals(b)) { r = get(b2 + "/" + path, timeoutMs, k); r.ts = viaTs(b2); if (r.ts) { if (r.code == 0) Ts.missed(); else Ts.reached(); } }
            else if (t.isEmpty() && Ts.running()) Ts.missed();   // Running, yet no way to the NAS through it
        }
        saw(r);
        return r;
    }
}
