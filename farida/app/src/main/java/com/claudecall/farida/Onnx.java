package com.claudecall.farida;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtSession;
import android.content.Context;
import android.net.Uri;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.util.Base64;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/** Build 14: her face and hand models run here, in Android's own ONNX Runtime (MIT), not in the WebView (Dec 20: both
 *  onnxruntime-web builds crashed Huawei's WebView renderer while loading, so she never knew anyone). The page keeps all
 *  its own steps (faces-core.js, hands-core.js); only `session.run` comes here: float32 tensors in and out as base64
 *  (little-endian). Models are read from her assets (vendor/*.onnx) only; nothing leaves the tablet. */
final class Onnx {
    private static volatile OrtEnvironment env;
    private static final Map<String, OrtSession> S = new java.util.concurrent.ConcurrentHashMap<>();   // read with no lock: her name's sound never waits for a hand model that loads

    /** one that is loaded is answered with no lock (build 92: a load that hangs doesn't stop a new line) */
    static String load(Context c, String name) {
        OrtSession s = S.get(String.valueOf(name)); if (s == null) return load1(c, name);
        try { return ok(s); } catch (Throwable t) { return "err: " + t.getClass().getSimpleName() + " " + t.getMessage(); }
    }

    private static final Map<String, java.util.concurrent.locks.ReentrantLock> L = new java.util.concurrent.ConcurrentHashMap<>();   // one at a time for each model; who waits 6 s behind a load that hangs is told so, and doesn't hang too

