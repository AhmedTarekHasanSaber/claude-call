package com.claudecall;

import android.Manifest;
import android.os.Build;
import android.os.Bundle;
import java.util.ArrayList;

public class MainActivity extends WebActivity {
    @Override protected String route() { return "home"; }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        ListenService.createChannels(this);
        ArrayList<String> p = new ArrayList<>();
        p.add(Manifest.permission.RECORD_AUDIO);
        if (Build.VERSION.SDK_INT >= 33) p.add(Manifest.permission.POST_NOTIFICATIONS);
        requestPermissions(p.toArray(new String[0]), 1);
        if (Prefs.enabled(this)) ListenService.start(this);
        Updater.checkAsync(this, false);
    }
}
