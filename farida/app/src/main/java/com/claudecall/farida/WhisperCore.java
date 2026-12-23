package com.claudecall.farida;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtSession;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStreamReader;
import java.nio.FloatBuffer;
import java.nio.LongBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** 24.28 (Dec 22, he said: «تنزل whisper علي التابلت بحيث يلقط الكلام ٢٤ ساعه من مايك التابلت و يحوله ل text … لما يكون
 *  فاضي … عشان فريده تتعلم من ال context اللي حواليها»): Whisper on the tablet, in Android's own ONNX Runtime (the one her
 *  face models use), with the k2-fsa sherpa-onnx export (encoder: mel → cross k/v; decoder: tokens + self k/v cache).
 *  Plain Java (no Android classes) so it is tested on a desktop JVM against sherpa-onnx itself (tests/WhisperCoreTest).
 *  Audio in: 16 kHz mono float, at most 30 s; text out (Arabic, greedy, no timestamps). Nothing leaves the tablet here. */
final class WhisperCore implements AutoCloseable {
    static final int SR = 16000, N_FFT = 400, HOP = 160, N_MELS = 80, FRAMES = 3000, MAX_TOKENS = 200;
    private final OrtEnvironment env;
    private final OrtSession enc, dec;
    private final Map<Integer, byte[]> vocab = new HashMap<>();
    private final long sot, transcribe, noTs, eot, lang;
    private final int nLayer, nState, nCtx;
    private final float[][] mel = melFilters();
    private final float[] win = new float[N_FFT];
    private final boolean[] suppress;

