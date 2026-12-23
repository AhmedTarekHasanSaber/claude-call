package com.claudecall.farida;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;

/** The installer's answer about one of the tablet's other apps (Apps). It asks on the screen only if she isn't the tablet's owner. */
public class AppsReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        String id = String.valueOf(i.getStringExtra("id"));
        int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, -999);
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION && !MainActivity.screenOff) {
            Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (ask != null) try { c.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Throwable t) { Diag.add("app " + id + ": " + t.getClass().getSimpleName()); }
        }
        Apps.said(c, id, st, i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
    }
}
