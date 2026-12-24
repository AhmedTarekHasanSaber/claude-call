import android.fake.*;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.function.BooleanSupplier;
import java.util.regex.*;

/**
 * Whole meetings on a made-up tablet (tablet.txt: Android 10's own rules for what sounds and what doesn't, processes that die, a clock that runs fast), with the app's own
 * Meet, MeetService, Hush and all behind them, and a house that takes the pieces. farida/tests/meet_java_test.js builds and runs it: «sounds» = every way the tablet's
 * sounds may be before a meeting comes back exactly; «meetings» = a meeting from his finger to the house, and everything that may fall in its middle.
 */
public class MeetFlow {
    static int n, bad; static Proc main; static Home home;
    static void ok(boolean c, String what) { n++; if (!c) { bad++; System.out.println("FAIL " + what); } }
    static boolean till(long ms, BooleanSupplier b) { long end = Tablet.now() + ms; while (!b.getAsBoolean()) { if (Tablet.now() > end) return b.getAsBoolean(); try { Thread.sleep(1); } catch (InterruptedException e) { return false; } } return true; }

    // ------------------------------------------------------------------------------------------------ the sounds
    static final String[] BEFORE = { "as usual", "the notices at nothing", "the bell on «silent»", "the bell on «vibrate»", "the music mute by his own hand", "the music at nothing", "do not disturb (priority)", "do not disturb (alarms)", "total silence already", "a ring at 1, everything else up" };
    static final String[] DURING = { "nothing", "dark in the meeting, lit after it", "dark and lit in the meeting", "dark before it and after it", "dark before it, lit in it", "lit while it is undone", "dark while it is undone", "another meeting while it is undone", "she fell in it", "somebody turns the sounds up", "over the moment it began" };

    static void before(int k) {
        if (k == 1) Sounds.set(Sounds.NOTE, 0);
        if (k == 2) Sounds.bell();
        if (k == 3) Sounds.ringer(1);
        if (k == 4) Sounds.adjust(Sounds.MUSIC, -100);
        if (k == 5) Sounds.set(Sounds.MUSIC, 0);
        if (k >= 6 && k <= 8) Sounds.filter(k == 6 ? 2 : k == 7 ? 4 : 3);
        if (k == 9) { Sounds.set(Sounds.RING, 1); Sounds.set(Sounds.ALARM, 7); Sounds.set(Sounds.MUSIC, 15); }
        Tablet.still();
    }
    static void power(boolean off) { Tablet.call(main, "MainActivity", "power", off); }
    static boolean hush() { return (Boolean) Tablet.call(main, "Hush", "on", main.app); }
    static void unhush() { Tablet.call(main, "Hush", "off", main.app); }
    static boolean undone() { return till(9_000, () -> !new File(Tablet.files, "meet/hush").exists() && !(Boolean) Tablet.call(main, "Hush", "held")); }

