package com.claudecall.farida;

import java.util.BitSet;

/** The NAS says which pieces of a meeting it has written down as «0-12,14» (build 85). (No Android here: farida/tests/meet_java_test.js runs it.) */
final class Ranges {
    static final int MOST = 5_000;   // (4 h of a meeting are 576 pieces: a number past this is a broken answer, not a piece)

    /** what can't be read is left out: an answer cut in the middle must never stop the sending, nor count a piece as safe that isn't */
    static BitSet of(String s) {
        BitSet b = new BitSet();
        if (s != null) for (String p : s.split(",")) {
            String[] ab = p.trim().split("-", -1);
            if (ab.length > 2) continue;
            int from = num(ab[0]), to = ab.length == 2 ? num(ab[1]) : from;
            if (from >= 0 && to >= from) b.set(from, to + 1);
        }
        return b;
    }
    private static int num(String s) {
        s = s.trim();
        if (s.isEmpty() || s.length() > 5) return -1;
        for (int i = 0; i < s.length(); i++) if (s.charAt(i) < '0' || s.charAt(i) > '9') return -1;
        int n = Integer.parseInt(s); return n < MOST ? n : -1;
    }

    static String say(BitSet b) {
        StringBuilder s = new StringBuilder();
        for (int i = b.nextSetBit(0); i >= 0; ) {
            int j = b.nextClearBit(i) - 1;
            s.append(s.length() == 0 ? "" : ",").append(i); if (j > i) s.append('-').append(j);
            i = b.nextSetBit(j + 1);
        }
        return s.toString();
    }
}
