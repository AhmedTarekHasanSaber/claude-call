package com.claudecall.farida;

import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.BatteryManager;
import android.util.Base64;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.TreeMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/** 24.28 (Dec 22, he said: «تنزل whisper علي التابلت بحيث يلقط الكلام ٢٤ ساعه من مايك التابلت و يحوله ل text و يطور
 *  بيه ال app لما يكون فاضي … عشان فريده تتعلم من ال context اللي حواليها»): her page (listen.js) cuts the speech out of
 *  her mic (no silence, not her own voice) and hands each piece here; it waits in her own files (hear/, ≤ 300 MB, the
 *  oldest dropped) and is written down by Whisper (WhisperCore) only while she is idle and on the charger; the sound is
 *  deleted the moment it is written down. The words go back to the page (take), which sends them to the NAS's memory.
 *  The model (Whisper small, k2-fsa's int8 export, ~360 MB) comes once from the NAS (which keeps it; on-prem first),
 *  over the house Wi-Fi only (never Tailscale / mobile data), into her files. Nothing leaves the tablet. */
final class Hear {
    // Dec 22: the Egyptian fine-tune (IbrahimAmin's, Apache-2.0) in the same format: 44.7 % word errors vs 56.7 %
    static final String[] FILES = {"egy-encoder.int8.onnx", "egy-decoder.int8.onnx", "egy-tokens.txt"};
    static final long[] MIN_SIZE = {50_000_000L, 50_000_000L, 300_000L};   // a file smaller than this didn't finish
    static final long Q_MAX = 300L * 1024 * 1024;   // ≈ 2.6 h of speech
    static final int CHUNK = 16000 * 28;            // pieces of the same people joined up to 28 s (Whisper reads 30 s)
    static final long UNLOAD_MS = 5 * 60_000L;
    /** Dec 23, «شوف بتقفل لوحدها ليه و حل المشكله دي»: writing down took the whole tablet's memory (3 GB for ten seconds of talk, 7 for
     *  twenty-eight; WhisperCore kept every word's caches) and Android closed her, every time she was quiet on the charger:
     *  not one piece was ever written. It never runs inside her own process again; the pieces wait. */
    static final boolean IN_HER = false;

    private static Context app;
    private static File dir, qdir;
    private static volatile String model = "none";   // none | dl N% | ready | err: …
    private static volatile boolean idle, dlBusy;
    private static WhisperCore core;
    private static long lastUse;
    private static int done, dropped, failed;
    private static double msPerSec = -1;
    private static final List<JSONObject> out = new ArrayList<>();
    private static Thread worker;
    /** build 153 (Dec 29, «فريده صوتها بيقطع جامد مؤخرا عالتابلت»): what waits is counted ONCE, on a thread of its own, and kept in memory. The page used to
     *  have every file listed and measured each 10 s, in the middle of her talk too; with the store full (300 MB, thousands of pieces) that held the page
     *  2.3 s (`stall-2352.listen-109`) and her voice ran dry. Nothing the page calls here may touch the disk. */
    private static final TreeMap<String, Long> held = new TreeMap<>();   // (its lock guards heldBytes too)
    private static volatile long heldBytes;
    private static ExecutorService disk;

    static synchronized void init(Context c) {
        if (app != null) return;
        app = c.getApplicationContext();
        dir = new File(app.getFilesDir(), "whisper"); dir.mkdirs();
        qdir = new File(app.getFilesDir(), "hear"); qdir.mkdirs();
        File[] have = dir.listFiles();   // an older model's files go (only the current FILES stay)
        if (have != null) for (File f : have) if (!java.util.Arrays.asList(FILES).contains(f.getName()) && !f.getName().endsWith(".part")) f.delete();
        if (haveModel()) model = "ready";
        disk = Executors.newSingleThreadExecutor(r -> { Thread t = new Thread(r, "hear-disk"); t.setDaemon(true); t.setPriority(Thread.MIN_PRIORITY); return t; });
        disk.execute(Hear::count);
        worker = new Thread(Hear::loop, "hear"); worker.setDaemon(true); worker.setPriority(Thread.MIN_PRIORITY); worker.start();
    }

    private static boolean haveModel() {
        for (int i = 0; i < FILES.length; i++) { File f = new File(dir, FILES[i]); if (!f.exists() || f.length() < MIN_SIZE[i]) return false; }
        return true;
    }

