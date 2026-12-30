package com.claudecall.farida;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.BitSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A meeting's way home (build 85): «it began», its pieces in order, «it ended», «forget it», each until the NAS has heard it. A piece is safe only when the NAS
 * says its WORDS are written down («saved»: "0-12,14"), not when it took the sound: it holds the sound in its memory alone (its drives come first) and loses it when
 * it starts again. Every answer says what is saved, so what was lost on the way goes again by itself. A NAS with no room now says when to come back
 * (503, «later»); with no way to it she waits longer each time (5 s … 5 min), and with nothing to send she asks for nothing.
 * He takes the tablet out of the house, and a hotel's network answers for any address with a page of its own (his office's has the house's very numbers): the NAS speaks
 * JSON, its refusals too, so whoever says anything else isn't it; and on a network where it hasn't answered yet she asks first: no sound goes to a stranger.
 * One request a step(), with no clock and no network of its own: Meet gives it both, farida/tests/meet_java_test.js gives it a NAS that falls and comes back.
 */
final class MeetPost {
    interface Way {
        Answer post(String path, byte[] body, String type, int ms);
        /** the network she is on, by its number (each time one is joined it has another) */
        default String net() { return ""; }
    }
    /** code = the NAS's own, 0 = no way to it, -1 = no answer in time (Nas.Res) */
    static final class Answer {
        final int code; final String text;
        Answer(int code, String text) { this.code = code; this.text = text == null ? "" : text; }
        String word(String k) { Matcher m = Pattern.compile("\"" + k + "\"\\s*:\\s*\"([^\"]*)\"").matcher(text); return m.find() ? m.group(1) : null; }
        long num(String k) { Matcher m = Pattern.compile("\"" + k + "\"\\s*:\\s*\"?(\\d{1,9})").matcher(text); return m.find() ? Long.parseLong(m.group(1)) : 0; }
    }
    static final String JSON = "application/json; charset=utf-8", WAV = "audio/wav";
    private static final long SEC = 1_000, MIN = 60 * SEC, STALE = 10 * MIN;

    /** one meeting on the tablet, as the NAS knows it */
    private static final class M {
        final File dir; final String id; String by = "", why = "", st = ""; long at, ms;
        List<long[]> list = new ArrayList<>();
        boolean start, end, done, known;                          // the NAS heard that it began / ended; all of it is safe; its «saved» was read since we started
        final BitSet saved = new BitSet(), bad = new BitSet();    // its words are written down / the NAS can't take it, ever
        final Map<Integer, long[]> sent = new HashMap<>();        // the ones it took: when, how many times
        long grew, asked; int lost;                               // when «saved» last grew, when it was last asked for; «I don't know this meeting» in a row

        M(File d) {
            dir = d; id = d.getName(); Map<String, String> p = MeetBook.read(new File(d, "post"));
            start = MeetBook.num(p, "start") == 1; end = MeetBook.num(p, "end") == 1; done = MeetBook.num(p, "done") == 1;
        }
        boolean over() { return "end".equals(st); }
        void look() {
            if (done && at > 0) return;
            Map<String, String> m = MeetBook.read(new File(dir, "meta"));
            at = MeetBook.num(m, "at"); by = MeetBook.word(m, "by"); why = MeetBook.word(m, "why"); st = MeetBook.word(m, "st"); ms = MeetBook.num(m, "ms");
            list = MeetBook.list(dir);
        }
        void keep() { MeetBook.put(new File(dir, "post"), "start", start ? 1 : 0, "end", end ? 1 : 0, "done", done ? 1 : 0); }
        int up() { BitSet b = (BitSet) saved.clone(); b.or(bad); return done ? list.size() : Math.min(b.cardinality(), list.size()); }
        boolean gave() { for (int k = 0; k < list.size(); k++) if (!saved.get(k) && !bad.get(k) && !sent.containsKey(k)) return false; return true; }
        /** the next piece to send now, or -1: in order, and again the ones the NAS took and lost: one sent after it is written down already (it writes
         *  them in the order they came), or none was for ten minutes */
        int next(long now) {
            long newest = 0; for (Map.Entry<Integer, long[]> e : sent.entrySet()) if (saved.get(e.getKey())) newest = Math.max(newest, e.getValue()[0]);
            for (int k = 0; k < list.size(); k++) {
                if (saved.get(k) || bad.get(k)) continue;
                long[] s = sent.get(k);
                if (s == null) return k;
                boolean gone = newest > s[0] || now - Math.max(grew, s[0]) > STALE;
                if (gone && now - s[0] > Math.min(60 * MIN, 2 * MIN << Math.min(5, s[1] - 1))) return k;
            }
            return -1;
        }
    }

