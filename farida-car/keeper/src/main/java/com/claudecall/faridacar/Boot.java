package com.claudecall.faridacar;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class Boot extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        Debug.ensure(c);
        c.startForegroundService(new Intent(c, Keeper.class));
    }
}
