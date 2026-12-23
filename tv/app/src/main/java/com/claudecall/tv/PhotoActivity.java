package com.claudecall.tv;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioManager;
import android.os.Bundle;
import android.util.Log;
import android.view.KeyEvent;
import android.view.WindowManager;

/**
 * A fallback for the photo screensaver: if the Google TV refuses to run our {@link PhotoDream} as its screensaver, the
 * NAS launches this full-screen activity when the TV has been idle (am start … PhotoActivity), and closes it on the next
 * event. Any key/back closes it. It also lets the NAS tell the app its address once:
 *   am start -n com.claudecall.tv/.PhotoActivity --es nasset http://&lt;nas&gt;:8973 --ez setup true
 * which just stores the base (so the DreamService knows where to fetch) and finishes without showing anything.
 */
public class PhotoActivity extends Activity {
    static final String TAG = "ClaudeTV";
    PhotoShow show;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Intent i = getIntent();
        if (i != null && i.hasExtra("stop")) { finish(); return; }   // `tv nophotos` is safe whether or not we're running
        String set = i == null ? null : i.getStringExtra("nasset");
        if (set != null && set.startsWith("http")) {
            SharedPreferences sp = getSharedPreferences("tv", MODE_PRIVATE);
            // the screensaver's OWN address (Dec 23: the clips / live screens rewrote the shared "nas" with another
            // port, 8979, and the photos went silent every few days); "nas" too only if nobody set it yet
            SharedPreferences.Editor ed = sp.edit().putString("photo_nas", set);
            if (sp.getString("nas", null) == null) ed.putString("nas", set);
            ed.apply();
            Log.i(TAG, "photos: NAS base set to " + set);
            if (i.getBooleanExtra("setup", false)) { finish(); return; }   // config only, show nothing
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        show = new PhotoShow(this);
        setContentView(show);
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (i != null && i.hasExtra("stop")) finish();
    }

    @Override protected void onResume() {
        super.onResume();
        if (show != null) show.start();
    }

    @Override protected void onPause() {
        if (show != null) show.stop();
        super.onPause();
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int code = e.getKeyCode();
        // ➡ next photo, ⬅ previous (he asked Dec 18) — browse without leaving the screensaver
        if (code == KeyEvent.KEYCODE_DPAD_RIGHT || code == KeyEvent.KEYCODE_DPAD_LEFT) {
            if (e.getAction() == KeyEvent.ACTION_DOWN && show != null) {
                if (code == KeyEvent.KEYCODE_DPAD_RIGHT) show.next(); else show.prev();
            }
            return true;
        }
        // volume keys still work, anything else dismisses it
        // 0 = hide this photo for good, the screensaver stays (he asked Dec 21); OK and the rest leave, as before
        if (show != null && show.blockKey(e)) return true;
        if (code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN
                || code == KeyEvent.KEYCODE_VOLUME_MUTE || code == KeyEvent.KEYCODE_MUTE) {
            return super.dispatchKeyEvent(e);
        }
        if (e.getAction() == KeyEvent.ACTION_UP) finish();
        return true;
    }

    @Override protected void onDestroy() {
        if (show != null) { show.stop(); show = null; }
        super.onDestroy();
    }
}