    private final File root; private final Way way; private final int v;
    private List<M> all = new ArrayList<>();
    private long off, later; private int fails;                   // no way to it until / no room there for a piece until; failures in a row
    private final Map<String, int[]> ups = new ConcurrentHashMap<>();
    volatile int waits;                                           // pieces on the tablet whose words aren't at home yet
    volatile String trouble = "";                                 // the last thing that went wrong, in codes
    private String net = ""; private boolean stranger;            // where the NAS answered last / somebody else did just now

    MeetPost(File root, Way way, int v) { this.root = root; this.way = way; this.v = v; }

    /** what is on the tablet now: one began, a piece was closed, one ended, one was deleted */
    void load() {
        List<M> l = new ArrayList<>();
        for (File d : MeetBook.all(root)) {
            M m = null; for (M x : all) if (x.id.equals(d.getName())) m = x;
            if (m != null && m.done && MeetBook.num(MeetBook.read(new File(d, "post")), "done") == 0) m = null;   // (reopened: known from the start again)
            if (m == null) m = new M(d);
            m.look(); if (m.done || (m.at > 0 && !"drop".equals(m.st))) l.add(m);
        }
        l.sort((a, b) -> Long.compare(a.at, b.at));
        all = l; tell();
    }
    /** a meeting that is home, all of it: as if none of its pieces had been sent (the house asks for them again). false = nothing to do */
    static boolean reopen(File d) {
        File f = new File(d, "post"); Map<String, String> p = MeetBook.read(f);
        if (MeetBook.num(p, "done") != 1 || MeetBook.num(p, "gone") == 1 || !"end".equals(MeetBook.word(MeetBook.read(new File(d, "meta")), "st")) || MeetBook.list(d).isEmpty()) return false;
        return MeetBook.put(f, "start", 1, "end", 1, "done", 0);
    }
    /** a network came, or the ten minutes' bell: what waited for a way tries again now */
    void again() { off = 0; fails = 0; }

    /** its pieces whose words are at home */
    int up(String id) { int[] u = ups.get(id); return u == null ? 0 : u[0]; }
    private void tell() {
        int w = 0;
        for (M m : all) { ups.put(m.id, new int[] { m.up() }); if (!m.done) w += m.list.size() - m.up(); }
        waits = w;
    }

    /** one request at most. → in how many ms the next step is worth it: 0 = now, -1 = nothing waits (load() when something happens) */
    long step(long now) {
        String x = way.net(); if (!x.equals(net)) { net = x; for (M m : all) m.known = false; }
        long w = one(now); tell(); return w;
    }
    private Answer go(String path, byte[] body, String type, int ms) {
        Answer a = way.post(path, body, type, ms); stranger = a.code > 0 && !a.text.trim().startsWith("{");
        return stranger ? new Answer(0, "") : a;   // (as if nobody had answered: its «200» is no promise, its «410» is not his finger)
    }
    private long one(long now) {
        if (now < off) return off - now;
        List<String> drops = MeetBook.drops(root);
        if (!drops.isEmpty()) {
            Answer a = say(drops.get(0), "drop", 0, 0, 0, "");
            if (a.code != 200 && a.code != 404 && a.code != 400) return back(a, now);
            MeetBook.drop(root, drops.get(0), true); fails = 0; return 0;
        }
        for (M m : all) if (!m.done && !(m.start && m.known)) return ask(m, m.start ? "ask" : "start", now);   // (she started again: what it has is asked first)
        for (M m : all) if (!m.done && m.over() && !m.end) return ask(m, "end", now);
        long wait = -1;
        for (M m : all) {
            int k = m.done ? -1 : m.next(now); if (k < 0) continue;
            if (now >= later) return piece(m, k, now);
            wait = later - now; break;
        }
        for (M m : all) {   // all of it went: a look now and then till the last word is written down (while it is on, each new piece's answer says it)
            if (m.done || !m.end) continue;
            long idle = now - m.grew, due = m.asked + (idle < 5 * MIN ? 45 * SEC : idle < 30 * MIN ? 2 * MIN : 5 * MIN) - now;
            if (due <= 0) return ask(m, "ask", now);
            wait = wait < 0 ? due : Math.min(wait, due);
        }
        return wait;
    }

