package com.claudecall.farida;

import android.app.Activity;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * «الجهاز ده إيه؟» (Jan 1, 2027, his words: «أول ما بينزل يختار نوع الجهاز إيه، كار والّا TV والّا تابلت والّا فون»): four big buttons, by touch or by a TV's remote, once, on her first start on a new
 * device; the one it looks like is lit. In a process of its own, so that her other ones end and begin again as what he chose. The house opens it over the cable or the network with
 * `--es kind tv` and the like: taken with no tap only while nothing was chosen and only when it is what the device itself looks like.
 */
public class Pick extends Activity {
    private TextView line;
    private LinearLayout row;
    private boolean went;
    private String sure = "";

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        String now = Kind.of(this);
        boolean again = getIntent().getBooleanExtra("again", false) && !Kid.paired(this) && !Owner.is(this) && !Kid.tab(this);   // (he chose wrong: only until it is linked)
        if (now.equals("tv") && !Kind.isTv(this) && Kind.before(this, "tv").isEmpty() && Intent.ACTION_MAIN.equals(String.valueOf(getIntent().getAction()))) again = true;   // (a phone that was called a TV by mistake: her icon asks again)
        if (!now.isEmpty() && !again) { if (now.equals("tv") && "tv".equals(getIntent().getStringExtra("kind"))) com.claudecall.tv.Mark.put(this, "tvin", "1"); on(now); return; }   // (the house's own word over adb, as byHouse)
        draw();
        String want = String.valueOf(getIntent().getStringExtra("kind"));
        if (!again && want.equals(Kind.looks(this)) && (want.equals("tv") || want.equals("car"))) { byHouse = true; take(want); }
    }
    private boolean byHouse;   // (the house opened this over adb: it knows which TV that is, no code is asked)

    /** the kind is known: a TV of his finger gives his code first (TvCode), everything else goes to its own screen */
    private void on(String k) {
        if (!k.equals("tv") || !Kind.tvNew(this)) { go(k); return; }
        code = new TvCode(this, () -> go("tv"), Kind.small() ? null : () -> { code = null; went = false; draw(); });
    }
    private TvCode code;
    @Override public boolean dispatchKeyEvent(android.view.KeyEvent e) { return code != null && code.key(e) || super.dispatchKeyEvent(e); }

    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private void draw() {
        boolean wide = getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
        LinearLayout all = new LinearLayout(this); all.setOrientation(LinearLayout.VERTICAL); all.setGravity(Gravity.CENTER); all.setPadding(dp(24), dp(24), dp(24), dp(24));
        TextView t = new TextView(this); t.setText("الجهاز ده إيه؟"); t.setTextSize(30); t.setTextColor(Color.WHITE); t.setGravity(Gravity.CENTER); all.addView(t);
        line = new TextView(this); line.setText("فريدة بتاخد شكل الجهاز اللي هتختاره ومميزاته"); line.setTextSize(17); line.setTextColor(Color.rgb(160, 176, 190)); line.setGravity(Gravity.CENTER); line.setPadding(0, dp(8), 0, dp(20)); all.addView(line);
        row = new LinearLayout(this); row.setOrientation(wide ? LinearLayout.HORIZONTAL : LinearLayout.VERTICAL); row.setGravity(Gravity.CENTER); row.setLayoutDirection(View.LAYOUT_DIRECTION_RTL); all.addView(row);
        String looks = Kind.looks(this); View first = null;
        String[][] k = { { "phone", "موبايل" }, { "tablet", "تابلت" }, { "car", "عربية" }, { "tv", "تلفزيون" } };
        int[] ic = { R.drawable.ic_kind_phone, R.drawable.ic_kind_tablet, R.drawable.ic_kind_car, R.drawable.ic_kind_tv };
        for (int i = 0; i < 4; i++) {
            if (Kind.small() && !k[i][0].equals("tv")) continue;
            final String w = k[i][0]; boolean it = w.equals(looks);
            LinearLayout c = new LinearLayout(this); c.setOrientation(wide ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL); c.setGravity(Gravity.CENTER); c.setFocusable(true); c.setClickable(true); c.setContentDescription(k[i][1]);
            c.setBackground(back(it)); c.setPadding(dp(16), dp(16), dp(16), dp(16));
            ImageView im = new ImageView(this); im.setImageResource(ic[i]); im.setImageTintList(ColorStateList.valueOf(it ? Color.rgb(60, 242, 232) : Color.rgb(200, 214, 226))); c.addView(im, new LinearLayout.LayoutParams(dp(wide ? 64 : 40), dp(wide ? 64 : 40)));
            TextView n = new TextView(this); n.setText(k[i][1]); n.setTextSize(22); n.setTextColor(Color.WHITE); n.setGravity(Gravity.CENTER); n.setPadding(dp(14), dp(wide ? 12 : 0), dp(14), 0); c.addView(n);
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(wide ? dp(150) : Math.min(dp(320), getResources().getDisplayMetrics().widthPixels - dp(64)), ViewGroup.LayoutParams.WRAP_CONTENT); p.setMargins(dp(8), dp(8), dp(8), dp(8)); row.addView(c, p);
            c.setOnClickListener(v -> take(w)); if (it) first = c;
        }
        ScrollView s = new ScrollView(this); s.setFillViewport(true); s.setBackgroundColor(Color.rgb(6, 8, 12)); s.setFitsSystemWindows(true); s.addView(all); setContentView(s);
        if (first != null) first.requestFocus();
    }
    private StateListDrawable back(boolean it) {
        StateListDrawable s = new StateListDrawable();
        s.addState(new int[] { android.R.attr.state_pressed }, box(Color.rgb(30, 66, 82), Color.rgb(60, 242, 232), 3));
        s.addState(new int[] { android.R.attr.state_focused }, box(Color.rgb(24, 48, 62), Color.rgb(60, 242, 232), 3));
        s.addState(new int[0], box(Color.rgb(20, 25, 33), it ? Color.rgb(54, 128, 146) : Color.rgb(44, 54, 66), it ? 2 : 1));
        return s;
    }
    private GradientDrawable box(int in, int edge, int w) { GradientDrawable g = new GradientDrawable(); g.setColor(in); g.setCornerRadius(dp(22)); g.setStroke(dp(w), edge); return g; }

    private void take(final String k) {
        if (!k.equals(Kind.looks(this)) && (k.equals("car") || k.equals("tv")) && !sure.equals(k)) {   // (a wrong tap on a phone)
            sure = k; line.setText("الجهاز ده شكله مش " + (k.equals("car") ? "عربية" : "تلفزيون") + ". لو هو فعلًا كده دوس عليها تاني"); return;
        }
        if (went) return; went = true; row.setVisibility(View.INVISIBLE);
        final boolean old = !Kind.before(this, k).isEmpty();
        line.setText(old ? "لحظة، بنقل كل حاجة من فريدة القديمة…" : "لحظة…");
        new Thread(() -> {
            String bad = Kind.choose(getApplicationContext(), k);
            if (bad.isEmpty() && byHouse && k.equals("tv")) com.claudecall.tv.Mark.put(getApplicationContext(), "tvin", "1");
            runOnUiThread(() -> { if (bad.isEmpty()) on(k); else { line.setText("حاجات فريدة القديمة مااتنقلتش، والقديمة زي ما هي. حدّثها الأول وجرّب تاني (" + bad + ")"); went = false; row.setVisibility(View.VISIBLE); } });
        }, "pick").start();
    }

    /** what the device is now, and this process goes: nothing of the question stays */
    private void go(String k) {
        Intent i = k.equals("tv") ? new Intent().setClassName(getPackageName(), Kind.TV + ".LiveActivity") : new Intent(this, MainActivity.class);
        try { startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Throwable e) { android.util.Log.w("Farida", "pick: " + e); }
        finishAndRemoveTask();
    }
}
