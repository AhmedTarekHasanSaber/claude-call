package com.claudecall.farida;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtSession;
import android.content.Context;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/** Build 14: her face and hand models run here, in Android's own ONNX Runtime (MIT), not in the WebView (Dec 20: both
 *  onnxruntime-web builds crashed Huawei's WebView renderer while loading, so she never knew anyone). The page keeps all
 *  its own steps (faces-core.js, hands-core.js); only `session.run` comes here: float32 tensors in and out as base64
 *  (little-endian). Models are read from her assets (vendor/*.onnx) only; nothing leaves the tablet. */
final class Onnx {
    private static OrtEnvironment env;
    private static final Map<String, OrtSession> S = new HashMap<>();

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
            so.setIntraOpNumThreads(2);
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

    /** feeds = {inputName: {dims: [..], b64: float32 LE}} → {outputName: {dims, b64}}, or {"err": ...} */
    static String run(String name, String feedsJson) {
        OrtSession s;
        synchronized (Onnx.class) { s = S.get(name); }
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
