package com.claudecall.tv;

import android.accessibilityservice.AccessibilityService;
import android.util.Log;
import android.view.KeyEvent;
import android.view.accessibility.AccessibilityEvent;

import java.net.HttpURLConnection;
import java.net.URL;

/**
 * He said Jan 2, 2027: «عايز اوبشن لما ادوس علي زرار info يقوم مشغل النشره عالتلفزيون» (the whole bulletin, like the tablet's).
 * Only the INFO key is taken, in any app on the TV: it asks the house GET <nas>/newstv/info, and the house starts the
 * bulletin exactly like «شغّليها على التلفزيون» (it answers why not, in its own log). Every other key goes on as it was.
 * The house turns this service on over adb (tv.sh keys); it reads no screen.
 */
public class Keys extends AccessibilityService {
    static final String TAG = "ClaudeTV";
    long last;

    @Override protected boolean onKeyEvent(KeyEvent e) {
        if (e.getKeyCode() != KeyEvent.KEYCODE_INFO) return false;
        if (e.getAction() == KeyEvent.ACTION_UP && e.getRepeatCount() == 0) {
            long now = System.currentTimeMillis();
            if (now - last > 5000) { last = now; ask(); }   // (a second press in 5 s is the same press)
        }
        return true;
    }

    void ask() {
        android.content.SharedPreferences sp = getSharedPreferences("tv", MODE_PRIVATE);
        final String nas = sp.getString("nas", null), album = sp.getString("photo_nas", null);
        if (nas == null && album == null) { Log.w(TAG, "INFO: no house known yet"); return; }
        new Thread(() -> {
            // the house's door first; «nas» can be rewritten by any link a clip came from, so the album's house (photo_nas,
            // written only by the house itself) is asked when the first doesn't answer 200
            int r = nas != null ? get(nas) : -1;
            if (r < 0 && album != null && !album.equals(nas)) r = get(album);
            if (r == 1) loading();   // (only a bulletin that starts now: not one already on the screen, nor one it can't start)
        }, "info-key").start();
    }

    void loading() {   // the house took it: «بجهّز النشرة» with its percentage until the bulletin comes up (LoadActivity)
        try {
            android.content.Intent i = new android.content.Intent(this, LoadActivity.class);
            i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(i);
        } catch (Exception e) { Log.w(TAG, "INFO: loading: " + e); }
    }

    int get(String base) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(base + "/newstv/info").openConnection();
            c.setConnectTimeout(4000); c.setReadTimeout(8000);
            int r = c.getResponseCode(); String body = "";
            if (r == 200) {
                java.io.InputStream in = c.getInputStream(); java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
                byte[] buf = new byte[1024]; int n; while ((n = in.read(buf)) > 0) o.write(buf, 0, n); body = o.toString("UTF-8");
            }
            c.disconnect();
            Log.i(TAG, "INFO: the bulletin asked, the house said " + r + " " + body);
            if (r != 200) return -1;
            org.json.JSONObject j = new org.json.JSONObject(body);
            return j.optBoolean("ok") && j.optString("why", "").isEmpty() ? 1 : 0;   // 1 = it starts now, 0 = answered otherwise
        } catch (Exception ex) { Log.w(TAG, "INFO: " + ex); return -1; }
    }

    @Override public void onAccessibilityEvent(AccessibilityEvent event) { }
    @Override public void onInterrupt() { }
}
