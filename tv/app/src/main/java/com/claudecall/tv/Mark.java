package com.claudecall.tv;

import android.content.Context;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;

/**
 * One short word on the disk that several processes of an app look at (Jan 1, 2027: a car's hand-over in three lost its last word). SharedPreferences can't hold such a word: while one
 * process writes, its file of before stands beside it as «.bak», and a process that opens the same settings at that very moment (a service Android starts again, as it does just then)
 * takes that as a write that broke, and puts the old file back over the new one. Here the new word is written aside and takes the old one's name in one step: a reader finds the one or the other, whole.
 */
public final class Mark {
    private Mark() { }
    private static File at(Context c, String name) { return new File(c.getNoBackupFilesDir(), "mark_" + name); }

    public static boolean put(Context c, String name, String word) {
        File to = at(c, name), aside = new File(to.getPath() + "." + android.os.Process.myPid());
        try {
            try (FileOutputStream o = new FileOutputStream(aside)) { o.write(word.getBytes("UTF-8")); o.getFD().sync(); }
            if (aside.renameTo(to)) { kept(to.getParentFile()); return true; }
        } catch (Exception e) { android.util.Log.w("Farida", "mark " + name + ": " + e); }
        aside.delete(); return false;
    }

    /** the folder's own list on the disk too: a car's key may be turned seconds later */
    private static void kept(File dir) {
        try { java.io.FileDescriptor d = android.system.Os.open(dir.getPath(), android.system.OsConstants.O_RDONLY, 0); try { android.system.Os.fsync(d); } finally { android.system.Os.close(d); } } catch (Exception ignored) { }
    }

    /** null = never written here */
    public static String get(Context c, String name) {
        try (InputStream in = new FileInputStream(at(c, name))) {
            ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[64]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n);
            return o.toString("UTF-8");
        } catch (Exception e) { return null; }
    }
}