    static void sounds(int most) {
        Tablet.speed(60); main = Tablet.start(Tablet.PKG); Random r = new Random(83); int[] seen = new int[BEFORE.length * DURING.length];
        for (int k = 0; k < most; k++) {
            int b = k % BEFORE.length, d = k / BEFORE.length % DURING.length; seen[b * DURING.length + d]++;
            Tablet.owner = r.nextInt(3) > 0; Tablet.access = r.nextBoolean(); boolean vib = r.nextBoolean(), one = r.nextBoolean(), down = r.nextBoolean(); Sounds.slow = 1;
            boolean may = Tablet.owner || Tablet.access; Tablet.lit = true; Tablet.prefs.clear();
            boolean o = Tablet.owner; Tablet.owner = true; Sounds.fresh(vib, one, down); before(b); Tablet.owner = o;   // (his own hand on the panel may do anything)
            String room = Sounds.room(), all = Sounds.all(); int bell = Sounds.ringer();
            String what = "«" + BEFORE[b] + "», " + DURING[d] + " (" + (o ? "owner" : may ? "may be silent" : "music only") + (vib ? ", vibrates" : "") + (one ? ", one loudness" : "") + (down ? ", down to silent" : "") + (k % 3 == 1 ? ", a busy tablet" : "") + ")"; if (k % 3 == 1) Sounds.slow = 25;
            if (d == 3 || d == 4) power(true);
            hush(); boolean quiet = d == 10 || till(1_500, Sounds::silent);
            if (may) ok(quiet, "not a sound: " + what + ": " + Sounds.all()); else ok(Sounds.muted(Sounds.MUSIC), "at least the music: " + what);
            if (d == 1 || d == 2 || d == 5) power(true);
            if (d == 2 || d == 4) power(false);
            if (d == 9) { Tablet.owner = true; Sounds.adjust(Sounds.MUSIC, 1); Sounds.set(Sounds.ALARM, 7); Sounds.filter(1); Tablet.still(); Tablet.owner = o; hush(); boolean q = till(1_500, Sounds::silent); if (may) ok(q, "silent again after somebody turned it up: " + what + ": " + Sounds.all()); }
            if (d == 8) { Tablet.kill(main.pid); main = Tablet.start(Tablet.PKG); } else unhush();
            if (d == 5 || d == 6 || d == 7) Tablet.nap(300 + r.nextInt(500));
            if (d == 5) power(false);
            if (d == 6) power(true);
            if (d == 7) { hush(); Tablet.nap(900); unhush(); }
            ok(undone(), "undone in time: " + what);
            if (d == 1 || d == 3 || d == 6) { ok(Sounds.muted(Sounds.MUSIC), "still mute in the dark: " + what); power(false); }
            Tablet.still();
            if (d == 9 && !may) continue;   // (what a hand did with no lock of hers on it is his)
            ok(room.equals(Sounds.room()), "as it was: " + what + ": was " + all + ", is " + Sounds.all());
            ok(bell == Sounds.ringer() || b == 2, "the bell as it was: " + what + ": was " + all + ", is " + Sounds.all());
        }
        Sounds.slow = 1;
        // her storage emptied in the middle of one: nothing is left that says why the tablet is mute
        Tablet.owner = true; Tablet.lit = true; Tablet.prefs.clear(); Sounds.fresh(false, true, false); String room = Sounds.room(); hush(); till(1_500, Sounds::silent);
        Tablet.kill(main.pid); empty(Tablet.files); main = Tablet.start(Tablet.PKG); ok(till(5_000, () -> room.equals(Sounds.room())), "mute with no note of why: undone at her next start: " + Sounds.all());
        // the storage is full as it begins: how the sounds were can't be written, so only the music is mute (nothing else could be promised back), and it sounds again after it all the same; room again in its middle: the whole silence
        for (int k = 0; k < 6; k++) {
            undone(); Tablet.still(); Sounds.fresh(false, true, false); if (k == 1) Sounds.set(Sounds.MUSIC, 0); if (k == 2) Sounds.adjust(Sounds.MUSIC, -100); Tablet.still(); final String was = Sounds.room(); File full = new File(Tablet.files, "meet/hush.new"), in = new File(full, "x"); in.mkdirs();   // (a folder with something in it where the file would be written: the write fails)
            hush(); Tablet.nap(600); hush(); ok(!Sounds.silent() && Sounds.muted(Sounds.MUSIC) && !new File(Tablet.files, "meet/hush").exists(), "no room: the music alone is mute (" + k + "): " + Sounds.all());
            if (k >= 3) { in.delete(); full.delete(); hush(); ok(till(1_500, Sounds::silent), "room again: all of it is mute (" + k + ")"); if (k == 4) in.mkdirs(); if (k == 5) { Tablet.kill(main.pid); main = Tablet.start(Tablet.PKG); } }
            if (k != 5) unhush(); ok(undone(), "undone (" + k + ")"); Tablet.still(); ok(was.equals(Sounds.room()), "as it was, with no note of it on the storage (" + k + "): was " + was + ", is " + Sounds.room()); in.delete(); full.delete(); new File(Tablet.files, "meet/hush").delete();
        }
        // closed by him: from that tap on nothing mutes the tablet
        undone(); try { new File(Tablet.files, "closed").createNewFile(); } catch (Exception e) { throw new RuntimeException(e); }
        ok(!hush() && !Sounds.silent(), "his kill switch: nothing mutes the tablet after it"); new File(Tablet.files, "closed").delete();
        int none = 0; for (int s : seen) if (s == 0) none++; System.out.println("  " + most + " meetings' silences, " + (seen.length - none) + " of " + seen.length + " of the ways");
    }
    static void empty(File d) { File[] fs = d.listFiles(); if (fs != null) for (File f : fs) { if (f.isDirectory()) empty(f); f.delete(); } }

