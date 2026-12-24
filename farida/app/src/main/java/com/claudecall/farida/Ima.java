package com.claudecall.farida;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;

/**
 * A meeting's sound, small enough to keep and to send (build 85): IMA ADPCM, 4 bits a sample inside an ordinary WAV (format 0x11), ~8 KB a
 * second at 16 kHz mono: an hour is 29 MB instead of 115, and whatever reads a WAV at home (ffmpeg, soundfile) reads it. Always whole blocks, so
 * its header, its blocks and its samples say the same length and no reader cuts or adds a thing. (No Android here: farida/tests/meet_java_test.js runs it.)
 */
final class Ima {
    static final int RATE = 16_000, BLOCK = 256, SPB = (BLOCK - 4) * 2 + 1, HEAD = 60;   // 505 samples a block (31.6 ms), 60 bytes before the first
    private static final int[] STEP = { 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143,
            157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272,
            2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385,
            24623, 27086, 29794, 32767 };
    private static final int[] MOVE = { -1, -1, -1, -1, 2, 4, 6, 8 };
    private int pred, at;   // (the step goes on from one block to the next: each block carries it in its head, so a piece still stands alone)

    /** SPB samples from pcm[from] → one block at out[to] */
    void block(short[] pcm, int from, byte[] out, int to) {
        pred = pcm[from];
        out[to] = (byte) pred; out[to + 1] = (byte) (pred >> 8); out[to + 2] = (byte) at; out[to + 3] = 0;
        for (int i = 1; i < SPB; i += 2) out[to + 4 + (i >> 1)] = (byte) (nib(pcm[from + i]) | nib(pcm[from + i + 1]) << 4);
    }

    private int nib(int s) {
        int step = STEP[at], d = s - pred, n = 0, v = step >> 3;
        if (d < 0) { n = 8; d = -d; }
        if (d >= step) { n |= 4; d -= step; v += step; }
        step >>= 1;
        if (d >= step) { n |= 2; d -= step; v += step; }
        step >>= 1;
        if (d >= step) { n |= 1; v += step; }
        pred = Math.max(-32768, Math.min(32767, (n & 8) != 0 ? pred - v : pred + v));   // (what the reader will hear, not what was said: errors don't add up)
        at = Math.max(0, Math.min(88, at + MOVE[n & 7]));
        return n;
    }

    /** the WAV's head for that many blocks */
    static byte[] head(int blocks) {
        return ByteBuffer.allocate(HEAD).order(ByteOrder.LITTLE_ENDIAN)
                .put(word("RIFF")).putInt(HEAD - 8 + blocks * BLOCK).put(word("WAVE"))
                .put(word("fmt ")).putInt(20).putShort((short) 0x11).putShort((short) 1).putInt(RATE).putInt(RATE * BLOCK / SPB)
                .putShort((short) BLOCK).putShort((short) 4).putShort((short) 2).putShort((short) SPB)
                .put(word("fact")).putInt(4).putInt(blocks * SPB).put(word("data")).putInt(blocks * BLOCK).array();
    }
    private static byte[] word(String s) { return s.getBytes(StandardCharsets.US_ASCII); }

    static long ms(long blocks) { return blocks * SPB * 1000 / RATE; }
}
