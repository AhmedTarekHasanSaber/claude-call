package com.claudecall.farida;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.media.audiofx.AcousticEchoCanceler;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Base64;
import java.util.concurrent.atomic.AtomicInteger;

/** His car's microphone, recorded by the app itself and handed to her page (Jan 1, 2027: on the box's WebView, 101, a page's own request for the microphone is never answered, not even asked of the app,
 *  while Android's plain recording works beside it; ears.js Hang). 16 kHz, one voice, a tenth of a second at a time; nothing is kept. It ends when her page says so, or when nobody takes it for two seconds
 *  (a page that went). One thread: the box's own sound may hold it as long as it likes, and no second one is begun behind it. */
final class MicFeed {
    private MicFeed() { }
    interface Out { void pcm(String b64, Took took); void word(String w); }
    interface Took { void is(boolean yes); }
    private static final int RATE = 16000;
    private static Thread on;
    private static volatile boolean want, flows;
    private static volatile String where = "";
    private static volatile Out to;   // whoever asked last (a page begun again has an activity of its own)
    private static boolean again;     // asked while the last one was still ending

    static synchronized boolean go(Context c, final Out out) {
        if (c.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return false;
        want = true; to = out; if (on != null) { again = true; return true; }
        begin(); return true;
    }
    private static void begin() {   // (under the class's lock)
        again = false; where = "open"; flows = false; final long t0 = SystemClock.elapsedRealtime();
        on = new Thread(() -> {
            String w = ""; try { w = run(t0); } catch (Throwable e) { w = "err " + where + " " + e.getClass().getSimpleName(); }
            final Out o = to; synchronized (MicFeed.class) { on = null; if (again && want) { begin(); return; } } if (!w.isEmpty()) o.word(w);
        }, "mic-feed");
        on.setDaemon(true); on.start();
        new Handler(Looper.getMainLooper()).postDelayed(() -> { if (!flows && want && on != null) to.word("stuck " + where); }, 6000);
    }
    static void stop() { want = false; }

    private static AudioRecord open(int from, int size) {
        AudioRecord a = null;
        try { a = new AudioRecord(from, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, size); if (a.getState() == AudioRecord.STATE_INITIALIZED) return a; } catch (Throwable ignored) { }
        if (a != null) a.release(); return null;
    }

    private static String run(long t0) {
        int size = Math.max(AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT) * 2, 4 * RATE / 5); AudioRecord a = null; AcousticEchoCanceler echo = null;
        try {
            a = open(MediaRecorder.AudioSource.VOICE_COMMUNICATION, size); if (a == null) a = open(MediaRecorder.AudioSource.MIC, size); if (a == null) return "err open";
            try { if (AcousticEchoCanceler.isAvailable() && (echo = AcousticEchoCanceler.create(a.getAudioSessionId())) != null) echo.setEnabled(true); } catch (Throwable ignored) { }
            where = "start"; a.startRecording(); if (a.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) return "err start";
            where = "read"; final AtomicInteger out1 = new AtomicInteger(), none = new AtomicInteger(); byte[] b = new byte[RATE / 5];
            while (want && none.get() < 20) {
                int n = 0; while (n < b.length) { int k = a.read(b, n, b.length - n); if (k <= 0) return "err read " + k; n += k; }
                if (!flows) { flows = true; to.word("ok " + (SystemClock.elapsedRealtime() - t0)); }
                if (out1.get() > 10) continue;   // (her page is busy: this tenth goes, never a line of old ones)
                out1.incrementAndGet(); to.pcm(Base64.encodeToString(b, Base64.NO_WRAP), (yes) -> { out1.decrementAndGet(); if (yes) none.set(0); else none.incrementAndGet(); });
            }
            return "";
        } finally { if (echo != null) try { echo.release(); } catch (Throwable ignored) { } if (a != null) { try { a.stop(); } catch (Throwable ignored) { } a.release(); } }
    }
}
