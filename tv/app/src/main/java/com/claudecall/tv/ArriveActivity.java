package com.claudecall.tv;

import android.app.Activity;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;

/**
 * «بابا وصل البيت» (he asked Dec 26 through the car thread: «لما اوصل لاي مكان يتفتح خريطه علي ال TV و ال Tablet فيها Pin
 * بصورتي و فريده تتكلم»; the look he approved is farida-car/arrive-mock.png): a light map around where he arrived, a pin
 * with his photo, and a white card with Farida's eyes and the sentence. It stays SECS seconds, then finishes, and the TV
 * goes back to what it showed. The NAS starts it only while the TV is on (`tv arrive …`), never waking it.
 *
 * Extras: lat, lon (double), say (the sentence), tiles (a URL template with {z} {x} {y}: the NAS's own OpenStreetMap
 * tiles, on-prem), pic (his photo URL), audio (Farida saying it, made at home), secs (default 20).
 * With no tiles yet the map is the light Google-Maps-like ground alone; the pin and the card still come.
 */
public class ArriveActivity extends Activity {
    static final String TAG = "ClaudeTV";
    static final int Z = 16, TILE = 256;
    final Handler h = new Handler(Looper.getMainLooper());
    final Map<String, Bitmap> tiles = new HashMap<>();
    Bitmap pic;
    MediaPlayer mp;
    double lat, lon;
    String say, tileUrl;
    MapView view;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        lat = getIntent().getDoubleExtra("lat", 30.0444);
        lon = getIntent().getDoubleExtra("lon", 31.2357);
        say = str("say", "");
        try {   // over adb the Arabic comes as base64 (a shell would mangle it)
            String b64 = str("say64", "");
            if (!b64.isEmpty()) say = new String(android.util.Base64.decode(b64, android.util.Base64.DEFAULT), "UTF-8");
        } catch (Exception ignored) {}
        if (say.isEmpty()) say = "بابا وصل";
        tileUrl = str("tiles", "");
        int secs = Math.max(5, Math.min(120, getIntent().getIntExtra("secs", 20)));
        view = new MapView(this);
        setContentView(view);
        load(str("pic", ""), str("audio", ""));
        h.postDelayed(this::finish, secs * 1000L);
        Log.i(TAG, "arrive: " + say + " (" + secs + " s)");
    }

    String str(String k, String d) { String v = getIntent().getStringExtra(k); return v == null ? d : v; }

    void load(final String picUrl, final String audio) {
        if (!audio.isEmpty()) {
            try {
                mp = new MediaPlayer();
                mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build());
                mp.setDataSource(audio);
                mp.setOnPreparedListener(MediaPlayer::start);
                mp.prepareAsync();
            } catch (Exception e) { Log.w(TAG, "arrive: no sound: " + e); }
        }
        new Thread(() -> {
            if (!picUrl.isEmpty()) {
                Bitmap p = fetch(picUrl);
                if (p != null) h.post(() -> { pic = p; view.invalidate(); });
            }
            if (tileUrl.isEmpty()) return;
            double[] c = px(lat, lon);
            int cx = (int) Math.floor(c[0] / TILE), cy = (int) Math.floor(c[1] / TILE);
            for (int dy = -3; dy <= 3; dy++) for (int dx = -5; dx <= 5; dx++) {
                final int x = cx + dx, y = cy + dy;
                Bitmap t = fetch(tileUrl.replace("{z}", "" + Z).replace("{x}", "" + x).replace("{y}", "" + y));
                if (t != null) h.post(() -> { tiles.put(x + "/" + y, t); view.invalidate(); });
            }
        }).start();
    }

    static Bitmap fetch(String u) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
            c.setConnectTimeout(4000); c.setReadTimeout(8000);
            if (c.getResponseCode() != 200) return null;
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] buf = new byte[16384]; int n;
                while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
                byte[] a = o.toByteArray();
                return BitmapFactory.decodeByteArray(a, 0, a.length);
            }
        } catch (Exception e) { return null; }
    }

    /** Web-Mercator world pixels at zoom Z. */
    static double[] px(double lat, double lon) {
        double n = TILE * Math.pow(2, Z), r = Math.toRadians(lat);
        return new double[]{(lon + 180) / 360 * n, (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n};
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {   // any key: back to what he watched at once
        if (e.getAction() == KeyEvent.ACTION_UP) finish();
        return true;
    }

    @Override
    protected void onDestroy() {
        h.removeCallbacksAndMessages(null);
        if (mp != null) { try { mp.release(); } catch (Exception ignored) {} }
        super.onDestroy();
    }

    class MapView extends View {
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        MapView(Context c) { super(c); }

        @Override
        protected void onDraw(Canvas cv) {
            int w = getWidth(), hh = getHeight();
            float s = hh / 720f;                       // drawn for 720p, scaled to the TV
            cv.drawColor(0xFFF2EFE9);                  // Google Maps' light ground
            double[] c = px(lat, lon);
            float sc = s * 1.5f;                       // map tiles a little bigger on a far TV
            for (Map.Entry<String, Bitmap> t : tiles.entrySet()) {
                String[] k = t.getKey().split("/");
                float x = (float) ((Integer.parseInt(k[0]) * TILE - c[0]) * sc + w / 2f);
                float y = (float) ((Integer.parseInt(k[1]) * TILE - c[1]) * sc + hh * 0.42f);
                cv.drawBitmap(t.getValue(), null, new RectF(x, y, x + TILE * sc, y + TILE * sc), p);
            }
            // the pin: a red drop with his photo in a white ring, its point on the place
            float px = w / 2f, py = hh * 0.42f, R = 54 * s;
            Path drop = new Path();
            drop.moveTo(px, py);
            drop.cubicTo(px - R * 0.5f, py - R * 0.9f, px - R * 1.25f, py - R * 1.4f, px - R * 1.25f, py - R * 2.2f);
            drop.arcTo(new RectF(px - R * 1.25f, py - R * 3.45f, px + R * 1.25f, py - R * 0.95f), 180, 180);
            drop.cubicTo(px + R * 1.25f, py - R * 1.4f, px + R * 0.5f, py - R * 0.9f, px, py);
            p.setShader(null); p.setStyle(Paint.Style.FILL);
            p.setColor(0x33000000); cv.drawOval(new RectF(px - R * 0.5f, py - R * 0.12f, px + R * 0.5f, py + R * 0.12f), p);
            p.setColor(0xFFEA4335); cv.drawPath(drop, p);
            float pcx = px, pcy = py - R * 2.2f;
            p.setColor(Color.WHITE); cv.drawCircle(pcx, pcy, R * 1.02f, p);
            if (pic != null) {
                float d = R * 1.86f, k = d / Math.min(pic.getWidth(), pic.getHeight());
                BitmapShader sh = new BitmapShader(pic, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
                Matrix m = new Matrix(); m.setScale(k, k);
                m.postTranslate(pcx - pic.getWidth() * k / 2f, pcy - pic.getHeight() * k / 2f);
                sh.setLocalMatrix(m); p.setShader(sh);
                cv.drawCircle(pcx, pcy, R * 0.93f, p); p.setShader(null);
            } else { p.setColor(0xFFB0BEC5); cv.drawCircle(pcx, pcy, R * 0.93f, p); }
            // the card: white, Farida's two cyan eyes on her dark screen, then the sentence
            float cw = Math.min(w * 0.62f, 820 * s), ch = 150 * s, cx0 = (w - cw) / 2f, cy0 = hh - ch - 48 * s;
            p.setColor(0x22000000); cv.drawRoundRect(new RectF(cx0, cy0 + 6 * s, cx0 + cw, cy0 + ch + 6 * s), 28 * s, 28 * s, p);
            p.setColor(Color.WHITE); cv.drawRoundRect(new RectF(cx0, cy0, cx0 + cw, cy0 + ch), 28 * s, 28 * s, p);
            float fx = cx0 + cw - 24 * s - 120 * s, fy = cy0 + 20 * s;     // her face on the right (Arabic reads from it)
            p.setColor(0xFF15181F); cv.drawRoundRect(new RectF(fx, fy, fx + 120 * s, fy + 110 * s), 22 * s, 22 * s, p);
            p.setColor(0xFF3CF2E6);
            cv.drawRoundRect(new RectF(fx + 22 * s, fy + 30 * s, fx + 50 * s, fy + 80 * s), 8 * s, 8 * s, p);
            cv.drawRoundRect(new RectF(fx + 70 * s, fy + 30 * s, fx + 98 * s, fy + 80 * s), 8 * s, 8 * s, p);
            p.setColor(0xFF202124); p.setTextSize(52 * s); p.setTypeface(Typeface.DEFAULT_BOLD);
            p.setTextAlign(Paint.Align.RIGHT);
            cv.drawText(say, fx - 28 * s, cy0 + ch / 2f + 18 * s, p);
        }
    }
}