    // ------------------------------------------------------------------------------------------------ the meetings
    /** the house: takes the pieces, writes them down (saved), and keeps what it was told in order */
    static final class Home implements Tablet.House {
        static final class M { final TreeMap<Integer, long[]> got = new TreeMap<>(); boolean on; int n = -1, twice; long ms; String why = "", by = ""; @Override public String toString() { StringBuilder b = new StringBuilder(); for (long[] p : got.values()) b.append(p[0]).append('+').append(p[1]).append(' '); return b.toString(); } }
        final Map<String, M> all = new LinkedHashMap<>(); final List<String> heard = new ArrayList<>(); final List<String> wrong = new ArrayList<>();
        private static String w(String s, String k) { Matcher m = Pattern.compile("\"" + k + "\":\"?([^\",}]*)").matcher(s); return m.find() ? m.group(1) : ""; }
        private static String q(String s, String k) { Matcher m = Pattern.compile("[?&]" + k + "=([^&]*)").matcher(s); return m.find() ? m.group(1) : ""; }
        @Override public synchronized Object[] post(String path, byte[] b, String type) {
            if (path.equals("farida/meet")) {
                String j = new String(b, StandardCharsets.UTF_8), id = w(j, "id"), op = w(j, "op"); if (!type.startsWith("application/json") || !id.matches("[0-9a-f]{12}")) wrong.add(j);
                heard.add(op + " " + id); M m = all.get(id);
                if (op.equals("start")) { if (m == null) all.put(id, m = new M()); m.on = true; m.by = w(j, "why"); }
                else if (op.equals("drop")) { all.remove(id); return new Object[] { 200, "{\"ok\":1}" }; }
                else if (m == null) return new Object[] { 404, "{\"error\":\"unknown\"}" };
                if (op.equals("end")) { m.on = false; m.n = Integer.parseInt(w(j, "n")); m.ms = Long.parseLong(w(j, "ms")); m.why = w(j, "why"); }
                return new Object[] { 200, "{\"ok\":1,\"saved\":\"" + saved(m) + "\",\"state\":\"" + (m.on ? "on" : "writing") + "\"}" };
            }
            String id = q(path, "id"); int k = Integer.parseInt(q(path, "n")); M m = all.get(id); heard.add("p" + k + " " + id);
            if (!path.startsWith("farida/meet/piece?") || !type.equals("audio/wav") || b.length < 60 || b[0] != 'R' || b[20] != 0x11 || b.length > 1_100_000) wrong.add(path + " " + type + " " + b.length);
            if (m == null) return new Object[] { 404, "{\"error\":\"unknown\"}" };
            long ms = Long.parseLong(q(path, "ms")), blocks = (b.length - 60) / 256; if (Math.abs(blocks * 505 / 16 - ms) > 1 || ms < 5_000 || ms > 30_000) wrong.add("length " + path + " " + b.length);
            if (m.got.put(k, new long[] { Long.parseLong(q(path, "at")), ms }) != null) m.twice++;
            return new Object[] { 200, "{\"got\":" + k + ",\"saved\":\"" + saved(m) + "\"}" };
        }
        private static String saved(M m) { int k = 0; while (m.got.containsKey(k)) k++; return k == 0 ? "" : k == 1 ? "0" : "0-" + (k - 1); }
        synchronized M m(String id) { return all.get(id); }
        synchronized boolean whole(String id) { M m = all.get(id); return m != null && !m.on && m.n >= 0 && m.got.size() == m.n; }
        synchronized int count(String s) { int c = 0; for (String h : heard) if (h.equals(s)) c++; return c; }
    }
    static short[] talk(int sec, boolean silent) {   // two seconds of a voice, a breath of quiet, and so on; or an empty room
        short[] b = new short[sec * 16_000]; Random r = new Random(4);
        for (int i = 0; i < b.length; i++) {
            double t = i / 16_000.0, u = t % 2.7, v = 0; boolean on = !silent && u < 2;
            if (on) { double f = 130 + 25 * Math.sin(t * 2.1); for (int h = 1; h < 12; h++) v += Math.sin(2 * Math.PI * f * h * t) / h * (h == 4 || h == 5 ? 2 : 1); v *= 2_600 * (.55 + .45 * Math.sin(2 * Math.PI * 4 * t)); }
            b[i] = (short) Math.max(-32_000, Math.min(32_000, v + r.nextGaussian() * 25));
        }
        return b;
    }
    static String start(String by) { return (String) Tablet.call(main, "Meet", "start", main.app, by); }
    static String stop(String why) { return (String) Tablet.call(main, "Meet", "stop", why); }
    static String state() { return (String) Tablet.call(main, "Meet", "state"); }
    static String word() { return (String) Tablet.call(main, "Meet", "word"); }
    static long num(String s, String k) { Matcher m = Pattern.compile("\"" + k + "\":(\\d+)").matcher(s); return m.find() ? Long.parseLong(m.group(1)) : -1; }
    static String id(String s) { Matcher m = Pattern.compile("\"id\":\"([0-9a-f]{12})\"").matcher(s); return m.find() ? m.group(1) : ""; }
    static String page() { synchronized (Tablet.page) { return Tablet.page.isEmpty() ? "" : Tablet.page.get(Tablet.page.size() - 1); } }
    static boolean off() { return page().contains("\"on\":0"); }
    static void go(long ms) { Tablet.speed(50); Tablet.nap(ms); Tablet.speed(20); }
    static Proc recorder() { return Tablet.find(Tablet.PKG + ":meet"); }
    static String fresh() { Tablet.lit = true; Tablet.owner = true; Tablet.prefs.clear(); Tablet.page.clear(); Mic.how = ""; Sounds.fresh(false, true, false); Sounds.set(Sounds.NOTE, 0); Tablet.still(); return Sounds.room(); }