    /** the page: get the model from the NAS now (the house Wi-Fi only; once; resumes where it stopped) */
    static void fetch() {
        if (dlBusy || haveModel() || app == null) return;
        dlBusy = true;
        new Thread(() -> {
            try {
                String base = Nas.base(app);
                if (base.isEmpty() || Nas.viaTs(base) || !Nas.onNetOf(app, base)) { model = "none"; return; }   // not home

                for (int i = 0; i < FILES.length; i++) {
                    File f = new File(dir, FILES[i]);
                    if (f.exists() && f.length() >= MIN_SIZE[i]) continue;
                    File part = new File(dir, FILES[i] + ".part");
                    download(base + "/farida/whisper/" + FILES[i], part, i);
                    if (part.length() < MIN_SIZE[i]) throw new Exception("short " + FILES[i]);
                    if (!part.renameTo(f)) throw new Exception("rename");
                }
                model = "ready";
                Diag.add("hear: Whisper is on the tablet");
            } catch (Throwable t) {
                model = "err: " + t.getClass().getSimpleName() + " " + String.valueOf(t.getMessage()).replaceAll("[^A-Za-z0-9 ._-]", "").trim();
                Diag.add("hear: the model didn't come: " + t);
            } finally { dlBusy = false; }
        }, "hear-dl").start();
    }

    private static void download(String url, File part, int idx) throws Exception {
        long have = part.exists() ? part.length() : 0;
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(20000); c.setReadTimeout(60000);
        c.setRequestProperty("X-Farida-Key", Nas.key(app));
        if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
        int code = c.getResponseCode();
        if (code == 416) { c.disconnect(); return; }   // already whole
        if (code == 503) { c.disconnect(); throw new Exception("the NAS is still getting it"); }
        if (code != 200 && code != 206) { c.disconnect(); throw new Exception("http " + code); }
        if (code == 200) have = 0;
        long total = have + Math.max(0, c.getContentLengthLong());
        try (InputStream in = c.getInputStream(); OutputStream o = new FileOutputStream(part, have > 0)) {
            byte[] b = new byte[1 << 16]; int n; long got = have, shown = 0;
            while ((n = in.read(b)) > 0) {
                o.write(b, 0, n); got += n;
                if (total > 0 && got - shown > 4_000_000) { shown = got; model = "dl" + (idx + 1) + "/" + FILES.length + "-" + (got * 100 / total); }
            }
        } finally { c.disconnect(); }
    }

    /** the page: one piece of speech (16 kHz mono PCM16, base64), who was in front (person ids), when it began (ms) */
    static boolean put(String b64, String who, long at) {
        try {
            byte[] pcm = Base64.decode(b64, Base64.DEFAULT);
            if (pcm.length < 3200 || pcm.length > 16000 * 2 * 30) return false;
            String w = String.valueOf(who).replaceAll("[^A-Za-z0-9_,-]", "");
            if (w.length() > 120) w = w.substring(0, 120);
            File f = new File(qdir, at + "_" + (w.isEmpty() ? "-" : w) + ".pcm");
            disk.execute(() -> {
                try (FileOutputStream o = new FileOutputStream(f)) { o.write(pcm); }
                catch (Throwable t) { Diag.add("hear put: " + t); f.delete(); gone(f); return; }
                keep(f, pcm.length); trim();
                synchronized (Hear.class) { Hear.class.notifyAll(); }
            });
            return true;
        } catch (Throwable t) { Diag.add("hear put: " + t); return false; }
    }

    private static File[] queue() {
        File[] fs = qdir.listFiles((d, n) -> n.endsWith(".pcm"));
        if (fs == null) return new File[0];
        Arrays.sort(fs, (a, b) -> a.getName().compareTo(b.getName()));
        return fs;
    }

    private static void count() { for (File f : queue()) keep(f, f.length()); }
    private static void keep(File f, long n) { synchronized (held) { Long was = held.put(f.getName(), n); heldBytes += n - (was == null ? 0 : was); } }
    private static void gone(File f) { synchronized (held) { Long was = held.remove(f.getName()); if (was != null) heldBytes -= was; } }

