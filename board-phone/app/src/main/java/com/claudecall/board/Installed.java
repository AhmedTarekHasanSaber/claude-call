package com.claudecall.board;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;

/** the installer's answer: Android's own confirmation screen when it asks for one */
public class Installed extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        if (i.getIntExtra(PackageInstaller.EXTRA_STATUS, -99) != PackageInstaller.STATUS_PENDING_USER_ACTION) return;
        Intent go = i.getParcelableExtra(Intent.EXTRA_INTENT);
        if (go == null) return;
        go.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { c.startActivity(go); } catch (Exception ignored) { }
    }
}
