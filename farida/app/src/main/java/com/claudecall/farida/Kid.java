package com.claudecall.farida;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONObject;

/** Dec 30, a young one's own phone: Layan's (`-Playan`) and Koky's (`-Pkoky`: the same, with no stars board at all: kid.js). Layan's (he asked: «نفس الإمكانيات اللي موجودة على التابلت … متشال منها بس … الطقس والأخبار والكاميرا … لوحة النجوم
 *  تتفرج عليه»; «من غير كاميرا»): this very app built `-Playan` as com.claudecall.layan, over her app 163. The house knows it by the key of
 *  her row in «أماكني» (KidNas, the prefs "board" of 163: her link, her place's yes and her Tailscale stay) and answers it as «kid»
 *  (farida_kidapp.py). Her eyes are the front camera, as the tablet's (he said so the same day); the house's cameras are never hers. */
final class Kid {
    private Kid() { }
    static final String PKG = "com.claudecall.";
    /** "layan" | "koky" (their apps of before) | "phone" (the one Farida, anybody's), "" = not a person's phone: said by the build (build.gradle), never by the package's name */
    static String who(Context c) { return c.getString(R.string.kid_who); }
    static final int ASK_LOC = 41, ASK_BG = 42;

    static boolean build(Context c) { return !who(c).isEmpty(); }

    static Intent open(Context c) { return new Intent(c, MainActivity.class).setPackage(c.getPackageName()); }

    /** linked to her row (163's «paired»): her key is known to the house */
    static boolean paired(Context c) { return KidNas.prefs(c).getBoolean("paired", false); }

    /** her «أماكني» code → the house (home Wi-Fi only); "" = linked, else the house's own words */
    static String pair(Context c, String code) {
        try {
            JSONObject o = new JSONObject().put("code", String.valueOf(code).replaceAll("[^0-9]", "")).put("key", KidNas.key(c)).put("kid", 1);
            KidNas.Res r = KidNas.call(c, "POST", "/board/pair", o.toString());
            if (r.code == 200 && "place".equals(new JSONObject(r.text).optString("only"))) { KidNas.prefs(c).edit().putBoolean("paired", true).apply(); return ""; }
            if (r.code == 200) { KidNas.prefs(c).edit().remove("key").apply(); return "ده مش كود «أماكني»"; }   // (never let in to the board)
            if (r.code <= 0) return "مش لاقية البيت: لازم تكوني على واي فاي البيت";
            String e = new JSONObject(r.text.isEmpty() ? "{}" : r.text).optString("error", "");
            return e.isEmpty() ? "الكود مش صح، اطلبي من بابا كود جديد" : e;
        } catch (Exception e) { return "حصلت مشكلة، جربي تاني"; }
    }

    /** her place: "ask" | "perm" | "paused" | "fg" | "on" (163's words) */
    static String place(Context c) { String w = KidPlace.word(c); int i = w.indexOf(' '); return i > 0 ? w.substring(0, i) : w; }

