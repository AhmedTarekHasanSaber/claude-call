package com.claudecall.tv;

import android.app.Activity;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Her new build on the TV's own screens, as on every device of hers (Jan 1, 2027, he said: «ال updates نفس الشكل و القواعد»): the words, the live percent, the bar, the megabytes and how long is left
 * are upd.js's, and OK on her number looks for a newer one at once. The house puts a build on the TV (over adb, with no question of Android's), so the house counts and this only asks it
 * (/tv/app.json), while her screen is in front. Over cameras or a clip nothing comes up by itself, only after his own press; a key of the remote puts it away for this build.
 */
final class Upd {
    /** is there nothing playing on this screen? */
    interface Free { boolean now(); }
    /** the house's whole answer, for the screen's own use */
    interface Heard { void said(JSONObject j); }

    private final Activity a; private final Free free; private final Heard heard;
    private final Handler h = new Handler(Looper.getMainLooper());
    private boolean on, asking, asked, sent, told, away; private int seen, none, eat = -1; private final List<long[]> mark = new ArrayList<>();
    private FrameLayout card; private TextView title, pct, mb, eta, note; private Bar bar;

    Upd(Activity a, Free free, Heard heard) { this.a = a; this.free = free; this.heard = heard; }

    static int mine(Context c) { try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode; } catch (Exception e) { return 0; } }

    void resume() { on = true; h.removeCallbacks(tick); h.post(tick); }
    void pause() { on = false; h.removeCallbacks(tick); h.removeCallbacks(hush); }

    /** OK on «الإصدار N» */
    void look() {
        if (asked) return;
        asked = true; sent = told = away = false; say("بدوّر على نسخة جديدة…", 60_000); ask(true);
    }

    private final Runnable tick = () -> ask(false);

    private void ask(boolean look) {
        h.removeCallbacks(tick); if (!on) return;
        if (asking) { h.postDelayed(look ? () -> ask(true) : tick, 300); return; }
        asking = true; final String q = "/tv/app.json?free=" + (free.now() ? 1 : 0) + (look ? "&look=1" : "");
        new Thread(() -> {
            House.Res r = House.get(a, q, 2500, 4000); JSONObject j = null;
            if (r.code == 200) try { j = new JSONObject(r.text); } catch (Exception ignored) { }
            final JSONObject x = j; h.post(() -> { asking = false; if (!on || a.isFinishing()) return; if (x != null && heard != null) heard.said(x); step(x, look); h.removeCallbacks(tick); h.postDelayed(tick, asked || card != null || seen > 0 ? 1000 : 4000); });
        }, "upd").start();
    }

    private void step(JSONObject j, boolean look) {
        if (j == null) { if (look || asked && card == null) { asked = false; say("البيت مش بيرد دلوقتي، هجرّب تاني", 6000); } shut(); return; }
        int v = j.optInt("v"); String st = j.optString("st"), end = j.optString("look");
        if (asked && end.equals("go") && v > mine(a) && !told) { told = true; say("لقيت النسخة " + v + "، بتنزل وهرجع على طول", 4000); }
        if (asked && look) sent = true;   // (the answer to his press itself, not to a look that was on its way before it)
        if (asked && sent && !end.equals("go")) { asked = false; say(end.equals("mine") ? "دي آخر نسخة ✓" : end.equals("bad") ? "النسخة الجديدة مانزلتش، هجرّب تاني" : "البيت مش بيرد دلوقتي، هجرّب تاني", 6000); }
        show(st);
    }

    /** upd.js's step(), for a screen of the TV: st = "" | "bytes here/of all" | "in" */
    private void show(String st) {
        boolean in = st.equals("in"); long got = 0, all = 0; int c = st.indexOf('/');
        if (c > 0) try { got = Long.parseLong(st.substring(0, c)); all = Long.parseLong(st.substring(c + 1)); } catch (NumberFormatException e) { all = 0; }
        if (!in && all <= 0) { if (++none > 5) { away = false; seen = 0; mark.clear(); } shut(); return; }
        none = 0; seen++; String left = in ? "" : left(mark, System.currentTimeMillis(), got, all);
        if (away || seen < 2 && !in || !asked && !free.now()) { shut(); return; }
        if (card == null) make();
        if (note != null) note.setVisibility(View.GONE);
        put(title, in ? "فريدة الجديدة بتتركّب" : "فريدة الجديدة بتنزل"); pct.setVisibility(in ? View.GONE : View.VISIBLE); bar.setVisibility(in ? View.GONE : View.VISIBLE); eta.setVisibility(in ? View.GONE : View.VISIBLE);
        if (in) { put(mb, "ثواني وراجعة"); mb.setGravity(Gravity.CENTER); return; }
        mb.setGravity(Gravity.RIGHT); put(pct, Math.min(99, got * 100 / all) + "%"); bar.to((float) got / all); put(mb, got / 1_000_000 + " من " + Math.round(all / 1e6) + " ميجا"); put(eta, left);
    }

    private static void put(TextView t, String v) { if (!v.contentEquals(t.getText())) t.setText(v); }

    /** how long is left, in his words, from the last ten seconds' real speed; "" while it isn't known (upd.js's left) */
    static String left(List<long[]> mark, long t, long got, long all) {
        if (!mark.isEmpty() && got < mark.get(mark.size() - 1)[1]) mark.clear();
        mark.add(new long[] { t, got }); while (mark.size() > 2 && t - mark.get(0)[0] > 10_000) mark.remove(0);
        long[] f = mark.get(0); double s = (t - f[0]) / 1000.0; if (s < 2 || got <= f[1]) return s > 8 ? "النت واقف، مستنية" : "";
        long n = (long) Math.ceil((all - got) / ((got - f[1]) / s)); if (n < 5) return "خلاص أهي"; if (n < 55) return "فاضل حوالي " + (n + 4) / 5 * 5 + " ثانية"; n = (n + 59) / 60;
        return "فاضل حوالي " + (n == 1 ? "دقيقة" : n == 2 ? "دقيقتين" : n <= 10 ? n + " دقايق" : n + " دقيقة");
    }

    /** the remote while the card is up: OK or «رجوع» puts it away for this build, the arrows do nothing under it */
    boolean key(KeyEvent e) {
        int k = e.getKeyCode(); boolean ok = k == KeyEvent.KEYCODE_BACK || k == KeyEvent.KEYCODE_DPAD_CENTER || k == KeyEvent.KEYCODE_ENTER || k == KeyEvent.KEYCODE_NUMPAD_ENTER;
        if (e.getAction() == KeyEvent.ACTION_UP && k == eat) { eat = -1; return true; }   // (the same press, let go)
        if (card == null || !ok && (k < KeyEvent.KEYCODE_DPAD_UP || k > KeyEvent.KEYCODE_DPAD_RIGHT)) return false;
        if (ok && e.getAction() == KeyEvent.ACTION_DOWN) { eat = k; away = true; shut(); }
        return true;
    }
    private void shut() { if (card != null) { ((android.view.ViewGroup) card.getParent()).removeView(card); card = null; } }

    // ---- how it looks: upd.js's own sizes (hundredths of the screen's short side), read from across a room
    private float u;
    private TextView line(float size, int color, boolean bold) { TextView t = new TextView(a); t.setTextSize(TypedValue.COMPLEX_UNIT_PX, size * u); t.setTextColor(color); if (bold) t.setTypeface(Typeface.DEFAULT_BOLD); return t; }
    private void make() {
        android.util.DisplayMetrics d = a.getResources().getDisplayMetrics(); u = Math.min(d.widthPixels, d.heightPixels) / 100f;
        card = new FrameLayout(a); card.setBackgroundColor(Color.rgb(6, 8, 12)); card.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        LinearLayout all = new LinearLayout(a); all.setOrientation(LinearLayout.VERTICAL); all.setGravity(Gravity.CENTER_HORIZONTAL);
        title = line(6.4f, Color.rgb(238, 242, 246), true); title.setGravity(Gravity.CENTER); all.addView(title, new LinearLayout.LayoutParams(-1, -2));
        pct = line(13, Color.rgb(238, 242, 246), true); pct.setGravity(Gravity.CENTER); pct.setTextDirection(View.TEXT_DIRECTION_LTR); all.addView(pct, new LinearLayout.LayoutParams(-1, -2));
        bar = new Bar(a); LinearLayout.LayoutParams b = new LinearLayout.LayoutParams(-1, Math.round(2.2f * u)); b.topMargin = b.bottomMargin = Math.round(2.4f * u); all.addView(bar, b);
        LinearLayout p = new LinearLayout(a); mb = line(4.2f, Color.rgb(174, 184, 196), false); eta = line(4.2f, Color.rgb(174, 184, 196), false); eta.setGravity(Gravity.LEFT); p.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);   // (the two ends of the bar, as upd.js: said by hand, for START and END met in the middle on the TV's emulator)
        p.addView(eta, new LinearLayout.LayoutParams(0, -2, 1)); p.addView(mb, new LinearLayout.LayoutParams(0, -2, 1)); all.addView(p, new LinearLayout.LayoutParams(-1, -2));
        card.addView(all, new FrameLayout.LayoutParams(Math.round(Math.min(d.widthPixels * .84f, 110 * u)), -2, Gravity.CENTER)); a.addContentView(card, new FrameLayout.LayoutParams(-1, -1));
    }
    private static final class Bar extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); private float x, want;
        Bar(Context c) { super(c); }
        void to(float v) { want = Math.max(0, Math.min(1, v)); invalidate(); }
        @Override protected void onDraw(Canvas c) {
            x += (want - x) * .08f; if (Math.abs(want - x) < .0005f) x = want; else postInvalidateOnAnimation();
            float w = getWidth(), t = getHeight(), r = t / 2; p.setColor(0x24FFFFFF); c.drawRoundRect(0, 0, w, t, r, r, p); p.setColor(Color.rgb(60, 242, 232)); if (x > 0) c.drawRoundRect(w - Math.max(t, w * x), 0, w, t, r, r, p);   // (from the right, as she writes)
        }
    }

    private final Runnable hush = () -> { if (note != null) note.setVisibility(View.GONE); };
    private void say(String t, long ms) {
        if (note == null) {
            note = new TextView(a); note.setTextColor(Color.WHITE); note.setTextSize(26); note.setTypeface(Typeface.DEFAULT_BOLD); note.setPadding(36, 18, 36, 18);
            GradientDrawable g = new GradientDrawable(); g.setColor(0xE6101418); g.setCornerRadius(14); note.setBackground(g);
            FrameLayout.LayoutParams l = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.CENTER_HORIZONTAL); l.topMargin = 48; a.addContentView(note, l);
        }
        note.setText(t); note.setVisibility(View.VISIBLE); h.removeCallbacks(hush); h.postDelayed(hush, ms);
    }
}
