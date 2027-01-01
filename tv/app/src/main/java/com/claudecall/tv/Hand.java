package com.claudecall.tv;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Binder;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;

import java.io.File;
import java.io.FileNotFoundException;
import java.util.ArrayList;

/**
 * An app of hers of before (the TV's com.claudecall.tv, the car's com.claudecall.faridacar) gives what it holds to the one Farida on the same device (Jan 1, 2027, he said:
 * «ما تضيعش، تبقى موجودة»): its settings, its files, its page's own store. Only to an app signed with the very same key; read only. While it gives, and after it gave, it stands
 * still (quiet), so there are never two of her with one key and one Tailscale. Nothing is deleted here: if the one Farida goes away, this one is itself again.
 */
public class Hand extends ContentProvider {
    public static final String ONE = "com.claudecall.farida";
    private static final long GIVES = 5 * 60_000;
    /** where its giving stands: the moment it began | "gave" | "" (Mark: every process of it reads the same word; what 180 and 181 wrote is in the settings «hand») */
    private static String mark(Context c) {
        String m = Mark.get(c, "hand"); if (m != null) return m;
        SharedPreferences p = c.getSharedPreferences("hand", Context.MODE_PRIVATE); long at = p.getLong("at", 0);
        return p.getBoolean("gave", false) ? "gave" : at > 0 ? String.valueOf(at) : "";
    }
    private static void mark(Context c, String word) { if (!Mark.put(c, "hand", word)) throw new IllegalStateException("no room for the mark"); }   // (the one that asks is told: nothing is taken from an app that couldn't stand still)

    /** it gives what it holds right now, or it gave it all and the one Farida is here */
    public static boolean quiet(Context c) {
        if (ONE.equals(c.getPackageName())) return false;
        String m = mark(c); long at = 0; try { at = Long.parseLong(m); } catch (NumberFormatException ignored) { }   // ("" = never: a box whose clock begins at 1970 is not giving anything)
        if (at > 0 && Math.abs(System.currentTimeMillis() - at) < GIVES) return true;
        return gave(c);
    }
    public static boolean gave(Context c) { return !ONE.equals(c.getPackageName()) && "gave".equals(mark(c)) && one(c); }
    /** the one Farida is on this device, signed as this app is, and awake (put to sleep = the way back) */
    static boolean one(Context c) { try { return c.getPackageManager().checkSignatures(c.getPackageName(), ONE) == PackageManager.SIGNATURE_MATCH && c.getPackageManager().getApplicationInfo(ONE, 0).enabled; } catch (Exception e) { return false; } }

    private void ours() {
        Context c = getContext(); int u = Binder.getCallingUid();
        if (c == null || (u != android.os.Process.myUid() && c.getPackageManager().checkSignatures(u, android.os.Process.myUid()) != PackageManager.SIGNATURE_MATCH)) throw new SecurityException("not ours");
    }

    /** begin: it stands still and its processes end (the next question wakes a quiet one) | prefs: the settings, file by file | files: the names of its files | done: all was taken | back: it wasn't */
    @Override public Bundle call(String what, String arg, Bundle extra) {
        ours(); Context c = getContext(); Bundle b = new Bundle();
        if ("begin".equals(what)) {
            mark(c, String.valueOf(System.currentTimeMillis()));
            new Handler(Looper.getMainLooper()).postDelayed(() -> end(getContext()), 400);
        } else if ("prefs".equals(what)) {
            for (File f : list(new File(c.getApplicationInfo().dataDir, "shared_prefs"))) {
                String n = f.getName(); if (!n.endsWith(".xml") || n.equals("hand.xml") || n.startsWith("WebView")) continue;
                n = n.substring(0, n.length() - 4); Bundle x = new Bundle();
                for (java.util.Map.Entry<String, ?> e : c.getSharedPreferences(n, Context.MODE_PRIVATE).getAll().entrySet()) {
                    Object o = e.getValue(); String k = e.getKey();
                    if (o instanceof String) x.putString(k, (String) o); else if (o instanceof Boolean) x.putBoolean(k, (Boolean) o); else if (o instanceof Integer) x.putInt(k, (Integer) o);
                    else if (o instanceof Long) x.putLong(k, (Long) o); else if (o instanceof Float) x.putFloat(k, (Float) o);
                    else if (o instanceof java.util.Set) { ArrayList<String> l = new ArrayList<>(); for (Object s : (java.util.Set<?>) o) l.add(String.valueOf(s)); x.putStringArrayList(k, l); }
                }
                b.putBundle(n, x);
            }
        } else if ("files".equals(what)) {
            ArrayList<String> l = new ArrayList<>(); String root = c.getApplicationInfo().dataDir;
            for (String d : new String[] { "files", "app_webview", "databases" }) walk(new File(root, d), d, l, 0);
            b.putStringArrayList("files", l);
        } else if ("done".equals(what)) {
            mark(c, "gave");
            new Handler(Looper.getMainLooper()).postDelayed(() -> end(getContext()), 400);   // (a process of it that began as itself while it gave, as when a box's clock jumps from 1970 to now, goes too)
        }
        else if ("back".equals(what)) mark(c, "");
        return b;
    }

    /** every process of this app ends; Android starts what it must again, and that one finds the mark and stands still */
    static void end(Context c) {
        try {
            int me = android.os.Process.myPid();
            for (android.app.ActivityManager.RunningAppProcessInfo p : ((android.app.ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE)).getRunningAppProcesses())
                if (p.pid != me && p.uid == android.os.Process.myUid()) android.os.Process.killProcess(p.pid);
            android.os.Process.killProcess(me);
        } catch (Throwable ignored) { }
    }

    private static File[] list(File d) { File[] l = d.listFiles(); return l == null ? new File[0] : l; }
    /** the page's caches, an APK on its way and a lock are nobody's memory */
    public static boolean skip(String n) { return n.equals("Cache") || n.equals("Code Cache") || n.equals("GPUCache") || n.equals("DawnCache") || n.contains("ShaderCache") || n.equals("blob_storage") || n.endsWith(".apk") || n.equals("LOCK") || n.equals("webview_data.lock") || n.startsWith("Singleton"); }
    private static void walk(File d, String at, ArrayList<String> l, int deep) {
        for (File f : list(d)) {
            String n = f.getName(); if (skip(n) || l.size() >= 4000 || deep > 8) continue;
            if (f.isDirectory()) walk(f, at + "/" + n, l, deep + 1); else if (f.isFile()) l.add(at + "/" + n);
        }
    }

    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        ours(); String p = u.getPath(); if (!"r".equals(mode) || p == null || getContext() == null) throw new FileNotFoundException();
        try {
            File root = new File(getContext().getApplicationInfo().dataDir).getCanonicalFile(), f = new File(root, p).getCanonicalFile(); String r = root.getPath() + "/", x = f.getPath();
            if (!(x.startsWith(r + "files/") || x.startsWith(r + "app_webview/") || x.startsWith(r + "databases/")) || !f.isFile()) throw new FileNotFoundException();
            return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
        } catch (java.io.IOException e) { throw new FileNotFoundException(); }
    }

    @Override public boolean onCreate() { return true; }
    @Override public Cursor query(Uri u, String[] a, String b, String[] c, String d) { return null; }
    @Override public String getType(Uri u) { return null; }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
