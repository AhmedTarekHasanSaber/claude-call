package com.claudecall.farida;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.CompoundButton;
import android.widget.LinearLayout;
import android.widget.Switch;
import android.widget.TextView;

/**
 * «فريدة كار»'s own settings on the box (he asked Dec 26): USB / wireless debugging at every start, on or off. Opened by «افتحي إعداداتك»
 * (car_app settings) or `am start -n com.claudecall.faridacar/com.claudecall.farida.CarSettings`. Big, plain, for a parked car only.
 */
public class CarSettings extends Activity {
    private TextView state;
    private String hot = "";

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL); l.setPadding(48, 32, 48, 32); l.setBackgroundColor(Color.rgb(6, 8, 12));
        TextView t = new TextView(this); t.setText("إعدادات فريدة"); t.setTextSize(26); t.setTextColor(Color.WHITE); t.setGravity(Gravity.END);
        l.addView(t);
        l.addView(sw("USB debugging مع كل تشغيل", CarDebug.usb(this), (v, on) -> CarDebug.choose(this, on, CarDebug.wifi(this))));
        l.addView(sw("Wireless debugging مع كل تشغيل", CarDebug.wifi(this), (v, on) -> CarDebug.choose(this, CarDebug.usb(this), on)));
        l.addView(sw("الهوت سبوت يفتح مع كل تشغيل", CarDebug.hotspot(this), (v, on) -> { String w = CarDebug.chooseHotspot(this, on); if (w != null) hot = w; }));
        state = new TextView(this); state.setTextSize(18); state.setGravity(Gravity.END); state.setPadding(0, 24, 0, 24);
        l.addView(state);
        Button back = look(new Button(this)); back.setText("رجوع"); back.setTextSize(20); back.setOnClickListener(v -> finish());
        l.addView(back);
        if (Kid.every(this)) {   // (set up with no cable: the switches only his finger can turn; each button goes once its switch is on)
            for (String k : CarLeave.ALL) { Button q = look(new Button(this)); q.setText(CarLeave.label(k)); q.setTextSize(20); q.setTag(k); q.setOnClickListener(v -> CarLeave.open(this, k)); leaves.add(q); l.addView(q); }
        }
        if (Kid.every(this)) { Button k = look(new Button(this)); k.setText("نوع الجهاز غلط؟"); k.setTextSize(16); k.setOnClickListener(v -> { startActivity(new android.content.Intent(this, Pick.class).putExtra("again", true).addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)); finish(); }); l.addView(k); }
        android.widget.ScrollView all = new android.widget.ScrollView(this); all.setBackgroundColor(Color.rgb(6, 8, 12)); all.setFitsSystemWindows(true); all.addView(l); setContentView(all);   // (the box's screen is low: everything can be reached)
    }

    private final java.util.List<Button> leaves = new java.util.ArrayList<>();

    /** her buttons as everywhere else of hers («نفس الشكل»): the same dark card with a round corner */
    private Button look(Button k) {
        android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable(); g.setColor(Color.rgb(28, 35, 45)); g.setCornerRadius(22 * getResources().getDisplayMetrics().density);
        k.setBackground(new android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(Color.rgb(60, 242, 232)), g, null)); k.setTextColor(Color.rgb(207, 214, 222)); k.setAllCaps(false);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.topMargin = Math.round(8 * getResources().getDisplayMetrics().density); k.setLayoutParams(p); return k;
    }

    private Switch sw(String label, boolean on, CompoundButton.OnCheckedChangeListener f) {
        Switch s = new Switch(this); s.setText(label); s.setTextSize(22); s.setTextColor(Color.WHITE); s.setPadding(0, 28, 0, 28);
        s.setChecked(on); s.setOnCheckedChangeListener((v, x) -> { f.onCheckedChanged(v, x); show(); });
        return s;
    }

    @Override protected void onResume() { super.onResume(); show(); }

    private void show() {
        String why = CarDebug.ensure(this);
        boolean u = CarDebug.isOn(this, android.provider.Settings.Global.ADB_ENABLED), w = CarDebug.isOn(this, "adb_wifi_enabled");
        int v = 0; try { v = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception ignored) { }
        boolean h = CarHotspot.on(this);
        for (Button q : leaves) q.setVisibility(CarLeave.ok(this, String.valueOf(q.getTag())) ? android.view.View.GONE : android.view.View.VISIBLE);
        state.setText("دلوقتي: USB " + (u ? "شغال" : "مقفول") + " · Wireless " + (w ? "شغال" : "مقفول") + " · الهوت سبوت " + (h ? "شغال" : CarDebug.hotspot(this) && (!hot.isEmpty() || CarHotspot.last.startsWith("not") || CarHotspot.last.startsWith("refused")) ? "مش متاح على العلبة" : "مقفول") + (why != null && !"not in the car".equals(why) ? "\n(" + why + ")" : "") + "\nالنسخة " + v);
        state.setTextColor(why == null ? Color.rgb(120, 220, 140) : Color.rgb(240, 190, 90));
    }
}
