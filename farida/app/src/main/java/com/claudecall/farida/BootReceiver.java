package com.claudecall.farida;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** The tablet is Farida's: when it turns on, her face comes up by itself. */
public class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        Intent a = new Intent(c, MainActivity.class);
        a.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { c.startActivity(a); } catch (Exception ignored) {}
        Ts.start(c);   // her Tailscale (its own process): reaches the house from outside too
    }
}
