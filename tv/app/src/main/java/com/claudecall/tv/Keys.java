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
            if (nas != null && get(nas) == 200) return;
            if (album != null && !album.equals(nas)) get(album);
        }, "info-key").start();
    }

    int get(String base) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(base + "/newstv/info").openConnection();
            c.setConnectTimeout(4000); c.setReadTimeout(8000);
            int r = c.getResponseCode(); c.disconnect();
            Log.i(TAG, "INFO: the bulletin asked, the house said " + r); return r;
        } catch (Exception ex) { Log.w(TAG, "INFO: " + ex); return -1; }
    }

    @Override public void onAccessibilityEvent(AccessibilityEvent event) { }
    @Override public void onInterrupt() { }
}