    private Answer say(String id, String op, long at, long ms, int n, String why) {
        String j = "{\"id\":\"" + id + "\",\"op\":\"" + op + "\",\"at\":" + at + ",\"ms\":" + ms + ",\"n\":" + n + ",\"why\":\"" + why + "\",\"v\":" + v + "}";
        return go("farida/meet", j.getBytes(StandardCharsets.UTF_8), JSON, 12_000);
    }
    private long ask(M m, String op, long now) {
        boolean end = "end".equals(op);
        Answer a = say(m.id, op, m.at, end ? m.ms : 0, m.list.size(), "start".equals(op) ? m.by : end ? m.why : "");
        if (a.code == 410) { gone(m); return 0; }
        if (a.code == 404) { unknown(m, now); return 0; }
        if (a.code == 503) return room(a, now, true);
        if (a.code != 200) return back(a, now);
        fails = 0; trouble = ""; m.known = true; m.asked = now;
        if ("start".equals(op)) { m.start = true; m.sent.clear(); }
        if (end) m.end = true; else unsaid(m, a);
        read(m, a, now);
        if (!m.done && !"ask".equals(op)) m.keep();
        return 0;
    }
    private long piece(M m, int k, long now) {
        long[] p = m.list.get(k); byte[] b = MeetBook.bytes(new File(m.dir, MeetBook.name(k)));
        if (b == null || b.length <= Ima.HEAD) { m.bad.set(k); trouble = "piece file gone"; finish(m); return 0; }
        // (sp = how much of it is speech: a hint, so Whisper needn't be woken for a quarter of an hour of an empty room)
        Answer a = go("farida/meet/piece?id=" + m.id + "&n=" + k + "&at=" + p[1] + "&ms=" + p[2] + "&sp=" + p[3], b, WAV, 40_000);
        if (a.code == 200) {
            long[] s = m.sent.get(k); m.sent.put(k, new long[] { now, s == null ? 1 : s[1] + 1 });
            fails = 0; trouble = ""; m.lost = 0; m.asked = now; unsaid(m, a); read(m, a, now); return 0;
        }
        if (a.code == 503) { read(m, a, now); return room(a, now, false); }
        if (a.code == 410) { gone(m); return 0; }
        if (a.code == 404) { unknown(m, now); return 0; }
        if (a.code == 400 || a.code == 413 || a.code == 415) { m.bad.set(k); trouble = "piece refused " + a.code; finish(m); return 0; }   // (sent again it would only be refused again)
        return back(a, now);
    }

    /** it heard the end, and says now that the meeting is on: it was started again with what it had on its disk. The end is said again, or the summary would wait for hours */
    private static void unsaid(M m, Answer a) { if (m.end && !m.done && "on".equals(a.word("state"))) { m.end = false; m.keep(); } }

    /** «saved» as the NAS says it now (all of it: a list that shrank is the truth too) */
    private void read(M m, Answer a, long now) {
        String s = a.word("saved"), state = a.word("state");
        String bad = a.word("bad"); if (bad != null) m.bad.or(Ranges.of(bad));   // (it couldn't make words of these: they aren't sent again, and their sound stays here)
        if (s != null) {
            BitSet b = Ranges.of(s);
            if (b.cardinality() > m.saved.cardinality() || m.grew == 0) m.grew = now;
            m.saved.clear(); m.saved.or(b);
        }
        // (it finished with all it was given: a piece it could make nothing of isn't waited for)
        if (("done".equals(state) || "empty".equals(state)) && m.end && m.gave()) m.saved.set(0, m.list.size());
        finish(m);
    }
    private void finish(M m) {
        if (m.done || !m.end || m.up() < m.list.size()) return;
        m.done = true; m.keep(); m.sent.clear();
    }
    /** the NAS doesn't know this meeting (its notes went, or it never heard the beginning): from the start, slower each time it says so again */
    private void unknown(M m, long now) {
        m.start = false; m.end = false; m.known = false; m.sent.clear(); m.saved.clear();
        if (++m.lost > 1) { off = now + Math.min(5 * MIN, 5 * SEC << Math.min(6, m.lost)); trouble = "unknown there"; }
    }
    /** he deleted it on his phone (410): what is here of it goes too, and is never sent as if it were new */
    private void gone(M m) {
        all.remove(m); fails = 0;
        if (m.over()) MeetBook.delete(m.dir); else MeetBook.put(new File(m.dir, "post"), "start", 1, "end", 1, "done", 1, "gone", 1);   // (still being recorded: its end takes it away, Meet.over)
    }
    /** no room there now (its memory comes first): when it said. Only the pieces wait for it, unless it was the meeting itself that found none */
    private long room(Answer a, long now, boolean everything) {
        long s = Math.max(5, Math.min(600, a.num("later"))); fails = 0; trouble = "later " + s;
        if (everything) { off = now + s * SEC; return s * SEC; }
        later = now + s * SEC; return 0;
    }
    private long back(Answer a, long now) {
        long s = a.code == 403 ? 300 : Math.min(300, 5L << Math.min(6, fails)); fails++;
        trouble = stranger ? "somebody else answers here" : "http " + a.code; off = now + s * SEC;
        return s * SEC;
    }
}
