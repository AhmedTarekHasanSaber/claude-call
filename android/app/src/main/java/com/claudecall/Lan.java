package com.claudecall;

import android.content.Context;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** The house without internet: the NAS's own server on the home Wi-Fi (agent.py lan_get / lan_post).
 *  Only plain http to a private address (the NAS), the same signed messages as on ntfy. */
public class Lan {
    /** http://10.x / 172.16-31.x / 192.168.x, or the NAS's Tailscale address (100.64-127.x), with a port, nothing else. */
    static boolean allowed(String url) {
        return url != null && (url.matches("^http://(10\\.\\d+|172\\.(1[6-9]|2\\d|3[01])|192\\.168|100\\.(6[4-9]|[7-9]\\d|1[01]\\d|12[0-7]))\\.\\d+\\.\\d+:\\d+/cc/.*")
            || url.matches("^http://127\\.0\\.0\\.1:\\d+/cc/.*"));   // the app's own Tailscale (Ts.base) passing it on
    }

    /** Away from home (he asked, Dec 12): the phone and the NAS are on his Tailscale, so a call to the NAS's Wi-Fi
     *  address that doesn't answer goes to its Tailscale address (from the heartbeat, `ts`) instead; for a minute
     *  after the Wi-Fi one failed it goes there at once (a private address off the Wi-Fi only times out). */
    static volatile long lanBadUntil = 0;
    static volatile android.content.Context app;

