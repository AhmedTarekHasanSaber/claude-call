package com.claudecall.farida;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A meeting's folder on the tablet (build 85), files/meet/<id>/: its pieces NNNN.wav, «list» (a line for each: its number, where it starts, how long
 * it is, how much of it is speech, in ms), «meta» (when it began and how it ended), «why» (it was ordered to end) and «post» (what the NAS has
 * heard of it). Files and never her settings: two processes work on it, each on its own files: the recorder (":meet") writes the pieces, list
 * and meta, her own process why and post. The piece being written is NNNN_<its start>.part: what a kill leaves of it becomes a piece like the others
 * (mend). Small files are written only when something happens, never by the clock: the tablet's storage is slow and wears. (No Android here.)
 */
final class MeetBook {
    static final Pattern ID = Pattern.compile("[0-9a-f]{12}");
    static final int LEAST = 159;                       // blocks: no piece is under 5 s (a shorter end is filled with quiet)
    static final long SHORT = 20_000, TALK = 1_000;     // under 20 s of sound, or 1 s of speech in all, it was no meeting
    static final long GO_ON = 3 * 60_000;               // the recorder was killed: back within 3 min it is the same meeting
    private static final long DAY = 86_400;             // s
    private static final Pattern PART = Pattern.compile("(\\d{4,5})_(\\d{1,9})\\.part"), KV = Pattern.compile("\"([a-z]+)\":(?:\"([^\"]*)\"|(-?\\d+))"),
            LINE = Pattern.compile("(\\d+) (\\d+) (\\d+) (\\d+)");

    static String name(int n) { return String.format(java.util.Locale.US, "%04d.wav", n); }

    static byte[] bytes(File f) {
        try (FileInputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream o = new ByteArrayOutputStream((int) Math.max(64, f.length())); byte[] b = new byte[65536]; int n;
            while ((n = in.read(b)) > 0) o.write(b, 0, n);
            return o.toByteArray();
        } catch (IOException e) { return null; }
    }
    static String text(File f) { byte[] b = bytes(f); return b == null ? "" : new String(b, StandardCharsets.UTF_8); }
    /** whole or not at all: a new file beside it, then its name */
    static boolean write(File f, String s) {
        File t = new File(f.getPath() + ".new");
        try (FileOutputStream o = new FileOutputStream(t)) { o.write(s.getBytes(StandardCharsets.UTF_8)); o.getFD().sync(); } catch (IOException e) { t.delete(); return false; }   // (on the storage itself: how the sounds were must outlive a power cut)
        return t.renameTo(f);
    }

    /** a small flat JSON of numbers and plain words (key, value, key, value…) */
    static boolean put(File f, Object... kv) {
        StringBuilder b = new StringBuilder("{");
        for (int i = 0; i + 1 < kv.length; i += 2) {
            b.append(i > 0 ? "," : "").append('"').append(kv[i]).append("\":");
            if (kv[i + 1] instanceof Number) b.append(kv[i + 1]); else b.append('"').append(String.valueOf(kv[i + 1]).replaceAll("[\"\\\\\\p{Cntrl}]", "")).append('"');
        }
        return write(f, b.append("}").toString());
    }
    static Map<String, String> read(File f) { return parse(text(f)); }
    static Map<String, String> parse(String s) {
        Map<String, String> m = new HashMap<>(); Matcher x = KV.matcher(s);
        while (x.find()) m.put(x.group(1), x.group(2) != null ? x.group(2) : x.group(3));
        return m;
    }
    static long num(Map<String, String> m, String k) { try { return Long.parseLong(m.get(k)); } catch (RuntimeException e) { return 0; } }
    static String word(Map<String, String> m, String k) { String s = m.get(k); return s == null ? "" : s; }

    /** the pieces, in order: {number, start, length, speech} */
    static List<long[]> list(File dir) {
        List<long[]> l = new ArrayList<>(); String s = text(new File(dir, "list"));
        for (String line : s.substring(0, s.lastIndexOf('\n') + 1).split("\n")) {   // (a line cut in its middle has no end: it never happened)
            Matcher m = LINE.matcher(line);
            if (m.matches() && Long.parseLong(m.group(1)) == l.size()) l.add(new long[] { l.size(), Long.parseLong(m.group(2)), Long.parseLong(m.group(3)), Long.parseLong(m.group(4)) });
        }
        return l;
    }
    static void add(File dir, int n, long at, long ms, long sp) throws IOException {
        try (FileOutputStream o = new FileOutputStream(new File(dir, "list"), true)) { o.write((n + " " + at + " " + ms + " " + sp + "\n").getBytes(StandardCharsets.UTF_8)); }
    }

