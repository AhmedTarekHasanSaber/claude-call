package com.claudecall.farida;

import android.Manifest;
import android.app.Activity;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;

/**
 * «خد full access علي الجهاز» (he said Dec 19): when Farida is the tablet's device owner (one adb command on a tablet
 * with no accounts), she takes what a dedicated device needs by herself: the camera and the mic granted, the home
 * screen hers, no lock screen, the screen kept on while it charges, and her updates installed with no prompt (Updater).
 * Without it nothing here runs and she works as a normal app.
 */
final class Owner {
    static final String TAG = "Farida";

    static boolean is(Context c) {
        DevicePolicyManager dpm = (DevicePolicyManager) c.getSystemService(Context.DEVICE_POLICY_SERVICE);
        return dpm != null && dpm.isDeviceOwnerApp(c.getPackageName());
    }

    static void apply(Activity a) {
        if (!is(a)) return;
        DevicePolicyManager dpm = (DevicePolicyManager) a.getSystemService(Context.DEVICE_POLICY_SERVICE);
        ComponentName me = new ComponentName(a, Admin.class);
        String pkg = a.getPackageName();
        try {
            if (Build.VERSION.SDK_INT >= 23) {
                dpm.setPermissionGrantState(me, pkg, Manifest.permission.CAMERA, DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED);
                dpm.setPermissionGrantState(me, pkg, Manifest.permission.RECORD_AUDIO, DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED);
                dpm.setKeyguardDisabled(me, true);
            }
            IntentFilter home = new IntentFilter(Intent.ACTION_MAIN);
            home.addCategory(Intent.CATEGORY_HOME); home.addCategory(Intent.CATEGORY_DEFAULT);
            dpm.addPersistentPreferredActivity(me, home, new ComponentName(a, MainActivity.class));
            dpm.setGlobalSetting(me, Settings.Global.STAY_ON_WHILE_PLUGGED_IN, "7");   // AC, USB and wireless
            Log.i(TAG, "device owner: permissions, home, no lock screen, stay on");
        } catch (Throwable t) {
            Log.w(TAG, "device owner setup: " + t);
        }
    }
}