    // Dec 30 (his rules 1-2, «على واي فاي البيت … local … never Tailscale / the cloud»): the phone is HOME when its network is a Wi-Fi
    // and it has an address in the same /24 as the NAS's LAN door. Then everything goes to the LAN door only: no Tailscale, no
    // relay, no GitHub, no ntfy while the house answers inside. Asked again on every network change (Lan.homeAt reset).
    static volatile long homeAt; private static volatile boolean home;
    static boolean atHome(android.content.Context c) {
        if (c == null) return false;
        long now = System.currentTimeMillis();
        if (now - homeAt < 5000) return home;
        boolean h = false;
        try {
            String lan = Prefs.lanBase(c); String host = lan.isEmpty() ? "" : android.net.Uri.parse(lan).getHost();
            android.net.ConnectivityManager cm = c.getSystemService(android.net.ConnectivityManager.class);
            android.net.Network n = cm.getActiveNetwork();
            android.net.NetworkCapabilities nc = n == null ? null : cm.getNetworkCapabilities(n);
            if (host != null && !host.isEmpty() && nc != null && nc.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI)) {
                String pre = host.substring(0, Math.max(0, host.lastIndexOf('.') + 1));
                android.net.LinkProperties lp = cm.getLinkProperties(n);
                if (lp != null && !pre.isEmpty()) for (android.net.LinkAddress la : lp.getLinkAddresses()) {
                    String ip = la.getAddress().getHostAddress();
                    if (la.getAddress() instanceof java.net.Inet4Address && ip != null && ip.startsWith(pre)) { h = true; break; }
                }
            }
        } catch (Exception ignored) { }
        home = h; homeAt = now; return h;
    }

    /** home AND the house answered on its LAN door in the last minute (a guest Wi-Fi with the same /24 is not «home») */
    static boolean homeSure(android.content.Context c) { return atHome(c) && System.currentTimeMillis() - ListenService.lanSeenAt < 60_000; }

    /** Returns {code, body}. GET when body is empty. */
    static String[] fetch(String url, String body, int timeoutMs) {
        android.content.Context c = app;
        String lan = c == null ? "" : Prefs.lanBase(c), ts = c == null ? "" : Prefs.tsBase(c);
        if (!lan.isEmpty() && url != null && url.startsWith(lan + "/") && homeSure(c)) return fetch1(url, body, timeoutMs);   // home: the LAN door only
        if (!lan.isEmpty() && !ts.isEmpty() && url != null && url.startsWith(lan + "/")) {
            if (System.currentTimeMillis() >= lanBadUntil) {
                String[] r = fetch1(url, body, Math.min(timeoutMs, 1500));
                if (!"0".equals(r[0])) return r;
                lanBadUntil = System.currentTimeMillis() + 60_000;
            }
            String tb = Ts.base(ts), rest = url.substring(lan.length());   // the app's own Tailscale when it is up (Dec 15)
            String[] r = fetch1(tb + rest, body, timeoutMs);
            if (c != null) Ts.note(c, !"0".equals(r[0]));   // Dec 21: no answer through it for a minute = start it afresh
            // its Tailscale says Running but nothing came back: the Tailscale app's own address, if that one is on
            if ("0".equals(r[0]) && !tb.equals(ts)) r = fetch1(ts + rest, body, Math.min(timeoutMs, 4000));
            return r;
        }
        return fetch1(url, body, timeoutMs);
    }

    static String[] fetch1(String url, String body, int timeoutMs) {
        if (!allowed(url)) return new String[]{"400", "{\"error\":\"not the NAS\"}"};
        HttpURLConnection h = null;
        try {
            h = (HttpURLConnection) new URL(url).openConnection();
            h.setConnectTimeout(timeoutMs); h.setReadTimeout(timeoutMs);
            if (body != null && !body.isEmpty()) {
                h.setRequestMethod("POST"); h.setDoOutput(true);
                h.setRequestProperty("Content-Type", "application/json");
                try (OutputStream os = h.getOutputStream()) { os.write(body.getBytes(StandardCharsets.UTF_8)); }
            }
            int code = h.getResponseCode();
            InputStream in = code < 400 ? h.getInputStream() : h.getErrorStream();
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            if (in != null) { byte[] buf = new byte[8192]; int n; while ((n = in.read(buf)) > 0) b.write(buf, 0, n); in.close(); }
            return new String[]{String.valueOf(code), b.toString("UTF-8")};
        } catch (Exception e) {
            return new String[]{"0", "", e.getClass().getSimpleName() + (e.getMessage() != null ? ": " + e.getMessage().replaceAll("[0-9]+\\.[0-9]+\\.[0-9]+\\.[0-9]+", "<ip>").replaceAll("[A-Za-z0-9-]+(\\.[A-Za-z0-9-]+)+", "<host>") : "")};   // (Dec 29: why, for PlaceWatch's line; no address)
        } finally { if (h != null) h.disconnect(); }
    }

    /** Dec 29 (his phone's place in the background: «house answered 0 (Wi-Fi)» for hours while the page itself reached the house):
     *  the same request opened on the Wi-Fi network itself, whatever the process is bound to (a VPN, the mobile data). */
    static String[] fetchOnWifi(android.content.Context c, String url, String body, int timeoutMs) {
        if (c == null || !allowed(url)) return new String[]{"0", "", "no context"};
        HttpURLConnection h = null;
        try {
            android.net.ConnectivityManager cm = c.getSystemService(android.net.ConnectivityManager.class);
            android.net.Network net = null;
            for (android.net.Network n : cm.getAllNetworks()) { android.net.NetworkCapabilities nc = cm.getNetworkCapabilities(n);
                if (nc != null && nc.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI)) { net = n; break; } }
            if (net == null) return new String[]{"0", "", "no Wi-Fi network"};
            h = (HttpURLConnection) net.openConnection(new URL(url));
            h.setConnectTimeout(timeoutMs); h.setReadTimeout(timeoutMs);
            if (body != null && !body.isEmpty()) { h.setRequestMethod("POST"); h.setDoOutput(true); h.setRequestProperty("Content-Type", "application/json");
                try (OutputStream os = h.getOutputStream()) { os.write(body.getBytes(StandardCharsets.UTF_8)); } }
            int code = h.getResponseCode();
            InputStream in = code < 400 ? h.getInputStream() : h.getErrorStream();
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            if (in != null) { byte[] buf = new byte[8192]; int n; while ((n = in.read(buf)) > 0) b.write(buf, 0, n); in.close(); }
            return new String[]{String.valueOf(code), b.toString("UTF-8")};
        } catch (Exception e) {
            return new String[]{"0", "", e.getClass().getSimpleName() + (e.getMessage() != null ? ": " + e.getMessage().replaceAll("[0-9]+\\.[0-9]+\\.[0-9]+\\.[0-9]+", "<ip>").replaceAll("[A-Za-z0-9-]+(\\.[A-Za-z0-9-]+)+", "<host>") : "")};
        } finally { if (h != null) h.disconnect(); }
    }

    static String sign(String secret, String id, long ts, String text) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        byte[] d = mac.doFinal((id + "|" + ts + "|" + text).getBytes(StandardCharsets.UTF_8));
        StringBuilder s = new StringBuilder(); for (byte x : d) s.append(String.format("%02x", x)); return s.toString();
    }

    /** What the NAS sent on a topic after `since` (seconds), as ntfy-like events; null when the NAS can't be reached. */
    static JSONArray out(Context c, String topic, double since) {
        String base = Prefs.lanBase(c), secret = Prefs.homeSecret(c);
        if (base.isEmpty() || secret.isEmpty()) return null;
        try {
            String id = "r-" + Long.toString(System.nanoTime(), 36); long ts = System.currentTimeMillis();
            String[] r = fetch(base + "/cc/out/" + topic + "?since=" + since + "&id=" + id + "&ts=" + ts + "&sig=" + sign(secret, id, ts, "out:" + topic), null, 6000);
            if (!"200".equals(r[0])) return null;
            JSONObject o = new JSONObject(r[1]);
            if ("q".equals(topic) && o.has("dnd")) ListenService.dndUntil = o.optLong("dnd", 0);   // meeting mode (Dec 30)
            return o.optJSONArray("items");
        } catch (Exception e) { return null; }
    }

    /** An answer to one of the house's calls, signed like on ntfy, to the NAS on the Wi-Fi (/cc/in/a). False = not home. */
    static boolean answer(Context c, String id, String answer, String decision, String via) {
        String base = Prefs.lanBase(c), secret = Prefs.homeSecret(c);
        if (base.isEmpty() || secret.isEmpty() || !ListenService.lanUp) return false;
        try {
            long ts = System.currentTimeMillis();
            JSONObject j = new JSONObject().put("id", id).put("answer", answer).put("via", via).put("ts", ts)
                    .put("sig", sign(secret, id, ts, answer));
            if (decision != null && !decision.isEmpty()) j.put("decision", decision);
            return "200".equals(fetch(base + "/cc/in/a", j.toString(), 4000)[0]);
        } catch (Exception e) { return false; }
    }

    /** Finds the NAS on the home Wi-Fi by itself (a reinstall forgets its address and ntfy may be closed to the
     *  house): asks /cc/ping on every address of the phone's own /24 (from its Wi-Fi interface, no permission
     *  needed), 64 at a time. Saves and returns the base, or "" when nothing answered. */
    static String find(Context c, int port) {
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
            final String base = "http://" + p + i + ":" + port;
            ex.execute(() -> {
                if (!found[0].isEmpty()) return;
                String[] r = fetch(base + "/cc/ping", null, 1500);
                if ("200".equals(r[0]) && r[1].contains("\"ok\"")) synchronized (found) { if (found[0].isEmpty()) found[0] = base; }
            });
        }
        ex.shutdown();
        try { ex.awaitTermination(20, java.util.concurrent.TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
        ex.shutdownNow();
        if (!found[0].isEmpty()) Prefs.setLanBase(c, found[0]);
        return found[0];
    }
}
