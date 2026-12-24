package com.claudecall.farida;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Log;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Date;
import java.util.Locale;

/** «صوريني» (he asked Dec 19): her photos go to the tablet's own Gallery (Pictures/Farida) and nowhere else.
 *  Build 86 (Dec 23, 22:22: «وريني الصور», «امسحي صورتك دي», and she could do neither): her album (album.js) lists them, shows them, and takes one away: only ever one of
 *  hers, one at a time, and a copy of it stays in the app's own trash for 30 days. */
final class Photos {
    private static final String DIR = Environment.DIRECTORY_PICTURES + "/Farida";
    private static final java.util.regex.Pattern NAME = java.util.regex.Pattern.compile("Farida_(\\d{8}_\\d{6})[ ()0-9]*\\.jpg");
    private static final int MAX = 120, TRASH_MAX = 200;
    private static final long TRASH_MS = 30L * 24 * 3600_000;

    static String save(Context c, byte[] jpeg) throws Exception {
        return put(c, jpeg, "Farida_" + new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(new Date()) + ".jpg");
    }
    private static String put(Context c, byte[] jpeg, String name) throws Exception {
        if (Build.VERSION.SDK_INT >= 29) {   // the MediaStore needs no permission from Android 10
            ContentResolver r = c.getContentResolver();
            ContentValues v = new ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
            v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            v.put(MediaStore.Images.Media.RELATIVE_PATH, DIR);
            v.put(MediaStore.Images.Media.IS_PENDING, 1);
            Uri u = r.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (u == null) return "err no uri";
            try (OutputStream o = r.openOutputStream(u)) { o.write(jpeg); }
            v.clear(); v.put(MediaStore.Images.Media.IS_PENDING, 0);
            r.update(u, v, null, null);
            // Dec 22 (he said the photos weren't in the Gallery though she said so): read it back before saying «ok»
            long size = -1;
            try (android.os.ParcelFileDescriptor fd = r.openFileDescriptor(u, "r")) { if (fd != null) size = fd.getStatSize(); }
            if (size < jpeg.length) { Diag.add("photo: the Gallery has " + size + " of " + jpeg.length + " bytes"); return "err short " + size; }
        } else {   // Android 7-9: the public Pictures folder (WRITE_EXTERNAL_STORAGE, granted by the device owner)
            File d = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES), "Farida");
            if (!d.exists() && !d.mkdirs()) return "err no folder";
            File f = new File(d, name);
            try (FileOutputStream o = new FileOutputStream(f)) { o.write(jpeg); }
            android.media.MediaScannerConnection.scanFile(c, new String[]{f.getAbsolutePath()}, new String[]{"image/jpeg"}, null);
        }
        Log.i("Farida", "photo saved to the Gallery (" + jpeg.length / 1024 + " KB)");
        return "ok";
    }

    // ---------------- her album. Without the storage permission the MediaStore shows an app its own pictures only: these are the ones she took
    /** the newest first: [{"id":"41","t":<when, ms>,"w":1920,"h":1080}, …] */
    static String list(Context c) throws Exception {
        org.json.JSONArray l = new org.json.JSONArray();
        if (Build.VERSION.SDK_INT < 29) return l.toString();
        purge(c);
        try (Cursor q = c.getContentResolver().query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, new String[]{"_id", "_display_name", "date_added", "width", "height"},
                "relative_path=?", new String[]{DIR + "/"}, "_display_name DESC, _id DESC")) {
            while (q != null && q.moveToNext() && l.length() < MAX)
                l.put(new org.json.JSONObject().put("id", String.valueOf(q.getLong(0))).put("t", when(q.getString(1), q.getLong(2) * 1000)).put("w", q.getInt(3)).put("h", q.getInt(4)));
        }
        return l.toString();
    }
    /** a photo brought back from the trash is «added» now: its name says when it was taken */
    private static long when(String name, long added) {
        java.util.regex.Matcher m = NAME.matcher(String.valueOf(name));
        try { if (m.matches()) { Date d = new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).parse(m.group(1)); if (d != null) return d.getTime(); } } catch (Exception ignored) { }
        return added;
    }
    private static Uri uri(String id) { return ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, Long.parseLong(id)); }
    /** its name in her folder, null = no such photo of hers */
    private static String nameOf(Context c, String id) {
        if (Build.VERSION.SDK_INT < 29 || id == null || !id.matches("[0-9]{1,18}")) return null;
        try (Cursor q = c.getContentResolver().query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, new String[]{"_display_name"}, "_id=? AND relative_path=?", new String[]{id, DIR + "/"}, null)) {
            return q != null && q.moveToFirst() ? q.getString(0) : null;
        }
    }
    private static byte[] all(InputStream in) throws Exception {
        try (InputStream i = in) { ByteArrayOutputStream o = new ByteArrayOutputStream(256 * 1024); byte[] b = new byte[32 * 1024]; for (int n; (n = i.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > 24 * 1024 * 1024) throw new java.io.IOException("too big"); } return o.toByteArray(); }
    }
    /** the picture for her page (photo/<id>.jpg): px > 0 = a small one, 0 = as it is; null = none */
    static byte[] read(Context c, String id, int px) {
        try {
            if (nameOf(c, id) == null) return null;
            if (px > 0) {
                Bitmap b = c.getContentResolver().loadThumbnail(uri(id), new android.util.Size(px, px), null); ByteArrayOutputStream o = new ByteArrayOutputStream(40 * 1024);
                b.compress(Bitmap.CompressFormat.JPEG, 84, o); b.recycle(); return o.toByteArray();
            }
            return all(c.getContentResolver().openInputStream(uri(id)));
        } catch (Throwable t) { Log.w("Farida", "photo read: " + t); return null; }
    }
    private static File trashDir(Context c) { return new File(c.getFilesDir(), "photo-trash"); }
    /** one of hers leaves the Gallery: only after a whole copy of it is in her trash → "ok <its name there>" or "err why" */
    static synchronized String trash(Context c, String id) throws Exception {
        String name = nameOf(c, id); if (name == null) return "err no such photo";
        if (!NAME.matcher(name).matches()) return "err not hers";
        byte[] b = all(c.getContentResolver().openInputStream(uri(id))); if (b.length < 100) return "err empty";
        File d = trashDir(c), f = new File(d, name), w = new File(d, name + ".new"); if (!d.isDirectory() && !d.mkdirs()) return "err no trash";
        boolean whole = false;
        try { try (FileOutputStream o = new FileOutputStream(w)) { o.write(b); o.getFD().sync(); } whole = w.length() == b.length && Arrays.equals(b, all(new FileInputStream(w))) && w.renameTo(f); }
        catch (java.io.IOException x) { Log.w("Farida", "photo copy: " + x); } finally { if (w.exists()) w.delete(); }   // (a full tablet: no half of a copy stays there)
        if (!whole) return "err not copied";
        String why = "still there"; try { c.getContentResolver().delete(uri(id), null, null); } catch (RuntimeException x) { why = String.valueOf(x.getClass().getSimpleName()); }
        if (nameOf(c, id) != null) { f.delete(); return "err " + why; }   // the copy goes only while the photo itself is still in the Gallery: whatever the answer was, one of the two always stays
        f.setLastModified(System.currentTimeMillis()); Diag.add("photo: one put in the trash"); return "ok " + name;
    }
    /** … and back ("" = the last one put there) */
    static synchronized String untrash(Context c, String name) throws Exception {
        File f = null;
        if (name == null || name.isEmpty()) { File[] l = trashed(c); for (File x : l) if (f == null || x.lastModified() > f.lastModified()) f = x; }
        else if (NAME.matcher(name).matches()) f = new File(trashDir(c), name);
        if (f == null || !f.isFile()) return "err nothing there";
        String r = put(c, all(new FileInputStream(f)), f.getName()); if (r.startsWith("ok")) { f.delete(); Diag.add("photo: one back from the trash"); }
        return r;
    }
    /** what waits there, the last one put there first: [{"n":"Farida_….jpg","t":<since when, ms>}, …] */
    static String gone(Context c) throws Exception {
        org.json.JSONArray l = new org.json.JSONArray(); File[] f = trashed(c); Arrays.sort(f, (a, b) -> Long.compare(b.lastModified(), a.lastModified()));
        for (File x : f) l.put(new org.json.JSONObject().put("n", x.getName()).put("t", x.lastModified())); return l.toString();
    }
    private static File[] trashed(Context c) { File[] l = trashDir(c).listFiles((d, n) -> NAME.matcher(n).matches()); return l == null ? new File[0] : l; }
    private static synchronized void purge(Context c) {
        File[] l = trashed(c); if (l.length == 0) return; long now = System.currentTimeMillis(); Arrays.sort(l, (a, b) -> Long.compare(b.lastModified(), a.lastModified()));
        for (int i = 0; i < l.length; i++) if (i >= TRASH_MAX || now - l[i].lastModified() > TRASH_MS) l[i].delete();
    }
}
