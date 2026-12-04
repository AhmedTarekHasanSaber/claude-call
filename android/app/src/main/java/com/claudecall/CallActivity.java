package com.claudecall;

import android.os.Bundle;
import android.view.WindowManager;

public class CallActivity extends WebActivity {
    @Override protected String route() {
        return getIntent().getBooleanExtra("autoAnswer", false) ? "call-answer" : "call";
    }

    @Override protected void onCreate(Bundle b) {
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setShowWhenLocked(true);
        setTurnScreenOn(true);
        if (ListenService.queue.peek() == null) { super.onCreate(b); finish(); return; }
        ListenService.callActive = true;
        super.onCreate(b);
    }

    @Override protected boolean allowReload() { return false; }

    @Override protected void onDestroy() {
        ListenService.callActive = false;
        super.onDestroy();
    }
}