    /** all that must be true of a meeting that ended well: at home, on the tablet, and in the room */
    static void good(String what, String x, String why, String all, long ms, boolean holes) {
        final int near = holes ? 6_500 : 4_000;   // (a kill takes the last five seconds with it, and what was on its way to them)
        ok(till(15_000, MeetFlow::off), what + ": her page hears that it is over: " + page()); String s = state();
        ok(id(s).equals(x) && s.contains("\"why\":\"" + why + "\"") && Math.abs(num(s, "ms") - ms) < near, what + ": what she is told of it: " + s);
        ok(till(30_000, () -> home.whole(x)), what + ": all of it reached home: " + home.heard); Home.M m = home.m(x); if (m == null) return;
        ok(m.n == num(s, "n") && m.n > 0 && m.why.equals(why) && Math.abs(m.ms - ms) < near, what + ": how the house heard its end: n " + m.n + " " + m.why + " " + m.ms);
        long at = -1; boolean run = true; for (long[] p : m.got.values()) { run &= at < 0 ? p[0] < 15_000 : holes ? p[0] >= at - 1 : Math.abs(p[0] - at) <= 2; at = p[0] + p[1]; }   // (a busy machine starts the recorder late: that is told in its times)
        ok(run && at >= ms - near && at <= m.ms + 5_100, what + ": its pieces follow one another: " + at + " of " + ms + "/" + m.ms + " " + m);
        ok(till(9_000, () -> all.equals(Sounds.room())), what + ": the tablet sounds as it did: was " + all + ", is " + Sounds.all());
        ok(till(5_000, () -> !new File(Tablet.files, "meet/on").exists() && !new File(Tablet.files, "meet/hush").exists()) && new File(Tablet.files, "meet/" + x + "/0000.wav").exists(), what + ": its sound stays on the tablet, its marks don't");
        ok(till(9_000, () -> recorder() == null && Power.awake() == 0 && Tablet.NETS.isEmpty()), what + ": nothing of it stays awake (" + Power.awake() + ", " + Tablet.NETS.size() + ")");
        ok(home.wrong.isEmpty(), what + ": nothing wrong was sent: " + home.wrong); ok(word().equals("off.0"), what + ": her report: " + word());
    }

