package com.claudecall.farida.kid;

import android.content.Context;

/** What the tablet's Farida asks of this package's own link and Tailscale (KidParts). */
public final class Door {
    public static String key(Context c) { return Nas.key(c); }
    public static String tsBase(String target) { return Ts.base(target); }
    public static String tsState() { return Ts.state(); }
    private static int miss; private static long from;
    /** the page asks often: her node is started afresh only after misses for two minutes (the tablet's own rule), not three in half a minute */
    public static synchronized void tsAnswer(boolean ok) {
        if (ok) { miss = 0; Ts.reached(); return; }
        long t = android.os.SystemClock.elapsedRealtime(); if (miss++ == 0) from = t;
        if (miss >= 3 && t - from > 120_000) { miss = 0; Ts.restart(); }
    }
    /** the hourly look the app before this one planned names a class that is gone: it would never run and keep the new one out */
    public static void oldJob(Context c) {
        try {
            android.app.job.JobScheduler js = (android.app.job.JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            android.app.job.JobInfo j = js == null ? null : js.getPendingJob(UpJob.ID);
            if (j != null && !UpJob.class.getName().equals(j.getService().getClassName())) js.cancel(UpJob.ID);
        } catch (Throwable ignored) { }
    }
}
