package com.claudecall;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        try { if (Prefs.enabled(c)) ListenService.start(c); } catch (Exception ignored) { }
    }
}
