package com.claudecall.faridacar;

import android.content.Context;
import android.provider.Settings;
import android.util.Log;

/** Turns USB debugging (adb_enabled) and Wireless debugging (adb_wifi_enabled, Android 11+) on, and says what it found. */
final class Debug {
    static final String TAG = "FaridaCar";

    static boolean on(Context c, String key) {
        return Settings.Global.getInt(c.getContentResolver(), key, 0) == 1;
    }

    /** null when both are on, else why not (most likely: the one adb grant was never given). */
    static String ensure(Context c) {
        try {
            for (String k : new String[]{"adb_enabled", "adb_wifi_enabled"}) {
                if (!on(c, k)) {
                    Settings.Global.putInt(c.getContentResolver(), k, 1);
                    Log.i(TAG, k + " was off: turned on");
                }
            }
            return on(c, "adb_enabled") && on(c, "adb_wifi_enabled") ? null : "the system kept it off";
        } catch (SecurityException e) {
            Log.w(TAG, "no WRITE_SECURE_SETTINGS yet");
            return "no permission";
        }
    }
}
