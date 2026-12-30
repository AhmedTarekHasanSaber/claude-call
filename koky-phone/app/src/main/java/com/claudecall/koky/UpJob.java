package com.claudecall.koky;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;

/** Build 5 (Dec 28): the hourly look for a newer build with the app closed (Android's JobScheduler, on any network,
 *  kept over a restart); planned when the app opens, after the phone starts and after each update (Boot). */
public class UpJob extends JobService {
    static final int ID = 4511;

    static void plan(Context c) {
        try {
            JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            if (js == null || js.getPendingJob(ID) != null) return;
            js.schedule(new JobInfo.Builder(ID, new ComponentName(c, UpJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPeriodic(3600_000L)
                .setPersisted(true)
                .build());
        } catch (Throwable ignored) { }
    }

    @Override public boolean onStartJob(final JobParameters p) {
        final android.content.Context c = getApplicationContext();
        Ts.start(c);
        new Thread(() -> { Place.ask(c, false); Ui.sync(c); Updater.check(c, () -> jobFinished(p, false)); }).start();   // (her screen from the house too, hourly)   // (the house's on for her places, then the update)
        return true;
    }

    @Override public boolean onStopJob(JobParameters p) { return true; }

    /** the phone started / this app was just updated: the hourly look planned again */
    public static class Boot extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent i) { plan(c); Ts.start(c); Place.sync(c, false); }   // (her places again, if she left them on)
    }
}
