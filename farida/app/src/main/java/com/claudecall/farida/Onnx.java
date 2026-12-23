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

    static synchronized String load(Context c, String name) {
        try {
            if (!name.matches("[a-z0-9-]+\\.onnx")) return "err: name";
            if (S.containsKey(name)) return ok(S.get(name));
            if (env == null) env = OrtEnvironment.getEnvironment();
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
            OrtSession s = env.createSession(m, so);
            S.put(name, s);
            return ok(s);
        } catch (Throwable t) {
            Diag.add("onnx load " + name + ": " + t);
            return "err: " + t.getClass().getSimpleName() + " " + t.getMessage();
        }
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

    private static ExecutorService one(final String name, final int nice) {
        return Executors.newSingleThreadExecutor(r -> new Thread(() -> { try { android.os.Process.setThreadPriority(nice); } catch (Throwable ignored) { } r.run(); }, name));
    }

    /** on Android's own thread: a new line for this page (the old one, if any, closes) */
    static void line(WebView w, String origin) {
        if (line == null) { line = new HandlerThread("models-line"); line.start(); looks = one("models-looks", 4); sounds = one("models-sounds", 0); }
        final Context c = w.getContext().getApplicationContext(); final Handler ui = new Handler(Looper.getMainLooper());
        if (mine != null) { try { mine.close(); } catch (Throwable ignored) { } mine = null; }
        WebMessagePort[] p = w.createWebMessageChannel(); mine = p[0];
        p[0].setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
            @Override public void onMessage(final WebMessagePort port, WebMessage m) {
                final String s = m == null ? null : m.getData(); if (s == null) return;
                final String[] h = s.split("\n", 7); if (h.length < 3) return;
                (h[2].startsWith("oww-") ? sounds : looks).execute(() -> {
                    String o; try { o = h[1].equals("load") ? loaded(load(c, h[2])) : run(h); } catch (Throwable t) { o = "err\n" + t.getClass().getSimpleName() + " " + t.getMessage(); }
                    final String out = h[0] + "\n" + o;
                    ui.post(() -> { try { port.postMessage(new WebMessage(out)); } catch (Throwable t) { /* the page is gone */ } });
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