    private static String load1(Context c, String name) {
        java.util.concurrent.locks.ReentrantLock k = null;
        try {
            if (!name.matches("[a-z0-9-]+\\.onnx")) return "err: name";
            final java.util.concurrent.locks.ReentrantLock l = L.computeIfAbsent(name, x -> new java.util.concurrent.locks.ReentrantLock());
            if (!l.tryLock(6, java.util.concurrent.TimeUnit.SECONDS)) return "err: its load hangs"; k = l;
            if (S.containsKey(name)) return ok(S.get(name));
            synchronized (Onnx.class) { if (env == null) env = OrtEnvironment.getEnvironment(); }
            final boolean guest = name.startsWith("room-");   // build 97: the map of the room is there for a game only (hide and seek)
            if (guest) {   // 90 MB and more: not when the tablet has none to spare (Android would close what lies behind her, then herself)
                android.app.ActivityManager.MemoryInfo mi = new android.app.ActivityManager.MemoryInfo(); ((android.app.ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(mi);
                long mb = (mi.availMem - mi.threshold) >> 20; if (mi.lowMemory || mb < 250) { Diag.add("onnx " + name + ": not loaded, " + mb + " MB to spare"); return "err: memory " + mb; }
            }
            byte[] m;
            try (InputStream in = c.getAssets().open("vendor/" + name)) {
                ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n;
                while ((n = in.read(b)) > 0) o.write(b, 0, n);
                m = o.toByteArray();
            }
            OrtSession.SessionOptions so = new OrtSession.SessionOptions();
            so.setIntraOpNumThreads(name.startsWith("oww-") ? 1 : 2);   // her name's two are tiny
            try { so.addConfigEntry("session.intra_op.allow_spinning", "0"); } catch (Throwable ignored) { }   // build 76: they run beside the page now: a waiting thread sleeps
            so.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT);
            if (guest) { so.setCPUArenaAllocator(false); so.setMemoryPatternOptimization(false); }   // what a look needs is given back after it (94 MB, not 120)
            OrtSession s = env.createSession(m, so);
            S.put(name, s);
            return ok(s);
        } catch (Throwable t) {
            Diag.add("onnx load " + name + ": " + t);
            return "err: " + t.getClass().getSimpleName() + " " + t.getMessage();
        } finally { if (k != null) k.unlock(); }
    }

    /** build 97: a guest model goes when its game is over. On the thread that runs it (line: «looks»), so never under a look that is on */
    static String free(String name) {
        if (!String.valueOf(name).startsWith("room-")) return "err: name";
        OrtSession s = S.remove(name); if (s != null) try { s.close(); } catch (Throwable t) { Diag.add("onnx free " + name + ": " + t); }
        return "ok";
    }

    private static String ok(OrtSession s) throws Exception {
        JSONObject j = new JSONObject();
        j.put("inputs", new JSONArray(s.getInputNames()));
        j.put("outputs", new JSONArray(s.getOutputNames()));
        return j.toString();
    }

    // Build 76 (Dec 23): THE MODELS' OWN LINE. `run` below is asked by the page itself, and a page that asks Java stands still until the answer
    // comes: a look at a face or a hand (3 to 6 a second with somebody in front) held her ears, her answers and her voice for 0.1 to 1.4 s each
    // (measured on the tablet: two stops of more than 0.1 s every second). So a message port goes from here straight to her worker
    // (faces-worker.js lineOrt): the page hands a frame over and goes on. Two threads: what she sees, and her name's sound (it never waits
    // behind a face). A question = lines: number, load | run, the model, its input, dims, f32 | u8 | u8n (bytes, u8n = 0..1), then base64;
    // the answer = number, ok | err, then one line an output (name;dims;base64 of float32).
    private static HandlerThread line;
    private static ExecutorService looks, sounds;
    private static WebMessagePort mine;
    // build 92 (Dec 24): the page asks for a new line when the old one went silent: its questions still waiting are dropped, and a thread that has hung in one for long is left behind
    private static volatile int lines;
    private static int left;   // threads left behind: a few at most, then she stays without a line (a thread each five minutes for ever would be a leak)
    private static final java.util.concurrent.atomic.AtomicLongArray since = new java.util.concurrent.atomic.AtomicLongArray(2);   // looks, sounds: when the one it is at began (0 = free)

    private static ExecutorService one(final String name, final int nice) {
        return Executors.newSingleThreadExecutor(r -> new Thread(() -> { try { android.os.Process.setThreadPriority(nice); } catch (Throwable ignored) { } r.run(); }, name));
    }

    /** on Android's own thread: a new line for this page (the old one, if any, closes) */
    static void line(WebView w, String origin) {
        if (line == null) { line = new HandlerThread("models-line"); line.start(); looks = one("models-looks", 4); sounds = one("models-sounds", 0); }
        final int nth = ++lines; final long t = android.os.SystemClock.elapsedRealtime(), l = since.get(0), q = since.get(1);
        if (l != 0 && t - l > 8000 && left < 8) { left++; Diag.add("models line " + nth + ": a look hung for " + (t - l) / 1000 + " s, a new thread"); looks.shutdown(); looks = one("models-looks", 4); since.set(0, 0); }
        if (q != 0 && t - q > 8000 && left < 8) { left++; Diag.add("models line " + nth + ": a sound hung for " + (t - q) / 1000 + " s, a new thread"); sounds.shutdown(); sounds = one("models-sounds", 0); since.set(1, 0); }
        final Context c = w.getContext().getApplicationContext(); final Handler ui = new Handler(Looper.getMainLooper());
        if (mine != null) { try { mine.close(); } catch (Throwable ignored) { } mine = null; }
        WebMessagePort[] p = w.createWebMessageChannel(); mine = p[0];
        p[0].setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
            @Override public void onMessage(final WebMessagePort port, WebMessage m) {
                final String s = m == null ? null : m.getData(); if (s == null) return;
                final String[] h = s.split("\n", 7); if (h.length < 3) return;
                final int k = h[2].startsWith("oww-") ? 1 : 0;
                (k == 1 ? sounds : looks).execute(() -> {
                    if (nth != lines) return;
                    final long t0 = android.os.SystemClock.elapsedRealtime(); since.set(k, t0);
                    String o; try { o = h[1].equals("load") ? loaded(load(c, h[2])) : h[1].equals("free") ? loaded(free(h[2])) : run(h); } catch (Throwable x) { o = "err\n" + x.getClass().getSimpleName() + " " + x.getMessage(); }
                    since.compareAndSet(k, t0, 0);
                    final String out = h[0] + "\n" + o;
                    ui.post(() -> { try { port.postMessage(new WebMessage(out)); } catch (Throwable x) { /* the page is gone */ } });
                });
            }
        }, new Handler(line.getLooper()));
        w.postWebMessage(new WebMessage("farida-models", new WebMessagePort[]{ p[1] }), Uri.parse(origin));
    }

    private static String loaded(String r) { return r.startsWith("err") ? "err\n" + r : "ok"; }

    private static String run(String[] h) throws Exception {
        if (h.length < 7) return "err\nshort";
        OrtSession s = S.get(h[2]);
        if (s == null) return "err\nnot loaded";
        String[] ds = h[4].split(","); long[] dims = new long[ds.length]; for (int i = 0; i < ds.length; i++) dims[i] = Long.parseLong(ds[i]);
        byte[] raw = Base64.decode(h[6], Base64.NO_WRAP);
        FloatBuffer fb;
        if (h[5].equals("f32")) fb = ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer();
        else {
            float[] f = new float[raw.length]; float k = h[5].equals("u8n") ? 1f / 255f : 1f;
            for (int i = 0; i < f.length; i++) f[i] = (raw[i] & 255) * k;
            fb = FloatBuffer.wrap(f);
        }
        try (OnnxTensor in = OnnxTensor.createTensor(env, fb, dims); OrtSession.Result r = s.run(java.util.Collections.singletonMap(h[3], in))) {
            StringBuilder o = new StringBuilder("ok");
            for (Map.Entry<String, ai.onnxruntime.OnnxValue> e : r) {
                OnnxTensor t = (OnnxTensor) e.getValue(); FloatBuffer x = t.getFloatBuffer();
                ByteBuffer bb = ByteBuffer.allocate(x.remaining() * 4).order(ByteOrder.LITTLE_ENDIAN); bb.asFloatBuffer().put(x);
                o.append('\n').append(e.getKey()).append(';'); long[] sh = t.getInfo().getShape();
                for (int i = 0; i < sh.length; i++) o.append(i == 0 ? "" : ",").append(sh[i]);
                o.append(';').append(Base64.encodeToString(bb.array(), Base64.NO_WRAP));
            }
            return o.toString();
        }
    }

    /** feeds = {inputName: {dims: [..], b64: float32 LE}} → {outputName: {dims, b64}}, or {"err": ...} */
    static String run(String name, String feedsJson) {
        OrtSession s = S.get(name);
        if (s == null) return "{\"err\":\"not loaded\"}";
        Map<String, OnnxTensor> in = new HashMap<>();
        try {
            JSONObject f = new JSONObject(feedsJson);
            for (java.util.Iterator<String> it = f.keys(); it.hasNext(); ) {
                String k = it.next(); JSONObject t = f.getJSONObject(k);
                JSONArray d = t.getJSONArray("dims"); long[] dims = new long[d.length()];
                for (int i = 0; i < dims.length; i++) dims[i] = d.getLong(i);
                byte[] raw = Base64.decode(t.getString("b64"), Base64.NO_WRAP);
                FloatBuffer fb = ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer();
                in.put(k, OnnxTensor.createTensor(env, fb, dims));
            }
            JSONObject out = new JSONObject();
            try (OrtSession.Result r = s.run(in)) {
                for (Map.Entry<String, ai.onnxruntime.OnnxValue> e : r) {
                    OnnxTensor t = (OnnxTensor) e.getValue();
                    FloatBuffer fb = t.getFloatBuffer();
                    ByteBuffer bb = ByteBuffer.allocate(fb.remaining() * 4).order(ByteOrder.LITTLE_ENDIAN);
                    bb.asFloatBuffer().put(fb);
                    JSONObject o = new JSONObject();
                    o.put("dims", new JSONArray(t.getInfo().getShape()));
                    o.put("b64", Base64.encodeToString(bb.array(), Base64.NO_WRAP));
                    out.put(e.getKey(), o);
                }
            }
            return out.toString();
        } catch (Throwable t) {
            return "{\"err\":" + JSONObject.quote(t.getClass().getSimpleName() + " " + t.getMessage()) + "}";
        } finally {
            for (OnnxTensor t : in.values()) t.close();
        }
    }
}
