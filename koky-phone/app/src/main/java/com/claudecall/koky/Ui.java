package com.claudecall.koky;

import android.content.Context;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Iterator;

/** Her screen from the house (Dec 30, his core rule: an update goes to the screen, an APK only for what really needs it).
 *  The house keeps the page and Farida's talking part (home-agent/kid_ui.py, /cc/kidui/koky/…); the app takes a new set,
 *  checks it, and serves it under https://farida.app/ from the next open; the APK's own assets stay the fallback.
 *  - TRUST: the list of files and their sha256 comes the way every call goes (his rule of Dec 30: the LAN door at once on
 *    the house Wi-Fi, never Tailscale there; her own Tailscale away), SIGNED by the house for her phone: HMAC(the hash of
 *    her key that the house keeps, nonce|list); her key itself is never sent for it. Whoever else answers on a Wi-Fi can't
 *    sign it, so it is refused; each file is then checked against that list.
 *  - A whole set or none: each set lives in its own folder ui/<sig>; `uiCur` names the one in use, read ONCE when the
 *    page opens (`pin`), so a set taken while she looks never mixes with the one on her screen.
 *  - A set needs the APK it was made for (`min` of its list), and a new APK drops a set made under an older one.
 *  - A set whose page doesn't come up (no `uiOk` 8 s after the page loaded, twice) is dropped for a day. */
final class Ui {
    private Ui() {}
    static final String APP = "koky";
    private static volatile File cur;   // the set on her screen now (null = the APK's own)

    static File root(Context c) { return new File(c.getFilesDir(), "ui"); }

    /** the page is opening: the set it will use, fixed till the next open; old sets go */
    static synchronized void pin(Context c) {
        File r = root(c);
        String s = Nas.prefs(c).getString("uiCur", "");
        if (!s.isEmpty() && Nas.prefs(c).getInt("uiBuild", 0) != Nas.build(c)) { s = ""; Nas.prefs(c).edit().remove("uiCur").apply(); }   // (a new APK: its own screen first)
        File d = s.isEmpty() ? null : new File(r, s);
        cur = d != null && new File(d, "files.json").isFile() ? d : null;
        if (d != null && cur == null) Nas.prefs(c).edit().remove("uiCur").apply();   // (a set that isn't whole: forgotten, so the next one is taken)
        String keep = Nas.prefs(c).getString("uiCur", "");   // (sync is synchronized with pin: no .tmp of a running one is cut)   // (a set taken since the last open waits under its own name)
        File[] k = r.listFiles();
        if (k != null) for (File x : k) if ((cur == null || !x.equals(cur)) && !x.getName().equals(keep)) MainActivity.del(x);
    }

    static boolean onHouseCopy() { return cur != null; }

    /** the house's copy of a served path, or null (= the APK's own) */
    static InputStream open(String path) {
        File d = cur;
        if (d == null) return null;
        try {
            File f = new File(d, path);
            if (!f.getCanonicalPath().startsWith(d.getCanonicalPath() + File.separator) || !f.isFile() || f.getName().equals("files.json")) return null;
            return new FileInputStream(f);
        } catch (Exception e) { return null; }
    }

    /** the page came up with her face and her talk in it */
    static void ok(Context c) { Nas.prefs(c).edit().putInt("uiTry", 0).apply(); }

    /** 8 s after the page loaded with no ok: one strike; two = the set is dropped (for a day) */
    static void strike(Context c) {
        File d = cur;
        if (d == null) return;
        int n = Nas.prefs(c).getInt("uiTry", 0) + 1;
        if (n < 2) { Nas.prefs(c).edit().putInt("uiTry", n).apply(); return; }
        Nas.prefs(c).edit().putInt("uiTry", 0).remove("uiCur").putString("uiDropped", d.getName()).putLong("uiDroppedAt", System.currentTimeMillis()).apply();
    }

