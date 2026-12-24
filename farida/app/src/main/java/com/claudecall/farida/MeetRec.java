package com.claudecall.farida;

import java.io.File;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.util.Arrays;

/**
 * What the recorder does with a meeting's sound (build 85), from the mic's numbers to the pieces on the tablet: it hears where somebody speaks (Voice), cuts
 * where nobody does (Cut), writes 4 bits a sample (Ima) and says when the meeting should end by itself. A piece goes to its file 5 s at a time, so a
 * kill loses 5 s at most, and gets its name only when it is whole. Every sample is in one piece and only one. Its times are from the
 * meeting's start by the tablet's clock: a time with no mic (she was killed, the mic was taken) is a hole between two pieces, never a shift of all
 * that follows. (No Android here: MeetService has the mic, farida/tests/meet_java_test.js a file.)
 */
final class MeetRec {
    static final long CAP = 4 * 3_600_000L, QUIET = 15 * 60_000L;   // 4 h, or 15 min with nobody speaking: it was forgotten on
    private static final int FLUSH = 160;                           // blocks written at a time: ~5 s
    final File dir;
    final Voice ear = new Voice();
    int n;                                                          // pieces closed
    private final short[] pcm = new short[Cut.MAX + Ima.SPB]; private int len;   // the open piece, not cut yet
    private final float[] en = new float[Cut.MAX / Voice.FRAME + 2]; private int frames, phase;
    private final Ima ima = new Ima(); private RandomAccessFile out; private File part; private int done;   // its blocks already in the file
    private long from, heard, before, sp0;                          // the open piece's first sample since the start; ms of sound, and of speech before this process; ear.ms at its start
    private long voice, talk;                                       // the last voice, the last real talk (ms since the start)
    private final long[] was = new long[30]; private int ticks;     // ear.ms at each of the last 30 s

    /** a new meeting (now = 0), or the same one again after a kill: its folder says what it has, now = ms since its start */
    MeetRec(File dir, long now) throws IOException {
        this.dir = dir; dir.mkdirs(); MeetBook.mend(dir);
        long end = 0;
        for (long[] p : MeetBook.list(dir)) { n = (int) p[0] + 1; heard += p[2]; before += p[3]; end = p[1] + p[2]; if (p[3] >= MeetBook.TALK) talk = end; }
        from = Math.max(now, end) * 16;
    }

    long ms() { return (from + len) / 16; }           // since the start
    long sound() { return heard + len / 16; }         // really recorded
    long speech() { return before + ear.ms; }

    void feed(short[] b, int k) throws IOException {
        for (int i = 0; i < k; ) {
            if (out == null) open();
            int m = Math.min(k - i, Cut.MAX - len);
            System.arraycopy(b, i, pcm, len, m); len += m; i += m;
            for (; phase + (frames + 1) * Voice.FRAME <= len; frames++) { en[frames] = ear.hear(pcm, phase + frames * Voice.FRAME); if (ear.sp) voice = (from + phase + frames * Voice.FRAME) / 16; if (++ticks % 50 == 0) second(); }
            if (len < Cut.MAX) continue;
            int c = Cut.at(en, frames, phase);
            shut(c / Ima.SPB, c);
            // what is after the cut begins the next piece, with the loudness already measured
            int f = 0; while (phase + f * Voice.FRAME < c) f++;
            System.arraycopy(en, f, en, 0, frames - f); phase += f * Voice.FRAME - c; frames -= f;
            System.arraycopy(pcm, c, pcm, 0, len - c); len -= c; from += c;
        }
        int safe = Math.min(len, Cut.MIN) / Ima.SPB;   // (no cut comes before 25 s: that much is this piece's for sure)
        if (safe - done >= FLUSH) write(safe);
    }

    /** a second of talk inside half a minute is people talking; a cough or a door is not */
    private void second() {
        int i = ticks / 50 % was.length;
        if (ear.ms - was[i] >= MeetBook.TALK) talk = voice;
        was[i] = ear.ms;
    }

    /** why it should end by itself now, "" = go on */
    String over() { return ms() >= CAP ? "cap" : ms() - talk >= QUIET ? "quiet" : ""; }

    /**
     * The mic's sound against the tablet's clock. What waited in the mic's buffer comes faster than it was said and nothing is missing; what never came (the tablet
     * froze her in the dark, or was too busy) leaves the sound behind the clock for good: that is a hole, or every time after it would be wrong.
     */
    static final class Pace {
        private long from = -1, given, least; private int reads;
        /** k samples came at `now` (ms). → how many ms of sound are lost, told once (0 = none) */
        long lost(long now, int k) {
            if (from < 0) from = now - k / 16;
            given += k; long late = now - from - given / 16; least = reads++ == 0 ? late : Math.min(least, late);
            if (reads < 30) return 0;      // three seconds of them all behind
            reads = 0; if (least < 1_000) return 0;
            from += least; return least;
        }
    }

    /** the open piece is closed with what it has: the end (or before a hole: gap) */
    void close() throws IOException {
        if (len > 0) {
            int real = len, blocks = Math.max(MeetBook.LEAST, (len + Ima.SPB - 1) / Ima.SPB);
            Arrays.fill(pcm, len, blocks * Ima.SPB, (short) 0);
            shut(blocks, real); from += real; len = 0; frames = 0; phase = 0;
        } else if (out != null) { out.close(); out = null; part.delete(); }
    }
    /** the mic was away till now (ms since the start) */
    void gap(long now) throws IOException { close(); from = Math.max(from, now * 16); }

    private void open() throws IOException {
        part = new File(dir, String.format(java.util.Locale.US, "%04d_%d.part", n, from / 16)); done = 0;
        out = new RandomAccessFile(part, "rw"); out.setLength(0); out.write(Ima.head(0));
    }
    private void write(int to) throws IOException {
        if (to <= done) return;
        byte[] b = new byte[(to - done) * Ima.BLOCK];
        for (int i = done; i < to; i++) ima.block(pcm, i * Ima.SPB, b, (i - done) * Ima.BLOCK);
        out.write(b); done = to;
    }
    /** (its line in the list first, its name after: a kill between the two leaves a .part that mend() only has to name) */
    private void shut(int blocks, int real) throws IOException {
        if (out == null) open();
        write(blocks);
        out.seek(0); out.write(Ima.head(blocks)); out.close(); out = null;
        MeetBook.add(dir, n, from / 16, Ima.ms(blocks), ear.ms - sp0); sp0 = ear.ms;
        if (!part.renameTo(new File(dir, MeetBook.name(n)))) throw new IOException("rename");
        n++; heard += real / 16;
    }
}
