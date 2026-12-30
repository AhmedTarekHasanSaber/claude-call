package com.claudecall.farida;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.BitSet;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.TreeMap;

/**
 * The meeting's recorder without its tablet (farida/tests/meet_java_test.js compiles it with the app's own classes and runs it): the sound's writer against a reader made
 * here from the standard, the cuts, who speaks, a kill in the middle, and the way home against a NAS that fills up, falls and forgets.
 * args: a folder to work in, a folder of talks (WAV, 16 kHz, 16 bit; "" = a made-up voice). Prints what failed, then «N checks, F failed».
 */
public class MeetTest {
    static int n, bad;
    static void ok(boolean c, String what) { n++; if (!c) { bad++; System.out.println("FAIL " + what); } }
    static File tmp;
    static void gone(File f) { File[] fs = f.listFiles(); if (fs != null) for (File x : fs) gone(x); f.delete(); }
    static File dir(String s) { File d = new File(tmp, s); gone(d); d.mkdirs(); return d; }

    // ---- a reader of IMA ADPCM, from the standard and not from Ima.java
    static final int[] STEPS = new int[89], NEXT = { -1, -1, -1, -1, 2, 4, 6, 8 };
    static { String t = "7 8 9 10 11 12 13 14 16 17 19 21 23 25 28 31 34 37 41 45 50 55 60 66 73 80 88 97 107 118 130 143 157 173 190 209 230 253 279 307 337 371 408 449 494 544 598 658 724 796 876 963 1060 1166 1282 1411 1552 1707 1878 2066 2272 2499 2749 3024 3327 3660 4026 4428 4871 5358 5894 6484 7132 7845 8630 9493 10442 11487 12635 13899 15289 16818 18500 20350 22385 24623 27086 29794 32767";
        String[] p = t.split(" "); for (int i = 0; i < 89; i++) STEPS[i] = Integer.parseInt(p[i]); }
    static short[] wav(File f) throws IOException {
        byte[] b = Files.readAllBytes(f.toPath()); ByteBuffer w = ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN);
        ok(new String(b, 0, 4).equals("RIFF") && w.getInt(4) == b.length - 8 && new String(b, 8, 4).equals("WAVE"), "RIFF size says the file's: " + f.getName());
        int at = 12, block = 0, spb = 0, fact = 0, from = 0, len = 0;
        while (at + 8 <= b.length) {
            String id = new String(b, at, 4); int k = w.getInt(at + 4);
            if (id.equals("fmt ")) { ok(w.getShort(at + 8) == 0x11 && w.getShort(at + 10) == 1 && w.getInt(at + 12) == 16000 && w.getShort(at + 22) == 4, "fmt: IMA ADPCM, mono, 16 kHz, 4 bits"); block = w.getShort(at + 20); spb = w.getShort(at + 26); }
            else if (id.equals("fact")) fact = w.getInt(at + 8);
            else if (id.equals("data")) { from = at + 8; len = k; }
            at += 8 + k;
        }
        ok(len % block == 0 && len / block * spb == fact && spb == (block - 4) * 2 + 1 && from + len == b.length, "whole blocks, and fact says the samples: " + f.getName());
        short[] o = new short[fact]; int k = 0;
        for (int p = from; p < from + len; p += block) {
            int v = w.getShort(p), ix = b[p + 2]; o[k++] = (short) v;
            for (int i = 0; i < (block - 4) * 2; i++) {
                int c = b[p + 4 + i / 2] >> (i % 2 * 4) & 15, s = STEPS[ix], d = s >> 3;
                if ((c & 4) != 0) d += s; if ((c & 2) != 0) d += s >> 1; if ((c & 1) != 0) d += s >> 2;
                v = Math.max(-32768, Math.min(32767, (c & 8) != 0 ? v - d : v + d)); ix = Math.max(0, Math.min(88, ix + NEXT[c & 7]));
                o[k++] = (short) v;
            }
        }
        return o;
    }
    static short[] pcm(File f) throws IOException {   // an ordinary 16 bit WAV
        byte[] b = Files.readAllBytes(f.toPath()); ByteBuffer w = ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN); int at = 12;
        while (!new String(b, at, 4).equals("data")) at += 8 + w.getInt(at + 4);
        short[] o = new short[Math.min(w.getInt(at + 4), b.length - at - 8) / 2]; for (int i = 0; i < o.length; i++) o[i] = w.getShort(at + 8 + i * 2);
        return o;
    }
    static double snr(short[] a, int from, short[] b, int k) { double s = 0, e = 0; for (int i = 0; i < k; i++) { double x = a[from + i], d = x - b[i]; s += x * x; e += d * d; } return 10 * Math.log10((s + 1) / (e + 1)); }
    static double rms(short[] a, int from, int to) { double s = 0; for (int i = Math.max(0, from); i < Math.min(a.length, to); i++) s += (double) a[i] * a[i]; return Math.sqrt(s / Math.max(1, to - from)); }

    // ---- sounds
    static final Random R = new Random(83);
    static short[] join(List<short[]> l) { int k = 0; for (short[] s : l) k += s.length; short[] o = new short[k]; k = 0; for (short[] s : l) { System.arraycopy(s, 0, o, k, s.length); k += s.length; } return o; }
    static short[] hiss(double s, double rms) { short[] o = new short[(int) (s * 16000)]; double low = 0; for (int i = 0; i < o.length; i++) { low = .6 * low + R.nextGaussian(); o[i] = (short) Math.round(low * rms * .8); } return o; }
    static short[] plus(short[] a, short[] b) { short[] o = a.clone(); for (int i = 0; i < o.length; i++) o[i] = (short) Math.max(-32768, Math.min(32767, a[i] + b[i % b.length])); return o; }
    /** a made-up voice: syllables of 90..260 ms on a gliding pitch, a breath of 350..900 ms every few seconds */
    static short[] voice(double sec, double rms) {
        short[] o = new short[(int) (sec * 16000)]; int i = 0; double ph = 0, f0 = 120 + R.nextInt(100);
        while (i < o.length) {
            double end = i + (1.5 + R.nextDouble() * 4) * 16000;
            while (i < end && i < o.length) {
                int k = 1440 + R.nextInt(2720), hole = 300 + R.nextInt(700); double f = f0 * (.85 + R.nextDouble() * .35), form = 400 + R.nextInt(1800);
                for (int j = 0; j < k && i < o.length; j++, i++) {
                    ph += f / 16000; double x = 0; for (int h = 1; h < 20; h++) x += Math.sin(2 * Math.PI * h * ph) / (1 + Math.abs(h * f - form) / 250);
                    o[i] = (short) Math.max(-32768, Math.min(32767, x * rms * 1.1 * Math.sin(Math.PI * j / k)));
                }
                i += hole;
            }
            i += 5600 + R.nextInt(8800); f0 = 110 + R.nextInt(130);
        }
        return o;
    }
    static List<File> talks = new ArrayList<>(); static short[] made;
    static short[] talk(double sec) throws IOException {
        if (talks.isEmpty()) {   // (made once: every talk is another place in it)
            if (made == null) made = plus(voice(300, 1500), hiss(20, 14));
            short[] o = new short[(int) (sec * 16000)]; int at = R.nextInt(made.length); for (int i = 0; i < o.length; i++) o[i] = made[(at + i) % made.length]; return o;
        }
        List<short[]> l = new ArrayList<>(); int k = 0;
        while (k < sec * 16000) { short[] s = pcm(talks.get(R.nextInt(talks.size()))); l.add(s); k += s.length; }
        return Arrays.copyOf(join(l), (int) (sec * 16000));
    }
    static void feed(MeetRec r, short[] s, int from, int to) throws IOException {
        for (int i = from; i < to; ) { int k = Math.min(to - i, 1 + R.nextInt(3200)); r.feed(Arrays.copyOfRange(s, i, i + k), k); i += k; }
    }
    static void feed(MeetRec r, short[] s) throws IOException { feed(r, s, 0, s.length); }

    // ---- the writer
    static void sound() throws IOException {
        short[] s = talk(60); int blocks = s.length / Ima.SPB; byte[] b = new byte[blocks * Ima.BLOCK]; Ima ima = new Ima();
        for (int i = 0; i < blocks; i++) ima.block(s, i * Ima.SPB, b, i * Ima.BLOCK);
        File f = new File(tmp, "one.wav");
        try (RandomAccessFile o = new RandomAccessFile(f, "rw")) { o.setLength(0); o.write(Ima.head(blocks)); o.write(b); }
        short[] back = wav(f); double q = snr(s, 0, back, back.length);
        System.out.println("  the sound comes back at " + Math.round(q * 10) / 10.0 + " dB, " + (b.length / (blocks * Ima.SPB / 16000.0)) + " bytes a second");
        ok(back.length == blocks * Ima.SPB && q > (talks.isEmpty() ? 17 : 20), "a minute of talk written and read back: the error is under a tenth of it (" + q + " dB)");
        ok(b.length / (blocks * Ima.SPB / 16000.0) < 8200, "about 8 KB a second");
        // the worst it can be given: full-scale noise and a square wave must not break it (only sound bad)
        short[] w = new short[Ima.SPB * 40]; for (int i = 0; i < w.length; i++) w[i] = (short) (i < w.length / 2 ? R.nextInt(65536) - 32768 : i / 40 % 2 == 0 ? 32767 : -32768);
        byte[] wb = new byte[40 * Ima.BLOCK]; for (int i = 0; i < 40; i++) ima.block(w, i * Ima.SPB, wb, i * Ima.BLOCK);
        try (RandomAccessFile o = new RandomAccessFile(f, "rw")) { o.setLength(0); o.write(Ima.head(40)); o.write(wb); }
        ok(snr(w, 0, wav(f), w.length) > 3, "the loudest noise there is doesn't break it");
        short[] z = new short[Ima.SPB]; byte[] zb = new byte[Ima.BLOCK]; new Ima().block(z, 0, zb, 0); boolean zero = true; for (byte x : zb) zero &= x == 0 || x == (byte) 0x88;
        ok(zero, "quiet is written as quiet");
    }

    // ---- pieces: every sample once, cut where nobody speaks
    static void pieces() throws IOException {
        short[] s = talk(900); File d = dir("a1b2c3d4e5f6"); MeetRec r = new MeetRec(d, 0); feed(r, s);
        ok(r.ms() == s.length / 16, "its clock is the sound's");
        r.close(); List<long[]> l = MeetBook.list(d); long at = 0; int whole = 0; double worst = 99, near = 0; long left = s.length;
        ok(l.size() == r.n && l.size() >= 900 / 29.6 && l.size() <= 900 / 24.9 + 1, "15 min make " + l.size() + " pieces");
        for (long[] p : l) {
            short[] w = wav(new File(d, MeetBook.name((int) p[0]))); int k = (int) Math.min(w.length, left);
            ok(p[1] == at / 16, "piece " + p[0] + " starts where the one before it ended"); ok(p[2] == w.length * 1000L / 16000, "piece " + p[0] + ": its length is what the list says");
            ok(p[0] == l.size() - 1 || (w.length >= Cut.MIN && w.length <= Cut.MAX), "piece " + p[0] + " is 25 to 29.5 s"); ok(w.length >= 80000, "never under 5 s");
            worst = Math.min(worst, snr(s, (int) at, w, k));   // one sample lost or doubled anywhere and what follows has nothing to do with it
            for (int i = k; i < w.length; i++) if (Math.abs(w[i]) > 400) { ok(false, "after the end there is only quiet"); break; }
            at += k; left -= k; whole += k;
            if (left > 0) {   // the cut: no louder than the quietest 200 ms that window had (its edges are a block's rounding away)
                int c = (int) at, b0 = c - w.length + Cut.MIN, b1 = c - w.length + Cut.MAX; double least = 1e9, mean = rms(s, b0, b1);
                for (int i = b0; i + 3200 <= b1; i += 320) least = Math.min(least, rms(s, i, i + 3200));
                double here = rms(s, c - 1000, c + 1000);
                ok(here <= Math.max(40, Math.max(least * 2.2, mean * .1)), "piece " + p[0] + ": cut at " + Math.round(here) + ", the window's quietest is " + Math.round(least) + ", its mean " + Math.round(mean));
                near += here / Math.max(1, mean) / (l.size() - 1);
            }
        }
        System.out.println("  " + l.size() + " pieces, the worst reads back at " + Math.round(worst * 10) / 10.0 + " dB; at the cuts the sound is " + Math.round(near * 1000) / 10.0 + "% of what is around");
        ok(whole == s.length && worst > 15, "no sample lost or doubled (" + whole + " of " + s.length + ", worst piece " + worst + " dB)");
        ok(d.listFiles((x, y) -> y.endsWith(".part") || y.endsWith(".new")).length == 0, "nothing half done is left");
        ok(r.speech() > 900_000 * .45, "most of 15 min of talk is heard as talk (" + r.speech() / 1000 + " s)");
        // one long shout with no breath at all is still cut, and one 300 ms breath in it is found
        for (double hole : new double[] { 25.6, 27.2, 28.9 }) {
            short[] x = new short[40 * 16000]; for (int i = 0; i < x.length; i++) x[i] = (short) (6000 * Math.sin(i * .11) * (1 + .3 * Math.sin(i * .0007)));
            for (int i = (int) (hole * 16000); i < hole * 16000 + 4800; i++) x[i] = (short) (R.nextInt(41) - 20);
            File e = dir("a1b2c3d4e5f7"); MeetRec q = new MeetRec(e, 0); feed(q, x); q.close(); double c = MeetBook.list(e).get(1)[1] / 1000.0;
            ok(c > hole + .03 && c < hole + .27, "the only breath, at " + hole + " s, is where it is cut (" + c + ")");
        }
        MeetBook.delete(d);
    }

    // ---- is somebody speaking
    static long heard(short[] s) { Voice v = new Voice(); for (int i = 0; i + 320 <= s.length; i += 320) v.hear(s, i); return v.ms; }
    static void voices() throws IOException {
        for (double q : new double[] { 0, 3, 12, 60, 400 }) { long h = heard(hiss(120, q)); ok(h < 1000, "two minutes of an even hiss (" + q + ") are nobody's talk: " + h + " ms"); }
        short[] hum = new short[60 * 16000]; for (int i = 0; i < hum.length; i++) hum[i] = (short) (900 * Math.sin(2 * Math.PI * 50 * i / 16000) + R.nextGaussian() * 10);
        ok(heard(hum) < 1000, "nor is the hum of the wires");
        short[] fan = join(Arrays.asList(hiss(40, 10), hiss(200, 180))); ok(heard(fan) < 20_000, "an air conditioner that starts is talk for seconds at most, then the room itself: " + heard(fan));
        short[] taps = hiss(120, 12); for (int t = 0; t < 40; t++) for (int i = 0; i < 1300; i++) taps[t * 48000 + i] += (short) (R.nextGaussian() * 5000 * Math.exp(-i / 350.0));
        ok(heard(taps) < 4000, "keys and a cup on the table aren't talk: " + heard(taps));
        for (double level : new double[] { 2500, 500, 120 }) {   // near, across a table, across the room
            short[] v = plus(voice(120, level), hiss(20, 12)); long h = heard(v); ok(h > 60_000, "a voice of " + level + " over a quiet room: " + h / 1000 + " of 120 s");
        }
        // (a tablet's mic as Android asks for it gives ~80 for somebody a metre away and ~25 at three: taken for nobody, his meeting would end after a quarter of an hour of it, or be thrown away)
        for (double[] far : new double[][] { { 40, 3 }, { 25, 3 }, { 16, 3 }, { 40, 8 }, { 25, 8 } }) { long h = heard(plus(voice(120, far[0]), hiss(20, far[1]))); ok(h > 40_000, "somebody at the end of the table (" + far[0] + ") in a room of " + far[1] + ": " + h / 1000 + " of 120 s"); }
        short[] gap = join(Arrays.asList(hiss(30, 12), plus(voice(30, 1500), hiss(20, 12)), hiss(30, 12))); Voice v = new Voice(); long in = 0, outside = 0; int most = 0, calm = 0;
        for (int i = 0; i + 320 <= gap.length; i += 320) { v.hear(gap, i); int k = v.level(); double t = i / 16000.0; if (v.sp) { if (t > 29 && t < 61.5) in += 20; else outside += 20; } if (t > 31 && t < 59) most = Math.max(most, k); if (t > 5 && t < 29) calm = Math.max(calm, k); }
        ok(in > 15_000 && outside == 0, "it says «speaking» while somebody does and not before or after (" + in + ", " + outside + ")");
        ok(most > 50 && most <= 100 && calm < 25, "her pen moves with the voice and rests without it (" + most + ", " + calm + ")");
        if (!talks.isEmpty()) { short[] t = talk(300); long h = heard(t); System.out.println("  of 300 s of real talks " + h / 1000 + " s are heard as speech"); ok(h > 120_000, "real talk is heard as talk (" + h + ")");
            double e = 0; for (short x : t) e += (double) x * x; double rms = Math.sqrt(e / t.length); short[] far = new short[t.length]; for (int i = 0; i < t.length; i++) far[i] = (short) Math.round(t[i] * 25 / rms); h = heard(plus(far, hiss(20, 3)));
            System.out.println("  the same from 3 m away: " + h / 1000 + " s"); ok(h > 120_000, "real talk from far is still talk (" + h + ")"); }
    }

    static void ranges() {
        ok(Ranges.say(Ranges.of("0-12,14")).equals("0-12,14") && Ranges.of("0-12,14").cardinality() == 14, "0-12,14");
        ok(Ranges.of("").isEmpty() && Ranges.of(null).isEmpty() && Ranges.of("-").isEmpty() && Ranges.of("x,3,5-4,7-8-9, 11 ,2-").equals(Ranges.of("3,11")), "what can't be read counts for nothing");
        ok(Ranges.of("0-99999999999").isEmpty() && Ranges.of("4999,5000,5001").cardinality() == 1, "a number no meeting has isn't believed");
        for (int t = 0; t < 200; t++) { BitSet b = new BitSet(); for (int i = 0; i < 60; i++) if (R.nextInt(3) > 0) b.set(R.nextInt(600)); ok(Ranges.of(Ranges.say(b)).equals(b), "said and read back: " + b); }
        MeetPost.Answer a = new MeetPost.Answer(200, "{\"ok\": 1, \"saved\": \"0-3,5\", \"state\":\"on\", \"later\": 42.5}");
        ok("0-3,5".equals(a.word("saved")) && "on".equals(a.word("state")) && a.num("later") == 42 && a.word("nope") == null && a.num("nope") == 0, "an answer of the NAS is read, spaces or not");
    }

    // ---- when it ends by itself, and when it was no meeting
    static void ends() throws IOException {
        File d = dir("b1b2c3d4e5f6"); MeetRec r = new MeetRec(d, 0); feed(r, talk(40)); ok(r.over().isEmpty(), "while people talk it goes on");
        short[] q = hiss(5, 10); int m = 0; while (r.over().isEmpty() && m < 300) { feed(r, q); m++; }
        ok("quiet".equals(r.over()) && r.ms() >= 938_000 && r.ms() <= 947_000, "15 min after the last word it ends (at " + r.ms() + ", the talk stopped at 40000)"); r.close();
        ok("end".equals(MeetBook.end(d, "quiet", r.ms(), 1_000_000)) && MeetBook.word(MeetBook.read(new File(d, "meta")), "why").equals("quiet"), "…and it is kept, with its reason");
        d = dir("b1b2c3d4e5f7"); r = new MeetRec(d, 0); feed(r, talk(30));
        for (int i = 0; i < 40 && r.over().isEmpty(); i++) { feed(r, hiss(45, 10)); short[] c = hiss(1, 10); for (int k = 0; k < 6000; k++) c[k] += (short) (R.nextGaussian() * 3000); feed(r, c); }
        ok("quiet".equals(r.over()), "a door or a cough every minute doesn't keep a forgotten one on");
        d = dir("b1b2c3d4e5f8"); r = new MeetRec(d, 0); feed(r, talk(40)); r.gap(MeetRec.CAP - 60_000); feed(r, talk(30)); ok(r.over().isEmpty(), "just under 4 h it goes on"); feed(r, talk(31)); ok("cap".equals(r.over()), "4 h end it");
        // no meeting at all
        d = dir("b1b2c3d4e5f9"); r = new MeetRec(d, 0); feed(r, talk(15)); r.close(); ok("drop".equals(MeetBook.end(d, "hold", r.ms(), 5)) && d.listFiles((x, y) -> y.endsWith(".wav")).length == 0, "15 s: dropped, its sound gone");
        ok("short".equals(MeetBook.word(MeetBook.read(new File(d, "meta")), "why")) && MeetBook.num(MeetBook.read(new File(d, "meta")), "n") == 0, "…and it says «short»");
        d = dir("b1b2c3d4e5fa"); r = new MeetRec(d, 0); feed(r, hiss(90, 10)); r.close(); ok("drop".equals(MeetBook.end(d, "hold", r.ms(), 5)), "a minute and a half where nobody said a word: dropped");
        d = dir("b1b2c3d4e5fb"); r = new MeetRec(d, 0); r.close(); ok("drop".equals(MeetBook.end(d, "mic", 0, 5)) && "mic".equals(MeetBook.word(MeetBook.read(new File(d, "meta")), "why")), "a mic that never opened: dropped, and the reason stays the mic");
        d = dir("b1b2c3d4e5fc"); r = new MeetRec(d, 0); feed(r, talk(24)); r.close(); ok("end".equals(MeetBook.end(d, "hold", r.ms(), 5)) && MeetBook.list(d).size() == 1, "24 s of talk are a meeting");
        long[] p = MeetBook.list(d).get(0); ok(p[2] >= 24_000 && p[2] < 24_032 && p[3] > 5_000, "…one piece of 24 s, most of it speech");
    }

    // ---- a kill in the middle
    static void kills() throws IOException {
        short[] s = talk(200); File d = dir("c1b2c3d4e5f6"); int cut = 100 * 16000 + 777;
        MeetRec r = new MeetRec(d, 0); feed(r, s, 0, cut);   // …and nothing closes it: its process ended here
        File[] part = d.listFiles((x, y) -> y.endsWith(".part")); ok(part.length == 1, "the open piece has its own file");
        try (RandomAccessFile o = new RandomAccessFile(part[0], "rw")) { o.setLength(part[0].length() - 100); }   // its last block half written
        MeetRec b = new MeetRec(d, 130_000); int n0 = b.n; List<long[]> l = MeetBook.list(d); long[] last = l.get(l.size() - 1);
        ok(last[1] + last[2] > 100_048 - 5_200 && last[1] + last[2] <= 100_080, "a kill loses 5 s at most (" + (100_048 - last[1] - last[2]) + " ms)");
        short[] w = wav(new File(d, MeetBook.name(n0 - 1))); int from = (int) (last[1] * 16); double best = -99; for (int o = 0; o < 16; o++) best = Math.max(best, snr(s, from + o, w, Math.min(w.length, cut - from - 600)));
        ok(best > 15, "what is left of the open piece is a whole piece (" + best + " dB)");
        ok(b.ms() == 130_000 && b.over().isEmpty(), "the same meeting goes on 30 s later");
        feed(b, s, cut, s.length); b.close(); l = MeetBook.list(d);
        ok(l.get(n0)[1] == 130_000 && l.size() > n0 + 2, "…and the hole is in its times, not a shift of what follows (" + l.get(n0)[1] + ")");
        for (int i = 0; i < l.size(); i++) ok(l.get(i)[0] == i && new File(d, MeetBook.name(i)).exists(), "piece " + i + " is there");
        // killed between the line and the name; killed with nothing but a head; a line cut in its middle
        d = dir("c1b2c3d4e5f7"); r = new MeetRec(d, 0); feed(r, talk(70)); r.close(); int n1 = r.n; new File(d, MeetBook.name(n1 - 1)).renameTo(new File(d, String.format("%04d_%d.part", n1 - 1, MeetBook.list(d).get(n1 - 1)[1])));
        Files.write(new File(d, "list").toPath(), (n1 + " 700").getBytes(), java.nio.file.StandardOpenOption.APPEND); Files.write(new File(d, String.format("%04d_99999.part", n1)).toPath(), Ima.head(0));
        MeetBook.mend(d); ok(MeetBook.list(d).size() == n1 && new File(d, MeetBook.name(n1 - 1)).exists() && d.listFiles((x, y) -> y.endsWith(".part")).length == 0, "a kill between two writes leaves no half thing"); wav(new File(d, MeetBook.name(n1 - 1)));
        // a power cut: the list's last lines never reached the storage, the pieces did
        d = dir("c1b2c3d4e5fa"); r = new MeetRec(d, 0); feed(r, talk(95)); r.close(); List<long[]> all = MeetBook.list(d); String text = MeetBook.text(new File(d, "list")); int k2 = text.indexOf('\n', text.indexOf('\n') + 1);
        Files.write(new File(d, "list").toPath(), text.substring(0, k2 + 1).getBytes()); MeetBook.mend(d); l = MeetBook.list(d); ok(all.size() == 4 && l.size() == 4 && Math.abs(l.get(3)[1] - all.get(3)[1]) < 5 && l.get(3)[2] == all.get(3)[2], "pieces with no line in the list are found again (" + l.size() + " of " + all.size() + ")");
        ok(!MeetBook.fresh(d) && MeetBook.fresh(dir("c1b2c3d4e5fb")), "a folder with sound in it isn't a new meeting");
        // the mic was taken for a while: a hole, and all of the sound around it
        d = dir("c1b2c3d4e5f8"); r = new MeetRec(d, 0); short[] a = talk(33); feed(r, a); r.gap(50_000); short[] c = talk(12); feed(r, c); r.close(); l = MeetBook.list(d);
        ok(l.get(l.size() - 1)[1] == 50_000 && r.ms() == 62_000 && Math.abs(r.sound() - 45_000) < 5, "a mic that was away 17 s is a hole of 17 s (" + r.ms() + ", " + r.sound() + ")");
        ok(MeetBook.end(d, "hold", r.ms(), 9).equals("end"), "…and it is still a meeting");
        // a storage that says no: it is told, and what was closed stays
        d = dir("c1b2c3d4e5f9"); r = new MeetRec(d, 0); feed(r, talk(62)); int n2 = r.n; Files.createDirectory(new File(d, MeetBook.name(n2)).toPath()); Files.write(new File(d, MeetBook.name(n2) + "/x").toPath(), new byte[1]); boolean threw = false;
        try { feed(r, talk(60)); } catch (IOException e) { threw = true; } ok(threw && MeetBook.list(d).size() >= n2, "a storage that says no is an error the service hears"); new File(d, MeetBook.name(n2) + "/x").delete();
    }

    /** the mic against the clock: `froze` = when the tablet stopped her, for how long; its buffer keeps 4 s. → how many ms the times are wrong at the end, and how many holes were told */
    static long[] pace(long[][] froze, double slow) {
        MeetRec.Pace p = new MeetRec.Pace(); long clock = 0, said = 0, holes = 0, off = 0, buf = 0, prev = 0; Random r = new Random(5); int f = 0;
        for (int i = 0; i < 36_000; i++) {                              // an hour, a tenth of a second at a time
            if (buf < 100) { clock += 100 - buf; buf = 100; }           // it waits for the next tenth
            if (r.nextInt(50) == 0) { long late = r.nextInt(900); clock += late; buf += late; }   // a busy moment: it waits in the mic's buffer and comes at once after it
            if (f < froze.length && clock >= froze[f][0]) { clock += froze[f][1]; buf += froze[f][1]; f++; }
            buf = Math.min(4_000, buf); buf -= 100;
            long l = p.lost((long) (clock * slow) + 7_000, 1_600); if (l > 0) { holes++; off += l; }
            said += 100;
        }
        return new long[] { Math.abs((long) (clock * slow) - said - off), holes };
    }
    static void clocks() {
        long[] x = pace(new long[0][], 1); ok(x[0] < 1_000 && x[1] == 0, "an hour of ordinary listening, the tablet busy now and then: no hole is told (" + x[0] + " ms, " + x[1] + ")");
        x = pace(new long[][] { { 600_000, 3_500 } }, 1); ok(x[1] == 0, "3.5 s of a tablet that stood still are in the mic's buffer: nothing is lost (" + x[1] + ")");
        x = pace(new long[][] { { 600_000, 40_000 }, { 1_500_000, 9_000 } }, 1); ok(x[1] == 2 && x[0] < 1_100, "frozen for 40 s and for 9 s: two holes, and the times are right after them (" + x[0] + " ms, " + x[1] + ")");
        x = pace(new long[0][], 1.0003); ok(x[1] <= 1 && x[0] < 1_100, "a mic that runs a second an hour slow never shifts the words by more than that (" + x[0] + " ms, " + x[1] + ")");
        x = pace(new long[0][], .9997); ok(x[1] == 0 && x[0] < 1_500, "nor a fast one (" + x[0] + ", " + x[1] + ")");
    }

    static void books() throws IOException {
        File root = dir("root"); File f = new File(root, "x"); MeetBook.put(f, "id", "abc", "ms", 12L, "why", "a\"b\n", "neg", -3);
        Map<String, String> m = MeetBook.read(f); ok("abc".equals(MeetBook.word(m, "id")) && MeetBook.num(m, "ms") == 12 && "ab".equals(MeetBook.word(m, "why")) && MeetBook.num(m, "neg") == -3 && MeetBook.num(m, "no") == 0, "a small file is read as it was written");
        MeetBook.drop(root, "0123456789ab", false); MeetBook.drop(root, "0123456789ab", false); MeetBook.drop(root, "0123456789ac", false); ok(MeetBook.drops(root).size() == 2, "«forget it» once for each");
        MeetBook.drop(root, "0123456789ab", true); MeetBook.drop(root, "0123456789ac", true); ok(MeetBook.drops(root).isEmpty() && !new File(root, "drops").exists(), "…till the NAS heard it");
        long day = 86_400, now = 1_800_000_000L; Object[][] w = { { "0000000000a1", 6, 1 }, { "0000000000a2", 8, 1 }, { "0000000000a3", 8, 0 }, { "0000000000a4", 31, 0 }, { "0000000000a5", 400, 1 } };
        for (Object[] x : w) { File d = new File(root, (String) x[0]); d.mkdirs(); MeetBook.put(new File(d, "meta"), "at", now - (Integer) x[1] * day - 60, "end", now - (Integer) x[1] * day, "st", "end"); MeetBook.put(new File(d, "post"), "done", x[2]); Files.write(new File(d, "0000.wav").toPath(), new byte[10]); }
        ok(MeetBook.clean(root, now, "0000000000a5") == 2, "two are old enough"); Set<String> left = new HashSet<>(); for (File d : MeetBook.all(root)) left.add(d.getName().substring(10));
        ok(left.equals(new HashSet<>(Arrays.asList("a1", "a3", "a5"))), "a week after its meeting the sound goes; one that never reached home waits a month; never the one that is on: " + left);
    }

    // ---- home: a NAS with a small memory that takes its time, fills up, falls and forgets
    static class House implements MeetPost.Way {
        long now; boolean down, lazy, hotel; String where = "home"; int leaked; int room = 6, posts, starts, ends, asks, drops, twice, forbid; long pace = 20_000, last = -1; String order = "";
        final Map<String, TreeMap<Integer, Boolean>> disk = new TreeMap<>(); final Map<String, Integer> ends0 = new TreeMap<>();   // piece → its words are on the disk
        final List<String> ram = new ArrayList<>(); final Set<String> gone = new HashSet<>(), refuse = new HashSet<>(), seen = new HashSet<>(), cant = new HashSet<>();   // (cant: it took it, and could make no words of it)
        void work() { while (!ram.isEmpty() && now - last >= pace) { String[] p = ram.remove(0).split("/"); disk.get(p[0]).put(Integer.parseInt(p[1]), !cant.contains(p[0] + "/" + p[1])); last += pace; } if (ram.isEmpty()) last = now; }
        int lost; void falls(boolean notes) { work(); lost += ram.size(); ram.clear(); if (notes) { for (TreeMap<Integer, Boolean> x : disk.values()) lost += x.size(); disk.clear(); ends0.clear(); } }
        void older() { lost += ram.size(); ram.clear(); ends0.clear(); }   // (started again with a file of a minute ago: the end isn't in it)
        private String list(String id, boolean good) { BitSet b = new BitSet(); for (Map.Entry<Integer, Boolean> x : disk.get(id).entrySet()) if (x.getValue() == good) b.set(x.getKey()); return Ranges.say(b); }
        String saved(String id) { String x = list(id, false); return list(id, true) + (x.isEmpty() ? "" : "\",\"bad\":\"" + x); }
        String state(String id) { Integer e = ends0.get(id); return e == null ? "on" : disk.get(id).size() >= e ? "done" : "writing"; }
        MeetPost.Answer say(int c, String t) { return new MeetPost.Answer(c, t); }
        @Override public String net() { return where; }
        @Override public MeetPost.Answer post(String path, byte[] body, String type, int ms) {
            posts++; work(); if (hotel) { if (path.contains("/piece")) leaked++; return say(posts % 3 == 0 ? 410 : posts % 3 == 1 ? 200 : 404, "<html>\n<p>Welcome! \"saved\": \"0-500\"</p></html>"); }
            if (down) return say(lazy ? -1 : 0, ""); if (forbid > 0) { forbid--; return say(403, "{}"); }
            if (path.equals("farida/meet")) {
                Map<String, String> j = MeetBook.parse(new String(body)); String id = j.get("id"), op = j.get("op"); ok(type.startsWith("application/json") && j.get("v").equals("83") && MeetBook.ID.matcher(id).matches(), "an order is JSON with its id");
                if (gone.contains(id)) return say(410, "{}");
                if (op.equals("drop")) { drops++; disk.remove(id); return say(200, "{\"ok\":1}"); }
                if (op.equals("start")) { starts++; disk.putIfAbsent(id, new TreeMap<>()); }
                if (!disk.containsKey(id)) return say(404, "{\"error\":\"unknown\"}");
                if (op.equals("end")) { ends++; ends0.put(id, Integer.parseInt(j.get("n"))); ok(Long.parseLong(j.get("ms")) > 0 && !j.get("why").isEmpty(), "«it ended» says how long it was and why"); }
                if (op.equals("ask")) asks++;
                return say(200, "{\"ok\":1,\"saved\":\"" + saved(id) + "\",\"state\":\"" + state(id) + "\"}");
            }
            ok(path.startsWith("farida/meet/piece?id=") && type.equals("audio/wav") && body.length < 1_100_000 && new String(body, 0, 4).equals("RIFF"), "a piece is a WAV");
            Map<String, String> q = new TreeMap<>(); for (String kv : path.substring(path.indexOf('?') + 1).split("&")) q.put(kv.split("=")[0], kv.split("=")[1]);
            String id = q.get("id"); int k = Integer.parseInt(q.get("n")); long len = (body.length - 60) / 256 * 505 / 16; ok(Math.abs(Long.parseLong(q.get("ms")) - len) < 2, "its length is said right");
            if (gone.contains(id)) return say(410, "{}");
            if (!disk.containsKey(id)) return say(404, "{}");
            if (refuse.contains(id + "/" + k)) return say(400, "{}");
            if (ram.size() >= room) return say(503, "{\"later\":30,\"saved\":\"" + saved(id) + "\"}");
            if (!seen.add(id + "/" + k)) twice++;
            if (!ram.contains(id + "/" + k) && !disk.get(id).containsKey(k)) { ram.add(id + "/" + k); order += k + " "; }
            return say(200, "{\"got\":" + k + ",\"saved\":\"" + saved(id) + "\",\"state\":\"" + state(id) + "\"}");
        }
    }
    static void piece(File d, int k, long at) throws IOException { byte[] b = new byte[20 * 256]; try (RandomAccessFile o = new RandomAccessFile(new File(d, MeetBook.name(k)), "rw")) { o.write(Ima.head(20)); o.write(b); } MeetBook.add(d, k, at, Ima.ms(20), 300); }
    static File meeting(File root, String id, long at) { File d = new File(root, id); d.mkdirs(); MeetBook.put(new File(d, "meta"), "id", id, "at", at, "by", "hold", "st", "rec"); return d; }
    static void over(File d, int k, long at) { MeetBook.put(new File(d, "meta"), "id", d.getName(), "at", at, "by", "hold", "st", "end", "ms", k * 29_000L, "n", k, "why", "hold", "end", at + k * 29); }
    /** the uploader's loop as Meet runs it: until nothing waits or the time is up. → requests made */
    static int run(MeetPost p, House h, long till) { int k0 = h.posts, guard = 0; while (h.now < till && ++guard < 20_000) { long w = p.step(h.now); if (w < 0) break; h.now += w == 0 ? 200 : w; } ok(guard < 20_000, "it never spins"); return h.posts - k0; }

    static void home() throws IOException {
        File root = dir("home"); House h = new House(); MeetPost p = new MeetPost(root, h, 83); h.now = 1_000_000;
        p.load(); ok(p.step(h.now) == -1 && h.posts == 0, "nothing on the tablet: nothing asked of anybody");
        // an ordinary one: 12 pieces, one every 29 s
        String id = "d1b2c3d4e5f6"; File d = meeting(root, id, 1000); p.load(); run(p, h, h.now + 1000); ok(h.starts == 1 && h.posts == 1, "it began: said once, and nothing more until there is a piece");
        for (int k = 0; k < 12; k++) { piece(d, k, k * 29_000L); p.load(); run(p, h, h.now + 1000); h.now += 28_000; }
        ok(h.order.equals("0 1 2 3 4 5 6 7 8 9 10 11 ") && h.twice == 0 && p.up(id) >= 9, "each piece once, in order (" + h.order + "), " + p.up(id) + " written down so far");
        over(d, 12, 1000); p.load(); int asked = run(p, h, h.now + 3_600_000); ok(h.ends == 1 && p.up(id) == 12 && p.waits == 0 && asked < 8, "it ended: said once, asked now and then till the last word is down (" + asked + ")");
        ok(p.step(h.now) == -1 && MeetBook.num(MeetBook.read(new File(d, "post")), "done") == 1, "all of it is safe: she asks for nothing any more"); int was = h.posts;
        p = new MeetPost(root, h, 83); p.load(); ok(p.step(h.now) == -1 && h.posts == was && p.up(id) == 12, "…nor after she starts again, and she still knows how many");
        // out of the house for two hours: it all waits, few tries, then goes in order
        h = new House(); h.now = 5_000_000; h.down = true; h.order = ""; root = dir("home2"); id = "d1b2c3d4e5a1"; d = meeting(root, id, 2000); p = new MeetPost(root, h, 83); p.load(); long t0 = h.now;
        for (int k = 0; k < 40; k++) { piece(d, k, k * 29_000L); p.load(); run(p, h, t0 + (k + 1) * 29_000L); h.now = t0 + (k + 1) * 29_000L; } over(d, 40, 2000); p.load();
        ok(h.posts < 20 && h.starts == 0, "no way home for 20 min: " + h.posts + " tries, no more"); ok(p.waits == 40, "40 pieces wait");
        int tries = run(p, h, h.now + 6_000_000); ok(tries < 30, "…and a try every 5 min after that (" + tries + " in 100 min)");
        h.down = false; p.again(); run(p, h, h.now + 7_200_000); ok(p.waits == 0 && h.starts == 1 && h.ends == 1 && h.order.startsWith("0 1 2 3 4 5 6 ") && h.twice == 0, "a network: she says it began, that it ended, and sends the lot in order, none twice (" + h.twice + ")");
        // the NAS starts again with six in its memory; then with its notes gone too
        for (int mode = 0; mode < 3; mode++) {
            h = new House(); h.now = 9_000_000; h.room = 40; h.pace = 60_000; root = dir("home3"); id = "d1b2c3d4e5b" + mode; d = meeting(root, id, 3000); p = new MeetPost(root, h, 83); p.load();
            for (int k = 0; k < 20; k++) { piece(d, k, k * 29_000L); p.load(); run(p, h, h.now + 2000); h.now += 27_000; if (k == 12) h.falls(mode == 1); if (k == 15 && mode == 2) { p = new MeetPost(root, h, 83); p.load(); } }
            over(d, 20, 3000); p.load(); run(p, h, h.now + 4 * 3_600_000);
            ok(p.waits == 0 && h.disk.get(id).size() == 20, (mode == 0 ? "what the NAS lost when it started again goes again" : mode == 1 ? "a NAS that forgot the meeting is told again, all of it" : "…also when she herself started again in the middle") + " (" + h.disk.get(id).size() + " of 20, " + h.twice + " twice, " + h.starts + " starts)");
            ok(h.twice <= h.lost + (mode == 2 ? 16 : 1), "…and nothing more than what was lost (" + h.twice + " of " + h.lost + ")" + (mode == 2 ? ", or what she can't know was sent" : ""));
        }
        // it heard the end and was started again (an update of its own) before it had written that down: «on» again, so the end is said again, and what it had in its memory goes again
        for (int all = 0; all < 2; all++) {   // (the last pieces were still in its memory; or every word was safe already)
            h = new House(); h.now = 15_000_000; h.pace = 60_000; root = dir("home3e" + all); id = "d1b2c3d4e5f" + all; d = meeting(root, id, 3500); for (int k = 0; k < 6; k++) piece(d, k, k * 29_000L); over(d, 6, 3500); p = new MeetPost(root, h, 83); p.load(); run(p, h, h.now + (all == 1 ? 330_000 : 70_000));
            ok(h.ends == 1 && h.state(id).equals("writing"), "the end is heard (" + h.ends + ", " + h.state(id) + ")"); int first = h.lost; h.older(); ok(all == 1 || h.lost > first, "some of it was in its memory"); if (all == 1) { p = new MeetPost(root, h, 83); p.load(); }
            run(p, h, h.now + 3_600_000); ok(h.ends == 2 && h.state(id).equals("done") && p.waits == 0 && MeetBook.num(MeetBook.read(new File(d, "post")), "done") == 1, "an end the house lost is said again" + (all == 1 ? ", also when she started again meanwhile" : "") + " (" + h.ends + ", " + h.state(id) + ", " + p.waits + ")");
        }
        // one it could make no words of (a piece that breaks its reader every time): named «bad», never sent again, its sound stays here, and the meeting is over all the same
        h = new House(); h.now = 17_000_000; root = dir("home3b"); id = "d1b2c3d4e5f8"; d = meeting(root, id, 3600); for (int k = 0; k < 5; k++) piece(d, k, k * 29_000L); h.cant.add(id + "/2"); h.cant.add(id + "/4"); over(d, 5, 3600); p = new MeetPost(root, h, 83); p.load(); run(p, h, h.now + 7_200_000);
        ok(h.saved(id).equals("0-1,3\",\"bad\":\"2,4") && h.twice == 0 && p.waits == 0 && p.up(id) == 5 && new File(d, MeetBook.name(2)).exists() && MeetBook.num(MeetBook.read(new File(d, "post")), "done") == 1, "two pieces with no words in them: not sent for ever (" + h.saved(id) + ", " + h.twice + ", " + p.waits + ")");
        // no answer in time, a refusal of the door, a piece it can't take, one it can make nothing of
        h = new House(); h.now = 20_000_000; root = dir("home4"); id = "d1b2c3d4e5c1"; d = meeting(root, id, 4000); for (int k = 0; k < 5; k++) piece(d, k, k * 29_000L); over(d, 5, 4000); h.forbid = 2; h.refuse.add(id + "/2");
        p = new MeetPost(root, h, 83); p.load(); long t1 = h.now; ok(p.step(h.now) == 300_000, "«not yours» (403): five minutes, not a hammering"); h.now += 300_000; run(p, h, t1 + 3_600_000);
        ok(p.waits == 0 && h.disk.get(id).size() == 4 && !h.disk.get(id).containsKey(2) && MeetBook.num(MeetBook.read(new File(d, "post")), "done") == 1, "a piece the NAS refuses isn't sent for ever, and the others get there");
        h = new House(); h.now = 30_000_000; h.down = true; h.lazy = true; root = dir("home5"); id = "d1b2c3d4e5c2"; d = meeting(root, id, 5000); for (int k = 0; k < 5; k++) piece(d, k, k * 29_000L); over(d, 5, 5000); p = new MeetPost(root, h, 83); p.load(); run(p, h, h.now + 120_000); h.down = false; run(p, h, h.now + 3_600_000); ok(p.waits == 0, "no answer in time: again later");
        // «forget it»: with no network it waits in its file; a meeting deleted on his phone (410) goes from the tablet too and is never sent as new
        h = new House(); h.now = 40_000_000; h.down = true; root = dir("home6"); MeetBook.drop(root, "d1b2c3d4e5d1", false); p = new MeetPost(root, h, 83); p.load(); run(p, h, h.now + 60_000); ok(MeetBook.drops(root).size() == 1, "«forget it» waits for a way");
        h.down = false; p = new MeetPost(root, h, 83); p.load(); run(p, h, h.now + 60_000); ok(h.drops == 1 && MeetBook.drops(root).isEmpty(), "…is heard once, also after she started again");
        id = "d1b2c3d4e5d2"; d = meeting(root, id, 6000); for (int k = 0; k < 9; k++) piece(d, k, k * 29_000L); over(d, 9, 6000); p.load(); for (int i = 0; i < 4; i++) p.step(h.now); h.gone.add(id); run(p, h, h.now + 3_600_000); ok(!d.exists() && h.starts == 1, "deleted at home: gone from here, not started again");
        for (String when : new String[] { "start", "ask", "end" }) {   // (deleted there before it was heard of; while she was away; between its last piece and its end)
            h.gone.clear(); id = "d1b2c3d4e" + (when.equals("start") ? "aa1" : when.equals("ask") ? "aa2" : "aa3"); d = meeting(root, id, 6200); for (int k = 0; k < 3; k++) piece(d, k, k * 29_000L); if (!when.equals("end")) over(d, 3, 6200); p = new MeetPost(root, h, 83); p.load(); if (when.equals("start")) h.gone.add(id); else run(p, h, h.now + 1000);
            if (when.equals("ask")) { p = new MeetPost(root, h, 83); p.load(); } int s0 = h.starts, o0 = h.order.length(); h.gone.add(id); if (when.equals("end")) { over(d, 3, 6200); p.load(); }
            run(p, h, h.now + 3_600_000); ok(!d.exists() && h.starts == s0 && h.order.length() == o0 && p.waits == 0, "deleted at home, heard at «" + when + "»: gone from here, not a piece goes"); }
        id = "d1b2c3d4e5d3"; d = meeting(root, id, 6500); for (int k = 0; k < 3; k++) piece(d, k, k * 29_000L); p.load(); run(p, h, h.now + 1000); h.gone.add(id); piece(d, 3, 87_000); p.load(); run(p, h, h.now + 1000); int g = h.posts; piece(d, 4, 116_000); p.load(); run(p, h, h.now + 600_000);
        ok(h.posts == g && MeetBook.num(MeetBook.read(new File(d, "post")), "gone") == 1, "deleted at home while it is still on: nothing more of it is sent, and its end will take it away");
        // two at once: the older first, both all the way
        h = new House(); h.now = 50_000_000; root = dir("home7"); File a = meeting(root, "d1b2c3d4e5e1", 7000), b = meeting(root, "d1b2c3d4e5e2", 8000); for (int k = 0; k < 8; k++) { piece(a, k, k * 29_000L); piece(b, k, k * 29_000L); } over(a, 8, 7000); p = new MeetPost(root, h, 83); p.load(); run(p, h, h.now + 1_200_000); over(b, 8, 8000); p.load(); run(p, h, h.now + 1_200_000);
        ok(p.waits == 0 && h.starts == 2 && h.ends == 2 && h.twice == 0, "one that waited and one that is on: both get home");
        // in a hotel every address answers, with a page of its own: no sound goes to it, nothing it says is believed, and with a way home all of it goes
        h = new House(); h.now = 70_000_000; h.hotel = true; h.where = "hotel"; root = dir("home9"); id = "d1b2c3d4e5e4"; d = meeting(root, id, 10_000); for (int k = 0; k < 6; k++) piece(d, k, k * 29_000L); over(d, 6, 10_000); MeetBook.drop(root, "d1b2c3d4e5e5", false); p = new MeetPost(root, h, 83); p.load(); run(p, h, h.now + 1_200_000);
        ok(h.leaked == 0 && d.exists() && p.waits == 6 && MeetBook.drops(root).size() == 1 && h.posts < 15 && p.trouble.contains("somebody else"), "a stranger answers: not a piece goes there, nothing is taken for safe or deleted (" + h.leaked + ", " + p.waits + ", " + h.posts + ", " + p.trouble + ")");
        h.hotel = false; h.where = "home"; p.again(); run(p, h, h.now + 1_200_000); ok(p.waits == 0 && MeetBook.drops(root).isEmpty() && h.disk.get(id).size() == 6, "…at home all of it goes");
        // she moves in the middle of one, from the house to a network with the house's numbers: asked first there, and again when she is back
        h = new House(); h.now = 80_000_000; root = dir("home10"); id = "d1b2c3d4e5e6"; d = meeting(root, id, 11_000); p = new MeetPost(root, h, 83); for (int k = 0; k < 3; k++) { piece(d, k, k * 29_000L); p.load(); run(p, h, h.now + 1000); h.now += 28_000; } g = h.asks; h.where = "office"; h.hotel = true;
        for (int k = 3; k < 6; k++) { piece(d, k, k * 29_000L); p.load(); run(p, h, h.now + 1000); h.now += 28_000; } ok(h.leaked == 0 && h.order.equals("0 1 2 "), "another network with the house's numbers: not a piece goes to whoever is there (" + h.leaked + ")");
        h.hotel = false; h.where = "home again"; over(d, 6, 11_000); p.load(); p.again(); run(p, h, h.now + 1_200_000); ok(p.waits == 0 && h.twice == 0 && h.starts == 1 && h.asks > g, "…back in the house it asks what is safe and sends the rest");
        // build 168: one that is home is written again: the house forgets its words and asks; all its sound goes once more, once; asked again with every word there: not a piece
        h = new House(); h.now = 90_000_000; root = dir("home11"); id = "d1b2c3d4e5e7"; d = meeting(root, id, 12_000); for (int k = 0; k < 6; k++) piece(d, k, k * 29_000L); ok(!MeetPost.reopen(d), "one that is still on isn't sent again"); over(d, 6, 12_000); p = new MeetPost(root, h, 83); p.load();
        ok(!MeetPost.reopen(d), "nor one that is on its way"); run(p, h, h.now + 1_200_000); ok(p.waits == 0 && h.order.equals("0 1 2 3 4 5 "), "home once"); int q0 = h.posts;
        for (int mode = 0; mode < 2; mode++) { h.disk.get(id).clear(); h.order = ""; h.seen.clear(); ok(MeetPost.reopen(d) && !MeetPost.reopen(d), "the house asks for it: opened again, once"); if (mode == 1) p = new MeetPost(root, h, 83); p.load(); ok(p.waits == 6, "all of it waits again (" + p.waits + ")"); run(p, h, h.now + 1_200_000);
            ok(p.waits == 0 && h.twice == 0 && h.order.equals("0 1 2 3 4 5 ") && h.disk.get(id).size() == 6 && MeetBook.num(MeetBook.read(new File(d, "post")), "done") == 1, "…all of it goes, in order, once" + (mode == 1 ? ", also when she started again" : "") + " (" + h.order + ")"); }
        h.order = ""; ok(MeetPost.reopen(d), "asked once more"); p.load(); run(p, h, h.now + 600_000); ok(h.order.isEmpty() && p.waits == 0 && h.posts > q0, "every word is there already: not a piece goes");
        // a piece whose file went (storage) doesn't hold the others
        h = new House(); h.now = 60_000_000; root = dir("home8"); d = meeting(root, "d1b2c3d4e5e3", 9000); for (int k = 0; k < 4; k++) piece(d, k, k * 29_000L); new File(d, MeetBook.name(1)).delete(); over(d, 4, 9000); p = new MeetPost(root, h, 83); p.load(); run(p, h, h.now + 1_200_000); ok(p.waits == 0 && h.disk.get("d1b2c3d4e5e3").size() == 3, "a piece whose file is gone is passed over");
    }

    /** a few pieces for the readers outside (python: soundfile, faster-whisper), and their right lengths */
    static void give() throws IOException {
        File d = dir("e1b2c3d4e5f6"); MeetRec r = new MeetRec(d, 0); feed(r, talk(66)); r.close(); StringBuilder s = new StringBuilder();
        for (long[] p : MeetBook.list(d)) s.append(new File(d, MeetBook.name((int) p[0]))).append(' ').append(wav(new File(d, MeetBook.name((int) p[0]))).length).append('\n');
        Files.write(new File(tmp, "give.txt").toPath(), s.toString().getBytes());
    }

    public static void main(String[] a) throws Exception {
        tmp = new File(a[0]); tmp.mkdirs();
        if (a.length > 1 && !a[1].isEmpty()) { File[] fs = new File(a[1]).listFiles((x, y) -> y.endsWith(".wav")); if (fs != null) { Arrays.sort(fs); talks.addAll(Arrays.asList(fs)); } }
        System.out.println("  talks: " + (talks.isEmpty() ? "a made-up voice" : talks.size() + " files"));
        sound(); pieces(); voices(); ranges(); ends(); kills(); clocks(); books(); home(); give();
        System.out.println(n + " checks, " + bad + " failed");
        System.exit(bad == 0 ? 0 : 1);
    }
}