    static synchronized boolean sync(Context c) {
        try {
            if (!Nas.prefs(c).getBoolean("paired", false)) return false;
            String key = Nas.prefs(c).getString("key", "");
            if (key.isEmpty()) return false;
            String h = sha(key.getBytes(StandardCharsets.UTF_8)), n = nonce();
            Nas.Res r = Nas.call(c, "GET", "/cc/kidui/" + APP + "/manifest.json?n=" + n + "&k=" + sha(h.getBytes(StandardCharsets.UTF_8)), null);   // (the LAN door at home, her Tailscale away: see TRUST)
            if (r.code != 200) return false;
            JSONObject w = new JSONObject(r.text);
            String mt = w.optString("m", ""), sg = w.optString("s", "");
            javax.crypto.Mac mac = javax.crypto.Mac.getInstance("HmacSHA256");
            mac.init(new javax.crypto.spec.SecretKeySpec(h.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            if (mt.isEmpty() || !MessageDigest.isEqual(hex(mac.doFinal((n + "|" + mt).getBytes(StandardCharsets.UTF_8))).getBytes(StandardCharsets.UTF_8), sg.getBytes(StandardCharsets.UTF_8))) return false;   // not signed by the house for her phone
            JSONObject m = new JSONObject(mt), files = m.optJSONObject("files");
            if (files == null || files.length() == 0) return false;
            if (m.optInt("min", 0) > Nas.build(c)) return false;   // made for a newer APK: it waits for that APK
            String sig = sha(files.toString().getBytes(StandardCharsets.UTF_8)).substring(0, 16);
            if (sig.equals(Nas.prefs(c).getString("uiDropped", "")) && System.currentTimeMillis() - Nas.prefs(c).getLong("uiDroppedAt", 0) < 24 * 3600_000L) return false;
            if (sig.equals(Nas.prefs(c).getString("uiCur", ""))) return false;
            File r0 = root(c), d = new File(r0, sig), tmp = new File(r0, sig + ".tmp");
            MainActivity.del(tmp);
            File had = cur;
            JSONObject have = new JSONObject();
            if (had != null) try { have = new JSONObject(new String(java.nio.file.Files.readAllBytes(new File(had, "files.json").toPath()), StandardCharsets.UTF_8)); } catch (Exception e) { have = new JSONObject(); }
            for (Iterator<String> it = files.keys(); it.hasNext(); ) {
                String p = it.next(), want = files.getString(p);
                if (p.contains("..") || p.startsWith("/") || p.equals("files.json")) return false;
                byte[] b = null;
                if (had != null && want.equals(have.optString(p))) b = read(new File(had, p));
                if (b == null || !want.equals(sha(b))) {
                    Nas.Res f = Nas.call(c, "GET", "/cc/kidui/" + APP + "/" + p, null);
                    if (f.code != 200 || f.bytes == null) return false;
                    b = f.bytes;
                }
                if (!want.equals(sha(b))) return false;   // not the file the list (from Tailscale) names: the whole set waits
                File out = new File(tmp, p); out.getParentFile().mkdirs();
                try (FileOutputStream o = new FileOutputStream(out)) { o.write(b); }
            }
            try (FileOutputStream o = new FileOutputStream(new File(tmp, "files.json"))) { o.write(files.toString().getBytes(StandardCharsets.UTF_8)); }
            MainActivity.del(d);
            if (!tmp.renameTo(d)) return false;
            Nas.prefs(c).edit().putString("uiCur", sig).putInt("uiBuild", Nas.build(c)).putInt("uiTry", 0).apply();   // (shown from the next open)
            return true;
        } catch (Throwable t) { return false; }
    }

    static String nonce() {
        byte[] b = new byte[16]; new java.security.SecureRandom().nextBytes(b); return hex(b);
    }
    static String hex(byte[] b) {
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format("%02x", x & 0xff));
        return s.toString();
    }

    static String sha(byte[] b) throws Exception {
        StringBuilder s = new StringBuilder();
        for (byte x : MessageDigest.getInstance("SHA-256").digest(b)) s.append(String.format("%02x", x & 0xff));
        return s.toString();
    }
    static byte[] read(File f) { try { return java.nio.file.Files.readAllBytes(f.toPath()); } catch (Exception e) { return null; } }
}
