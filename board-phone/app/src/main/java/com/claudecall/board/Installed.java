package com.claudecall.board;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;

/** the installer's answer: Android's own confirmation screen when it asks for one; asked with the board closed (the
 *  hourly look, a screen can't open from the background), it is kept for the next time she opens it (`needTap`) */
public class Installed extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, -99), v = i.getIntExtra("v", 0);
        if (st != PackageInstaller.STATUS_PENDING_USER_ACTION) Updater.phase = "";   // (done, or it failed: «بتنزل» goes away)
        if (st == PackageInstaller.STATUS_SUCCESS) return;
        if (st != PackageInstaller.STATUS_PENDING_USER_ACTION) {   // failed (or she said no): not fetched again in the background
            Nas.prefs(c).edit().putInt("stuck", v).apply(); return;
        }
        Intent go = i.getParcelableExtra(Intent.EXTRA_INTENT);
        if (go == null || !Updater.shown) {   // the board closed: no screen can open now; the session let go, asked on the next open
            Updater.phase = "";
            try { c.getPackageManager().getPackageInstaller().abandonSession(i.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1)); } catch (Throwable ignored) { }
            Nas.prefs(c).edit().putInt("stuck", v).putBoolean("needTap", true).apply(); return;
        }
        go.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { c.startActivity(go); } catch (Exception ignored) { }
    }
}
