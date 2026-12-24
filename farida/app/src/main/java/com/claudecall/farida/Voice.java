package com.claudecall.farida;

/**
 * Is somebody speaking? (build 85, a meeting's recorder): 20 ms at a time, how loud the voice's part of the sound is (what is under ~130 Hz, the rumble of
 * a table or an air conditioner, left out) against the quietest the room was in the last 12 s. Louder than that by 7 dB for 200 ms = speech, and
 * a breath under half a second inside it still counts. For her pen on the screen, for the meeting that ends by itself (15 min with nobody speaking), and
 * for the one where nobody said a word; never what is said. When in doubt it is speech: a voice taken for noise would end his meeting in its middle, a noise
 * taken for a voice only keeps a forgotten one on. (No Android here: farida/tests/meet_java_test.js runs it.)
 */
final class Voice {
    static final int FRAME = 320;                        // 20 ms at 16 kHz
    private static final float OVER = 7, LEAST = 16;     // dB over the room's quiet; under 16 (a mean of ~6 in 32768) nobody is there. (As loud as Android asks of this mic, somebody 3 m away is only ~25)
    private static final int ON = 10, HANG = 24;         // 200 ms make speech, 480 ms of quiet end it
    private static final int BIN = 75, BINS = 8;         // the quietest of the last 8 × 1.5 s
    private final float[] bins = new float[BINS];
    private float x1, y1, soft, low = Float.MAX_VALUE; private boolean begun;
    private int bin, inBin, bn, hot, cold, peak;

    boolean sp;   // somebody speaks now
    long ms;      // of speech so far

    /** one frame from pcm[from] → its energy (Cut looks for the quietest place with it) */
    float hear(short[] pcm, int from) {
        if (!begun) x1 = pcm[from];
        double e = 0;
        for (int i = from; i < from + FRAME; i++) { float x = pcm[i]; y1 = x - x1 + .95f * y1; x1 = x; e += y1 * y1; }
        float en = (float) (e / FRAME), db = db(en);
        soft = begun ? soft * .7f + en * .3f : en; begun = true;   // (the room's quiet is a mean of ~60 ms, never one lucky frame)
        low = Math.min(low, soft);
        if (++inBin >= BIN) { bins[bin] = low; bin = (bin + 1) % BINS; bn = Math.min(BINS, bn + 1); inBin = 0; low = soft; }
        float quiet = low; for (int i = 0; i < bn; i++) quiet = Math.min(quiet, bins[i]);
        float floor = db(quiet);
        if (db > Math.max(floor + OVER, LEAST)) {
            if (sp) { ms += 20L * (cold + 1); cold = 0; }   // the breath before it was a part of the talk
            else if (++hot >= ON) { sp = true; ms += 20L * hot; cold = 0; }
        } else if (sp) { if (++cold >= HANG) { sp = false; hot = 0; cold = 0; } }
        else if (hot > 0) hot--;
        peak = Math.max(peak, Math.max(0, Math.min(100, Math.round((db - Math.max(floor + 4, LEAST - 4)) * 2.5f))));
        return en;
    }

    /** the loudest since the last time somebody asked, 0..100 (her pen's stroke) */
    int level() { int p = peak; peak = 0; return p; }

    private static float db(float en) { return (float) (10 * Math.log10(en + 1)); }
}
