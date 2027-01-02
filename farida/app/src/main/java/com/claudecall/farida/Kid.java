package com.claudecall.farida;

import android.Manifest;
import android.app.Activity;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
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

    /** a person's own device (a phone of the family, another one of his). Jan 1, 2027 («apk واحد لكل الاجهزه»): the one APK (`-Pphone`) is the home's tablet too, and which it is comes from the link, not from the file */
    static boolean build(Context c) { return !who(c).isEmpty() && !tab(c) && !car(c); }
    /** the tablet's app of before on his car's box, if it is still there (the house said «car» to it, build 121): it stays what it was, never somebody's phone asking for a code */
    private static boolean car(Context c) { return every(c) && "car".equals(Nas.prefs(c).getString("role", "")); }

    // ---- the one APK as the home's tablet: where the house said «tablet» to this very app (the tablet that took it as an update: kept in her settings since build 122), or a code of his «اربط تابلت البيت»
    static boolean every(Context c) { return "phone".equals(who(c)); }
    static boolean tab(Context c) {
        if (!every(c)) return false;
        SharedPreferences p = Nas.prefs(c); String r = p.getString("role", ""); return "tablet".equals(r) || (r.isEmpty() && p.getInt("wallpaperV", 0) >= 1);
    }
    /** her screen as Android's home: the one APK's is a door of its own (.Home), shut as it comes, so nobody's phone is ever asked «which home?»; opened on the tablet alone */
    static ComponentName door(Context c) { return every(c) ? new ComponentName(c.getPackageName(), "com.claudecall.farida.Home") : new ComponentName(c, MainActivity.class); }
    /** the tablet's two doors in the one APK: her home and the owner's (Admin). On a person's phone, once it is linked, neither is there; where she is the owner neither is ever shut (Android would take the tablet from her; and a tablet whose data was cleared opens on her still, asking for its code) */
    static void doors(Context c) {
        if (!every(c)) return;
        try {
            boolean t = tab(c), own = Owner.is(c); android.content.pm.PackageManager p = c.getPackageManager();
            door(p, door(c), t || own ? android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_ENABLED : android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_DEFAULT);
            door(p, new ComponentName(c, Admin.class), t || own || !paired(c) ? android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_DEFAULT : android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_DISABLED);
        } catch (Throwable e) { Diag.add("doors: " + e); }
    }
    private static void door(android.content.pm.PackageManager p, ComponentName n, int st) { if (p.getComponentEnabledSetting(n) != st) p.setComponentEnabledSetting(n, st, android.content.pm.PackageManager.DONT_KILL_APP); }

    static Intent open(Context c) { return new Intent(c, MainActivity.class).setPackage(c.getPackageName()); }

    /** linked to her row (163's «paired»): her key is known to the house */
    static boolean paired(Context c) { return KidNas.prefs(c).getBoolean("paired", false); }

    /** her «أماكني» code → the house (home Wi-Fi only); "" = linked, else the house's own words */
    static String pair(Context c, String code) {
        try {
            JSONObject o = new JSONObject().put("code", String.valueOf(code).replaceAll("[^0-9]", "")).put("key", Car.on(c) ? Nas.key(c) : KidNas.key(c)).put("kid", 1).put("dev", every(c) && ("tablet".equals(Kind.picked(c)) || c.getResources().getConfiguration().smallestScreenWidthDp >= 600) ? 1 : 0).put("kind", Kind.of(c));   // (dev: this can be the home's tablet: the one app, on a tablet's screen; «اربط تابلت البيت» typed on a phone by mistake is refused)
            KidNas.fresh(); KidNas.Res r = KidNas.call(c, "POST", "/board/pair", o.toString());
            if (r.code == 200) { String lan = new JSONObject(r.text).optString("lan", ""); if (Nas.net24(lan) != null) { Nas.learnLan(c, lan); if (KidNas.prefs(c).getString("nas", "").isEmpty()) KidNas.prefs(c).edit().putString("nas", lan).apply(); } }   // (linked from outside: where the house is on its own Wi-Fi, for when she comes home)
            if (r.code == 200 && every(c) && "tablet".equals(new JSONObject(r.text).optString("kind"))) {   // his code «تابلت البيت»: the key he let in is the tablet's from now; she begins again as it (MainActivity.kidPair)
                Nas.prefs(c).edit().putString("key", KidNas.key(c)).putString("role", "tablet").commit(); doors(c); Diag.add("role: tablet, by his code"); return "";
            }
            if (Kind.tv(c)) {   // Jan 2, 2027: his code «اربط التلفزيون»: where the house is and the key it let in go to the TV's own screens (House.java)
                if (r.code == 200) {
                    if (!"tv".equals(new JSONObject(r.text).optString("kind"))) return "ده مش كود التلفزيون: «اربط التلفزيون» تحت اسمك";
                    c.getSharedPreferences("tv", Context.MODE_PRIVATE).edit().putString("nas", KidNas.prefs(c).getString("nas", "")).putString("key", KidNas.key(c)).commit();
                    if (!com.claudecall.tv.Mark.put(c, "tvin", "1")) return "مفيش مكان على التلفزيون";
                    Kind.others(c); return "";   // (the TV's screens live in another process: one that read its settings before this starts again)
                }
                if (r.code <= 0) return "مش لاقية البيت. التلفزيون لازم يكون على نت البيت";
            }
            if (Car.on(c)) { String k = r.code == 200 ? new JSONObject(r.text).optString("kind") : ""; if ("car".equals(k)) { Nas.prefs(c).edit().putBoolean("carIn", true).commit(); return ""; } if (r.code == 200) return "ده مش كود العربية: «اربط العربية» تحت اسمك"; }
            if (r.code == 200 && "place".equals(new JSONObject(r.text).optString("only"))) { noPlace(c, new JSONObject(r.text).optInt("place", 1) == 0); KidNas.prefs(c).edit().putBoolean("paired", true).apply(); doors(c); return ""; }
            if (r.code == 200) { KidNas.prefs(c).edit().remove("key").apply(); return "ده مش كود «أماكني»"; }   // (never let in to the board)
            if (r.code <= 0) { Diag.add("link: no house (" + Diag.net(c) + ", tailscale " + Ts.word() + ")"); return "Running".equals(Ts.word()) ? "البيت مش بيرد دلوقتي. جرّب تاني بعد دقيقة" : "مش لاقية البيت. الجهاز لازم يكون على واي فاي البيت، أو متوصل بـ Tailscale الأول"; }
            String e = new JSONObject(r.text.isEmpty() ? "{}" : r.text).optString("error", "");
            return e.isEmpty() ? "الكود مش صح، اطلبي من بابا كود جديد" : e;
        } catch (Exception e) { return "حصلت مشكلة، جربي تاني"; }
    }

    /** her place: "ask" | "perm" | "paused" | "fg" | "on" (163's words) */
    static String place(Context c) { if (KidNas.prefs(c).getBoolean("noPlace", false)) return "none"; String w = KidPlace.word(c); int i = w.indexOf(' '); return i > 0 ? w.substring(0, i) : w; }

    /** Jan 1: one device says where its person is; on another one of theirs (and on any of his own) the question is never asked */
    private static void noPlace(Context c, boolean no) { if (no != KidNas.prefs(c).getBoolean("noPlace", false)) KidNas.prefs(c).edit().putBoolean("noPlace", no).apply(); }

    /** her ONE yes (163): the house knows her places and she is on her father's map */
    private static boolean again;   // (her yes was there already: it was the card «أندرويد لسه مش سامح» she touched)
    static void agree(Activity a) {
        again = KidPlace.agreed(a);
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
        if (code == ASK_LOC && again && !KidPlace.allowed(a) && !a.shouldShowRequestPermissionRationale(Manifest.permission.ACCESS_FINE_LOCATION))   // (Android asks no more: its own page of her is the only way left)
            try { a.startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + a.getPackageName()))); } catch (Throwable ignored) { }
        KidPlace.sync(a, true);
        return true;
    }

    /** her ten minutes' bell (KeepReceiver): the house's word on her places once an hour (163's UpJob did it) */
    private static long lookAt;
    static void look(Context c) {
        if (!build(c) || System.currentTimeMillis() - lookAt < 55 * 60_000) return;
        lookAt = System.currentTimeMillis(); start(c); Updater.check(c);   // (her new build too, as the app of before looked every hour with its page closed: on a Wi-Fi, and only when Android lets her put it on by herself)
    }

    /** at start: the house's word on her places, then her place goes on if she said yes */
    static void start(final Context c) {
        if (!build(c)) return;
        final Context app = c.getApplicationContext();
        new Thread(() -> { try { KidPlace.ask(app, false); KidPlace.sync(app, false); } catch (Throwable ignored) { } }, "kid-place").start();
    }

    // ---- the one Farida (Dec 30, «لما أنزل فريدة على أي جهاز تبقى نفس الـ apk»): her app of before takes it from the house, on her tap, and then offers to delete itself. Nothing is copied:
    // everything of hers is at the house, and the new one is linked with a new code (which puts the old one's key out)
    static final String ONE = "com.claudecall.farida";   // (Jan 1: the one APK keeps the tablet's name, so the tablet takes it as an update)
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
        Nas.Res r = Nas.fetch(c, "dist/farida-version.json", 15000, false); if (r.code != 200) return null;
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
                Updater.download(b + "/dist/farida.apk", f);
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
        int m = 0; try { JSONObject o = new JSONObject(f); m = o.optInt("meet", 0) == 1 ? 1 : 0; if (o.has("loc")) noPlace(c, o.optInt("loc", 1) == 0); } catch (Exception ignored) { }
        if (m == KidNas.prefs(c).getInt("f_meet", 0)) return;
        KidNas.prefs(c).edit().putInt("f_meet", m).commit(); if (m == 1) Meet.open(c);
    }
}