    static void meetings(String only) {
        Mic.talk = talk(27 * 4, false); Tablet.house = home = new Home(); fresh(); main = Tablet.start(Tablet.PKG); state();

        for (String s : "finger slipped two killed unheard stuck fell nonet battery closed forgotten stubborn busy".split(" ")) if (only.isEmpty() || only.contains(s)) { int was = bad; one(s); if (bad > was) System.out.println("  (in «" + s + "»)"); }
        ok(Tablet.log.stream().noneMatch(l -> l.startsWith("CRASH")), "nothing fell: " + Tablet.log);
    }
    static void one(String s) { switch (s) { case "finger": finger(); break; case "slipped": slipped(); break; case "two": two(); break; case "killed": killed(); break; case "unheard": unheard(); break; case "stuck": stuck(); break; case "fell": fell(); break; case "nonet": nonet(); break; case "battery": battery(); break; case "closed": closed(); break; case "forgotten": forgotten(); break; case "stubborn": stubborn(); break; case "busy": busy(); break; default: throw new RuntimeException(s); } }

    /** his finger, two minutes, his finger again; the screen goes dark in the middle, and everybody tries to make a sound */
    static void finger() {
        final String all = fresh(); long t = System.nanoTime(); String a = start("hold"); double took = (System.nanoTime() - t) / 1e6;
        ok(a.equals("ok") && took < 3_000, "a long press: «ok» at once (" + a + ", " + took + " ms)"); String x = id(state()); ok(!x.isEmpty() && "on".equals(start("hold")) && id(state()).equals(x), "a second press changes nothing");
        ok(till(4_000, () -> page().contains("\"mute\":1") && Sounds.silent()), "the whole tablet is silent, and her page knows: " + page()); Sounds.must = true; Sounds.heard = 0;
        go(20_000); ok(num(state(), "ms") > 12_000 && num(state(), "spms") > 6_000 && page().contains("\"on\":1"), "it hears: " + state()); int said = Tablet.page.size(); go(10_000); said = Tablet.page.size() - said; ok(said >= 10 && said <= 48, "her pen moves, four times a second at most (" + said + " in 10 s)");
        Tablet.call(main, "MainActivity", "power", true); Tablet.nap(3_000); said = Tablet.page.size(); go(30_000); said = Tablet.page.size() - said; ok(said <= 14, "in the dark almost nothing is said (" + said + " in 30 s)");
        Sounds.adjust(Sounds.MUSIC, 1); Sounds.set(Sounds.ALARM, 7); Sounds.set(Sounds.RING, 7); Sounds.filter(1); go(5_000); ok(state().contains("\"mute\":1") && Sounds.filter() == 3 && Sounds.muted(Sounds.MUSIC), "whatever anybody turned up is down again: " + Sounds.all());
        Tablet.call(main, "MainActivity", "power", false); go(25_000); ok(num(state(), "up") >= 2 && num(state(), "n") >= 3, "its pieces are already on their way: " + state()); ok(word().matches("on\\.1m\\.p\\d+\\.u\\d+"), "her report to the house: " + word()); ok(Sounds.heard == 0, "not one sound in all of it (" + Sounds.heard + ")");
        Sounds.must = false; long ms = num(state(), "ms"); t = System.nanoTime(); a = stop("hold"); took = (System.nanoTime() - t) / 1e6; ok(a.equals("ok") && took < 3_000, "a long press again: «ok» at once (" + took + " ms)");
        good("an ordinary one", x, "hold", all, ms, false); ok(Tablet.log.stream().filter(l -> l.startsWith("meet " + x.substring(0, 4))).count() <= 4, "a line at its start and its end: " + Tablet.log); ok("off".equals(stop("hold")), "nothing to stop");
    }

