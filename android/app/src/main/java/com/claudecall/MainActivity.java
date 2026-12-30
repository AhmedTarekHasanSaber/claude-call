package com.claudecall;

import android.Manifest;
import android.os.Build;
import android.os.Bundle;
import java.util.ArrayList;

public class MainActivity extends WebActivity {
    // Dec 30: a notice the page made (Native.notify) can open its own page; read ONCE, so a later reload lands home
    private static String okRoute(android.content.Intent i) {
        String r = i == null ? null : i.getStringExtra("route");
        if (i != null) i.removeExtra("route");
        return r != null && r.matches("[A-Za-z0-9_/=&.-]{1,80}") ? r : null;
    }
    private String first;
    @Override protected String route() {
        if (first == null) { String r = okRoute(getIntent()); first = r == null ? "" : r; return r == null ? "home" : r; }
        return "home";
    }
    @Override protected void onNewIntent(android.content.Intent i) {   // singleTask: the app is already open
        super.onNewIntent(i); setIntent(i);
        String r = okRoute(i);
        if (r != null) emit("route", r);
    }

    /** Opening the app while a call is going on takes you back to the call screen, not the app's home. */
    @Override protected void onResume() {
        super.onResume();
        CallActivity call = CallActivity.current;
        if (call != null && !call.isFinishing() && !call.isDestroyed()) {
            startActivity(new android.content.Intent(this, CallActivity.class)
                    .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK | android.content.Intent.FLAG_ACTIVITY_REORDER_TO_FRONT));
        }
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        ListenService.createChannels(this);
        ArrayList<String> p = new ArrayList<>();
        p.add(Manifest.permission.RECORD_AUDIO);
        if (Build.VERSION.SDK_INT >= 33) p.add(Manifest.permission.POST_NOTIFICATIONS);
        requestPermissions(p.toArray(new String[0]), 1);
        try { if (Prefs.enabled(this)) ListenService.start(this); } catch (Exception e) { ListenService.status = Prefs.t("مقدرتش أشغّل الخدمة: ", "Couldn't start the service: ") + e; }
        Updater.checkAsync(this, false);
        String crash = App.takeCrash(this);
        if (crash != null) {
            new android.app.AlertDialog.Builder(this)
                    .setTitle(Prefs.t("التطبيق وقع المرة اللي فاتت", "The app crashed last time"))
                    .setMessage(Prefs.t("انسخ التفاصيل دي وابعتها لـ Claude:\n\n", "Copy these details and send them to Claude:\n\n") + crash)
                    .setPositiveButton(Prefs.t("نسخ", "Copy"), (d, w) -> {
                        getSystemService(android.content.ClipboardManager.class)
                                .setPrimaryClip(android.content.ClipData.newPlainText("crash", crash));
                        android.widget.Toast.makeText(this, Prefs.t("اتنسخ ✓", "Copied ✓"), android.widget.Toast.LENGTH_SHORT).show();
                    })
                    .setNegativeButton(Prefs.t("قفل", "Close"), null)
                    .show();
        }
    }
}
