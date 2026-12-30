package com.claudecall.farida;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.util.Log;

/** The installer's answer: Android wants him to confirm (not the device owner yet) = show its question. */
public class UpdateReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        final boolean one = i.getIntExtra("one", 0) == 1;   // (Kid.move: the one Farida put on beside this app)
        int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, -999);
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (ask != null) { ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); try { c.startActivity(ask); } catch (Exception e) { Log.w("Farida", "update: can't ask: " + e); } }
        } else if (one) Kid.moveSaid(c, st, i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
        else {
            Log.i("Farida", "update: status " + st + " " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
            Updater.installerSaid(c, st, i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));   // a failure: try again later
        }
    }
}
