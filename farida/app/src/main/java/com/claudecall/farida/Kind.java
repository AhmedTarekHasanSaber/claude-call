package com.claudecall.farida;

import android.app.ActivityManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;

import com.claudecall.tv.Hand;
import com.claudecall.tv.Mark;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashSet;

/**
 * What this device is, in the one Farida (Jan 1, 2027, he said: «أول ما بينزل يختار نوع الجهاز إيه، كار والّا TV والّا تابلت والّا فون»): asked once, on her first start (Pick), kept here.
 * A device that was linked before this is never asked: what it is, is known (the house's word, its link). Each kind has its own parts and the others' are shut: the TV's screens
 * and its screensaver on a TV alone, the car's hands and settings in the car alone. On a TV nothing of her face runs at all (quiet): the house opens the TV's screens, as it always did.
 */
final class Kind {
    private Kind() { }
    static final String CAR = "com.claudecall.faridacar", TV = "com.claudecall.tv";
    private static final String[] TVS = { "LiveActivity", "ClipsActivity", "PhotoDream", "ArriveActivity", "BoardActivity", "PhotoActivity" };

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("kind", Context.MODE_PRIVATE); }
    /** what was picked (a Mark first: the settings «kind» are opened by every process of hers at the very moment the picker writes them; they hold what 180 and 181 wrote) */
    static String picked(Context c) { String k = seen; if (k == null) { k = Mark.get(c, "kind"); if (k == null) k = prefs(c).getString("k", ""); seen = k; } return k; }
    private static volatile String seen;   // (her other processes end when it changes)
    private static long busy(Context c) { try { return Long.parseLong(String.valueOf(Mark.get(c, "busy"))); } catch (NumberFormatException e) { return 0; } }

    /** "phone" | "tablet" | "car" | "tv", "" = nobody has said yet */
    static String of(Context c) {
        if (Car.on(c)) return "car";
        if (!Kid.every(c)) return Kid.build(c) ? "phone" : "tablet";   // (the builds of before say it by themselves)
        String k = picked(c); if (k.equals("tv")) return k;
        if (Kid.tab(c) || Owner.is(c)) return "tablet";
        return !k.isEmpty() ? k : Kid.paired(c) ? "phone" : "";
    }
    /** Jan 2, 2027 (his order for every device that takes the one Farida: the kind, the QR, the link, and only then her leaves): a box that became a car by his finger and that the house hasn't let in yet. What the
     *  app of before gave (its key is the house's already) and a box the house ever answered as its car are in */
    static boolean carNew(Context c) { return Kid.every(c) && Car.on(c) && !Nas.prefs(c).getBoolean("carIn", false) && !CAR.equals(prefs(c).getString("from", "")); }
    static boolean tv(Context c) { return Kid.every(c) && "tv".equals(picked(c)); }
    /** the same order on a TV (no QR: Tailscale has no part for its chip, and it never leaves the house): one that became a TV by his finger and has no code of his yet. What came from the app of before, and a
     *  TV the house itself put her on or ever opened its cameras on, are in */
    static boolean tvNew(Context c) {
        if (!tv(c)) return false; String m = Mark.get(c, "tvin"); if (m != null) return !m.equals("1");   // ("" = its link was undone from his phone: House.gone)
        return !TV.equals(prefs(c).getString("from", "")) && !c.getSharedPreferences("tv", Context.MODE_PRIVATE).contains("cams");
    }
    /** her first start on a new device: «الجهاز ده إيه؟» */
    static boolean ask(Context c) { return of(c).isEmpty(); }
    /** nothing of hers may run now: a TV, an app of before that gave all it had to the one Farida, or the moment of choosing itself */
    static boolean quiet(Context c) { long b = busy(c); return tv(c) || Hand.quiet(c) || b > 0 && Math.abs(System.currentTimeMillis() - b) < 3 * 60_000; }

    /** what the device looks like: the button the picker stands on */
    static String looks(Context c) {
        if (here(c, CAR)) return "car";
        int ui = c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_TYPE_MASK; PackageManager p = c.getPackageManager();
        if (ui == Configuration.UI_MODE_TYPE_TELEVISION || p.hasSystemFeature(PackageManager.FEATURE_LEANBACK) || here(c, TV)) return "tv";
        if (ui == Configuration.UI_MODE_TYPE_CAR || p.hasSystemFeature(PackageManager.FEATURE_AUTOMOTIVE)) return "car";
        return c.getResources().getConfiguration().smallestScreenWidthDp >= 600 ? "tablet" : "phone";
    }
    /** a 32-bit device: her eyes and her Tailscale have no part for it (build.gradle), so it can only be a TV */
    static boolean small() { return android.os.Build.SUPPORTED_ABIS.length > 0 && android.os.Build.SUPPORTED_ABIS[0].startsWith("armeabi"); }
    static boolean isTv(Context c) { return (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_TYPE_MASK) == Configuration.UI_MODE_TYPE_TELEVISION || c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK); }

    /** an app of hers of before on this device, signed as this one is */
    static boolean here(Context c, String pkg) { try { return !pkg.equals(c.getPackageName()) && c.getPackageManager().checkSignatures(c.getPackageName(), pkg) == PackageManager.SIGNATURE_MATCH; } catch (Exception e) { return false; } }
    static String before(Context c, String k) { String p = k.equals("car") ? CAR : k.equals("tv") ? TV : ""; return !p.isEmpty() && here(c, p) && awake(c, p) ? p : ""; }
    /** an app of before that is put to sleep gives nothing and runs nothing: as if it weren't there (Jan 2, 2027, on the emulator: a TV whose old app slept couldn't be made a TV again) */
    private static boolean awake(Context c, String p) { try { return c.getPackageManager().getApplicationInfo(p, 0).enabled; } catch (Exception e) { return false; } }

    /** his choice, from the picker's own process (her other processes are ended first: they start again as what the device is now). → "" or what went wrong with the old app's things */
    static String choose(Context c, String k) {
        String bad = "", old = before(c, k); SharedPreferences p = prefs(c);
        if (!Mark.put(c, "busy", String.valueOf(System.currentTimeMillis()))) return "no room"; others(c);   // (asked before anything is taken)
        try {
            if (!old.isEmpty()) for (int i = 0; i < 3; i++) { bad = take(c, old); if (bad.isEmpty()) break; try { Thread.sleep(2000); } catch (InterruptedException e) { break; } }   // (Android may end the other app's process at any moment: once more)
            if (!bad.isEmpty()) return bad;   // (the app of before goes on as it was, and this one is still nothing: never two of her with one key)
            SharedPreferences n = Nas.prefs(c);
            if (k.equals("car")) n.edit().putString("role", "car").commit();
            else if ("car".equals(n.getString("role", ""))) n.edit().remove("role").remove("key").commit();   // (he chose the car by mistake: its key goes with it)
            if (!Mark.put(c, "kind", k)) { if (!old.isEmpty()) { n.edit().remove("role").remove("key").commit(); try { tell(c, Uri.parse("content://" + old + ".hand"), "back"); } catch (Exception ignored) { } } return "no room"; } seen = k; p.edit().putString("k", k).commit(); doors(c);
        } finally { Mark.put(c, "busy", ""); }
        others(c);   // (a service of hers that Android started again meanwhile began as nothing: it begins again as what the device is)
        new File(c.getFilesDir(), "run.txt").delete();   // (ended here on purpose: BlackBox must not count it as a fall of hers)
        return bad;
    }

    /** each kind's own parts, and only them (shut in the file itself: on a phone there is no TV in the list of «open with») */
    static void doors(Context c) {
        if (!Kid.every(c)) return;
        PackageManager p = c.getPackageManager(); String k = of(c);
        for (String n : TVS) door(p, new ComponentName(c.getPackageName(), TV + "." + n), k.equals("tv"));
        if (AutoTap.there(c)) door(p, new ComponentName(c, CarHands.class), k.equals("car")); door(p, new ComponentName(c, CarSettings.class), k.equals("car"));
    }
    private static void door(PackageManager p, ComponentName n, boolean open) {
        int st = open ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DEFAULT;
        try { if (p.getComponentEnabledSetting(n) != st) p.setComponentEnabledSetting(n, st, PackageManager.DONT_KILL_APP); } catch (Throwable e) { android.util.Log.w("Farida", "door: " + e); }
    }

    /** her other processes end (hers alone, never another app's) */
    static void others(Context c) {
        int me = android.os.Process.myPid();
        try { for (ActivityManager.RunningAppProcessInfo x : ((ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE)).getRunningAppProcesses()) if (x.pid != me && x.uid == android.os.Process.myUid()) android.os.Process.killProcess(x.pid); } catch (Throwable ignored) { }
    }

    /** Jan 1, 2027 (two car runs of five: «Killing …:pick: depends on provider … in dying proc»): the app of before ends its own processes at «begin», and Android ends with them whoever holds
     *  its provider the ordinary way (ContentResolver.call, openInputStream): her picker went in the middle. Held the unstable way nobody is ended: a process that goes is an
     *  exception here, and the question is asked again of the one that comes after it */
    private interface Ask<T> { T of(android.content.ContentProviderClient p) throws Exception; }
    private static <T> T hold(Context c, Uri u, Ask<T> q) throws Exception {
        for (int i = 0; ; i++) {
            android.content.ContentProviderClient p = c.getContentResolver().acquireUnstableContentProviderClient(u);
            try { if (p == null) throw new android.os.DeadObjectException("no provider"); return q.of(p); }
            catch (android.os.DeadObjectException e) { if (i >= 5) throw e; Thread.sleep(600); }
            finally { if (p != null) p.release(); }
        }
    }
    private static Bundle tell(Context c, Uri u, String what) throws Exception { return hold(c, u, (p) -> p.call(what, null, null)); }
    private static android.os.ParcelFileDescriptor file(Context c, Uri u, Uri f) throws Exception { return hold(c, u, (p) -> { android.os.ParcelFileDescriptor d = p.openFile(f, "r"); if (d == null) throw new java.io.FileNotFoundException(); return d; }); }

    /** all that the app of before holds: its settings (her key, his choices), its files (her Tailscale, what waits for the house), her page's own store. The app of before stands still from the
     *  first question; if anything fails it is itself again, and this one begins as a new one */
    static String take(Context c, String pkg) {
        ArrayList<String> laid = null; Bundle put = null; File root = new File(c.getApplicationInfo().dataDir);
        Uri u = Uri.parse("content://" + pkg + ".hand");
        try {
            tell(c, u, "begin"); Thread.sleep(1500);
            Bundle ps = tell(c, u, "prefs"), fs = tell(c, u, "files");
            if (ps == null || fs == null) throw new Exception("no answer");
            File tmp = new File(c.getCacheDir(), "hand"); wipe(tmp);
            ArrayList<String> names = fs.getStringArrayList("files"), got = new ArrayList<>(); int n = 0;
            for (String f : names == null ? new ArrayList<String>() : names) {
                if (f.contains("..") || !f.matches("(files|app_webview|databases)/.+")) continue;
                File to = new File(tmp, f); to.getParentFile().mkdirs();
                try (InputStream in = new android.os.ParcelFileDescriptor.AutoCloseInputStream(file(c, u, u.buildUpon().path("/" + f).build())); FileOutputStream o = new FileOutputStream(to)) { byte[] b = new byte[65536]; int k; while ((k = in.read(b)) > 0) o.write(b, 0, k); }
                catch (java.io.FileNotFoundException gone) { to.delete(); continue; }
                n++; got.add(f);
            }
            laid = got; put = ps;
            for (String f : new String[] { "app_webview", "databases" }) if (new File(tmp, f).isDirectory()) { wipe(new File(root, f)); }
            lay(tmp, root);
            int k = 0; for (String name : ps.keySet()) { Bundle b = ps.getBundle(name); if (b != null && !name.equals("kind")) { put(c.getSharedPreferences(name, Context.MODE_PRIVATE), b); k += b.size(); } }
            tell(c, u, "done"); wipe(tmp);
            prefs(c).edit().putString("from", pkg).putString("took", n + " files, " + k + " settings").commit();
            return "";
        } catch (Throwable e) {
            if (laid != null) {   // (what was laid here goes before the app of before is itself again)
                for (String f : laid) new File(root, f).delete();
                for (String name : put.keySet()) if (!name.equals("kind")) c.getSharedPreferences(name, Context.MODE_PRIVATE).edit().clear().commit();
            }
            try { tell(c, u, "back"); } catch (Throwable ignored) { }
            android.util.Log.w("Farida", "hand: " + (laid == null ? "nothing was laid, " : "taken back, ") + e, e); return e.getClass().getSimpleName() + (e.getMessage() == null ? "" : " " + e.getMessage().substring(0, Math.min(60, e.getMessage().length())));
        }
    }
    @SuppressWarnings("deprecation")
    private static void put(SharedPreferences p, Bundle b) {
        SharedPreferences.Editor e = p.edit();
        for (String k : b.keySet()) {
            Object o = b.get(k);
            if (o instanceof String) e.putString(k, (String) o); else if (o instanceof Boolean) e.putBoolean(k, (Boolean) o); else if (o instanceof Integer) e.putInt(k, (Integer) o);
            else if (o instanceof Long) e.putLong(k, (Long) o); else if (o instanceof Float) e.putFloat(k, (Float) o);
            else if (o instanceof ArrayList) { HashSet<String> s = new HashSet<>(); for (Object x : (ArrayList<?>) o) s.add(String.valueOf(x)); e.putStringSet(k, s); }
        }
        e.commit();
    }
    private static void lay(File from, File to) {
        File[] l = from.listFiles(); if (l == null) return; to.mkdirs();
        for (File f : l) { File t = new File(to, f.getName()); if (f.isDirectory()) lay(f, t); else { t.delete(); if (!f.renameTo(t)) android.util.Log.w("Farida", "hand: " + f.getName()); } }
    }
    private static void wipe(File f) { File[] l = f.listFiles(); if (l != null) for (File x : l) wipe(x); f.delete(); }
}
