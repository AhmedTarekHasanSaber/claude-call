package com.claudecall.farida;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

/** His car's microphone asked without her page (MainActivity.Bridge.micTry): half a second of sound, nothing of it is kept. The box's own audio can hold a request for as long as it likes, so it has a
 *  thread of its own, one only: while that one is held no other is begun. */
final class MicTry {
    private MicTry() { }
    interface Say { void to(String word); }
    private static volatile boolean on;
    private static volatile String where = "";

    static boolean go(Context c, Say say) {
        if (on || c.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return false;
        on = true; where = "open"; final long t0 = SystemClock.elapsedRealtime();
        Thread t = new Thread(() -> { String w; try { w = half(t0); } catch (Throwable e) { w = "err " + where + " " + e.getClass().getSimpleName(); } on = false; say.to(w); }, "mic-try");
        t.setDaemon(true); t.start();
        new Handler(Looper.getMainLooper()).postDelayed(() -> { if (on) say.to("stuck " + where); }, 6000);
        return true;
    }

    private static String half(long t0) {
        int rate = 16000, least = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT); AudioRecord a = null;
        try {
            a = new AudioRecord(MediaRecorder.AudioSource.MIC, rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(least * 2, 6400));
            if (a.getState() != AudioRecord.STATE_INITIALIZED) return "err open";
            where = "start"; a.startRecording(); if (a.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) return "err start";
            where = "read"; short[] b = new short[800]; int n = 0, max = 0;
            while (n < rate / 2) { int k = a.read(b, 0, b.length); if (k <= 0) return "err read " + k; n += k; for (int i = 0; i < k; i++) max = Math.max(max, Math.abs(b[i])); }
            return "ok " + (SystemClock.elapsedRealtime() - t0) + " " + max;
        } finally { where = "close"; if (a != null) { try { a.stop(); } catch (Throwable ignored) { } a.release(); } }
    }
}
