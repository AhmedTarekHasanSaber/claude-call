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

    /** her HOME for good (the tablet's launcher, persistent: survives her updates and restarts); also from BootReceiver */
    static void home(Context c) {
        if (!is(c) || !Car.tablet(c)) return;   // build 122: never his car's home screen
        try {
            DevicePolicyManager dpm = (DevicePolicyManager) c.getSystemService(Context.DEVICE_POLICY_SERVICE);
            ComponentName me = new ComponentName(c, Admin.class);
            IntentFilter home = new IntentFilter(Intent.ACTION_MAIN);
            home.addCategory(Intent.CATEGORY_HOME); home.addCategory(Intent.CATEGORY_DEFAULT);
            takeHome(c, dpm, me, home);
            if (Build.VERSION.SDK_INT >= 23 && Build.VERSION.SDK_INT < 29)   // her photos' folder before the MediaStore
                dpm.setPermissionGrantState(me, c.getPackageName(), Manifest.permission.WRITE_EXTERNAL_STORAGE, DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED);
        } catch (Throwable t) { Log.w(TAG, "home: " + t); }
    }

    /** the one APK's home is another door of hers than the tablet's build had (Kid.home): the older one is let go first, once */
    private static void takeHome(Context c, DevicePolicyManager dpm, ComponentName me, IntentFilter home) {
        Kid.doors(c); ComponentName h = Kid.home(c);
        if (!h.getClassName().equals(Nas.prefs(c).getString("homeDoor", MainActivity.class.getName()))) { dpm.clearPackagePersistentPreferredActivities(me, c.getPackageName()); Nas.prefs(c).edit().putString("homeDoor", h.getClassName()).apply(); }
        dpm.addPersistentPreferredActivity(me, home, h);
    }

    /** build 122: the house said this is the car: whatever home she took before is given back */
    static void notHome(Context c) {
        if (is(c)) try { ((DevicePolicyManager) c.getSystemService(Context.DEVICE_POLICY_SERVICE)).clearPackagePersistentPreferredActivities(new ComponentName(c, Admin.class), c.getPackageName());
            // (a box that ran a build before 122: her full light and her «never dark» go too)
            if (Build.VERSION.SDK_INT >= 28 && Nas.prefs(c).getInt("wallpaperV", 0) >= 1) {
                DevicePolicyManager d = (DevicePolicyManager) c.getSystemService(Context.DEVICE_POLICY_SERVICE); ComponentName me = new ComponentName(c, Admin.class);
                d.setSystemSetting(me, Settings.System.SCREEN_BRIGHTNESS_MODE, "1"); d.setGlobalSetting(me, Settings.Global.STAY_ON_WHILE_PLUGGED_IN, "0");
            }
        } catch (Throwable t) { Diag.add("home given back: " + t); }
    }

    static void apply(Activity a) {
        if (!is(a)) return;
        final boolean tablet = Car.tablet(a);
        DevicePolicyManager dpm = (DevicePolicyManager) a.getSystemService(Context.DEVICE_POLICY_SERVICE);
        ComponentName me = new ComponentName(a, Admin.class);
        String pkg = a.getPackageName();
        try {
            if (Build.VERSION.SDK_INT >= 23) {
                if (tablet) dpm.setPermissionGrantState(me, pkg, Manifest.permission.CAMERA, DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED);
                dpm.setPermissionGrantState(me, pkg, Manifest.permission.RECORD_AUDIO, DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED);
                if (tablet || Car.on(a)) dpm.setKeyguardDisabled(me, true);
            }
            IntentFilter home = new IntentFilter(Intent.ACTION_MAIN);
            home.addCategory(Intent.CATEGORY_HOME); home.addCategory(Intent.CATEGORY_DEFAULT);
            if (tablet) takeHome(a, dpm, me, home);
            if (tablet) dpm.setGlobalSetting(me, Settings.Global.STAY_ON_WHILE_PLUGGED_IN, "7");   // AC, USB and wireless
            // build 72: no «keeps stopping» / «isn't responding» question over her face that waits for a tap nobody gives: Android closes
            // what broke, and she comes back (Keep.java)
            if ((tablet || Car.on(a)) && Build.VERSION.SDK_INT >= 28) try { dpm.addUserRestriction(me, android.os.UserManager.DISALLOW_SYSTEM_ERROR_DIALOGS); }
            catch (Throwable t) { Diag.add("owner error dialogs: " + t); }
            // Dec 20 he said: her screen at full brightness ALWAYS, never dark while her app is open (even asleep; her
            // sleep is drawn in the page): no adaptive brightness to dim her, brightness at the top, and no early screen-off
            if (tablet && Build.VERSION.SDK_INT >= 28) {   // (in the car a full light at night would blind him: Car.java)
                try {
                    dpm.setSystemSetting(me, Settings.System.SCREEN_BRIGHTNESS_MODE, "0");
                    dpm.setSystemSetting(me, Settings.System.SCREEN_BRIGHTNESS, "255");
                    dpm.setSystemSetting(me, Settings.System.SCREEN_OFF_TIMEOUT, "1800000");
                } catch (Throwable t) { Log.w(TAG, "screen settings: " + t); Diag.add("owner screen settings: " + t); }
            }
            if (tablet) try { dpm.setGlobalSetting(me, Settings.Global.WIFI_SLEEP_POLICY, "2"); } catch (Throwable t) { Log.w(TAG, "wifi asleep: " + t); }   // the Wi-Fi stays on while the tablet's screen is off (Huawei still minds it)
            home(a);
            Log.i(TAG, "device owner: permissions, home, no lock screen, stay on");
        } catch (Throwable t) {
            Log.w(TAG, "device owner setup: " + t);
        }
    }
}
