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
    // Dec 29 (he said, through the tablet thread: the pictures he puts for people and places in «أماكني» must show on the
    // screens): map.json's logo / hlogo = place.jpg / home.jpg beside it; the place's on the card's left, home's in its disc
    Bitmap logo, hlogo;
    // Dec 30 (he asked, through the mobile thread): several of the house reach a place together = ONE card, a pin for each,
    // side by side on the same place: map.json's more = [{color, pic}] after the first; their pictures are pin1.jpg, pin2.jpg …
    final java.util.List<Bitmap> morePic = new java.util.ArrayList<>();
    final java.util.List<Integer> moreCol = new java.util.ArrayList<>();
    MediaPlayer mp;
    double lat, lon;
    String say, tileUrl;
    MapView view;
    org.json.JSONObject map;
    // Dec 28 (he said, through the tablet thread: «بيجيب صورتي الأول … وبعد كده بيجيب صورة الخريطة، فالمفروض الخريطة تعمل لها
    // بريبير الأول قبل ما تخش»): nothing is drawn and nothing is said until the map, his photo and the sound are all in
    // (READY_MS at most, then what came); till then the window is clear and what was on the TV stays seen. SECS count from then.
    static final long READY_MS = 6000;
    boolean shown, picDone, mapDone, soundDone, playing;
    int secs = 20;
    // Dec 29 (he said, through the tablet thread: «يظهر دايمًا location البيت فين بالنسبة للمكان بتاعه … الأولاد يبقوا عارفين
    // بُعدي عن البيت … وينفع كمان يكتب ETA»): from TV 33 the house's map.json may carry at [x,y] (the pin, in the map's own
    // units), home [x,y] (the house; none when the place IS home), color (the person's, the pin's ring) and eta (a ready line)
    float pinX = -1, pinY = -1, homeX = -1, homeY = -1;
    float mapTx, mapTy, mapK = 0;   // the map's units -> the screen (for way: the real road from at to home, Dec 29)   // {"w","h","areas":[[kind,[x,y,…],…]],"roads":[[class,name,[x,y,…]]],"names":[[text,x,y,"place"|"poi"]]}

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
        secs = Math.max(5, Math.min(120, getIntent().getIntExtra("secs", 20)));
        view = new MapView(this);
        setContentView(view);
        load(str("pic", ""), str("audio", ""));
        h.postDelayed(this::show, READY_MS);   // what came by then is shown
        Log.i(TAG, "arrive: " + say + " (" + secs + " s)");
    }

    /** everything in (or READY_MS gone): the card comes, her voice starts, and the seconds begin */
    void ready() { if (picDone && mapDone && soundDone) show(); }

    void show() {
        if (shown || isFinishing()) return;
        shown = true;
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0xFFF2EFE9));
        view.invalidate();
        if (mp != null && soundDone && !playing) { playing = true; try { mp.start(); } catch (Exception ignored) {} }
        h.postDelayed(this::finish, secs * 1000L);
        Log.i(TAG, "arrive shown: map " + mapDone + ", photo " + picDone + ", sound " + soundDone);
    }

    String str(String k, String d) { String v = getIntent().getStringExtra(k); return v == null ? d : v; }

    void load(final String picUrl, final String audio) {
        soundDone = audio.isEmpty();
        if (!audio.isEmpty()) {
            try {
                mp = new MediaPlayer();
                mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build());
                mp.setDataSource(audio);
                mp.setOnPreparedListener(m -> {   // prepared and waiting: it plays when the card shows
                    soundDone = true;
                    if (shown && !playing) { playing = true; m.start(); } else ready();
                });
                mp.setOnErrorListener((m, a, b) -> { soundDone = true; mp = null; ready(); return true; });
                mp.prepareAsync();
            } catch (Exception e) { Log.w(TAG, "arrive: no sound: " + e); mp = null; soundDone = true; }
        }
        new Thread(() -> {   // his photo (it may be empty: his wife's card) alongside the map
            Bitmap p = picUrl.isEmpty() ? null : fetch(picUrl);
            h.post(() -> { pic = p; picDone = true; if (shown) view.invalidate(); ready(); });
        }).start();
        new Thread(() -> {
            if (tileUrl.isEmpty()) { h.post(() -> { mapDone = true; ready(); }); return; }
            if (tileUrl.contains("map.json")) {   // the house's own vector map (Dec 26, the tablet thread): drawn here
                String js = fetchText(tileUrl);
                org.json.JSONObject m = null;
                if (js != null) try { m = new org.json.JSONObject(js); } catch (Exception e) { Log.w(TAG, "arrive: bad map: " + e); }
                if (m != null) {   // the place's and home's own pictures, from the same address (none: the drawn ones stay)
                    String base = tileUrl;   // (its query, if any, goes along)
                    if (m.optBoolean("logo", false)) logo = fetch(base.replace("map.json", "place.jpg"));
                    if (m.optBoolean("hlogo", false)) hlogo = fetch(base.replace("map.json", "home.jpg"));
                    org.json.JSONArray more = m.optJSONArray("more");
                    for (int i = 0; more != null && i < more.length() && i < 4; i++) {
                        org.json.JSONObject o = more.optJSONObject(i); int col = 0xFFEA4335;
                        try { String cs = o == null ? "" : o.optString("color", ""); if (cs.startsWith("#")) col = Color.parseColor(cs); } catch (Exception ignored) {}
                        Bitmap b = o != null && o.optBoolean("pic", false) ? fetch(base.replace("map.json", "pin" + (i + 1) + ".jpg")) : null;
                        synchronized (morePic) { morePic.add(b); moreCol.add(col); }
                    }
                }
                final org.json.JSONObject mm = m;
                h.post(() -> { map = mm; mapDone = true; if (shown) view.invalidate(); ready(); });
                return;
            }
            double[] c = px(lat, lon);
            int cx = (int) Math.floor(c[0] / TILE), cy = (int) Math.floor(c[1] / TILE);
            for (int dy = -3; dy <= 3; dy++) for (int dx = -5; dx <= 5; dx++) {
                final int x = cx + dx, y = cy + dy;
                Bitmap t = fetch(tileUrl.replace("{z}", "" + Z).replace("{x}", "" + x).replace("{y}", "" + y));
                if (t != null) h.post(() -> { tiles.put(x + "/" + y, t); if (shown) view.invalidate(); });
            }
            h.post(() -> { mapDone = true; ready(); });
        }).start();
    }

    static String fetchText(String u) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
            c.setConnectTimeout(4000); c.setReadTimeout(10000);
            if (c.getResponseCode() != 200) return null;
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] buf = new byte[16384]; int n;
                while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
                return o.toString("UTF-8");
            }
        } catch (Exception e) { return null; }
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
            if (!shown) return;                        // clear till the map is in: what was on the TV stays seen
            int w = getWidth(), hh = getHeight();
            float s = hh / 720f;                       // drawn for 720p, scaled to the TV
            cv.drawColor(0xFFF2EFE9);                  // Google Maps' light ground
            double[] c = px(lat, lon);
            pinX = w / 2f; pinY = hh * 0.42f; homeX = -1; mapK = 0;
            if (map != null) drawMap(cv, w, hh, s);
            int pinCol = 0xFFEA4335;
            String eta = "";
            if (map != null) {
                try { String cs = map.optString("color", ""); if (cs.startsWith("#")) pinCol = Color.parseColor(cs); } catch (Exception ignored) {}
                eta = map.optString("eta", "");
            }
            float sc = s * 1.5f;                       // map tiles a little bigger on a far TV
            for (Map.Entry<String, Bitmap> t : tiles.entrySet()) {
                String[] k = t.getKey().split("/");
                float x = (float) ((Integer.parseInt(k[0]) * TILE - c[0]) * sc + w / 2f);
                float y = (float) ((Integer.parseInt(k[1]) * TILE - c[1]) * sc + hh * 0.42f);
                cv.drawBitmap(t.getValue(), null, new RectF(x, y, x + TILE * sc, y + TILE * sc), p);
            }
            float R = 54 * s;
            if (homeX >= 0) {   // the house: a soft dotted line to it, under both marks, then a green disc with a white house
                Paint d = new Paint(Paint.ANTI_ALIAS_FLAG); d.setStyle(Paint.Style.STROKE); d.setStrokeCap(Paint.Cap.ROUND);
                d.setStrokeWidth(5 * s); d.setColor(0x99707780);
                d.setPathEffect(new android.graphics.DashPathEffect(new float[]{2 * s, 14 * s}, 0));
                // he said Dec 29 «متعملش خط مستقيم … لكن ارسم path حقيقي»: the house's own road (way), else the dotted line
                org.json.JSONArray way = map == null ? null : map.optJSONArray("way");
                if (way != null && way.length() >= 4 && mapK > 0) {
                    Path wp = new Path();
                    for (int i = 0; i + 1 < way.length(); i += 2) {
                        float x = mapTx + (float) way.optDouble(i) * mapK, y = mapTy + (float) way.optDouble(i + 1) * mapK;
                        if (i == 0) wp.moveTo(x, y); else wp.lineTo(x, y);
                    }
                    Paint r = new Paint(Paint.ANTI_ALIAS_FLAG); r.setStyle(Paint.Style.STROKE);
                    r.setStrokeCap(Paint.Cap.ROUND); r.setStrokeJoin(Paint.Join.ROUND);
                    float u = mapK;   // its widths are in the map's own units (its 1280×720 frame)
                    r.setColor(0xFF0B57D0); r.setStrokeWidth(13 * u); cv.drawPath(wp, r);
                    r.setColor(0xFF4C8DF6); r.setStrokeWidth(8 * u); cv.drawPath(wp, r);
                } else cv.drawLine(homeX, homeY, pinX, pinY, d);
                float hr = hh * 0.035f;
                p.setShader(null); p.setStyle(Paint.Style.FILL);
                p.setColor(0x33000000); cv.drawCircle(homeX, homeY + 3 * s, hr * 1.08f, p);
                p.setColor(Color.WHITE); cv.drawCircle(homeX, homeY, hr * 1.08f, p);
                p.setColor(0xFF1E8E5A); cv.drawCircle(homeX, homeY, hr, p);
                // Phosphor's house (fill), drawn: a roof and a body with the door cut out
                float u = hr * 0.11f;
                Path hp = new Path(); hp.setFillType(Path.FillType.EVEN_ODD);
                hp.moveTo(homeX, homeY - 5.6f * u); hp.lineTo(homeX + 5.4f * u, homeY - 0.6f * u); hp.lineTo(homeX + 4.2f * u, homeY - 0.6f * u);
                hp.lineTo(homeX + 4.2f * u, homeY + 4.6f * u); hp.lineTo(homeX - 4.2f * u, homeY + 4.6f * u); hp.lineTo(homeX - 4.2f * u, homeY - 0.6f * u);
                hp.lineTo(homeX - 5.4f * u, homeY - 0.6f * u); hp.close();
                hp.addRect(homeX - 1.3f * u, homeY + 1.2f * u, homeX + 1.3f * u, homeY + 4.6f * u, Path.Direction.CW);
                if (hlogo != null) circlePic(cv, hlogo, homeX, homeY, hr);   // his picture of home, in the white ring
                else { p.setColor(Color.WHITE); cv.drawPath(hp, p); }
                p.setTextAlign(Paint.Align.CENTER); p.setTypeface(Typeface.DEFAULT_BOLD); p.setTextSize(22 * s);
                p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(5 * s); p.setColor(0xEBFFFFFF);
                cv.drawText("البيت", homeX, homeY + hr + 26 * s, p);
                p.setStyle(Paint.Style.FILL); p.setColor(0xFF1E5E3E); cv.drawText("البيت", homeX, homeY + hr + 26 * s, p);
            }
            // the pin(s): a drop in the person's colour with the photo in a white ring, its point on the place; several = side by side
            java.util.List<Bitmap> pics = new java.util.ArrayList<>(); java.util.List<Integer> cols = new java.util.ArrayList<>();
            pics.add(pic); cols.add(pinCol);
            synchronized (morePic) { pics.addAll(morePic); cols.addAll(moreCol); }
            int n = pics.size(); float gap = R * 2.7f;
            if (n > 1) R = R * 0.85f;
            for (int i = n - 1; i >= 0; i--)   // the first on the right (Arabic reads from it)
                drawPin(cv, pinX + ((n - 1) / 2f - i) * gap * (n > 1 ? 0.85f : 1f), pinY, R, cols.get(i), pics.get(i));
            // the card: white, Farida's two cyan eyes on her dark screen, then the sentence
            float cw = Math.min(w * 0.62f, 820 * s), ch = 150 * s, cx0 = (w - cw) / 2f, cy0 = hh - ch - 48 * s;
            p.setColor(0x22000000); cv.drawRoundRect(new RectF(cx0, cy0 + 6 * s, cx0 + cw, cy0 + ch + 6 * s), 28 * s, 28 * s, p);
            p.setColor(Color.WHITE); cv.drawRoundRect(new RectF(cx0, cy0, cx0 + cw, cy0 + ch), 28 * s, 28 * s, p);
            float fx = cx0 + cw - 24 * s - 120 * s, fy = cy0 + 20 * s;     // her face on the right (Arabic reads from it)
            p.setColor(0xFF15181F); cv.drawRoundRect(new RectF(fx, fy, fx + 120 * s, fy + 110 * s), 22 * s, 22 * s, p);
            p.setColor(0xFF3CF2E6);
            cv.drawRoundRect(new RectF(fx + 22 * s, fy + 30 * s, fx + 50 * s, fy + 80 * s), 8 * s, 8 * s, p);
            cv.drawRoundRect(new RectF(fx + 70 * s, fy + 30 * s, fx + 98 * s, fy + 80 * s), 8 * s, 8 * s, p);
            if (map != null) {   // the licence asks for it
                p.setColor(0xFF70757A); p.setTextSize(13 * s); p.setTypeface(Typeface.DEFAULT); p.setTextAlign(Paint.Align.LEFT);
                cv.drawText("© OpenStreetMap", 16 * s, 24 * s, p);
            }
            float left = cx0 + 24 * s;   // where the words must stop: the card's edge, or the place's picture
            if (logo != null) {   // the place's own picture: a rounded square on the card's left (her eyes on the right)
                float ls = 110 * s, lx = cx0 + 20 * s, ly = cy0 + (ch - ls) / 2f;
                BitmapShader sh = new BitmapShader(logo, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
                float lk = ls / Math.min(logo.getWidth(), logo.getHeight());
                Matrix lm = new Matrix(); lm.setScale(lk, lk);
                lm.postTranslate(lx + ls / 2f - logo.getWidth() * lk / 2f, ly + ls / 2f - logo.getHeight() * lk / 2f);
                sh.setLocalMatrix(lm); p.setShader(sh);
                cv.drawRoundRect(new RectF(lx, ly, lx + ls, ly + ls), 22 * s, 22 * s, p); p.setShader(null);
                left = lx + ls + 24 * s;
            }
            p.setColor(0xFF202124); p.setTextSize(52 * s); p.setTypeface(Typeface.DEFAULT_BOLD);
            p.setTextAlign(Paint.Align.RIGHT);
            while (p.getTextSize() > 28 * s && p.measureText(say) > fx - 28 * s - left) p.setTextSize(p.getTextSize() - s);
            if (eta.isEmpty()) cv.drawText(say, fx - 28 * s, cy0 + ch / 2f + 18 * s, p);
            else {   // the sentence, and under it the small line: how far from home, how long by car
                cv.drawText(say, fx - 28 * s, cy0 + ch * 0.45f, p);
                p.setColor(0xFF5F6368); p.setTextSize(27 * s); p.setTypeface(Typeface.DEFAULT);
                float room = fx - 28 * s - left;
                while (p.getTextSize() > 16 * s && p.measureText(eta) > room) p.setTextSize(p.getTextSize() - s);
                cv.drawText(eta, fx - 28 * s, cy0 + ch * 0.8f, p);
            }
        }

        void circlePic(Canvas cv, Bitmap b, float x, float y, float r) {
            BitmapShader sh = new BitmapShader(b, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
            float k = 2 * r / Math.min(b.getWidth(), b.getHeight());
            Matrix m = new Matrix(); m.setScale(k, k); m.postTranslate(x - b.getWidth() * k / 2f, y - b.getHeight() * k / 2f);
            sh.setLocalMatrix(m); p.setShader(sh); cv.drawCircle(x, y, r, p); p.setShader(null);
        }

        // farida/app/src/main/assets/arrive.js draw() + words(), the same colours, widths and names-never-over-each-other;
        // the place (the map's middle) sits under the pin's point at 42 % of the height

        void drawPin(Canvas cv, float px, float py, float R, int col, Bitmap pic) {
            Path drop = new Path();
            drop.moveTo(px, py);
            drop.cubicTo(px - R * 0.5f, py - R * 0.9f, px - R * 1.25f, py - R * 1.4f, px - R * 1.25f, py - R * 2.2f);
            drop.arcTo(new RectF(px - R * 1.25f, py - R * 3.45f, px + R * 1.25f, py - R * 0.95f), 180, 180);
            drop.cubicTo(px + R * 1.25f, py - R * 1.4f, px + R * 0.5f, py - R * 0.9f, px, py);
            p.setShader(null); p.setStyle(Paint.Style.FILL);
            p.setColor(0x33000000); cv.drawOval(new RectF(px - R * 0.5f, py - R * 0.12f, px + R * 0.5f, py + R * 0.12f), p);
            p.setColor(col); cv.drawPath(drop, p);
            float pcx = px, pcy = py - R * 2.2f;
            p.setColor(Color.WHITE); cv.drawCircle(pcx, pcy, R * 1.02f, p);
            if (pic != null) {
                float d = R * 1.86f, k = d / Math.min(pic.getWidth(), pic.getHeight());
                BitmapShader sh = new BitmapShader(pic, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
                Matrix m = new Matrix(); m.setScale(k, k);
                m.postTranslate(pcx - pic.getWidth() * k / 2f, pcy - pic.getHeight() * k / 2f);
                sh.setLocalMatrix(m); p.setShader(sh);
                cv.drawCircle(pcx, pcy, R * 0.93f, p); p.setShader(null);
            } else {   // no photo (his wife's card): a quiet person inside the pin, not an empty grey disc
                p.setColor(0xFFE3E8EE); cv.drawCircle(pcx, pcy, R * 0.93f, p);
                p.setColor(0xFF9AA6B2);
                cv.drawCircle(pcx, pcy - R * 0.22f, R * 0.30f, p);
                cv.save(); Path clip = new Path(); clip.addCircle(pcx, pcy, R * 0.93f, Path.Direction.CW); cv.clipPath(clip);
                cv.drawOval(new RectF(pcx - R * 0.58f, pcy + R * 0.16f, pcx + R * 0.58f, pcy + R * 1.1f), p);
                cv.restore();
            }
        }

        void drawMap(Canvas cv, int w, int hh, float s) {
            try {
                org.json.JSONObject m = map;
                float mw = (float) m.getDouble("w"), mh = (float) m.getDouble("h");
                float k = Math.max(w / mw, 1.16f * hh / mh), tx = w / 2f - mw / 2f * k, ty = hh * 0.42f - mh / 2f * k;
                org.json.JSONArray atJ = m.optJSONArray("at"), home = m.optJSONArray("home");
                if (atJ != null && atJ.length() == 2) {   // TV 33: the house framed both places; the whole map fills the screen
                    k = Math.max(w / mw, hh / mh); tx = (w - mw * k) / 2f; ty = (hh - mh * k) / 2f;
                    pinX = tx + (float) atJ.getDouble(0) * k; pinY = ty + (float) atJ.getDouble(1) * k;
                    mapTx = tx; mapTy = ty; mapK = k;
                    if (home != null && home.length() == 2) { homeX = tx + (float) home.getDouble(0) * k; homeY = ty + (float) home.getDouble(1) * k; }
                }
                cv.save(); cv.translate(tx, ty); cv.scale(k, k);
                Paint q = new Paint(Paint.ANTI_ALIAS_FLAG);
                org.json.JSONArray areas = m.getJSONArray("areas");
                String[] kinds = {"land", "grey", "green", "water"}; int[] col = {0xFFF4F3EF, 0xFFE8EAED, 0xFFC8E6C9, 0xFFAADAFF};
                q.setStyle(Paint.Style.FILL);
                for (int ki = 0; ki < kinds.length; ki++) {
                    q.setColor(col[ki]);
                    for (int i = 0; i < areas.length(); i++) {
                        org.json.JSONArray a = areas.getJSONArray(i);
                        if (!kinds[ki].equals(a.getString(0))) continue;
                        Path pa = new Path(); pa.setFillType(Path.FillType.EVEN_ODD);
                        for (int r = 1; r < a.length(); r++) line(pa, a.getJSONArray(r), true);
                        cv.drawPath(pa, q);
                    }
                }
                org.json.JSONArray roads = m.getJSONArray("roads");
                q.setStyle(Paint.Style.STROKE); q.setStrokeCap(Paint.Cap.ROUND); q.setStrokeJoin(Paint.Join.ROUND);
                float[] wide = {0, 6, 10, 13, 17};   // the map may bring its own (a wider view: thinner roads, like arrive.js)
                org.json.JSONArray wj = m.optJSONArray("wide");
                if (wj != null && wj.length() == 5) for (int i = 0; i < 5; i++) wide[i] = (float) wj.optDouble(i, wide[i]);
                for (int c = 1; c <= 4; c++) for (int edge = 1; edge >= 0; edge--) {
                    q.setColor(c == 4 ? (edge == 1 ? 0xFFEEB033 : 0xFFF9C74F) : edge == 1 ? 0xFFDADCE0 : 0xFFFFFFFF);
                    q.setStrokeWidth(wide[c] + (edge == 1 ? 2 : 0));
                    Path pa = new Path();
                    for (int i = 0; i < roads.length(); i++) { org.json.JSONArray x = roads.getJSONArray(i); if (x.getInt(0) == c) line(pa, x.getJSONArray(2), false); }
                    cv.drawPath(pa, q);
                }
                // words: never over another, never under the pin or the card (their screen boxes in the map's units)
                java.util.List<float[]> took = new java.util.ArrayList<>();
                float R = 54 * s;
                took.add(new float[]{(pinX - R * 1.4f - tx) / k, (pinY - R * 3.6f - ty) / k, (pinX + R * 1.4f - tx) / k, (pinY + R * 0.3f - ty) / k});
                if (homeX >= 0) { float hr = hh * 0.035f * 1.3f;   // the house mark and its word
                    took.add(new float[]{(homeX - hr * 1.6f - tx) / k, (homeY - hr - ty) / k, (homeX + hr * 1.6f - tx) / k, (homeY + hr + 34 * s - ty) / k}); }
                took.add(new float[]{0, (hh - 210 * s - ty) / k, mw, mh});
                Paint t = new Paint(Paint.ANTI_ALIAS_FLAG); t.setTextAlign(Paint.Align.CENTER); t.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
                java.util.Set<String> said = new java.util.HashSet<>(); int[] n = {0};
                org.json.JSONArray names = m.getJSONArray("names");
                for (int i = 0; i < names.length(); i++) { org.json.JSONArray x = names.getJSONArray(i);
                    if ("place".equals(x.optString(3))) put(cv, t, took, x.getString(0), (float) x.getDouble(1), (float) x.getDouble(2), 0, 21, 0xFF3C4043, mw, n); }
                for (int c = 4; c >= 1; c--) for (int i = 0; i < roads.length(); i++) {
                    org.json.JSONArray x = roads.getJSONArray(i); String nm = x.optString(1, "");
                    if (x.getInt(0) != c || nm.isEmpty() || said.contains(nm) || n[0] > 34) continue;
                    org.json.JSONArray l = x.getJSONArray(2); double best = 0; float[] at = null;
                    for (int j = 0; j + 3 < l.length(); j += 2) {
                        double dx = l.getDouble(j + 2) - l.getDouble(j), dy = l.getDouble(j + 3) - l.getDouble(j + 1), d = Math.hypot(dx, dy);
                        double mx = (l.getDouble(j) + l.getDouble(j + 2)) / 2, my = (l.getDouble(j + 1) + l.getDouble(j + 3)) / 2;
                        if (d > best && mx > 0 && my > 0 && mx < mw && my < mh) { best = d; at = new float[]{(float) mx, (float) my, (float) Math.atan2(dy, dx)}; }
                    }
                    int size = c > 2 ? 17 : 14; t.setTextSize(size);
                    if (at == null || best < t.measureText(nm) * .9) continue;
                    float a = at[2]; if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI;
                    if (put(cv, t, took, nm, at[0], at[1], a, size, 0xFF5F6368, mw, n)) said.add(nm);
                }
                for (int i = 0; i < names.length(); i++) { org.json.JSONArray x = names.getJSONArray(i);
                    if ("poi".equals(x.optString(3)) && n[0] < 44) put(cv, t, took, x.getString(0), (float) x.getDouble(1), (float) x.getDouble(2), 0, 14, 0xFF5F6368, mw, n); }
                cv.restore();
            } catch (Exception e) { Log.w(TAG, "arrive: map draw: " + e); }
        }

        void line(Path pa, org.json.JSONArray l, boolean close) throws org.json.JSONException {
            if (l.length() < 4) return;
            pa.moveTo((float) l.getDouble(0), (float) l.getDouble(1));
            for (int i = 2; i + 1 < l.length(); i += 2) pa.lineTo((float) l.getDouble(i), (float) l.getDouble(i + 1));
            if (close) pa.close();
        }

        boolean put(Canvas cv, Paint t, java.util.List<float[]> took, String txt, float x, float y, float a, int size, int col, float mw, int[] n) {
            t.setTextSize(size);
            float hw = t.measureText(txt) / 2 + 6, bw = (float) (Math.abs(Math.cos(a)) * hw + 9), bh = (float) (Math.abs(Math.sin(a)) * hw + 9);
            float[] b = {x - bw, y - bh, x + bw, y + bh};
            if (b[0] < 4 || b[1] < 4 || b[2] > mw - 4) return false;
            for (float[] q : took) if (b[0] < q[2] && q[0] < b[2] && b[1] < q[3] && q[1] < b[3]) return false;
            took.add(b);
            cv.save(); cv.translate(x, y); cv.rotate((float) Math.toDegrees(a));
            float base = size * 0.35f;   // middle baseline, like textBaseline = "middle"
            t.setStyle(Paint.Style.STROKE); t.setStrokeWidth(4); t.setColor(0xEBFFFFFF); cv.drawText(txt, 0, base, t);
            t.setStyle(Paint.Style.FILL); t.setColor(col); cv.drawText(txt, 0, base, t);
            cv.restore(); n[0]++; return true;
        }
    }
}