    WhisperCore(File encoder, File decoder, File tokens, String language, int threads) throws Exception {
        env = OrtEnvironment.getEnvironment();
        OrtSession.SessionOptions so = new OrtSession.SessionOptions();
        so.setIntraOpNumThreads(Math.max(1, threads));
        so.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT);
        so.setCPUArenaAllocator(false); so.setMemoryPatternOptimization(false);   // memory back after every run, not kept
        so.addConfigEntry("session.disable_prepacking", "1");
        enc = env.createSession(encoder.getPath(), so);
        dec = env.createSession(decoder.getPath(), so);
        Map<String, String> m = enc.getMetadata().getCustomMetadata();
        sot = Long.parseLong(m.get("sot")); transcribe = Long.parseLong(m.get("transcribe"));
        noTs = Long.parseLong(m.get("no_timestamps")); eot = Long.parseLong(m.get("eot"));
        nLayer = Integer.parseInt(m.get("n_text_layer")); nState = Integer.parseInt(m.get("n_text_state"));
        nCtx = Integer.parseInt(m.get("n_text_ctx"));
        String[] codes = m.get("all_language_codes").split(","), toks = m.get("all_language_tokens").split(",");
        long l = -1;
        for (int i = 0; i < codes.length; i++) if (codes[i].equals(language)) l = Long.parseLong(toks[i]);
        if (l < 0) throw new IllegalArgumentException("language " + language);
        lang = l;
        int nv = Integer.parseInt(m.get("n_vocab"));
        suppress = new boolean[nv];
        for (String s : m.getOrDefault("non_speech_tokens", "").split(",")) if (!s.isEmpty()) { int t = Integer.parseInt(s); if (t < nv) suppress[t] = true; }
        for (long t = eot + 1; t < nv; t++) suppress[(int) t] = true;   // the special tokens (sot, languages, tasks, timestamps)
        try (BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(tokens), StandardCharsets.UTF_8))) {
            String line;
            while ((line = r.readLine()) != null) {
                int sp = line.lastIndexOf(' ');
                if (sp <= 0) continue;
                try { vocab.put(Integer.parseInt(line.substring(sp + 1).trim()), Base64.getDecoder().decode(line.substring(0, sp))); }
                catch (IllegalArgumentException e) { /* a token that isn't base64: skipped */ }
            }
        }
        for (int i = 0; i < N_FFT; i++) win[i] = (float) (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N_FFT));   // periodic Hann
    }

    /** 16 kHz mono samples (≤ 30 s) → the words */
    String transcribe(float[] pcm) throws Exception {
        float[] feats = logMel(pcm);
        OnnxTensor melT = OnnxTensor.createTensor(env, FloatBuffer.wrap(feats), new long[]{1, N_MELS, FRAMES});
        Map<String, OnnxTensor> ein = new HashMap<>(); ein.put("mel", melT);
        OrtSession.Result er = enc.run(ein);
        OnnxTensor ck = (OnnxTensor) er.get(0), cv = (OnnxTensor) er.get(1);
        long[] cacheShape = {nLayer, 1, nCtx, nState};
        int cacheN = nLayer * nCtx * nState;
        OnnxTensor sk = OnnxTensor.createTensor(env, FloatBuffer.allocate(cacheN), cacheShape);
        OnnxTensor sv = OnnxTensor.createTensor(env, FloatBuffer.allocate(cacheN), cacheShape);
        long[] start = {sot, lang, transcribe, noTs};
        List<Long> out = new ArrayList<>();
        long[] cur = start; long offset = 0;
        try {
            for (int step = 0; step < MAX_TOKENS; step++) {
                OnnxTensor tt = OnnxTensor.createTensor(env, LongBuffer.wrap(cur), new long[]{1, cur.length});
                OnnxTensor off = OnnxTensor.createTensor(env, LongBuffer.wrap(new long[]{offset}), new long[]{1});
                Map<String, OnnxTensor> in = new HashMap<>();
                in.put("tokens", tt); in.put("in_n_layer_self_k_cache", sk); in.put("in_n_layer_self_v_cache", sv);
                in.put("n_layer_cross_k", ck); in.put("n_layer_cross_v", cv); in.put("offset", off);
                OrtSession.Result dr = dec.run(in);
                tt.close(); off.close();
                OnnxTensor logits = (OnnxTensor) dr.get(0);
                long[] ls = logits.getInfo().getShape();
                FloatBuffer lb = logits.getFloatBuffer();
                int V = (int) ls[2], base = (int) ((ls[1] - 1) * V);
                int best = -1; float bv = Float.NEGATIVE_INFINITY;
                for (int v = 0; v < V; v++) {
                    if (v != eot && (v < suppress.length && suppress[v])) continue;
                    if (step == 0 && v == eot) continue;   // never an empty answer at once (Whisper's own rule)
                    float x = lb.get(base + v); if (x > bv) { bv = x; best = v; }
                }
                // Dec 23, «شوف بتقفل لوحدها ليه»: the step before's caches go AT ONCE (12 layers x 448 x 768 floats, 33 MB a word). They
                // were kept till the end: ten seconds of talk took 3 GB, twenty-eight took 7, and the tablet closed her every
                // time she was quiet on the charger. memory_test.js keeps this.
                sk.close(); sv.close();
                sk = (OnnxTensor) dr.get(1); sv = (OnnxTensor) dr.get(2);
                logits.close();
                offset += cur.length;
                if (best < 0 || best == eot || offset >= nCtx - 1) break;
                out.add((long) best);
                if (repeats(out)) break;   // a looping answer (noise): stop
                cur = new long[]{best};
            }
        } finally {
            sk.close(); sv.close(); ck.close(); cv.close(); melT.close();
        }
        return text(out);
    }

    /** the same 4+ tokens three times in a row at the end: Whisper is looping */
    static boolean repeats(List<Long> t) {
        int n = t.size();
        for (int k = 1; k <= 8; k++) {
            if (n < 3 * k || (k < 4 && n < 12)) continue;
            boolean same = true;
            for (int i = 0; i < k && same; i++) same = t.get(n - 1 - i).equals(t.get(n - 1 - k - i)) && t.get(n - 1 - i).equals(t.get(n - 1 - 2 * k - i));
            if (same) return true;
        }
        return false;
    }

    String text(List<Long> toks) {
        java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
        for (long t : toks) { byte[] x = vocab.get((int) t); if (x != null) b.write(x, 0, x.length); }
        return new String(b.toByteArray(), StandardCharsets.UTF_8).trim();
    }

    /** Whisper's log-mel: 30 s padded, STFT 400 / 160 (centred, reflect), slaney mel 80, log10, top - 8, (x + 4) / 4 */
    float[] logMel(float[] pcm) {
        int n = SR * 30;
        float[] a = new float[n];
        System.arraycopy(pcm, 0, a, 0, Math.min(pcm.length, n));
        int pad = N_FFT / 2;
        float[] p = new float[n + 2 * pad];
        for (int i = 0; i < n; i++) p[i + pad] = a[i];
        for (int i = 0; i < pad; i++) { p[pad - 1 - i] = a[i + 1]; p[n + pad + i] = a[n - 2 - i]; }
        int bins = N_FFT / 2 + 1;
        float[] out = new float[N_MELS * FRAMES];
        double[] re = new double[N_FFT], im = new double[N_FFT], pw = new double[bins];
        double mx = -1e30;
        for (int f = 0; f < FRAMES; f++) {
            int o = f * HOP;
            for (int i = 0; i < N_FFT; i++) { re[i] = p[o + i] * win[i]; im[i] = 0; }
            dft(re, im, pw);
            for (int m = 0; m < N_MELS; m++) {
                double s = 0; float[] w = mel[m];
                for (int k = 0; k < bins; k++) if (w[k] != 0) s += w[k] * pw[k];
                double l = Math.log10(Math.max(s, 1e-10));
                out[m * FRAMES + f] = (float) l; if (l > mx) mx = l;
            }
        }
        float floor = (float) (mx - 8.0);
        for (int i = 0; i < out.length; i++) out[i] = (Math.max(out[i], floor) + 4f) / 4f;
        return out;
    }

    // a 400-point DFT (not a power of two): precomputed twiddles, power of the first 201 bins
    private static final double[] COS = new double[N_FFT], SIN = new double[N_FFT];
    static { for (int i = 0; i < N_FFT; i++) { COS[i] = Math.cos(2 * Math.PI * i / N_FFT); SIN[i] = Math.sin(2 * Math.PI * i / N_FFT); } }
    private static void dft(double[] re, double[] im, double[] pw) {
        for (int k = 0; k < pw.length; k++) {
            double r = 0, j = 0;
            for (int t = 0, idx = 0; t < N_FFT; t++, idx = (idx + k) % N_FFT) { r += re[t] * COS[idx]; j -= re[t] * SIN[idx]; }
            pw[k] = r * r + j * j;
        }
    }

    /** librosa.filters.mel(sr=16000, n_fft=400, n_mels=80) (slaney scale and norm), as Whisper uses */
    static float[][] melFilters() {
        int bins = N_FFT / 2 + 1;
        double[] fft = new double[bins];
        for (int i = 0; i < bins; i++) fft[i] = (double) SR / N_FFT * i;
        double lo = hzToMel(0), hi = hzToMel(SR / 2.0);
        double[] pts = new double[N_MELS + 2];
        for (int i = 0; i < pts.length; i++) pts[i] = melToHz(lo + (hi - lo) * i / (N_MELS + 1));
        float[][] w = new float[N_MELS][bins];
        for (int m = 0; m < N_MELS; m++) {
            double l = pts[m], c = pts[m + 1], r = pts[m + 2], norm = 2.0 / (r - l);
            for (int k = 0; k < bins; k++) {
                double up = (fft[k] - l) / (c - l), down = (r - fft[k]) / (r - c);
                w[m][k] = (float) (Math.max(0, Math.min(up, down)) * norm);
            }
        }
        return w;
    }
    static double hzToMel(double f) {
        double fsp = 200.0 / 3, minLog = 1000.0, minLogMel = minLog / fsp, step = Math.log(6.4) / 27.0;
        return f >= minLog ? minLogMel + Math.log(f / minLog) / step : f / fsp;
    }
    static double melToHz(double m) {
        double fsp = 200.0 / 3, minLog = 1000.0, minLogMel = minLog / fsp, step = Math.log(6.4) / 27.0;
        return m >= minLogMel ? minLog * Math.exp(step * (m - minLogMel)) : fsp * m;
    }

    @Override public void close() { try { enc.close(); } catch (Exception e) { } try { dec.close(); } catch (Exception e) { } }
}
