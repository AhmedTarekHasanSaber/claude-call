package com.claudecall.farida;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.util.Base64;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/** Her page from the house, with no new APK (Dec 30, his core rule: «أي ابديت مش محتاج إن احنا نعدل النسخة بالكامل ويبقى تعديلات في الواجهة يتعمل»). The house keeps one file,
 *  farida-ui.zip (the page's text files, tools/farida_ui_pack.py); she takes it, checks it, and serves it over the APK's own from the next time the page opens. What isn't in it
 *  (models, sounds, fonts, pictures) comes from the APK.
 *  - Only one SIGNED with the key her APK is signed with: anybody on a Wi-Fi could answer in the house's place. Its number, sha256 and native_min are what is signed.
 *  - Only one above the number her APK was made with (R.integer.ui_v) and above the one she has, and made for a build she has reached (native_min; 0 = for nobody yet).
 *  - One in use from the opening of the page to its next opening (`pin`), so two never mix on her screen.
 *  - A page of it that didn't come up twice (no «ready» in the 60 s, a part of her missing, or its process dead) is never used again: the APK's own page comes back. */
final class UiPack {
    private UiPack() { }
    private static volatile ZipFile zip;          // the one on her screen (null = the APK's own page)
    private static volatile int cur;
    private static volatile boolean busy;
    static volatile String state = "";

    private static SharedPreferences prefs(Context c) { return Nas.prefs(c); }
    static int own(Context c) { return c.getResources().getInteger(R.integer.ui_v); }
    /** the number of the page on her screen */
    static int now(Context c) { return cur > 0 ? cur : own(c); }
    private static File file(Context c, int v) { return new File(c.getFilesDir(), "ui-" + v + ".zip"); }

    /** the page is about to open: which one it is, fixed till the next time */
    static synchronized void pin(Context c) {
        SharedPreferences p = prefs(c);
        int v = p.getInt("ui_v", 0); ZipFile z = null;
        if (v > 0 && v <= own(c)) { p.edit().remove("ui_v").apply(); v = 0; }   // (a new APK brought a newer page)
        if (v > 0) try {
            if (!Updater.sha256(file(c, v)).equals(p.getString("ui_sha", ""))) throw new Exception("not the file that was checked");
            z = new ZipFile(file(c, v)); if (z.getEntry("index.html") == null) throw new Exception("no page in it");
        } catch (Exception e) { Diag.add("ui " + v + ": " + e.getMessage()); p.edit().remove("ui_v").apply(); v = 0; z = null; }
        zip = z; cur = v;   // (the old ZipFile isn't closed by hand: a file of it may still be on its way to the page)
        File[] l = c.getFilesDir().listFiles();
        if (l != null) for (File f : l) if (f.getName().startsWith("ui-") && !f.equals(file(c, v)) && !busy) f.delete();
    }

    /** a file of the page: the bundle's, else the APK's */
    static InputStream open(Context c, String path) throws java.io.IOException {
        ZipFile z = zip;
        if (z != null) { ZipEntry e = z.getEntry(path); if (e != null && !e.isDirectory()) return z.getInputStream(e); }
        return c.getAssets().open(path);
    }

    /** a page of the house's is on her screen, not the APK's own */
    static boolean on() { return cur > 0; }

    /** the page came up whole: its strikes are forgotten */
    static void ok(Context c) { if (cur > 0) prefs(c).edit().remove("ui_no").apply(); }

    /** the page of the bundle didn't come up. true = this was the second time and she is back to the APK's own: open the page again */
    static synchronized boolean strike(Context c, String why) {
        int v = cur;
        if (v == 0) return false;
        SharedPreferences p = prefs(c); int n = p.getInt("ui_no", 0) + 1;
        Diag.add("ui " + v + " failed (" + n + "): " + why);
        if (n < 2) { p.edit().putInt("ui_no", n).commit(); return false; }
        p.edit().putInt("ui_bad", v).remove("ui_no").remove("ui_v").commit();
        return true;
    }

