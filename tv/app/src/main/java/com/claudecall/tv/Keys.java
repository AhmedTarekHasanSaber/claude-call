package com.claudecall.tv;

import android.accessibilityservice.AccessibilityService;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.util.Log;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.animation.PathInterpolator;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * He said Jan 2, 2027: «عايز اوبشن لما ادوس علي زرار info يقوم مشغل النشره عالتلفزيون» (the whole bulletin, like the tablet's).
 * Only the INFO key is taken, in any app on the TV: it asks the house GET <nas>/newstv/info, and the house starts the
 * bulletin exactly like «شغّليها على التلفزيون». Every other key goes on as it was. The house turns this on over adb.
 *
 * And (he said the same day «يطلع شاشة فيها لودينج … برسنتج وخط بيلود، بحيث اللي بيتفرج يبقى فاهم ان الامر تم استلامه»):
 * at the press a card «بجهّز النشرة…» with a bar is drawn over the screen as an accessibility overlay: no activity, no
 * task, no focus, so nothing under it stops and the house still sees what was on. The bar only moves until the house
 * gives a real number (GET /newstv/progress: {p, done, why}); never a made-up one. It goes as soon as another screen
 * comes up (the bulletin, a camera event, anything), when the house says why it can't (it says so, 6 s), on BACK, or
 * after 4 minutes.
 */
public class Keys extends AccessibilityService {
    static final String TAG = "ClaudeTV";
    final Handler h = new Handler(Looper.getMainLooper());
    long last;
    String front = "";        // the screen in front now (package/class, from the window events)
    String under;             // the screen the card was put over (null = no card)
    View card; TextView pct, line; View fill; FrameLayout track;
    android.animation.ObjectAnimator swinger;
    long shownAt, heardAt; int shown; boolean real, failing, polling;

    @Override protected boolean onKeyEvent(KeyEvent e) {
        if (e.getKeyCode() == KeyEvent.KEYCODE_BACK && under != null && e.getAction() == KeyEvent.ACTION_UP) { h.post(this::hide); return false; }
        if (e.getKeyCode() != KeyEvent.KEYCODE_INFO) return false;
        if (e.getAction() == KeyEvent.ACTION_UP && e.getRepeatCount() == 0) {
            long now = System.currentTimeMillis();
            if (now - last > 5000) { last = now; ask(); }   // (a second press in 5 s is the same press)
        }
        return true;
    }

    Thread stats;

    @Override protected void onServiceConnected() {   // the TV's numbers (TvStats): a line every 5 min, sent to the house
        super.onServiceConnected();
        if (stats != null) return;
        stats = new Thread(() -> {
            Process.setThreadPriority(Process.THREAD_PRIORITY_LOWEST);
            while (true) {
                try { Thread.sleep(300_000); } catch (InterruptedException e) { return; }
                try { TvStats.sample(this); TvStats.send(this); }
                catch (Throwable t) { Log.w(TAG, "stats: " + t); }   // (never the key's or a screen's trouble)
            }
        }, "tv-stats");
        stats.start();
    }

    @Override public void onAccessibilityEvent(AccessibilityEvent ev) {
        TvStats.a11yEvents++;
        if (ev.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED || ev.getPackageName() == null) return;
        String now = ev.getPackageName() + "/" + ev.getClassName();
        String cl = String.valueOf(ev.getClassName()), pk = String.valueOf(ev.getPackageName());
        if (cl.startsWith("android.widget.") || pk.equals("android") || pk.equals("com.android.systemui")) return;   // (a toast, our own card, the volume: not a screen)
        front = now; TvStats.screen = now;
        if (under != null && !now.equals(under)) h.post(this::hide);   // another screen came up: the card gives way at once
    }

    boolean ours() { return front.startsWith(getPackageName() + "/com.claudecall.tv.") && !front.endsWith(".PhotoActivity"); }

    void ask() {
        android.content.SharedPreferences sp = getSharedPreferences("tv", MODE_PRIVATE);
        final String nas = sp.getString("nas", null), album = sp.getString("photo_nas", null);
        if (nas == null && album == null) { Log.w(TAG, "INFO: no house known yet"); return; }
        final boolean card = !ours() && show();   // at once, unless a clip / the cameras / a star of ours is on the screen
        new Thread(() -> {
            // the house's door first; «nas» can be rewritten by any link a clip came from, so the album's house (photo_nas,
            // written only by the house itself) is asked when the first doesn't answer 200
            String[] why = {null}; boolean[] noCard = {false};
            String base = nas;
            int r = nas != null ? get(nas, "/newstv/info", why, noCard) : -1;
            if (r < 0 && album != null && !album.equals(nas)) { base = album; r = get(album, "/newstv/info", why, noCard); }
            if (!card) return;
            final int rr = r; final String b = base, w = why[0]; final boolean off = noCard[0];
            h.post(() -> {
                if (under == null) return;   // (it already gave way)
                if (off) { hide(); return; }   // (the house said «no card»: it is turned off from the house, no APK)
                try {
                if (rr == 1) { poll(b); return; }
                if (rr == 0 && ("on".equals(w) || "was".equals(w))) { poll(b); return; }   // (it is already being made: the card stays)
                fail(rr < 0 ? "مش قادر أوصل للبيت دلوقتي" : why(w));
                } catch (Exception e) { Log.w(TAG, "INFO: the card: " + e); hide(); }
            });
        }, "info-key").start();
    }

    /** the house's word (farida_news_tv.start) in his words */
    static String why(String w) {
        if (w == null) return "مش قادر أبدأ النشرة دلوقتي";
        switch (w) {
            case "shut": return "النشرة على التلفزيون مقفولة";
            case "meeting": return "فيه اجتماع دلوقتي، النشرة بعدين";
            case "not ready": return "النشرة لسه ما اتجمعتش، جرّب كمان شوية";
            case "cameras": return "الكاميرات على الشاشة دلوقتي";
            case "stopping": return "النشرة بتقفل، دوس تاني بعد ثواني";
            default: return w.matches(".*[\u0600-\u06FF].*") ? w : "مش قادر أبدأ النشرة دلوقتي";   // (the house's own words when it gives them)
        }
    }

    // ---- the card ----

    GradientDrawable round(int c, float r) { GradientDrawable g = new GradientDrawable(); g.setColor(c); g.setCornerRadius(r); return g; }

    boolean show() {
        if (under != null) return true;
        try {
            float d = getResources().getDisplayMetrics().density;
            LinearLayout col = new LinearLayout(this);
            col.setOrientation(LinearLayout.VERTICAL); col.setGravity(Gravity.CENTER);
            col.setPadding((int) (48 * d), (int) (34 * d), (int) (48 * d), (int) (34 * d));
            col.setBackground(round(0xEE0E1116, 22 * d));
            TextView title = new TextView(this);
            title.setText("بجهّز النشرة…"); title.setTextColor(Color.WHITE); title.setTextSize(34);
            title.setTypeface(Typeface.DEFAULT_BOLD); title.setGravity(Gravity.CENTER);
            col.addView(title);
            pct = new TextView(this);
            pct.setText(""); pct.setTextColor(0xFFB8C4D6); pct.setTextSize(26); pct.setGravity(Gravity.CENTER);   // (no number until the house gives one)
            pct.setPadding(0, (int) (12 * d), 0, (int) (12 * d));
            col.addView(pct);
            track = new FrameLayout(this);
            track.setBackground(round(0x33FFFFFF, 6 * d));
            fill = new View(this);
            fill.setBackground(round(0xFF4CAF7D, 6 * d));   // (green: it is going fine)
            track.addView(fill, new FrameLayout.LayoutParams((int) (110 * d), FrameLayout.LayoutParams.MATCH_PARENT));
            col.addView(track, new LinearLayout.LayoutParams((int) (460 * d), (int) (12 * d)));
            line = new TextView(this);
            line.setText("الأمر وصل، النشرة هتبدأ أول ما تخلص"); line.setTextColor(0xFF8A96A8); line.setTextSize(18);
            line.setGravity(Gravity.CENTER); line.setPadding(0, (int) (18 * d), 0, 0);
            col.addView(line);
            WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                    WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
                    WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
                    PixelFormat.TRANSLUCENT);
            lp.gravity = Gravity.CENTER;
            ((WindowManager) getSystemService(WINDOW_SERVICE)).addView(col, lp);
            card = col; under = front; TvStats.overlay = true; shownAt = heardAt = System.currentTimeMillis(); shown = 0; real = failing = polling = false;
            col.setAlpha(0f); col.animate().alpha(1f).setDuration(420).setInterpolator(new PathInterpolator(.22f, 1f, .36f, 1f)).start();
            track.post(() -> swing(true));   // (until the house gives a real number the bar only moves)
            h.postDelayed(() -> { if (card == col && !failing) fail("النشرة اتأخرت، جرّب تاني"); }, 240_000);
            return true;
        } catch (Exception e) { Log.w(TAG, "INFO: the card: " + e); card = null; under = null; return false; }
    }

    void hide() {
        if (card == null) { under = null; return; }
        final View c = card; card = null; under = null; TvStats.overlay = false; swing(false); h.removeCallbacksAndMessages(null);
        c.animate().alpha(0f).setDuration(320).setInterpolator(new PathInterpolator(.5f, 0f, .75f, 0f)).withEndAction(() -> {
            try { ((WindowManager) getSystemService(WINDOW_SERVICE)).removeView(c); } catch (Exception ignored) { }
        }).start();
    }

    void swing(boolean on) {
        if (swinger != null) { swinger.cancel(); swinger = null; if (fill != null) fill.setTranslationX(0); }
        if (!on || card == null) return;
        float span = track.getWidth() - fill.getLayoutParams().width;
        if (span <= 0) return;
        swinger = android.animation.ObjectAnimator.ofFloat(fill, "translationX", 0f, span);
        swinger.setDuration(1100); swinger.setRepeatMode(android.animation.ValueAnimator.REVERSE);
        swinger.setRepeatCount(android.animation.ValueAnimator.INFINITE);
        swinger.setInterpolator(new PathInterpolator(.22f, 1f, .36f, 1f)); swinger.start();
    }

    void set(int p) {
        if (!real) { real = true; swing(false); }
        shown = p; pct.setText(p + "٪");
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) fill.getLayoutParams();
        lp.width = track.getWidth() * p / 100; fill.setLayoutParams(lp);
    }

    void fail(String w) {
        if (card == null || failing) return;
        failing = true; line.setText(w); pct.setText(""); swing(false);
        fill.setBackground(round(0xFFD9A23B, 6 * getResources().getDisplayMetrics().density));   // (amber: it didn't go as asked)
        final View c = card; h.postDelayed(() -> { if (card == c) hide(); }, 6000);
    }

    void poll(final String base) {   // only once the house said it starts now: its progress, each second
        if (card == null || polling) return;
        polling = true;
        final View c = card;
        new Thread(() -> {
            while (card == c && !failing) {
                int[] code = {0};
                JSONObject j = json(base, "/newstv/progress", code);
                final int k = code[0];
                h.post(() -> { try { answered(c, j, k); } catch (Exception e) { Log.w(TAG, "INFO: the card: " + e); hide(); } });
                try { Thread.sleep(1000); } catch (InterruptedException e) { return; }
            }
        }, "news-progress").start();
    }

    // the house's answer (farida_news_tv): {on, step, n, of, pct, up, why} (+ card:false = turned off from the house)
    void answered(View c, JSONObject r, int code) {
        if (card != c || failing) return;
        long now = System.currentTimeMillis();
        if (r == null) {
            if (code == 404) heardAt = now;   // (an older house without it: the bar keeps moving, no number)
            else if (now - heardAt > 20_000) fail("البيت مش بيرد دلوقتي");   // (the house doesn't answer at all: it says so and goes)
            return;
        }
        heardAt = now;
        if (!r.optBoolean("card", true)) { hide(); return; }
        if (r.optBoolean("up")) { set(100); hide(); return; }   // (the bulletin is on the TV)
        String w = r.optString("why", "");
        if (!r.optBoolean("on", true) && !w.isEmpty()) { fail(why(w)); return; }
        if (!r.optBoolean("on", true)) { hide(); return; }
        if (r.has("pct")) set(Math.max(shown, Math.min(99, r.optInt("pct"))));
    }

    // ---- the house ----

    int get(String base, String path, String[] why, boolean[] noCard) {
        JSONObject j = json(base, path);
        if (j == null) return -1;
        noCard[0] = !j.optBoolean("card", true);
        why[0] = j.optString("why", "");
        return j.optBoolean("ok") && why[0].isEmpty() ? 1 : 0;   // 1 = it starts now, 0 = answered otherwise
    }

    JSONObject json(String base, String path) { return json(base, path, new int[1]); }

    JSONObject json(String base, String path, int[] code) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(base + path).openConnection();
            c.setConnectTimeout(4000); c.setReadTimeout(8000);
            int r = c.getResponseCode(); code[0] = r;
            if (r != 200) { c.disconnect(); if (path.endsWith("info")) Log.i(TAG, "INFO: the house said " + r); return null; }
            InputStream in = c.getInputStream(); ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] buf = new byte[2048]; int n; while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
            c.disconnect();
            String body = o.toString("UTF-8");
            if (path.endsWith("info")) Log.i(TAG, "INFO: the bulletin asked, the house said " + body);
            return new JSONObject(body);
        } catch (Exception ex) { Log.w(TAG, "INFO " + path + ": " + ex); return null; }
    }

    @Override public void onInterrupt() { }
    @Override public void onDestroy() { hide(); if (stats != null) stats.interrupt(); super.onDestroy(); }
}
