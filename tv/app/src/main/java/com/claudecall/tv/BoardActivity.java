package com.claudecall.tv;

import android.app.Activity;
import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The stars board on the TV (Dec 27, he said «عايز ال naughty board تظهر عالتلفزيون مع كل نجمه او x زياده زي مابتظهر عالتابلت بالظبط كانها
 * announcment»): the board like the tablet's (farida/app/src/main/assets/board.js): the week's stars and X, the sun / the rain cloud of the week,
 * the new one popping in with its sound (yay / aww: the tablet's own CC0 files, in assets/board), then Farida's card saying its reason in her
 * own voice (made at home, farida_say.py), then it finishes and the TV goes back to what it showed. The NAS starts it only while the TV is on
 * (`tv board <url>`, farida_board_tv.py), never over a camera clip.
 *
 * Extra: v = the URL of the announcement's v.json on the NAS ({star, x, name, items:[{k, new}], say:[{k, t, s}], quiet}); its sounds are
 * <the same folder>/<s>.ogg. quiet (23:00-06:00) = drawn and written, no sound. Any key: back at once.
 */
public class BoardActivity extends Activity {
    static final String TAG = "ClaudeTV";
    static final int GOLD = 0xFFFFC940, CORAL = 0xFFFF8A7A;
    final Handler h = new Handler(Looper.getMainLooper());
    JSONObject v;
    String dir = "", line = "";
    int sayKind = 0;                       // the card's star / X
    long popAt = 0, cardAt = 0;            // when the new ones popped, when the card came
    MediaPlayer mp, fx;
    BoardView view;
    boolean done, keyDown;
    int gen = 0;                            // a new announcement while one shows starts it again (onNewIntent)

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        view = new BoardView(this);
        setContentView(view);
        start(getIntent());
    }

    @Override
    protected void onNewIntent(android.content.Intent i) { super.onNewIntent(i); setIntent(i); start(i); }

    void start(android.content.Intent i) {
        final String u = i.getStringExtra("v");
        if (u == null || !u.endsWith("/v.json")) { finish(); return; }
        final int g = ++gen;
        h.removeCallbacksAndMessages(null); stopSound();
        line = ""; popAt = 0; cardAt = 0;
        dir = u.substring(0, u.length() - "v.json".length());
        h.postDelayed(this::finish, 15000);   // (till v.json says how many sentences)
        new Thread(() -> {
            String js = ArriveActivity.fetchText(u);
            JSONObject o = null;
            try { if (js != null) o = new JSONObject(js); } catch (Exception e) { Log.w(TAG, "board: bad v.json: " + e.getClass().getSimpleName()); }   // (never its words: her name)
            final JSONObject got = o;
            h.post(() -> { if (g != gen || done) return; if (got == null) { finish(); return; } v = got; view.invalidate(); run(); });
        }).start();
    }

    void stopSound() {
        for (MediaPlayer m : new MediaPlayer[]{mp, fx}) if (m != null) { try { m.reset(); m.release(); } catch (Exception ignored) {} }
        mp = null; fx = null;
    }

    boolean quiet() { return v != null && v.optBoolean("quiet"); }

    /** the tablet's order: the board, the new one pops with its cheer / «awww», 1.7 s, then each sentence, then back */
    void run() {
        JSONArray say = v.optJSONArray("say");
        h.removeCallbacksAndMessages(null);
        h.postDelayed(this::finish, 12000L + 45000L * Math.min(3, say == null ? 0 : say.length()));   // (only if all else fails: it ends by her words)
        final boolean good = say != null && say.length() > 0 && "star".equals(say.optJSONObject(say.length() - 1).optString("k"));
        h.postDelayed(() -> {
            popAt = SystemClock.uptimeMillis(); tick();
            if (!quiet()) asset(good ? "board/yay.ogg" : "board/aww.ogg");
            h.postDelayed(() -> say(0), 1700);
        }, 700);
    }

    void say(final int i) {
        if (done) return;
        JSONArray say = v.optJSONArray("say");
        if (say == null || i >= say.length()) { h.postDelayed(this::finish, 2000); return; }   // (two seconds after her last word: he said «الشاشه بتقفل قبل الجمله بتاعه فريده ماتخلص»)
        JSONObject x = say.optJSONObject(i);
        line = x.optString("t", ""); sayKind = "star".equals(x.optString("k")) ? 1 : 2; cardAt = SystemClock.uptimeMillis(); tick();
        final Runnable next = () -> say(i + 1);
        long words = Math.max(4000, Math.min(14000, line.length() * 95L));   // her pace, ~.1 s a letter, when there is no voice
        String s = x.optString("s", "");
        if (quiet() || !s.matches("[0-9a-f]{16}")) { h.postDelayed(next, words); return; }
        play(dir + s + ".ogg", next);
    }

    void asset(String name) {
        if (done) return;
        try {
            AssetFileDescriptor fd = getAssets().openFd(name);
            if (fx != null) { try { fx.release(); } catch (Exception ignored) {} }
            fx = new MediaPlayer();   // (kept here: a local one could be collected mid-sound, and onDestroy stops it)
            fx.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build());
            fx.setDataSource(fd.getFileDescriptor(), fd.getStartOffset(), fd.getLength()); fd.close();
            fx.setVolume(.9f, .9f);
            fx.setOnPreparedListener(MediaPlayer::start);
            fx.prepareAsync();
        } catch (Exception e) { Log.w(TAG, "board: no sfx: " + e); }
    }

    /** her sentence; `then` once it has really ended (its own end, not a guess); a voice that never comes is waited for 10 s, one that plays at most its length + 3 s */
    void play(String url, final Runnable then) {
        if (done) return;
        final boolean[] went = {false};
        final Runnable once = () -> { if (!went[0]) { went[0] = true; then.run(); } };
        final Runnable notYet = () -> { if (mp == null || !mp.isPlaying()) once.run(); };
        h.postDelayed(notYet, 10000);
        try {
            if (mp != null) { try { mp.reset(); mp.release(); } catch (Exception ignored) {} }
            mp = new MediaPlayer();
            mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build());
            mp.setDataSource(url);
            mp.setOnPreparedListener(m -> {
                h.removeCallbacks(notYet); m.start();
                int d = m.getDuration();
                h.postDelayed(once, Math.min(40000, (d > 0 ? d : 15000) + 3000));   // (a player that never says it ended)
            });
            mp.setOnCompletionListener(m -> h.postDelayed(once, 400));
            mp.setOnErrorListener((m, a, c) -> { h.postDelayed(once, 3000); return true; });
            mp.prepareAsync();
        } catch (Exception e) { Log.w(TAG, "board: no voice: " + e); h.postDelayed(once, 3000); }
    }

    void tick() {   // the moves: .42 s in (.22,1,.36,1)
        view.invalidate();
        long now = SystemClock.uptimeMillis();
        if (now - Math.max(popAt, cardAt) < 700) h.postDelayed(this::tick, 16);
    }

    static float ease(float t) {   // cubic-bezier(.22,1,.36,1), close enough
        t = Math.max(0, Math.min(1, t));
        return 1 - (float) Math.pow(1 - t, 3.2);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {   // any key: back to what he watched at once (a key pressed before it came is not one)
        if (e.getAction() == KeyEvent.ACTION_DOWN) keyDown = true;
        else if (e.getAction() == KeyEvent.ACTION_UP && keyDown) finish();
        return true;
    }

    @Override
    public void finish() {   // quiet at once: no sentence starts after it, whenever onDestroy comes
        boolean first = !done;
        done = true;
        h.removeCallbacksAndMessages(null);
        stopSound();
        if (first && !dir.isEmpty()) {   // tell the house it is over (the NAS puts the volume back / the TV to sleep only then)
            final String u = dir + "end";
            new Thread(() -> ArriveActivity.fetchText(u)).start();
        }
        super.finish();
    }

    @Override
    protected void onStop() { super.onStop(); if (!isChangingConfigurations()) finish(); }   // something else covers the screen: the announcement is over

    @Override
    protected void onPause() { super.onPause(); stopSound(); }   // (its sound never over what comes next)

    @Override
    protected void onDestroy() {
        done = true;
        h.removeCallbacksAndMessages(null);
        stopSound();
        super.onDestroy();
    }

    class BoardView extends View {
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        final TextPaint tp = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        BoardView(Context c) { super(c); }

        @Override
        protected void onDraw(Canvas cv) {
            int w = getWidth(), hh = getHeight();
            float s = hh / 720f;
            cv.drawColor(0xFF0F1215);
            if (v == null) return;
            int star = v.optInt("star"), x = v.optInt("x");
            int mood = star > x ? 1 : x > star ? -1 : 0;
            // the week's light from the top: warm when the stars lead, cold when the X do
            int glow = mood > 0 ? 0x52FFC440 : mood < 0 ? 0x576E8CAA : 0x29C8C8AA;
            p.setShader(new RadialGradient(w / 2f, 0, Math.max(w, hh) * .75f, glow, 0x000F1215, Shader.TileMode.CLAMP));
            cv.drawRect(0, 0, w, hh, p); p.setShader(null);
            long now = SystemClock.uptimeMillis();
            float pop = popAt == 0 ? 0 : ease((now - popAt) / 420f);
            // the header: the mood on the right (Arabic reads from it), the name and the totals beside it
            float top = 40 * s, R = 62 * s, mx = w - 70 * s - R, my = top + R + 6 * s;
            drawMood(cv, mx, my, R, mood, s);
            String name = v.optString("name", "");
            p.setTypeface(Typeface.DEFAULT_BOLD); p.setTextAlign(Paint.Align.RIGHT); p.setColor(Color.WHITE);
            p.setTextSize(50 * s);
            float tx = mx - R - 40 * s;
            cv.drawText(name.isEmpty() ? "لوحة النجوم" : "لوحة " + name, tx, top + 58 * s, p);
            float ty = top + 128 * s, ix = tx;
            p.setTextSize(46 * s);
            ix = total(cv, ix, ty, star, true, s);
            total(cv, ix - 46 * s, ty, x, false, s);
            // every star and X of the week, in order (right to left); the new ones pop in
            JSONArray items = v.optJSONArray("items");
            int n = items == null ? 0 : items.length();
            // the cells: as big as fit between the header and her card (the newest, at the end, never under the card)
            float gx0 = w - 70 * s, gy0 = 250 * s, room = hh - 40 * s - 168 * s - 20 * s - gy0, gw = w - 140 * s, cell = 104 * s;
            while (cell > 30 * s && Math.ceil(n / Math.max(1f, (float) Math.floor(gw / cell))) * cell > room) cell -= 4 * s;
            int per = Math.max(1, (int) (gw / cell));
            for (int i = 0; i < n; i++) {
                JSONObject it = items.optJSONObject(i);
                boolean isNew = it.optBoolean("new"), good = "star".equals(it.optString("k"));
                float k = isNew ? pop : 1;
                if (k <= 0) continue;
                float cx = gx0 - (i % per) * cell - cell / 2, cy = gy0 + (i / per) * cell + cell / 2;
                float r = cell * .38f * (isNew ? .3f + .8f * k : 1);   // (grows to 1.1 and stays)
                if (isNew && k >= 1) {   // its glow while the announcement lasts
                    p.setShader(new RadialGradient(cx, cy, r * 1.9f, good ? 0x66FFC940 : 0x55FF8A7A, 0x00000000, Shader.TileMode.CLAMP));
                    cv.drawCircle(cx, cy, r * 1.9f, p); p.setShader(null);
                }
                if (good) starAt(cv, cx, cy, r, GOLD); else xAt(cv, cx, cy, r * .82f, CORAL);
            }
            // her card: Farida's eyes and the sentence
            if (cardAt > 0 && !line.isEmpty()) {
                float c = ease((now - cardAt) / 420f);
                float cw = Math.min(w * .84f, 1100 * s), ch = 168 * s, cx0 = (w - cw) / 2f, cy0 = hh - ch - 40 * s + (1 - c) * 120 * s;
                p.setAlpha(255);
                p.setColor(0xF2141819); cv.drawRoundRect(new RectF(cx0, cy0, cx0 + cw, cy0 + ch), 30 * s, 30 * s, p);
                p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(2 * s); p.setColor(sayKind == 1 ? 0x88FFC940 : 0x88FF8A7A);
                cv.drawRoundRect(new RectF(cx0, cy0, cx0 + cw, cy0 + ch), 30 * s, 30 * s, p); p.setStyle(Paint.Style.FILL);
                float fx = cx0 + cw - 24 * s - 120 * s, fy = cy0 + 29 * s;
                p.setColor(0xFF15181F); cv.drawRoundRect(new RectF(fx, fy, fx + 120 * s, fy + 110 * s), 22 * s, 22 * s, p);
                p.setColor(0xFF3CF2E6);
                cv.drawRoundRect(new RectF(fx + 22 * s, fy + 30 * s, fx + 50 * s, fy + 80 * s), 8 * s, 8 * s, p);
                cv.drawRoundRect(new RectF(fx + 70 * s, fy + 30 * s, fx + 98 * s, fy + 80 * s), 8 * s, 8 * s, p);
                tp.setColor(Color.WHITE); tp.setTypeface(Typeface.DEFAULT_BOLD); tp.setTextSize(38 * s);
                int lw = (int) (fx - cx0 - 60 * s);
                StaticLayout sl = new StaticLayout(line, tp, lw, Layout.Alignment.ALIGN_NORMAL, 1.15f, 0, false);
                while (sl.getLineCount() > 3 && tp.getTextSize() > 22 * s) { tp.setTextSize(tp.getTextSize() - 2 * s); sl = new StaticLayout(line, tp, lw, Layout.Alignment.ALIGN_NORMAL, 1.15f, 0, false); }
                cv.save(); cv.translate(cx0 + 30 * s, cy0 + (ch - sl.getHeight()) / 2f); sl.draw(cv); cv.restore();
            }
        }

        float total(Canvas cv, float right, float y, int n, boolean good, float s) {
            String t = String.valueOf(n);
            p.setColor(good ? GOLD : CORAL); p.setTextAlign(Paint.Align.RIGHT); p.setTypeface(Typeface.DEFAULT_BOLD);
            float r = 22 * s, iconX = right - r;
            if (good) starAt(cv, iconX, y - 16 * s, r, GOLD); else xAt(cv, iconX, y - 16 * s, r * .8f, CORAL);
            p.setColor(good ? GOLD : CORAL);
            cv.drawText(t, iconX - r - 12 * s, y, p);
            return iconX - r - 12 * s - p.measureText(t);
        }

        void starAt(Canvas cv, float cx, float cy, float r, int col) {
            Path pa = new Path();
            for (int i = 0; i < 10; i++) {
                double a = -Math.PI / 2 + i * Math.PI / 5; float rr = i % 2 == 0 ? r : r * .45f;
                float px = cx + (float) Math.cos(a) * rr, py = cy + (float) Math.sin(a) * rr;
                if (i == 0) pa.moveTo(px, py); else pa.lineTo(px, py);
            }
            pa.close();
            p.setStyle(Paint.Style.FILL); p.setStrokeJoin(Paint.Join.ROUND); p.setColor(col); cv.drawPath(pa, p);
        }

        void xAt(Canvas cv, float cx, float cy, float r, int col) {
            p.setStyle(Paint.Style.STROKE); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeWidth(r * .42f); p.setColor(col);
            cv.drawLine(cx - r, cy - r, cx + r, cy + r, p); cv.drawLine(cx + r, cy - r, cx - r, cy + r, p);
            p.setStyle(Paint.Style.FILL);
        }

        /** the tablet's mood picture: a smiling sun (more stars), a grey rain cloud (more X), a sun half behind a cloud (even) */
        void drawMood(Canvas cv, float cx, float cy, float R, int mood, float s) {
            if (mood >= 0) {
                float sx = mood > 0 ? cx : cx + R * .25f, sy = mood > 0 ? cy : cy - R * .28f, r = mood > 0 ? R * .52f : R * .42f;
                p.setStyle(Paint.Style.STROKE); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeWidth(6 * s); p.setColor(GOLD);
                float spin = (SystemClock.uptimeMillis() % 14000) / 14000f * 360f;
                for (int i = 0; i < 12; i++) {
                    double a = Math.toRadians(spin + i * 30);
                    cv.drawLine(sx + (float) Math.cos(a) * (r + 7 * s), sy + (float) Math.sin(a) * (r + 7 * s), sx + (float) Math.cos(a) * (r + 20 * s), sy + (float) Math.sin(a) * (r + 20 * s), p);
                }
                p.setStyle(Paint.Style.FILL); cv.drawCircle(sx, sy, r, p);
                if (mood > 0) {   // its face
                    p.setColor(0xFF6B4A00); cv.drawCircle(sx - r * .33f, sy - r * .12f, 4 * s, p); cv.drawCircle(sx + r * .33f, sy - r * .12f, 4 * s, p);
                    p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(4 * s);
                    cv.drawArc(new RectF(sx - r * .42f, sy - r * .2f, sx + r * .42f, sy + r * .5f), 20, 140, false, p); p.setStyle(Paint.Style.FILL);
                }
                if (mood > 0) { postInvalidateDelayed(50); return; }
            }
            // the cloud
            float k = mood < 0 ? 1f : .72f, ox = mood < 0 ? cx : cx - R * .2f, oy = mood < 0 ? cy - R * .1f : cy + R * .2f;
            p.setColor(mood < 0 ? 0xFF8A97A3 : 0xFFB6C0C8);
            cv.drawCircle(ox - R * .38f * k, oy + R * .08f * k, R * .36f * k, p);
            cv.drawCircle(ox + R * .05f * k, oy - R * .14f * k, R * .48f * k, p);
            cv.drawCircle(ox + R * .45f * k, oy + R * .1f * k, R * .32f * k, p);
            cv.drawRoundRect(new RectF(ox - R * .7f * k, oy + R * .02f * k, ox + R * .75f * k, oy + R * .42f * k), R * .2f * k, R * .2f * k, p);
            if (mood < 0) {   // its sad face and the rain
                p.setColor(0xFF2A3138); cv.drawCircle(ox - R * .2f, oy + R * .05f, 4 * s, p); cv.drawCircle(ox + R * .2f, oy + R * .05f, 4 * s, p);
                p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(4 * s); p.setStrokeCap(Paint.Cap.ROUND);
                cv.drawArc(new RectF(ox - R * .2f, oy + R * .2f, ox + R * .2f, oy + R * .45f), 200, 140, false, p);
                p.setColor(0xFF7FB2E0); float t = (SystemClock.uptimeMillis() % 1000) / 1000f;
                for (int i = 0; i < 4; i++) { float dx = ox - R * .45f + i * R * .3f, dy = oy + R * .55f + ((t + i * .27f) % 1f) * R * .5f; cv.drawLine(dx, dy, dx - 4 * s, dy + 12 * s, p); }
                p.setStyle(Paint.Style.FILL); postInvalidateDelayed(50);
            }
        }
    }
}