    /** a finger that slipped: not a trace */
    static void slipped() {
        final String all = fresh(); start("hold"); String y = id(state()); Tablet.nap(4_000); stop("hold"); ok(till(9_000, MeetFlow::off) && state().contains("\"why\":\"short\"") && num(state(), "n") == 0, "4 seconds were no meeting: " + state()); 
        ok(till(9_000, () -> home.m(y) == null && !new File(Tablet.files, "meet/" + y).exists() && !new File(Tablet.files, "meet/drops").exists() && all.equals(Sounds.room())), "no trace of it here or there, and the sounds are back: " + home.heard + " " + Sounds.all());
        fresh(); start("phone"); stop("phone"); ok(till(12_000, MeetFlow::off), "stopped before it began: " + page());  ok(till(9_000, () -> all.equals(Sounds.room())), "…the sounds are back: " + Sounds.all());
    }

    /** another one while the first is still being put away */
    static void two() {
        final String all = fresh(); start("hold"); String p = id(state()); go(40_000); long ms1 = num(state(), "ms"); stop("hold"); ok(till(9_000, MeetFlow::off), "the first is over"); start("voice"); String q = id(state()); ok(!q.isEmpty() && !q.equals(p), "a new one at once: " + state());
        ok(till(4_000, Sounds::silent), "silent"); Tablet.nap(3_000); Sounds.heard = 0; Sounds.must = true; go(40_000); ok(Sounds.heard == 0, "the end of the first doesn't un-mute the second (" + Sounds.heard + ")"); Sounds.must = false; long ms2 = num(state(), "ms"); Tablet.page.clear(); stop("phone");
        good("the second of two", q, "phone", all, ms2, false); ok(till(20_000, () -> home.whole(p)) && Math.abs(home.m(p).ms - ms1) < 4_000, "the first of two is whole at home too");
    }

    /** its recorder is killed in the middle: the same meeting goes on, with a hole */
    static void killed() {
        final String all = fresh(); start("hold"); String k = id(state()); go(45_000); Tablet.kill(recorder().pid); ok(till(20_000, () -> recorder() != null && num(page(), "ms") > 0 && page().contains("\"on\":1")), "killed: Android brings it back and it finds its meeting"); go(40_000);
        ok(id(state()).equals(k) && state().contains("\"err\":\"\""), "the same meeting: " + state()); long ms = num(state(), "ms"); stop("hold"); good("killed in the middle", k, "hold", all, ms, true);
    }

    /** what the recorder says never reaches her (a Huawei may hold it back in the dark): nobody kills it for that, its pieces go home, and its end is seen in its files */
    static void unheard() {
        final String all = fresh(); start("hold"); String x = id(state()); go(20_000); final int r = recorder().pid; Tablet.lost = true; Tablet.call(main, "MainActivity", "power", true); go(200_000);
        ok(recorder() != null && recorder().pid == r && id(state()).equals(x) && num(state(), "ms") > 180_000, "she hears nothing of it: it is left alone: " + state()); ok(num(state(), "n") >= 6 && num(state(), "up") >= 5, "…and its pieces go home: " + state());
        final long m0 = num(state(), "ms"); till(30_000, () -> num(state(), "ms") != m0); long ms = num(state(), "ms"); Tablet.call(main, "MainActivity", "power", false); stop("hold"); good("a recorder nobody hears", x, "hold", all, ms, true); Tablet.lost = false;
    }

    /** …but one that writes nothing either is ended by her hand, as «dead»: what it had is kept, and the tablet sounds again */
    static void stuck() {
        final String all = fresh(); start("hold"); String x = id(state()); go(40_000); long ms = num(state(), "ms"); Tablet.lost = true; Mic.how = "hangs"; Tablet.speed(8);
        for (int i = 0; i < 400 && !off(); i++) { File[] fs = new File(Tablet.files, "meet/" + x).listFiles(); if (fs != null) for (File f : fs) f.setLastModified(System.currentTimeMillis() - 60_000); Tablet.nap(500); }
        Tablet.speed(20); Mic.how = ""; good("a recorder that stands still", x, "dead", all, ms, true); Tablet.lost = false;
    }

    /** she herself falls in the middle (the page, the talk: all of her), and comes back */
    static void fell() {
        final String all = fresh(); start("hold"); String h = id(state()); go(35_000); Tablet.kill(main.pid); go(25_000); ok(recorder() != null && Sounds.silent(), "she fell: the recorder goes on and the tablet stays silent"); Tablet.page.clear(); main = Tablet.start(Tablet.PKG);
        ok(id(state()).equals(h) && state().contains("\"on\":1"), "back: she knows it before her page asks: " + state()); ok(till(6_000, () -> num(state(), "ms") > 55_000 && state().contains("\"mute\":1")), "…and where it is: " + state()); go(10_000); long ms = num(state(), "ms"); stop("hold"); good("she fell in the middle", h, "hold", all, ms, false);
    }

