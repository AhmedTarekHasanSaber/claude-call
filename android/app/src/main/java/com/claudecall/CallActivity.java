package com.claudecall;

import android.os.Bundle;
import android.view.WindowManager;

public class CallActivity extends WebActivity {
    /** The call screen that is open right now, so a "decided elsewhere" message can close it. */
    static volatile CallActivity current;
    private long openedAt;
    @Override protected String route() {
        return getIntent().getBooleanExtra("autoAnswer", false) ? "call-answer" : "call";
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

    @Override protected void onDestroy() {
        boolean newer = current != this || ListenService.lastRingAt > openedAt;   // the next call is already ringing
        if (!newer) ListenService.callActive = false;
        if (current == this) current = null;
        if (!newer) ListenService.cancelRing(getApplicationContext());   // the call screen is gone: no ring, no buzz left behind
        super.onDestroy();
    }
}
