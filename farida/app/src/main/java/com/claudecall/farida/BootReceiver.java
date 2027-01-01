package com.claudecall.farida;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

/**
 * The tablet is Farida's: when it turns on, and after ANY update of hers (MY_PACKAGE_REPLACED) or of the tablet's
 * system (a restart), her face comes up by itself as the tablet's main app (he said Dec 19: «المفروض لما التابلت يفتح
 * او يتحمل update ترجع تشتغل تاني automatic لانها التطبيق الرئيسي التابلت»). As device owner she is also the
 * persistent HOME (Owner.home: the launcher Android always returns to) and Android lets a device owner start her
 * from the background (Android 10's background-start rule has that exemption); no lock task.
 */
public class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        if (Kind.quiet(c)) return;
        Log.i("Farida", "start after " + (i == null ? "?" : i.getAction()));
        // build 23: a restart or an update of hers ends his kill switch (Quit.java): she comes back as always
        String act = i == null ? "" : String.valueOf(i.getAction());
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(act)) Quit.clear(c, "an update");
        else if (Intent.ACTION_BOOT_COMPLETED.equals(act) || Intent.ACTION_LOCKED_BOOT_COMPLETED.equals(act)
                || "android.intent.action.QUICKBOOT_POWERON".equals(act)) Quit.clear(c, "a restart");
        else if (Quit.closed(c)) return;   // (it is exported: any other broadcast doesn't open her while he closed her)
        Kid.doors(c); Owner.home(c);   // her HOME for good again (a factory-fresh update path can't drop it)
        // build 72 (Dec 23, «شوف بتقفل لوحدها ليه»): opened by name she was an app over the tablet's launcher, so when she fell
        // the launcher was what stayed; as its HOME she is what Android comes back to. Keep looks again (and tries by name).
        if (MainActivity.here == 0 && !Car.on(c) && (Car.tablet(c) || act.contains("REPLACED")) && Keep.mayShow(c)) Keep.open(c, false);
        Keep.woke(c, "after " + (act.contains("REPLACED") ? "an update" : "a start of the tablet"));
        Kid.start(c);   // (Layan's phone, Dec 30: her place on again after a restart / an update)
        Ts.start(c);   // her Tailscale (its own process): reaches the house from outside too
    }
}
