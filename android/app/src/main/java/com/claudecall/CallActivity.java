package com.claudecall;

import android.os.Bundle;
import android.view.WindowManager;

public class CallActivity extends WebActivity {
    /** The call screen that is open right now, so a "decided elsewhere" message can close it. */
    static volatile CallActivity current;
    private long openedAt;
    @Override protected String route() {
        if (getIntent().getBooleanExtra("autoAnswer", false)) return "call-answer";
        return getIntent().getBooleanExtra("busy", false) ? "call-busy" : "call";
    }

    @Override protected void onCreate(Bundle b) {
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setShowWhenLocked(true);
        setTurnScreenOn(true);
        if (ListenService.queue.peek() == null) { super.onCreate(b); finishAndRemoveTask(); return; }
        ListenService.callActive = true;
        current = this;
        openedAt = System.currentTimeMillis();
        super.onCreate(b);
    }

    @Override protected boolean allowReload() { return false; }

    // Volume keys while it rings: silence it (and don't change the volume), like the phone's own calls.
    @Override public boolean onKeyDown(int keyCode, android.view.KeyEvent e) {
        if ((keyCode == android.view.KeyEvent.KEYCODE_VOLUME_UP || keyCode == android.view.KeyEvent.KEYCODE_VOLUME_DOWN
                || keyCode == android.view.KeyEvent.KEYCODE_VOLUME_MUTE) && ListenService.isRinging()) {
            ListenService.silence(this);
            return true;
        }
        // During the call the voice plays as media (the WebView), but the phone points the keys at the call/ring
        // volume: turn the media volume instead, with the phone's own volume bar, so the keys do what you expect.
        if (keyCode == android.view.KeyEvent.KEYCODE_VOLUME_UP || keyCode == android.view.KeyEvent.KEYCODE_VOLUME_DOWN) {
            try {
                android.media.AudioManager am = getSystemService(android.media.AudioManager.class);
                am.adjustStreamVolume(android.media.AudioManager.STREAM_MUSIC,
                        keyCode == android.view.KeyEvent.KEYCODE_VOLUME_UP ? android.media.AudioManager.ADJUST_RAISE : android.media.AudioManager.ADJUST_LOWER,
                        android.media.AudioManager.FLAG_SHOW_UI);
                return true;
            } catch (Exception ignored) { }
        }
        return super.onKeyDown(keyCode, e);
    }

    // Left the call for another app: keep a "call in progress" notification that brings you back,
    // like the phone's own dialer. It goes away when you are back on the call or it ends.
    static final int NOTIF_ONGOING = 4;
    @Override protected void onPause() {
        super.onPause();
        if (isFinishing() || current != this) return;
        try {
            ListenService.createChannels(this);
            android.app.PendingIntent back = android.app.PendingIntent.getActivity(this, 4,
                    new android.content.Intent(this, CallActivity.class).addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK
                            | android.content.Intent.FLAG_ACTIVITY_REORDER_TO_FRONT),
                    android.app.PendingIntent.FLAG_IMMUTABLE | android.app.PendingIntent.FLAG_UPDATE_CURRENT);
            Question q = ListenService.queue.peek();
            android.app.Notification n = new android.app.Notification.Builder(this, ListenService.CH_QUIET)
                    .setSmallIcon(android.R.drawable.sym_action_call)
                    .setContentTitle("📞 مكالمة شغالة" + (q != null && q.title != null ? " مع " + q.title : ""))
                    .setContentText("دوس عشان ترجع للمكالمة")
                    .setCategory(android.app.Notification.CATEGORY_CALL)
                    .setContentIntent(back).setOngoing(true).setUsesChronometer(true).build();
            getSystemService(android.app.NotificationManager.class).notify(NOTIF_ONGOING, n);
        } catch (Exception ignored) { }
    }
    @Override protected void onResume() {
        super.onResume();
        cancelOngoing(this);
    }
    static void cancelOngoing(android.content.Context c) {
        try { c.getSystemService(android.app.NotificationManager.class).cancel(NOTIF_ONGOING); } catch (Exception ignored) { }
    }

    @Override protected void onDestroy() {
        boolean newer = current != this || ListenService.lastRingAt > openedAt;   // the next call is already ringing
        if (!newer) ListenService.callActive = false;
        if (current == this) current = null;
        cancelOngoing(getApplicationContext());
        if (!newer) ListenService.cancelRing(getApplicationContext());   // the call screen is gone: no ring, no buzz left behind
        super.onDestroy();
    }
}