    /** the network goes for the whole of it, and comes back after it */
    static void nonet() {
        final String all = fresh(); Tablet.net(false); start("hold"); String o = id(state()); go(60_000); stop("hold"); ok(till(9_000, MeetFlow::off) && home.m(o) == null && word().matches("off\\.[1-9]"), "with no network it waits on the tablet: " + word()); Tablet.nap(4_000); ok(Power.awake() == 0 && Tablet.NETS.size() == 1, "…asleep, with an ear on the networks (" + Power.awake() + ", " + Tablet.NETS.size() + ")");
        Tablet.net(true); ok(till(40_000, () -> home.whole(o)), "a network comes: all of it goes at once"); ok(till(9_000, () -> word().equals("off.0") && Tablet.NETS.isEmpty()), "nothing waits any more: " + word());
    }

    /** the tablet is turned off and on in the middle */
    static void battery() {
        final String all = fresh(); start("hold"); String b = id(state()); go(50_000); long ms = num(state(), "ms"); Tablet.reboot(); ok(Sounds.silent(), "Android itself keeps the mute over a restart"); Tablet.page.clear(); main = Tablet.start(Tablet.PKG); good("the battery went in the middle", b, "dead", all, ms, true);
    }

    /** his kill switch */
    static void closed() {
        final String all = fresh(); start("hold"); String e = id(state()); go(40_000); long ms = num(state(), "ms"); try { new File(Tablet.files, "closed").createNewFile(); } catch (Exception z) { throw new RuntimeException(z); }
        long t1 = Tablet.now(); ok((Boolean) Tablet.call(main, "Meet", "quit"), "one was on"); Tablet.call(main, "Meet", "closing", 1_500L); t1 = Tablet.now() - t1; ok(!Sounds.master() && !Sounds.silent() && t1 <= 2_200, "closed by him: the tablet's sounds are his again at once (" + t1 + " ms) " + Sounds.all()); Tablet.nap(300);
        Tablet.stopService(); for (String name : new String[] { Tablet.PKG + ":meet", Tablet.PKG }) { Proc z = Tablet.find(name); if (z != null) Tablet.kill(z.pid); } go(5_000); ok(!Sounds.silent() && recorder() == null, "…and nothing of hers comes back: " + Sounds.all());
        new File(Tablet.files, "closed").delete(); Tablet.page.clear(); main = Tablet.start(Tablet.PKG); good("his kill switch", e, "quit", all, ms, true);
    }

    /** forgotten on, with her process gone for good: it ends by itself, and the tablet isn't left mute */
    static void forgotten() {
        final String all = fresh(); start("hold"); String f = id(state()); go(40_000); Mic.talk = talk(27, true); Tablet.kill(main.pid); Tablet.speed(150); boolean over = till(17 * 60_000L, () -> recorder() == null); Tablet.speed(20); ok(over, "a quarter of an hour of an empty room is its end");  ok(till(6_000, () -> all.equals(Sounds.room())), "nobody was there to un-mute the tablet: the recorder did: was " + all + ", is " + Sounds.all());
        Mic.talk = talk(27 * 4, false); Tablet.page.clear(); main = Tablet.start(Tablet.PKG); ok(till(20_000, () -> state().contains("\"why\":\"quiet\"")) && id(state()).equals(f) && till(60_000, () -> home.whole(f)), "she hears of it when she is back: " + state());
    }

    /** nothing opens over anything */
    static void busy() {
        fresh(); Tablet.away = true; ok("busy".equals(start("hold")), "a film is open"); Tablet.away = false; Tablet.installing = true; ok("busy".equals(start("hold")), "her new build is being put on"); Tablet.installing = false; ok(state().contains("\"on\":0") && Sounds.volume(Sounds.MUSIC) == 8, "…and nothing was touched");
    }