    /** looks for a newer one, on a background thread. true = one is here and waits for the page's next opening */
    static boolean look(Context c) {
        synchronized (UiPack.class) { if (busy) return false; busy = true; }
        try {
            Nas.Res r = Nas.fetch(c, "farida/ui.json", 15000, true);
            // Jan 2, 2027 (he: «تشتغل من بره البيت التحديثات عادي»): a person's phone away from a house that doesn't answer takes it from GitHub, mobile data too (~2 MB): the same signature, number and sha256 are asked of it
            final boolean git = r.code == 0 && Updater.own(c) != null && !Nas.homeNow(c);
            String txt = r.code == 200 ? r.text() : git ? new String(raw(c, "farida-ui.json?t=" + System.currentTimeMillis() / 60000, 65536), "UTF-8") : null;
            if (txt == null) return false;
            JSONObject j = new JSONObject(txt);
            int v = j.optInt("versionCode", 0), min = j.optInt("native_min", 0); String sha = j.optString("sha256", "").toLowerCase();
            SharedPreferences p = prefs(c);
            if (!wanted(v, min, Updater.mine(c), own(c), p.getInt("ui_v", 0), p.getInt("ui_bad", 0))) return false;
            if (!sha.matches("[0-9a-f]{64}") || !signed(c, "farida-ui|" + v + "|" + sha + "|" + min, j.optString("sig", ""))) { say("ui " + v + ": not signed by her own key: refused"); return false; }
            Nas.Res z; if (git) { z = new Nas.Res(); z.body = raw(c, "farida-ui.zip?t=" + sha.substring(0, 12), 20_000_001); z.code = 200; } else z = Nas.fetch(c, "farida/ui.zip", 60000, true);
            if (z.code != 200 || z.body.length > 20_000_000) { say("ui " + v + ": the file didn't come (" + z.code + ")"); return false; }
            File tmp = new File(c.getFilesDir(), "ui-new.tmp"), f = file(c, v);
            try (FileOutputStream o = new FileOutputStream(tmp)) { o.write(z.body); o.getFD().sync(); }
            if (!Updater.sha256(tmp).equals(sha)) { tmp.delete(); say("ui " + v + ": another sha256"); return false; }
            synchronized (UiPack.class) {   // (never while pin() chooses and sweeps)
                if (!tmp.renameTo(f)) { tmp.delete(); return false; }
                p.edit().putInt("ui_v", v).putString("ui_sha", sha).remove("ui_no").commit();
            }
            say("ui " + v + " is here (over " + now(c) + ")");
            return true;
        } catch (Exception e) { state = String.valueOf(e.getMessage()); return false; }
        finally { busy = false; }
    }

    /** a file of dist/ on GitHub, `max` bytes at the most */
    private static byte[] raw(Context c, String name, int max) throws Exception {
        java.net.HttpURLConnection h = (java.net.HttpURLConnection) new java.net.URL(Updater.git(c) + name).openConnection();
        h.setConnectTimeout(10000); h.setReadTimeout(30000); h.setUseCaches(false);
        try (InputStream in = h.getInputStream()) {
            java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(); byte[] b = new byte[1 << 14]; int n;
            while (o.size() < max && (n = in.read(b, 0, Math.min(b.length, max - o.size()))) > 0) o.write(b, 0, n);
            return o.toByteArray();
        } finally { h.disconnect(); }
    }

    /** one is here that isn't the one on her screen */
    static boolean waits(Context c) { int v = prefs(c).getInt("ui_v", 0); return v > 0 && v != cur; }

    static boolean wanted(int v, int min, int build, int own, int have, int bad) { return v > own && v > have && v != bad && min > 0 && min <= build; }

    private static void say(String s) { if (!s.equals(state)) Diag.add(s); state = s; }

    /** true when `sig` (base64) is of these words by the key that signed the APK she runs */
    @SuppressWarnings("deprecation")
    static boolean signed(Context c, String words, String sig) {
        try {
            Signature[] s = c.getPackageManager().getPackageInfo(c.getPackageName(), PackageManager.GET_SIGNATURES).signatures;
            if (s == null || s.length != 1) return false;
            X509Certificate x = (X509Certificate) CertificateFactory.getInstance("X.509").generateCertificate(new ByteArrayInputStream(s[0].toByteArray()));
            java.security.Signature k = java.security.Signature.getInstance("SHA256withRSA");
            k.initVerify(x.getPublicKey()); k.update(words.getBytes("UTF-8"));
            return k.verify(Base64.decode(sig, Base64.DEFAULT));
        } catch (Exception e) { return false; }
    }
}
