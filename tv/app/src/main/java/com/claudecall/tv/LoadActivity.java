package com.claudecall.tv;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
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
 * He said Jan 2, 2027: «ممكن في الفترة ديت يطلع شاشة فيها لودينج يتكتب فيها مثلا يتم تحميل النشرة وفيها برسنتج وخط بيلود،
 * بحيث اللي بيتفرج يبقى فاهم ان الامر تم استلامه فعلا». While the house gathers his bulletin this shows «بجهّز النشرة…»,
 * the percentage and a bar, asking the house GET <nas>/newstv/progress each second ({p: 0-100, done, why}). It goes
 * when the bulletin's player comes in front of it, when the house says done or why it can't, or after 4 minutes.
 */
public class LoadActivity extends Activity {
    static final String TAG = "ClaudeTV";
    final Handler h = new Handler(Looper.getMainLooper());
    TextView pct, line;
    View fill;
    FrameLayout track;
    String nas, album;
    long t0, quietSince;
    int shown = 0;
    boolean gone;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        android.content.SharedPreferences sp = getSharedPreferences("tv", MODE_PRIVATE);
        nas = sp.getString("nas", null); album = sp.getString("photo_nas", null);
        float d = getResources().getDisplayMetrics().density;
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL); col.setGravity(Gravity.CENTER);
        col.setBackgroundColor(0xFF0E1116);
        TextView title = new TextView(this);
        title.setText("بجهّز النشرة…"); title.setTextColor(Color.WHITE); title.setTextSize(40);
        title.setTypeface(Typeface.DEFAULT_BOLD); title.setGravity(Gravity.CENTER);
        col.addView(title);
        pct = new TextView(this);
        pct.setText("0٪"); pct.setTextColor(0xFFB8C4D6); pct.setTextSize(30); pct.setGravity(Gravity.CENTER);
        pct.setPadding(0, (int) (18 * d), 0, (int) (14 * d));
        col.addView(pct);
        track = new FrameLayout(this);
        GradientDrawable tb = new GradientDrawable(); tb.setColor(0x33FFFFFF); tb.setCornerRadius(6 * d);
        track.setBackground(tb);
        fill = new View(this);
        GradientDrawable fb = new GradientDrawable(); fb.setColor(0xFF4CAF7D); fb.setCornerRadius(6 * d);   // (green: it is going fine)
        fill.setBackground(fb);
        track.addView(fill, new FrameLayout.LayoutParams(0, FrameLayout.LayoutParams.MATCH_PARENT));
        col.addView(track, new LinearLayout.LayoutParams((int) (520 * d), (int) (12 * d)));
        line = new TextView(this);
        line.setText("الأمر وصل، النشرة هتبدأ أول ما تخلص"); line.setTextColor(0xFF8A96A8); line.setTextSize(20);
        line.setGravity(Gravity.CENTER); line.setPadding(0, (int) (22 * d), 0, 0);
        col.addView(line);
        setContentView(col);
        col.setAlpha(0f); col.animate().alpha(1f).setDuration(420).setInterpolator(new PathInterpolator(.22f, 1f, .36f, 1f)).start();
        t0 = System.currentTimeMillis(); quietSince = t0;
        h.post(this::ask);
    }

    void ask() {
        if (gone) return;
        long now = System.currentTimeMillis();
        if (now - t0 > 240_000) { finish(); return; }
        new Thread(() -> {
            JSONObject j = get(nas);
            if (j == null && album != null && !album.equals(nas)) j = get(album);
            final JSONObject r = j;
            h.post(() -> answered(r));
        }, "news-progress").start();
    }

    void answered(JSONObject r) {
        if (gone) return;
        long now = System.currentTimeMillis();
        if (r == null) {
            if (now - quietSince > 20_000) { finish(); return; }   // (the house doesn't say: it isn't left on the screen)
        } else {
            quietSince = now;
            String why = r.optString("why", "");
            if (!why.isEmpty()) { line.setText(why); pct.setText(""); h.postDelayed(this::finish, 6000); return; }
            if (r.optBoolean("done")) { set(100); h.postDelayed(this::finish, 8000); h.postDelayed(this::ask, 1000); return; }
            set(Math.max(shown, Math.min(99, r.optInt("p", shown))));
        }
        h.postDelayed(this::ask, 1000);
    }

    void set(int p) {
        shown = p; pct.setText(p + "٪");
        int w = track.getWidth() * p / 100;
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) fill.getLayoutParams();
        lp.width = w; fill.setLayoutParams(lp);
    }

    JSONObject get(String base) {
        if (base == null) return null;
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(base + "/newstv/progress").openConnection();
            c.setConnectTimeout(3000); c.setReadTimeout(4000);
            if (c.getResponseCode() != 200) { c.disconnect(); return null; }
            InputStream in = c.getInputStream(); ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] buf = new byte[2048]; int n; while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
            c.disconnect(); return new JSONObject(o.toString("UTF-8"));
        } catch (Exception e) { Log.w(TAG, "news progress: " + e); return null; }
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        if (e.getKeyCode() == KeyEvent.KEYCODE_BACK && e.getAction() == KeyEvent.ACTION_UP) { finish(); return true; }
        return super.dispatchKeyEvent(e);
    }

    @Override protected void onStop() { super.onStop(); finish(); }   // (the bulletin's player came in front of it)
    @Override protected void onDestroy() { gone = true; h.removeCallbacksAndMessages(null); super.onDestroy(); }
}