    /** the oldest go when the store is full (by the names in memory: their first part is the time) */
    private static void trim() {
        while (heldBytes > Q_MAX) {
            String n; synchronized (held) { if (held.isEmpty()) return; n = held.firstKey(); }
            File f = new File(qdir, n); if (f.delete()) dropped++; gone(f);
        }
    }

    static void idle(boolean on) { idle = on; if (on) synchronized (Hear.class) { Hear.class.notifyAll(); } }

    private static boolean charging() {
        try {
            Intent b = app.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            int s = b == null ? -1 : b.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
            return s == BatteryManager.BATTERY_STATUS_CHARGING || s == BatteryManager.BATTERY_STATUS_FULL;
        } catch (Throwable t) { return false; }
    }

    private static void loop() {
        while (true) {
            try {
                File[] fs = IN_HER && idle ? queue() : new File[0];
                if (fs.length == 0 || !"ready".equals(model) || !charging()) {
                    if (core != null && System.currentTimeMillis() - lastUse > UNLOAD_MS) { core.close(); core = null; }   // her memory back
                    synchronized (Hear.class) { Hear.class.wait(30_000); }
                    continue;
                }
                if (core == null) {
                    core = new WhisperCore(new File(dir, FILES[0]), new File(dir, FILES[1]), new File(dir, FILES[2]), "ar", 2);
                }
                // the oldest pieces of the same people, joined up to 28 s (one Whisper pass reads 30 s)
                String who = who(fs[0]); long at = at(fs[0]);
                List<File> take = new ArrayList<>(); int bytes = 0;
                for (File f : fs) {
                    if (!who(f).equals(who) || bytes + f.length() > CHUNK * 2L) break;
                    take.add(f); bytes += (int) f.length();
                }
                if (take.isEmpty()) take.add(fs[0]);
                float[] pcm = new float[bytes / 2]; int k = 0;
                for (File f : take) {
                    byte[] b = new byte[(int) f.length()];
                    try (FileInputStream in = new FileInputStream(f)) { int o = 0, n; while (o < b.length && (n = in.read(b, o, b.length - o)) > 0) o += n; }
                    ByteBuffer bb = ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN);
                    while (bb.remaining() >= 2 && k < pcm.length) pcm[k++] = bb.getShort() / 32768f;
                }
                long t0 = System.currentTimeMillis();
                String text;
                try { text = core.transcribe(pcm); }
                catch (Throwable t) { failed++; text = ""; Diag.add("hear: Whisper failed: " + t); }
                long ms = System.currentTimeMillis() - t0; lastUse = System.currentTimeMillis();
                double sec = pcm.length / 16000.0;
                if (sec > 0) msPerSec = msPerSec < 0 ? ms / sec : msPerSec * 0.8 + ms / sec * 0.2;
                for (File f : take) { f.delete(); gone(f); }   // the sound is gone once written down
                done += take.size();
                if (text.replaceAll("[^\\p{L}]", "").length() >= 4) {
                    JSONObject j = new JSONObject();
                    j.put("at", at / 1000.0); j.put("t", text);
                    JSONArray w = new JSONArray(); if (!who.equals("-")) for (String p : who.split(",")) if (!p.isEmpty()) w.put(p);
                    j.put("who", w);
                    synchronized (out) { out.add(j); while (out.size() > 400) out.remove(0); }
                }
            } catch (InterruptedException e) {
                return;
            } catch (Throwable t) {
                failed++; Diag.add("hear loop: " + t);
                try { Thread.sleep(60_000); } catch (InterruptedException e) { return; }
            }
        }
    }

    private static String who(File f) { String n = f.getName(); int u = n.indexOf('_'); return u < 0 ? "-" : n.substring(u + 1, n.length() - 4); }
    private static long at(File f) { try { return Long.parseLong(f.getName().substring(0, f.getName().indexOf('_'))); } catch (Exception e) { return System.currentTimeMillis(); } }

    /** the page: the words written down since the last take (and they leave the tablet's memory) */
    static String take() {
        synchronized (out) { JSONArray a = new JSONArray(out); out.clear(); return a.toString(); }
    }

    /** the page's heartbeat: model . queued s . pieces done . dropped . failed . ms per s */
    static String state() {
        long sum = heldBytes; String m = model.startsWith("err") ? "err" : model;
        return m + "." + (sum / 32000) + "." + done + "." + dropped + "." + failed + "." + (msPerSec < 0 ? -1 : Math.round(msPerSec));
    }
}
