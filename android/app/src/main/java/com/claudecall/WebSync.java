package com.claudecall;

import android.content.Context;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.file.Files;

/**
 * Keeps a local copy of the web UI in sync with the GitHub repo (raw.githubusercontent.com).
 * web/manifest.json lists the files and a version number; a newer version is downloaded
 * to a temp folder and swapped in atomically. The app serves the local copy, so it works offline.
 */
public class WebSync {
    public static final String RAW = "https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/";

    public static File dir(Context c) { return new File(c.getFilesDir(), "web"); }

    public static int localVersion(Context c) {
        try {
            File m = new File(dir(c), "manifest.json");
            if (!m.exists()) return -1;
            return new JSONObject(new String(Files.readAllBytes(m.toPath()), "UTF-8")).optInt("version", -1);
        } catch (Exception e) { return -1; }
    }

    private static byte[] get(String url, int timeout) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setUseCaches(false);
        h.setRequestProperty("Cache-Control", "no-cache");
        h.setConnectTimeout(timeout);
        h.setReadTimeout(timeout);
        if (h.getResponseCode() != 200) throw new Exception("HTTP " + h.getResponseCode() + " " + url);
        try (InputStream in = h.getInputStream()) { return in.readAllBytes(); }
    }

    /** Returns true if a newer UI was installed. Blocking; call off the main thread. */
    public static synchronized boolean sync(Context c, int timeoutMs) {
        try {
            String q = "?t=" + System.currentTimeMillis();
            // the house first (Dec 12: «anything that can talk inside the house does that first»): the NAS keeps a copy of
            // the app (/cc/app/…, refreshed when a new version is out); on the home Wi-Fi the files come from it, not the internet
            String lan = Prefs.lanBase(c), lanM = null; byte[] mb = null;
            if (!lan.isEmpty() && Lan.allowed(lan + "/cc/manifest.json")) {
                try { byte[] b = get(lan + "/cc/manifest.json", 2500); new JSONObject(new String(b, "UTF-8")); lanM = new String(b, "UTF-8"); mb = b; } catch (Exception ignored) { }
            }
            if (mb == null || !Lan.homeSure(c)) try {   // home with the house's copy: never GitHub (Dec 30, rules 1-2)
                byte[] g = get(RAW + "web/manifest.json" + q, timeoutMs);
                if (mb == null || new JSONObject(new String(g, "UTF-8")).optInt("version", 0) > new JSONObject(lanM).optInt("version", 0)) { mb = g; lanM = null; }
            } catch (Exception e) { if (mb == null) throw e; }   // no internet: the NAS's copy is enough
            JSONObject m = new JSONObject(new String(mb, "UTF-8"));
            if (m.optInt("version", 0) <= localVersion(c)) return false;
            File tmp = new File(c.getFilesDir(), "web_tmp");
            deleteRec(tmp);
            JSONArray files = m.getJSONArray("files");
            for (int i = 0; i < files.length(); i++) {
                String f = files.getString(i);
                if (f.contains("..")) continue;
                File out = new File(tmp, f);
                out.getParentFile().mkdirs();
                byte[] body = null;
                if (lanM != null && f.startsWith("app/")) try { body = get(lan + "/cc/" + f, timeoutMs); } catch (Exception ignored) { }
                if (body == null && lanM != null && f.startsWith("app/") && Lan.homeSure(c)) return false;   // home: wait for the house's copy, not GitHub
                if (body == null) body = get(RAW + "web/" + f + q, timeoutMs * 2);
                try (FileOutputStream o = new FileOutputStream(out)) { o.write(body); }
            }
            try (FileOutputStream o = new FileOutputStream(new File(tmp, "manifest.json"))) { o.write(mb); }
            File d = dir(c), old = new File(c.getFilesDir(), "web_old");
            deleteRec(old);
            if (d.exists() && !d.renameTo(old)) deleteRec(d);
            if (!tmp.renameTo(d)) return false;
            deleteRec(old);
            Prefs.loadNative(c);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private static long lastBg;
    /** Background refresh at most every 30 minutes (called from the listener service). */
    public static void syncThrottled(Context c) {
        long now = System.currentTimeMillis();
        if (now - lastBg < 30 * 60_000L) return;
        lastBg = now;
        new Thread(() -> sync(c.getApplicationContext(), 15000)).start();
    }

    static void deleteRec(File f) {
        if (f == null || !f.exists()) return;
        File[] k = f.listFiles();
        if (k != null) for (File x : k) deleteRec(x);
        f.delete();
    }
}
