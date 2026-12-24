package com.claudecall.farida;

/**
 * Where a meeting is cut into pieces (build 85): Whisper at home reads half a minute at a time, and a cut inside a word loses that word on both sides. So
 * a piece waits till it is 29.5 s long and is cut in the middle of the quietest 200 ms of its last 4.5 s: where somebody breathed, when anybody did. The
 * place is rounded to a whole block of the sound (Ima), ±16 ms, still inside those 200. (No Android here: farida/tests/meet_java_test.js runs it.)
 */
final class Cut {
    static final int MAX = 472_000, MIN = 400_000;   // 29.5 s and 25 s, in samples
    private static final int LOOK = 10;              // 200 ms of 20

    /** e[i] = how loud the 20 ms from the sample phase + i × 320 are, n of them → the sample to cut before: a whole number of blocks in [MIN, MAX] */
    static int at(float[] e, int n, int phase) {
        int best = (MIN + MAX) / 2; double least = Double.MAX_VALUE;
        for (int i = 0; i + LOOK <= n; i++) {
            int mid = phase + (i + LOOK / 2) * Voice.FRAME;
            if (mid < MIN + Ima.SPB || mid > MAX - Ima.SPB) continue;
            double s = 0; for (int k = i; k < i + LOOK; k++) s += e[k];
            if (s <= least) { least = s; best = mid; }
        }
        return (best + Ima.SPB / 2) / Ima.SPB * Ima.SPB;
    }
}
