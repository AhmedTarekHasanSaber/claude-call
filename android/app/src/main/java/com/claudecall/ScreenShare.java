package com.claudecall;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.util.Base64;
import android.util.DisplayMetrics;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;

/**
 * «شارك الشاشة» in a call (he asked, Dec 13: «اعمل معاه share للـ mobile screen as input… سعات ببقي عايز اوريله حاجه»):
 * Android asks him once per share, then about one picture a second of the whole screen (JPEG, the long side 768 px)
 * goes to the call's page as a «screen» event, and the page sends it to the voice. A notification says it is on and
 * stops it; the call ending stops it too.
 */
public class ScreenShare extends Service {
    static final int REQ = 77;
    private static final int NOTIF = 5;
    static volatile WebActivity target;   // the page that asked (the call screen, or the app's own «كلّم Claude»)
    private static volatile ScreenShare running;

    private MediaProjection mp;
    private VirtualDisplay vd;
    private ImageReader reader;
    private HandlerThread thread;
    private Handler h;
    private long lastSent;
    private boolean stopping;

    /** From the page: Android's own «start recording or casting?» question. */
    static void ask(WebActivity a) {
        target = a;
        MediaProjectionManager m = a.getSystemService(MediaProjectionManager.class);
        a.startActivityForResult(m.createScreenCaptureIntent(), REQ);
    }

    /** Android's answer: start sharing, or tell the page he said no. */
    static void answered(WebActivity a, int result, Intent data) {
        if (result != android.app.Activity.RESULT_OK || data == null) { a.emit("screen-off", Prefs.t("ماشاركتش الشاشة", "Screen not shared")); return; }
        Intent i = new Intent(a, ScreenShare.class).putExtra("code", result).putExtra("data", data);
        if (Build.VERSION.SDK_INT >= 26) a.startForegroundService(i); else a.startService(i);
    }

    static void stop(Context c) { c.stopService(new Intent(c, ScreenShare.class)); }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent i, int flags, int startId) {
        if (i != null && "stop".equals(i.getAction())) { stopSelf(); return START_NOT_STICKY; }
        if (i == null || mp != null) return START_NOT_STICKY;
        ListenService.createChannels(this);
        PendingIntent stopPi = PendingIntent.getService(this, 6, new Intent(this, ScreenShare.class).setAction("stop"),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new Notification.Builder(this, ListenService.CH_QUIET)
                .setSmallIcon(android.R.drawable.ic_menu_view)
                .setContentTitle(Prefs.t("فريدة بتشوف شاشتك", "Farida is seeing your screen"))
                .setContentText(Prefs.t("دوس «وقّف» لما تخلص", "Tap “Stop” when you're done"))
                .setOngoing(true)
                .addAction(new Notification.Action.Builder(null, Prefs.t("وقّف", "Stop"), stopPi).build())
                .build();
        // the mic too: while he is in another app showing it, Android gives the mic only to a service that holds it,
        // and the voice must still hear him
        int type = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION;
        if (Build.VERSION.SDK_INT >= 30 && checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED)
            type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF, n, type); else startForeground(NOTIF, n);
        } catch (Exception e) {
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION); else startForeground(NOTIF, n);
        }
        running = this;
        try {
            Intent data = Build.VERSION.SDK_INT >= 33 ? i.getParcelableExtra("data", Intent.class) : i.getParcelableExtra("data");
            mp = getSystemService(MediaProjectionManager.class).getMediaProjection(i.getIntExtra("code", 0), data);
        } catch (Exception e) { mp = null; }
        if (mp == null) { send("screen-off", Prefs.t("مقدرتش أشارك الشاشة", "Couldn't share the screen")); stopSelf(); return START_NOT_STICKY; }
        thread = new HandlerThread("screenshare"); thread.start(); h = new Handler(thread.getLooper());
        mp.registerCallback(new MediaProjection.Callback() {   // he stopped it from Android's own chip / the lock screen
            @Override public void onStop() { stopSelf(); }
        }, h);
        DisplayMetrics dm = getResources().getDisplayMetrics();
        float k = Math.min(1f, 768f / Math.max(dm.widthPixels, dm.heightPixels));
        int w = Math.max(2, Math.round(dm.widthPixels * k) & ~1), hh = Math.max(2, Math.round(dm.heightPixels * k) & ~1);
        reader = ImageReader.newInstance(w, hh, PixelFormat.RGBA_8888, 2);
        reader.setOnImageAvailableListener(r -> frame(r, w, hh), h);
        try {
            vd = mp.createVirtualDisplay("claudecall-share", w, hh, dm.densityDpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                    reader.getSurface(), null, h);
        } catch (Exception e) { send("screen-off", Prefs.t("مقدرتش أشارك الشاشة", "Couldn't share the screen")); stopSelf(); }
        return START_NOT_STICKY;
    }

    private void frame(ImageReader r, int w, int hh) {
        Image img = null;
        try {
            img = r.acquireLatestImage();
            if (img == null) return;
            long now = System.currentTimeMillis();
            if (now - lastSent < 1000) return;   // about one a second: what the voice can take
            lastSent = now;
            Image.Plane p = img.getPlanes()[0];
            ByteBuffer buf = p.getBuffer();
            int pad = p.getRowStride() - p.getPixelStride() * w;
            Bitmap bm = Bitmap.createBitmap(w + pad / p.getPixelStride(), hh, Bitmap.Config.ARGB_8888);
            bm.copyPixelsFromBuffer(buf);
            Bitmap crop = pad > 0 ? Bitmap.createBitmap(bm, 0, 0, w, hh) : bm;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            crop.compress(Bitmap.CompressFormat.JPEG, 65, out);
            if (crop != bm) crop.recycle();
            bm.recycle();
            send("screen", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
        } catch (Exception ignored) {
        } finally { if (img != null) img.close(); }
    }

    private void send(String type, String data) {
        WebActivity a = target;
        if (a != null && !a.isDestroyed()) a.emit(type, data);
        else if (!stopping && "screen".equals(type)) stopSelf();   // the call is gone: nobody to show it to
    }

    @Override public void onDestroy() {
        stopping = true;
        if (running == this) running = null;
        try { if (vd != null) vd.release(); } catch (Exception ignored) { }
        try { if (reader != null) reader.close(); } catch (Exception ignored) { }
        try { if (mp != null) mp.stop(); } catch (Exception ignored) { }
        if (thread != null) thread.quitSafely();
        WebActivity a = target; target = null;
        if (a != null && !a.isDestroyed()) a.emit("screen-off", "");
        try { getSystemService(NotificationManager.class).cancel(NOTIF); } catch (Exception ignored) { }
        super.onDestroy();
    }
}