    /** what a kill left open: its whole blocks become a piece (filled with quiet up to 5 s); under a second of it, nothing */
    static void mend(File dir) throws IOException {
        File[] fs = dir.listFiles(); if (fs == null) return;
        for (File f : fs) {
            Matcher m = PART.matcher(f.getName());
            if (!m.matches()) { if (f.getName().endsWith(".new")) f.delete(); continue; }
            int n = Integer.parseInt(m.group(1)), have = (int) ((f.length() - Ima.HEAD) / Ima.BLOCK), listed = list(dir).size();
            if (n > listed || n < listed - 1 || (n == listed && have < 32)) { f.delete(); continue; }
            int blocks = Math.max(LEAST, have);
            try (RandomAccessFile o = new RandomAccessFile(f, "rw")) {
                o.setLength(Ima.HEAD + (long) have * Ima.BLOCK); o.setLength(Ima.HEAD + (long) blocks * Ima.BLOCK);   // (a block of zeros is a block of quiet)
                o.seek(0); o.write(Ima.head(blocks));
            }
            // (how much of it was speech went with the process: all of it, so a real meeting is never thrown away for that)
            if (n == listed) add(dir, n, Long.parseLong(m.group(2)), Ima.ms(blocks), Ima.ms(have));
            if (!f.renameTo(new File(dir, name(n)))) throw new IOException("rename");
        }
        // (a power cut may take the list's last line and leave the piece)
        for (List<long[]> l = list(dir); new File(dir, name(l.size())).length() > Ima.HEAD; l = list(dir)) {
            long[] p = l.isEmpty() ? new long[4] : l.get(l.size() - 1); long ms = Ima.ms((new File(dir, name(l.size())).length() - Ima.HEAD) / Ima.BLOCK);
            add(dir, l.size(), p[1] + p[2], ms, ms);
        }
    }

    /** nothing of its sound is here yet: it begins now */
    static boolean fresh(File dir) {
        File[] fs = dir.listFiles();
        if (fs != null) for (File f : fs) if (f.getName().equals("list") || f.getName().endsWith(".part") || f.getName().endsWith(".wav")) return false;
        return true;
    }
    /** the last time the recorder wrote anything here (wall clock, ms) */
    static long touched(File dir) {
        long t = 0; File[] fs = dir.listFiles();
        if (fs != null) for (File f : fs) { String n = f.getName(); if (!n.equals("post") && !n.equals("why")) t = Math.max(t, f.lastModified()); }
        return t;
    }

    /** it is over: the reason and the length are written, and a meeting that wasn't one loses its sound at once. → «end» or «drop» */
    static String end(File dir, String why, long ms, long now) {
        Map<String, String> m = read(new File(dir, "meta"));
        long sound = 0, talk = 0, last = 0; List<long[]> l = list(dir);
        for (long[] p : l) { sound += p[2]; talk += p[3]; last = p[1] + p[2]; }
        if (ms <= 0) ms = last;
        boolean drop = Math.min(sound, ms) < SHORT || talk < TALK;
        if (drop && !"mic".equals(why)) why = "short";      // («mic» stays: he is told that she couldn't hear, not that he was too quick)
        put(new File(dir, "meta"), "id", dir.getName(), "at", num(m, "at"), "by", word(m, "by"), "boot", num(m, "boot"), "el", num(m, "el"),
                "st", drop ? "drop" : "end", "ms", ms, "sp", talk, "n", drop ? 0 : l.size(), "why", why, "end", now);
        if (drop) sweep(dir);
        return drop ? "drop" : "end";
    }
    /** the sound goes, the few words about it stay (the NAS may still have to hear «forget it») */
    private static void sweep(File dir) {
        File[] fs = dir.listFiles();
        if (fs != null) for (File f : fs) if (f.getName().endsWith(".wav") || f.getName().endsWith(".part") || f.getName().equals("list")) f.delete();
    }
    static void delete(File dir) { File[] fs = dir.listFiles(); if (fs != null) for (File f : fs) f.delete(); dir.delete(); }

    static List<File> all(File root) {
        List<File> l = new ArrayList<>(); File[] fs = root.listFiles();
        if (fs != null) for (File f : fs) if (ID.matcher(f.getName()).matches() && f.isDirectory()) l.add(f);
        return l;
    }
    /** the sound stays on the tablet 7 days after its meeting, then it goes (one whose words never reached home waits a month) */
    static int clean(File root, long now, String on) {
        int gone = 0;
        for (File d : all(root)) {
            if (d.getName().equals(on)) continue;
            Map<String, String> m = read(new File(d, "meta")); long t = Math.max(num(m, "end"), num(m, "at")); if (t == 0) t = touched(d) / 1000;
            boolean home = num(read(new File(d, "post")), "done") == 1;
            if (now - t > (home ? 7 : 30) * DAY) { delete(d); gone++; }
        }
        return gone;
    }

    // «forget it», kept till the NAS has heard it
    static synchronized List<String> drops(File root) {
        List<String> l = new ArrayList<>(); Matcher m = ID.matcher(text(new File(root, "drops")));
        while (m.find()) if (!l.contains(m.group())) l.add(m.group());
        return l;
    }
    static synchronized void drop(File root, String id, boolean heard) {
        List<String> l = drops(root); if (heard ? !l.remove(id) : l.contains(id)) return;
        if (!heard) l.add(id);
        if (l.isEmpty()) new File(root, "drops").delete(); else write(new File(root, "drops"), String.join("\n", l) + "\n");
    }
}
