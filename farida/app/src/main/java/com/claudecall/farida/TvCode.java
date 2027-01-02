package com.claudecall.farida;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.GridLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * A new TV's second step (Jan 2, 2027, his order for every device: what it is, its link, and only then the rest): his code of six digits, by the remote alone: its own digits, or the pad on the screen
 * with the arrows and OK. The sixth digit sends it. Inside Pick, before any screen of the TV's. «رجوع» takes a digit back, and with none there it leaves.
 */
final class TvCode {
    private final Activity a; private final Runnable in;
    private final TextView[] box = new TextView[6];
    private final StringBuilder got = new StringBuilder();
    private TextView why; private GridLayout pad; private boolean busy; private int eat = -1; private final float u;

    /** in = it is linked; wrong = «نوع الجهاز غلط؟» (null: this chip can only be a TV) */
    TvCode(Activity a, Runnable in, Runnable wrong) {
        this.a = a; this.in = in; android.util.DisplayMetrics d = a.getResources().getDisplayMetrics(); u = Math.min(d.heightPixels, d.widthPixels * 9 / 16f) / 100f;
        LinearLayout all = new LinearLayout(a); all.setOrientation(LinearLayout.VERTICAL); all.setGravity(Gravity.CENTER); all.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        all.addView(line("أهلًا", 6.4f, Color.WHITE, true)); all.addView(line("الكود من موبايلك: «الإعدادات»، «الأشخاص وأجهزتهم»، اسمك، «اربط التلفزيون»", 4f, Color.rgb(174, 184, 196), false));
        LinearLayout r = new LinearLayout(a); r.setLayoutDirection(View.LAYOUT_DIRECTION_LTR); r.setGravity(Gravity.CENTER); r.setPadding(0, px(3), 0, px(1.5f));
        for (int i = 0; i < 6; i++) { box[i] = line("", 7, Color.WHITE, true); LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(px(10), px(12)); p.setMargins(px(1), 0, px(i == 2 ? 3 : 1), 0); r.addView(box[i], p); }
        all.addView(r); why = line(" ", 3.6f, Color.rgb(255, 196, 110), false); all.addView(why);
        pad = new GridLayout(a); pad.setColumnCount(3); pad.setLayoutDirection(View.LAYOUT_DIRECTION_LTR); View five = null;
        for (String k : new String[] { "1", "2", "3", "4", "5", "6", "7", "8", "9", "امسح", "0" }) {
            TextView b = line(k, k.length() > 1 ? 3.6f : 4.6f, Color.WHITE, true); b.setFocusable(true); b.setClickable(true); b.setBackground(back());
            b.setOnClickListener(v -> { if (k.length() > 1) less(); else more(k.charAt(0)); }); GridLayout.LayoutParams p = new GridLayout.LayoutParams(); p.width = px(13); p.height = px(8); p.setMargins(px(.7f), px(.7f), px(.7f), px(.7f)); pad.addView(b, p); if (k.equals("5")) five = b;
        }
        all.addView(pad, new LinearLayout.LayoutParams(-2, -2));
        if (wrong != null) { TextView w = line("نوع الجهاز غلط؟", 3.2f, Color.rgb(174, 184, 196), false); w.setFocusable(true); w.setClickable(true); w.setBackground(back()); w.setPadding(px(3), px(1), px(3), px(1)); w.setOnClickListener(v -> { if (!busy) wrong.run(); }); LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-2, -2); p.topMargin = px(1.5f); all.addView(w, p); }
        FrameLayout s = new FrameLayout(a); s.setBackgroundColor(Color.rgb(6, 8, 12)); s.addView(all, new FrameLayout.LayoutParams(-1, -1)); a.setContentView(s); draw(); if (five != null) five.requestFocus();
    }
    private int px(float v) { return Math.round(v * u); }
    private TextView line(String t, float size, int color, boolean bold) { TextView v = new TextView(a); v.setText(t); v.setTextSize(TypedValue.COMPLEX_UNIT_PX, size * u); v.setTextColor(color); v.setGravity(Gravity.CENTER); if (bold) v.setTypeface(Typeface.DEFAULT_BOLD); return v; }
    private GradientDrawable face(int in, int edge, int w) { GradientDrawable g = new GradientDrawable(); g.setColor(in); g.setCornerRadius(px(1.8f)); g.setStroke(w, edge); return g; }
    private StateListDrawable back() {   // (the picker's own colours)
        StateListDrawable s = new StateListDrawable(); s.addState(new int[] { android.R.attr.state_pressed }, face(Color.rgb(30, 66, 82), Color.rgb(60, 242, 232), px(.5f)));
        s.addState(new int[] { android.R.attr.state_focused }, face(Color.rgb(24, 48, 62), Color.rgb(60, 242, 232), px(.5f))); s.addState(new int[0], face(Color.rgb(20, 25, 33), Color.rgb(44, 54, 66), px(.2f))); return s;
    }
    private void draw() { for (int i = 0; i < 6; i++) { box[i].setText(i < got.length() ? got.substring(i, i + 1) : ""); boolean now = i == got.length(); box[i].setBackground(face(Color.rgb(20, 25, 33), now ? Color.rgb(60, 242, 232) : Color.rgb(64, 78, 92), px(now ? .4f : .2f))); } }

    private void more(char c) { if (busy || got.length() >= 6) return; if (got.length() == 0) why.setText(" "); got.append(c); draw(); if (got.length() == 6) send(); }
    private boolean less() { if (busy || got.length() == 0) return busy; got.setLength(got.length() - 1); draw(); return true; }

    /** the remote's digits, its DEL and «رجوع»; the arrows and OK go to the pad by themselves */
    boolean key(KeyEvent e) {
        int k = e.getKeyCode(), n = k >= KeyEvent.KEYCODE_0 && k <= KeyEvent.KEYCODE_9 ? k - KeyEvent.KEYCODE_0 : k >= KeyEvent.KEYCODE_NUMPAD_0 && k <= KeyEvent.KEYCODE_NUMPAD_9 ? k - KeyEvent.KEYCODE_NUMPAD_0 : -1;
        if (e.getAction() == KeyEvent.ACTION_UP && k == eat) { eat = -1; return true; }
        if (e.getAction() != KeyEvent.ACTION_DOWN) return n >= 0;
        if (n >= 0) { if (e.getRepeatCount() == 0) more((char) ('0' + n)); return true; }
        if ((k == KeyEvent.KEYCODE_BACK || k == KeyEvent.KEYCODE_DEL) && less()) { eat = k; return true; }
        return false;
    }

    private void send() {
        busy = true; why.setText("ثانية…"); final String c = got.toString();
        new Thread(() -> { final String bad = Kid.pair(a.getApplicationContext(), c); a.runOnUiThread(() -> {
            if (a.isFinishing()) return; busy = false; if (bad.isEmpty()) { why.setText("✓ اتربط"); in.run(); return; }
            why.setText(bad); got.setLength(0); draw();
        }); }, "tv-code").start();
    }
}
