package com.claudecall.board;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Her screen without a new APK (he said Dec 30 «عايز تعديلات الشاشه توصلها من غير نسخه جديده قدر المستطاع عشان ساعات بينسوا يعملوا update»):
 *  the house keeps GitHub's copy of this app's index.html (/board/ui.html); the app takes it ONLY through its own Tailscale (the house
 *  for sure, never a Wi-Fi address that merely answers), keeps it in its own files, and shows it the next time it opens.
 *  Never shown: a page that needs a newer app (its «board-native» above this build) or doesn't look like ours whole; a page kept
 *  under an older build of the app (the bundled one is newer then); a page that twice never said it came up (uiOk): it is dropped
 *  and never taken again. Each time the bundled page is the way back. */
final class Ui {
    private Ui() { }
    private static final Pattern NATIVE = Pattern.compile("<meta name=\"board-native\" content=\"(\\d+)\">");
    private static volatile boolean busy;

    static File file(Context c) { return new File(c.getFilesDir(), "ui.html"); }
    static SharedPreferences p(Context c) { return Nas.prefs(c); }

    /** the lowest app build the page asks for, or -1 when it is not our page, whole */
    static int needs(String html) {
        if (html == null || html.length() < 2000 || !html.startsWith("<!DOCTYPE html>") || !html.trim().endsWith("</html>") || !html.contains("id=\"board\"")) return -1;
        Matcher m = NATIVE.matcher(html);
        return m.find() ? Integer.parseInt(m.group(1)) : -1;
    }

    static String sha(String s) {
        try { StringBuilder b = new StringBuilder(); for (byte x : MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8))) b.append(String.format("%02x", x & 0xff)); return b.toString(); }
        catch (Exception e) { return ""; }
    }

    static void ok(Context c) { p(c).edit().putInt("uitry", 0).apply(); }

    static void show(Context c, WebView web) {
        String html = null; File f = file(c); int mine = Nas.build(c);
        try { if (f.exists()) html = new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8); } catch (Exception ignored) { }
        SharedPreferences s = p(c);
        int n = needs(html), tries = s.getInt("uitry", 0);
        boolean use = html != null && n >= 0 && n <= mine && s.getInt("uifor", 0) == mine;
        if (use && tries >= 2) { s.edit().putString("uibad", sha(html)).putInt("uitry", 0).apply(); use = false; }   // (it never came up: dropped for good)
        if (!use && f.exists()) f.delete();
        if (use) { s.edit().putInt("uitry", tries + 1).apply(); web.loadDataWithBaseURL("file:///android_asset/", html, "text/html", "utf-8", null); }   // (the same origin as the bundled page: her saved things stay)
        else web.loadUrl("file:///android_asset/index.html");
        final Context ac = c.getApplicationContext();
        new Handler(Looper.getMainLooper()).postDelayed(() -> fetch(ac), 30_000);   // (after its Tailscale is up)
    }

    /** in the background, through its own Tailscale only: the house's page, kept when it is ours, whole, and this app can run it */
    static void fetch(Context c) {
        if (busy) return; busy = true;
        new Thread(() -> {
            try {
                String b = Ts.base(Nas.prefs(c).getString("ts", ""));
                if (b.isEmpty()) return;
                Nas.Res r = Nas.http(c, b + "/board/ui.html", "GET", null, 10000);
                int mine = Nas.build(c), n = needs(r.code == 200 ? r.text : null);
                if (n < 0 || n > mine || sha(r.text).equals(p(c).getString("uibad", ""))) return;
                File f = file(c), t = new File(c.getFilesDir(), "ui.tmp");
                try (FileOutputStream o = new FileOutputStream(t)) { o.write(r.text.getBytes(StandardCharsets.UTF_8)); }
                if (t.renameTo(f)) p(c).edit().putInt("uifor", mine).putInt("uitry", 0).apply(); else t.delete();
            } catch (Exception ignored) {
            } finally { busy = false; }
        }).start();
    }
}
