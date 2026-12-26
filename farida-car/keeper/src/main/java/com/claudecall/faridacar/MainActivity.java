package com.claudecall.faridacar;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.TextView;

/** Opening the app turns both on too and shows, big, what is on. */
public class MainActivity extends Activity {
    @Override protected void onResume() {
        super.onResume();
        String why = Debug.ensure(this);
        startForegroundService(new Intent(this, Keeper.class));
        TextView t = new TextView(this);
        t.setGravity(Gravity.CENTER);
        t.setTextSize(28);
        t.setBackgroundColor(Color.BLACK);
        boolean ok = why == null;
        t.setTextColor(ok ? Color.rgb(80, 200, 120) : Color.rgb(242, 180, 60));
        t.setText("Farida Car\n\nUSB debugging: " + (Debug.on(this, "adb_enabled") ? "ON" : "OFF")
                + "\nWireless debugging: " + (Debug.on(this, "adb_wifi_enabled") ? "ON" : "OFF")
                + (ok ? "" : "\n\n" + why));
        setContentView(t);
    }
}
