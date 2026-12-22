package com.claudecall.farida;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Log;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** «صوريني» (he asked Dec 19): her photos go to the tablet's own Gallery (Pictures/Farida) and nowhere else. */
final class Photos {
    static String save(Context c, byte[] jpeg) throws Exception {
        String name = "Farida_" + new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(new Date()) + ".jpg";
        if (Build.VERSION.SDK_INT >= 29) {   // the MediaStore needs no permission from Android 10
            ContentResolver r = c.getContentResolver();
            ContentValues v = new ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
            v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Farida");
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
}