    /** a tablet that takes no notice of its owner: her page is told the truth, the music is mute at least, and it isn't asked for ever */
    static void stubborn() {
        final String all = fresh(); Sounds.stubborn = true; Sounds.orders = 0; start("hold"); String x = id(state()); go(100_000); int asked = Sounds.orders; ok(state().contains("\"mute\":0") && word().contains(".loud"), "she says that it isn't wholly silent: " + state() + " " + word());
        ok(Sounds.muted(Sounds.MUSIC) && asked >= 5 && asked < 12, "…the music is, and the tablet was asked " + asked + " times in 100 s"); long ms = num(state(), "ms"); stop("hold"); Sounds.stubborn = false; good("a tablet that takes no notice", x, "hold", all, ms, false);
    }

    /** the mic: taken, stuck, frozen, broken (its waits are on a real clock: this tablet's runs slower) */
    static void mic() {
        Mic.talk = talk(27 * 4, false); Tablet.house = home = new Home(); String all = fresh(); main = Tablet.start(Tablet.PKG); start("hold"); String x = id(state()); go(30_000); Tablet.speed(8); int k = Mic.opened;
        Mic.how = "zeros"; ok(till(14_000, () -> state().contains("\"err\":\"no sound\"")), "another app took the mic: she says so: " + state()); Tablet.nap(4_000); ok(Mic.opened == k + 1, "…and asks for it again (" + (Mic.opened - k) + ")"); Mic.how = ""; ok(till(6_000, () -> state().contains("\"err\":\"\"")), "it is back: " + state());
        k = Mic.opened; Mic.how = "hangs"; final int k1 = k; ok(till(90_000, () -> Mic.opened > k1), "a read that never comes back: the mic is opened again"); Mic.how = ""; ok(till(12_000, () -> state().contains("\"err\":\"\"")), "…and it hears: " + state());
        Tablet.nap(4_000); k = Mic.opened; long ms = num(state(), "ms"), t0 = Tablet.now(); Mic.frozen = 40_000; Tablet.nap(48_000); long went = Tablet.now() - t0; ok(Math.abs(num(state(), "ms") - ms - went) < 5_000 && Mic.opened == k, "frozen for 40 s: the times go on by the clock (" + (num(state(), "ms") - ms) + " of " + went + "), on the same mic");
        ms = num(state(), "ms"); stop("hold"); good("a mic with troubles", x, "hold", all, ms, true); long hole = 0, at = 0; for (long[] p : home.m(x).got.values()) { if (p[0] > at + 30_000 && hole < 45_000 && p[0] - at < 45_000) hole = p[0] - at; at = p[0] + p[1]; } ok(hole > 30_000, "…and its hole is where it was (" + home.m(x) + ")");
        // broken for good: half a minute of trying, then the end, and she says why
        all = fresh(); start("hold"); String y = id(state()); go(30_000); Tablet.speed(8); Mic.how = "fails"; ok(till(12_000, () -> state().contains("\"err\":\"mic\"")), "broken: she says so: " + state()); long t = System.nanoTime(); while (!off() && System.nanoTime() - t < 60e9) Tablet.nap(500);
        double s = (System.nanoTime() - t) / 1e9; ok(off() && state().contains("\"why\":\"mic\"") && id(state()).equals(y) && s > 25 && s < 45, "the mic is gone for good (" + s + " s): " + state()); final String was = all; ok(till(30_000, () -> home.whole(y)) && till(9_000, () -> was.equals(Sounds.room())), "what was heard before it is at home, and the sounds are back: " + Sounds.all());
        ok(Tablet.log.stream().noneMatch(l -> l.startsWith("CRASH")), "nothing fell: " + Tablet.log);
    }

    public static void main(String[] a) throws Exception {
        Tablet.app = new File(a[1]).toURI().toURL(); Tablet.files = new File(a[2]); empty(Tablet.files); Tablet.files.mkdirs();
        if (a[0].equals("sounds")) sounds(a.length > 3 ? Integer.parseInt(a[3]) : 200); else if (a[0].equals("mic")) mic(); else meetings(a.length > 3 ? a[3] : "");
        System.out.println(a[0] + ": " + n + " checks, " + bad + " failed"); System.exit(bad == 0 ? 0 : 1);
    }
}
