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
        if (here && (!lanFailedHere(c) || homeNow(c))) return b;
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

    /** Dec 30, his core rule («on the house Wi-Fi local at once, never Tailscale»): she is AT HOME while she is on the very network the house answered her on, and it did
     *  within the last two minutes. A miss there is asked again on the Wi-Fi and never goes to Tailscale; two minutes without a word (another Wi-Fi with the house's numbers,
     *  or the house's own port down) and Tailscale may answer, until the Wi-Fi does again (comeback). Another network = asked anew at once: netId is another. */
    private static volatile String homeNet = "";
    static boolean homeNow(Context c) { return homeAt(homeNet, netId(c), lanAt, System.currentTimeMillis()); }
    static boolean homeAt(String home, String net, long at, long now) { return !home.isEmpty() && home.equals(net) && now - at < 120_000; }
    private static void homeIs(Context c) { lanFailAt = 0; homeNet = netId(c); }

    private static String netId(Context c) { return Diag.net(c) + "|" + local24(); }
    private static boolean lanFailedHere(Context c) {
        return System.currentTimeMillis() - lanFailAt < 10 * 60_000 && netId(c).equals(lanFailNet);
    }
    static void lanFailed(Context c) { lanFailAt = System.currentTimeMillis(); lanFailNet = netId(c); comeback(c); }

    /** build 22 (Dec 20, «وانا فالبيت المفروض الاتصال يكون افضل … زي farida mobile app»): one Wi-Fi miss at home sent her
     *  to Tailscale for 10 min. Now, while she is on the house's /24 after a miss, a cheap /cc/ping to the Wi-Fi address
     *  every few seconds (one thread at most) clears the miss the moment it answers: at home she is back on the Wi-Fi within a
     *  minute. It stops when it answered, the 10 min are over, or she left the house's network. */
    private static final java.util.concurrent.atomic.AtomicBoolean BACK = new java.util.concurrent.atomic.AtomicBoolean();
    private static void comeback(Context c0) {
        final Context c = c0.getApplicationContext() != null ? c0.getApplicationContext() : c0;
        if (!BACK.compareAndSet(false, true)) return;
        Thread t = new Thread(() -> {
            try {
                for (int n = 0; ; n++) {
                    try { Thread.sleep(n < 4 ? 5_000 : 20_000); } catch (InterruptedException e) { return; }
                    String b = prefs(c).getString("nas", "");
                    if (lanFailAt == 0 || !lanFailedHere(c) || b.isEmpty() || !onNetOf(c, b)) return;
                    Res r = get(b + "/cc/ping", 1500, null);
                    if (r.code == 200 && r.text().contains("\"agent\"")) { lanAt = System.currentTimeMillis(); homeIs(c); android.util.Log.i("Farida", "nas: the Wi-Fi address answers again"); return; }
                }
            } catch (Throwable ignored) {
            } finally { BACK.set(false); }
        }, "nas-comeback");
        t.setDaemon(true);
        t.start();
    }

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

    static void saw(Res r) { if (r.code > 0) { via = r.ts ? "ts" : "lan"; viaAt = System.currentTimeMillis(); if (!r.ts && r.code == 200) lanAt = viaAt; } else if (System.currentTimeMillis() - viaAt > 10 * 60_000) via = "none"; }
    /** build 22.1: the last time the NAS answered on the house's Wi-Fi address (a request or the comeback ping): the
     *  page's place (office.js, the feed's net.at) stays home while it is fresh, even if her requests go over Tailscale */
    static volatile long lanAt;

    /** The NAS's address on his tailnet: what the NAS said in /cc/ping ("ts"), else config.json's nasTailscale (the
     *  phone app's own file, copied into her assets at build time). */
    static String tsTarget(Context c) {
        String t = prefs(c).getString("ts", "");
        return t.matches("http://100\\.[0-9.]+:[0-9]+") ? t : tsOwn(c);
    }
    static void tsKeep(Context c, String t) { prefs(c).edit().putString("ts", t).apply(); }
    /** the address her APK came with */
    static String tsOwn(Context c) {
        try (InputStream in = c.getAssets().open("voice/config.json")) {
            ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n;
            while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
            String t = new org.json.JSONObject(o.toString("UTF-8")).optString("nasTailscale", "");
            return t.matches("http://100\\.[0-9.]+:[0-9]+") ? t : "";
        } catch (Exception e) { return ""; }
    }

    /** Dec 30 (Koky's thread found it): whoever answers /cc/ping on a Wi-Fi could change the house's Tailscale address and cut her off outside. The first one is kept; another takes
     *  its place only when the kept one no longer answers as the house through Tailscale and the new one does. */
    static void tsTake(Context c, String said) {
        if (said.isEmpty()) return;
        String have = tsTarget(c);   // (the one her APK came with counts as kept)
        if (said.equals(have)) return;
        if (!have.isEmpty() && (house(have) || !house(said))) return;
        prefs(c).edit().putString("ts", said).apply();
    }
    static boolean house(String ts) {
        String b = Ts.base(ts); if (b.isEmpty()) return false;
        Res r = get(b + "/cc/ping", 8000, null);
        return r.code == 200 && r.text().contains("\"ok\"") && r.text().contains("\"agent\"");
    }

    static String tsBase(Context c) { return Ts.base(tsTarget(c)); }

    static boolean viaTs(String base) { return base.startsWith("http://127.0.0.1:"); }

    /** Her own random key (made once): the NAS gives the cameras' links only to the tablet it paired with. */
    static String key(Context c) {
        if (Kid.build(c)) return KidNas.key(c);   // Dec 30: Layan's phone says the key of her row in «أماكني» (163's own), never a tablet's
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
            final String[] found = {""}, said = {""};
            java.util.concurrent.ExecutorService ex = java.util.concurrent.Executors.newFixedThreadPool(64);
            for (int i = 1; i < 255; i++) {
                final String b = "http://" + p + i + ":" + PORT;
                ex.execute(() -> {
                    if (!found[0].isEmpty()) return;
                    Res r = get(b + "/cc/ping", 1500, null);
                    if (r.code == 200 && r.text().contains("\"ok\"") && r.text().contains("\"agent\"")) synchronized (found) {
                        if (found[0].isEmpty()) found[0] = b;
                        try {   // the NAS's own Tailscale address, for when she is out of the house
                            String ts = new org.json.JSONObject(r.text()).optString("ts", "");
                            if (ts.matches("http://100\\.[0-9.]+:[0-9]+")) said[0] = ts;
                        } catch (Exception ignored) { }
                    }
                });
            }
            ex.shutdown();
            try { ex.awaitTermination(20, java.util.concurrent.TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
            ex.shutdownNow();
            if (!found[0].isEmpty()) { prefs(c).edit().putString("nas", found[0]).putString("home24", p).apply(); lanFailAt = 0; final String ts = said[0]; if (!ts.isEmpty()) new Thread(() -> tsTake(c, ts), "ts-take").start(); }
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
        /** build 23 (POSTs): the body may have reached the NAS (so it is never sent again); why it failed, in words
         *  with no address, port or key in them ("" when it answered) */
        boolean sent; String err = "";
        String text() { try { return new String(body, "UTF-8"); } catch (Exception e) { return ""; } }
    }

    static Res get(String url, int timeoutMs, String key) {
        Res r = new Res();
        HttpURLConnection h = null;
        try {
            h = TsWay.open(url); timeoutMs = Ts.patient(url, timeoutMs);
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

    /** A JSON POST to the NAS (Farida 2: /farida/cmd, /farida/devices), with her key. code = the HTTP status, 0 = no
     *  answer (it couldn't reach the NAS, or broke before any answer), -1 = no answer in time (it may have arrived). */
    static Res post(Context c, String path, String json, int timeoutMs) { return post(c, path, json, timeoutMs, "POST"); }

    /** The same with another method (PUT /farida/people, phase 2). A POST is never sent twice, with one exception (build
     *  23, Dec 20: at the office the tablet sees a Wi-Fi with the house's numbers, and her POSTs to the house's Wi-Fi
     *  address went nowhere): when the home Wi-Fi address couldn't even be connected to (nothing was sent) and the NAS
     *  has a Tailscale way, it is sent once that way, within the same time. A read timeout (-1) is never sent again:
     *  the NAS may be working on it. */
    static Res post(Context c, String path, String json, int timeoutMs, String method) {
        byte[] body;
        try { body = (json == null ? "{}" : json).getBytes("UTF-8"); } catch (Exception e) { body = new byte[0]; }
        return bytes(c, path, body, "application/json; charset=utf-8", timeoutMs, method);
    }
    /** build 85: the same with a body that isn't JSON (a piece of a meeting's sound, MeetPost) */
    static Res bytes(Context c, String path, byte[] body, String type, int timeoutMs, String method) {
        if (nobody(c, path)) { Res n = new Res(); n.code = 403; n.err = "not linked yet"; return n; }
        String b = base(c);
        long end = System.currentTimeMillis() + Math.max(1000, Ts.patient(b, timeoutMs));   // (after base(): a search of the Wi-Fi can take 20 s)
        Res r;
        if (b.isEmpty()) { r = new Res(); r.err = "no way to the NAS"; saw(r); return r; }
        r = send(b, path, body, type, end, method, key(c));
        r.ts = viaTs(b);
        if (r.ts) { if (r.code <= 0) Ts.forgetForward(); else Ts.reached(); }
        // only a Wi-Fi address that couldn't be reached counts as failed here (then Tailscale for 10 min); one that took
        // the POST and was slow to answer works (a long job of the NAS's must not send her «away»)
        if (r.code == 0 && !r.sent && !r.ts && homeNow(c) && end - System.currentTimeMillis() > 2000) r = send(b, path, body, type, end, method, key(c));   // (at home: the Wi-Fi once more, never Tailscale)
        final boolean home = !r.ts && homeNow(c);
        if (r.code == 200 && !r.ts) homeIs(c);
        if (r.code == 0 && !r.ts && !home) lanFailed(c);
        if (r.code == 0 && !r.sent && !r.ts && !home) {
            String t = tsBase(c);
            if (!t.isEmpty() && !t.equals(b) && end - System.currentTimeMillis() > 2000) {
                String why = r.err;
                r = send(t, path, body, type, end, method, key(c));
                r.ts = true;
                // a slow answer (-1) came through Tailscale: the way works, only the NAS was slow (not a miss of her node)
                if (r.code <= 0) Ts.forgetForward();
                if (r.code == 0) Ts.missed(); else Ts.reached();
                if (r.code <= 0) r.err = "wifi: " + why + " | ts: " + r.err;
            }
        }
        saw(r);
        return r;
    }

    /** One POST to one base, by phases: 0 connecting (nothing sent), 1 sending the body (it may have gone), 2 waiting for
     *  and reading the answer. Android's HttpURLConnection says a connect timeout as SocketTimeoutException too, so the
     *  phase, not the exception's class, tells a read timeout. */
    private static Res send(String b, String path, byte[] body, String type, long end, String method, String key) {
        Res r = new Res();
        HttpURLConnection h = null;
        int stage = 0;
        final java.util.concurrent.atomic.AtomicBoolean cut = new java.util.concurrent.atomic.AtomicBoolean();
        java.util.TimerTask stop = null;
        try {
            int left = (int) Math.max(1000, end - System.currentTimeMillis());
            h = TsWay.open(b + "/" + path);
            // the read timeout counts per read and starts after a connect that may itself take 4 s: the deadline is kept
            // by cutting the connection at it (else the page's own timer ran out first and never heard why)
            final HttpURLConnection hh = h;
            stop = new java.util.TimerTask() { @Override public void run() { cut.set(true); try { hh.disconnect(); } catch (Throwable ignored) { } } };
            CUT.schedule(stop, left);
            h.setConnectTimeout(Math.min(left, 4000)); h.setReadTimeout(left);
            h.setUseCaches(false); h.setDoOutput(true); h.setRequestMethod(method);
            h.setRequestProperty("Content-Type", type);
            h.setRequestProperty("X-Farida-Key", key);
            h.setFixedLengthStreamingMode(body.length);
            h.connect();
            stage = 1; r.sent = true;
            try (java.io.OutputStream o = h.getOutputStream()) { o.write(body); }
            stage = 2;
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
            if (cut.get()) throw new java.net.SocketTimeoutException("deadline");   // (a cut read may end like the body's end)
        } catch (Exception e) {
            // a read timeout, or the deadline once the body may have gone = -1 (it may be worked on); before that = 0
            boolean timeout = stage >= 1 && cut.get() || stage == 2 && e instanceof java.net.SocketTimeoutException;
            if (r.code <= 0 || timeout) { r.code = timeout ? -1 : 0; r.body = new byte[0]; }   // (answered, then the body broke: the status stays)
            r.err = (stage == 0 ? "connect " : stage == 1 ? "send " : "answer ") + (cut.get() ? "deadline " : "") + why(e);
        } finally {
            if (stop != null) stop.cancel();
            if (h != null) h.disconnect();
        }
        return r;
    }

    /** one daemon thread that cuts a POST at its deadline (Timer tasks are tiny: a disconnect) */
    private static final java.util.Timer CUT = new java.util.Timer("nas-deadline", true);

    /** An exception in a few words for her page and her report: its class and message with no address, port, URL or key */
    static String why(Throwable e) {
        String m = e.getMessage() == null ? "" : e.getMessage();
        m = m.replaceAll("[a-z]+://\\S+", "<url>")
             .replaceAll("AIza[0-9A-Za-z_\\-]{10,}", "<key>")
             .replaceAll("/?\\b\\d{1,3}(\\.\\d{1,3}){3}(:\\d+)?\\b", "<addr>")
             .replaceAll("\\[?\\b[0-9a-fA-F]{0,4}(:[0-9a-fA-F]{0,4}){2,7}\\]?(:\\d+)?", "<addr>")
             .replaceAll("\\(port \\d+\\)", "(port)")
             .replaceAll("\\bport \\d+", "port")
             .replaceAll("[0-9A-Za-z_\\-]{24,}", "<x>")
             .replaceAll("\\s+", " ").trim();
        String s = e.getClass().getSimpleName() + (m.isEmpty() ? "" : ": " + m);
        return s.length() > 140 ? s.substring(0, 140) : s;
    }

    /** A path on the NAS (e.g. "farida/home.json?v=1"); looks for the NAS again once when the saved one is gone. */
    /** Jan 1, 2027: a phone or a tablet that no code has let in yet says nothing of hers to the house: while the car's place is open («ضيف جهاز»), the first new key that speaks there is the car's */
    private static boolean nobody(Context c, String path) { return path.startsWith("farida/") && Kid.every(c) && Kid.build(c) && !Kid.paired(c); }
    static Res fetch(Context c, String path, int timeoutMs, boolean withKey) {
        if (withKey && nobody(c, path)) { Res n = new Res(); n.code = 403; return n; }
        String b = base(c), k = withKey ? key(c) : null;
        // the cameras answer on the house's Wi-Fi only: there, always the Wi-Fi address (even right after a miss)
        String saved = prefs(c).getString("nas", "");
        if ((path.startsWith("farida/cams.json") || path.startsWith("farida/speaker")) && !saved.isEmpty() && onNetOf(c, saved)) b = saved;
        if (b.isEmpty()) { saw(new Res()); return new Res(); }
        final long t0 = System.currentTimeMillis();
        Res r = get(b + "/" + path, timeoutMs, k);
        r.ts = viaTs(b);
        if (r.code == 0 && r.ts) { Ts.forgetForward(); Ts.missed(); }
        else if (r.ts) Ts.reached();
        if (r.code == 0 && !r.ts && homeNow(c) && !path.startsWith("farida/speaker")) {
            if (System.currentTimeMillis() - t0 < 5000) r = get(b + "/" + path, timeoutMs, k);   // (a house that took the call and stays silent isn't waited for twice)
            if (r.code == 0) { saw(r); return r; }
        }   // (at home: the Wi-Fi once more, never Tailscale)
        if (r.code == 200 && !r.ts && withKey) homeIs(c);   // (only the house gives a keyed path: another Wi-Fi's own page is never «home»)
        if (r.code == 0 && !r.ts) {   // the Wi-Fi NAS didn't answer: Tailscale (out of the house?), else look on this Wi-Fi
            if (path.startsWith("farida/speaker")) return r;   // (asked every 0.6 s: one late answer moves nothing)
            lanFailed(c);
            String t = tsBase(c);
            String b2 = t;
            if (t.isEmpty()) { forget(c, b); b2 = find(c); }
            if (!b2.isEmpty() && !b2.equals(b)) { r = get(b2 + "/" + path, timeoutMs, k); r.ts = viaTs(b2); if (r.ts) { if (r.code == 0) Ts.missed(); else Ts.reached(); } }
            else if (t.isEmpty() && "Running".equals(Ts.word())) Ts.missed();   // Running, yet no way to the NAS through it
        }
        saw(r);
        return r;
    }
}
