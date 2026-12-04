package com.claudecall;

import android.Manifest;
import android.os.Build;
import android.os.Bundle;
import java.util.ArrayList;

public class MainActivity extends WebActivity {
    @Override protected String route() { return "home"; }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        ListenService.createChannels(this);
        ArrayList<String> p = new ArrayList<>();
        p.add(Manifest.permission.RECORD_AUDIO);
        if (Build.VERSION.SDK_INT >= 33) p.add(Manifest.permission.POST_NOTIFICATIONS);
        requestPermissions(p.toArray(new String[0]), 1);
        try { if (Prefs.enabled(this)) ListenService.start(this); } catch (Exception e) { ListenService.status = "مقدرتش أشغّل الخدمة: " + e; }
        Updater.checkAsync(this, false);
        String crash = App.takeCrash(this);
        if (crash != null) {
            new android.app.AlertDialog.Builder(this)
                    .setTitle("التطبيق وقع المرة اللي فاتت")
                    .setMessage("انسخ التفاصيل دي وابعتها لـ Claude:\n\n" + crash)
                    .setPositiveButton("نسخ", (d, w) -> {
                        getSystemService(android.content.ClipboardManager.class)
                                .setPrimaryClip(android.content.ClipData.newPlainText("crash", crash));
                        android.widget.Toast.makeText(this, "اتنسخ ✓", android.widget.Toast.LENGTH_SHORT).show();
                    })
                    .setNegativeButton("قفل", null)
                    .show();
        }
    }
}
