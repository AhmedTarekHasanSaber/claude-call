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
        Log.i("Farida", "start after " + (i == null ? "?" : i.getAction()));
        // build 23: a restart or an update of hers ends his kill switch (Quit.java): she comes back as always
        String act = i == null ? "" : String.valueOf(i.getAction());
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(act)) Quit.clear(c, "an update");
        else if (Intent.ACTION_BOOT_COMPLETED.equals(act) || Intent.ACTION_LOCKED_BOOT_COMPLETED.equals(act)
                || "android.intent.action.QUICKBOOT_POWERON".equals(act)) Quit.clear(c, "a restart");
        else if (Quit.closed(c)) return;   // (it is exported: any other broadcast doesn't open her while he closed her)
        Owner.home(c);   // her HOME for good again (a factory-fresh update path can't drop it)
        Intent a = new Intent(c, MainActivity.class);
        a.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        try { c.startActivity(a); } catch (Exception e) {
            // not allowed from here: the HOME intent (she is the home screen, so Android shows her)
            try { Intent h = new Intent(Intent.ACTION_MAIN); h.addCategory(Intent.CATEGORY_HOME); h.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); c.startActivity(h); }
            catch (Exception ignored) {}
        }
        Ts.start(c);   // her Tailscale (its own process): reaches the house from outside too
    }
}