    /** her ONE yes (163): the house knows her places and she is on her father's map */
    static void agree(Activity a) {
        KidNas.prefs(a).edit().putBoolean("placeOk", true).apply(); KidPlace.mapTo(a, true);
        if (!KidPlace.allowed(a)) {
            a.requestPermissions(Build.VERSION.SDK_INT >= 33
                ? new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.POST_NOTIFICATIONS }
                : new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, ASK_LOC);
            return;
        }
        if (!KidPlace.always(a)) a.requestPermissions(new String[] { Manifest.permission.ACCESS_BACKGROUND_LOCATION }, ASK_BG);
        KidPlace.sync(a, true);
    }

    /** the place's permission answers: true = it was ours */
    static boolean onPermissions(Activity a, int code) {
        if (code != ASK_LOC && code != ASK_BG) return false;
        if (code == ASK_LOC && KidPlace.agreed(a) && KidPlace.allowed(a) && !KidPlace.always(a))
            a.requestPermissions(new String[] { Manifest.permission.ACCESS_BACKGROUND_LOCATION }, ASK_BG);
        KidPlace.sync(a, true);
        return true;
    }

    /** her ten minutes' bell (KeepReceiver): the house's word on her places once an hour (163's UpJob did it) */
    private static long lookAt;
    static void look(Context c) {
        if (!build(c) || System.currentTimeMillis() - lookAt < 55 * 60_000) return;
        lookAt = System.currentTimeMillis(); start(c);
    }

    /** at start: the house's word on her places, then her place goes on if she said yes */
    static void start(final Context c) {
        if (!build(c)) return;
        final Context app = c.getApplicationContext();
        new Thread(() -> { try { KidPlace.ask(app, false); KidPlace.sync(app, false); } catch (Throwable ignored) { } }, "kid-place").start();
    }

    // ---- the one Farida (Dec 30, «لما أنزل فريدة على أي جهاز تبقى نفس الـ apk»): her app of before takes it from the house, on her tap, and then offers to delete itself. Nothing is copied:
    // everything of hers is at the house, and the new one is linked with a new code (which puts the old one's key out)
    static final String ONE = "com.claudecall.faridaphone";
    private static volatile String mv = "";
    private static volatile boolean moving;
    static boolean old(Context c) { String w = who(c); return w.equals("layan") || w.equals("koky"); }
    static boolean oneHere(Context c) { try { return c.getPackageManager().checkSignatures(c.getPackageName(), ONE) == android.content.pm.PackageManager.SIGNATURE_MATCH; } catch (Exception e) { return false; } }
    /** "" nothing yet | "new" the house has it | "in" it is on this phone | "perm" Android's leave is missing | "%N" on its way | "ask" Android asks | "no" it didn't work */
    static String moveState(Context c) { return !old(c) ? "" : oneHere(c) ? "in" : mv; }
    /** is it at the house? home Wi-Fi only (~80 MB) */
    static void moveLook(final Context c) {
        if (!old(c) || moving || oneHere(c) || !mv.isEmpty()) return;
        new Thread(() -> { try { if (!home(c).isEmpty() && one(c) != null) mv = "new"; } catch (Throwable ignored) { } }, "one-look").start();
    }
    private static String home(Context c) { String b = Nas.base(c); return b.startsWith("http://") && !b.startsWith("http://100.") && !b.startsWith("http://127.") && Diag.localNet(c) ? b : ""; }
    private static JSONObject one(Context c) throws Exception {
        Nas.Res r = Nas.fetch(c, "dist/farida-phone-version.json", 15000, false); if (r.code != 200) return null;
        JSONObject j = new JSONObject(r.text()); return j.optInt("versionCode", 0) > 0 && j.optString("sha256", "").matches("[0-9a-fA-F]{64}") ? j : null;
    }
    /** the file is the one Farida and signed by whoever signed this app: the house speaks http, and somebody else's Wi-Fi could answer in its place */
    @SuppressWarnings("deprecation")
    private static boolean ours(Context c, java.io.File f) {
        try {
            android.content.pm.PackageManager p = c.getPackageManager(); int g = android.content.pm.PackageManager.GET_SIGNATURES;
            android.content.pm.PackageInfo n = p.getPackageArchiveInfo(f.getPath(), g), m = p.getPackageInfo(c.getPackageName(), g);
            return n != null && ONE.equals(n.packageName) && n.signatures != null && n.signatures.length == 1 && m.signatures.length == 1 && n.signatures[0].equals(m.signatures[0]);
        } catch (Exception e) { return false; }
    }
    static void move(final Activity a) {
        final Context c = a.getApplicationContext();
        if (!old(c) || moving || oneHere(c)) return;
        if (!mayInstall(c)) { mv = "perm"; leave(a); return; }
        moving = true; mv = "%0";
        new Thread(() -> {
            java.io.File f = new java.io.File(c.getFilesDir(), "one.apk");
            try {
                String b = home(c); JSONObject j = b.isEmpty() ? null : one(c); if (j == null) throw new Exception("no house");
                final long all = Math.max(1, j.optLong("size", 78_000_000L));
                Thread eye = new Thread(() -> { try { while (moving) { mv = "%" + Math.min(99, f.length() * 100 / all); Thread.sleep(700); } } catch (InterruptedException ignored) { } }); eye.setDaemon(true); eye.start();
                Updater.download(b + "/dist/farida-phone.apk", f);
                if (!Updater.sha256(f).equals(j.getString("sha256").toLowerCase())) { f.delete(); throw new Exception("sha256"); }
                if (!ours(c, f)) { f.delete(); throw new Exception("not ours"); }
                moving = false; eye.interrupt(); eye.join(1500); mv = "ask";
                Updater.handOver(c, f, new Intent(c, UpdateReceiver.class).putExtra("one", 1));
            } catch (Throwable e) { mv = "no"; Diag.add("one: " + e.getMessage()); }
            finally { moving = false; }
        }, "one").start();
    }
    static void moveSaid(Context c, int st, String m) {
        new java.io.File(c.getFilesDir(), "one.apk").delete();
        mv = st == android.content.pm.PackageInstaller.STATUS_SUCCESS ? "in" : "no"; Diag.add("one: the installer said " + st);
    }
    /** Android's page that lets this app put an app on (her updates by themselves need it too) */
    static boolean mayInstall(Context c) { return Build.VERSION.SDK_INT < 26 || c.getPackageManager().canRequestPackageInstalls(); }
    static void leave(Activity a) {
        try { a.startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, android.net.Uri.parse("package:" + a.getPackageName()))); } catch (Throwable e) { Diag.add("one: no settings page"); }
    }
    /** the app of before asks Android to take itself off: Android's own question, her own answer; only when the one Farida is here */
    static void bye(Activity a) {
        if (!old(a) || !oneHere(a)) return;
        try { a.startActivity(new Intent(Intent.ACTION_DELETE, android.net.Uri.parse("package:" + a.getPackageName()))); } catch (Throwable e) { Diag.add("one: couldn't ask to go"); }
    }

    /** his switches, as the page heard them from the house (conf.json «f»): what the native side needs of them. Only meetings here; the house refuses the rest by itself */
    static boolean may(Context c, String k) { return KidNas.prefs(c).getInt("f_" + k, 0) == 1; }
    static void follow(Context c, String f) {
        int m = 0; try { m = new JSONObject(f).optInt("meet", 0) == 1 ? 1 : 0; } catch (Exception ignored) { }
        if (m == KidNas.prefs(c).getInt("f_meet", 0)) return;
        KidNas.prefs(c).edit().putInt("f_meet", m).commit(); if (m == 1) Meet.open(c);
    }
}
