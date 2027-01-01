package com.claudecall.farida;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Keep's bell, every 10 minutes: her service, her next bell, and her face if it's gone; and what waits of a meeting (Meet). */
public class KeepReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) { if (Kind.quiet(c)) return; Keep.woke(c, "the ten minutes' look"); Meet.bell(c); Kid.look(c); }
}
