// Farida 2: her ears (he said Dec 19: «عايزها تسمعني و تتفاعل معايا»). The ONE mic of the page while her app is open
// (senses.js reads its loudness from here instead of opening its own), with the WebView's echo cancellation, noise
// suppression and gain control. Everything stays on the tablet: 20 ms frames (320 samples at 16 kHz, through the
// phone's own clean-up chain GeminiLive.micChain) go into an 8 s ring buffer, and a small energy + zero-crossing VAD
// (design §4) says when someone speaks. talk.js opens a Gemini Live session on that and sends the pre-roll first,
// so the words said before the session was up are not lost. Nothing is sent anywhere from here.
(function () {
  "use strict";
  const RATE = 16000, FRAME = 320, RING = 400;   // 20 ms frames, 8 s
  const ring = new Array(RING);                  // Int16Array frames; frame #n lives at n % RING
  const subs = { start: [], end: [], frame: [] };
  let acc = new Float32Array(0), resamplePos = 0, srcRate = RATE;
  const vad = { floor: null, hist: [], speech: false, startN: 0, lastSpeechN: 0 };

  const Ears = window.Ears = {
    state: "off",          // off | on | no (<reason>)
    n: 0,                  // frames heard so far (the next frame's number)
    level: 0, floor: .01,  // linear rms of the last frame / the room's hum (for senses.js)
    db: -100, floorDb: -60,
    speaking: false, lastSpeech: 0, boost: 0,   // boost: extra dB needed while she talks (her own voice in the room)
    on(evt, fn) { (subs[evt] || []).push(fn); },
    /** frames [from, to) joined (clamped to what the ring still holds) */
    frames(from, to) {
      from = Math.max(from, Ears.n - RING + 1, 0); to = Math.min(to == null ? Ears.n : to, Ears.n);
      if (to <= from) return new Int16Array(0);
      const out = new Int16Array((to - from) * FRAME);
      for (let i = from; i < to; i++) out.set(ring[i % RING], (i - from) * FRAME);
      return out;
    },
    oldest() { return Math.max(0, Ears.n - RING + 1); },
    /** test / fallback hook: Float32 samples at `rate` go through the same path as the mic */
    push(samples, rate) { feed(samples, rate || RATE); },
    start,
  };

  function emit(evt, a) { for (const f of subs[evt]) { try { f(a); } catch (e) { console.warn("ears " + evt, e); } } }

  // the mic's samples (any rate) → 16 kHz 20 ms frames (a linear resampler: the Huawei WebView may refuse 16 kHz)
  function feed(x, rate) {
    if (rate !== srcRate) { srcRate = rate; resamplePos = 0; acc = new Float32Array(0); }
    let y = x;
    if (rate !== RATE) {
      const step = rate / RATE, out = [];
      let p = resamplePos;
      while (p < x.length - 1) { const i = Math.floor(p), f = p - i; out.push(x[i] * (1 - f) + x[i + 1] * f); p += step; }
      resamplePos = p - x.length;
      y = Float32Array.from(out);
    }
    const all = new Float32Array(acc.length + y.length); all.set(acc); all.set(y, acc.length);
    let o = 0;
    while (all.length - o >= FRAME) { frame(all.subarray(o, o + FRAME)); o += FRAME; }
    acc = all.slice(o);
  }

  function frame(f) {
    const pcm = new Int16Array(FRAME);
    let sq = 0, zc = 0, prev = 0;
    for (let i = 0; i < FRAME; i++) {
      const s = Math.max(-1, Math.min(1, f[i]));
      pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff; sq += s * s;
      if (i && (s >= 0) !== (prev >= 0)) zc++; prev = s;
    }
    const n = Ears.n;
    ring[n % RING] = pcm; Ears.n = n + 1;
    const rms = Math.sqrt(sq / FRAME), db = 20 * Math.log10(Math.max(rms, 1e-5)), zcr = zc / FRAME;
    Ears.level = rms; Ears.db = db;
    // the room's floor (dB): down fast, up slow
    if (vad.floor === null) vad.floor = Math.min(db, -45);
    vad.floor += (db < vad.floor ? .1 : .002) * (db - vad.floor);
    Ears.floorDb = vad.floor; Ears.floor = Math.pow(10, vad.floor / 20);
    const sp = db > vad.floor + 9 + Ears.boost && db > -50 && zcr >= .02 && zcr <= .35;
    vad.hist.push(sp ? n : -1); if (vad.hist.length > 10) vad.hist.shift();
    if (sp) vad.lastSpeechN = n;
    if (!vad.speech) {
      const hits = vad.hist.filter((x) => x >= 0);
      if (hits.length >= 8) {   // 160 of the last 200 ms are speech: someone talks; the pre-roll starts 400 ms before
        vad.speech = true; Ears.speaking = true; Ears.lastSpeech = Date.now();
        vad.startN = Math.max(Ears.oldest(), hits[0] - 20);
        emit("start", { from: vad.startN, at: n });
      }
    } else {
      if (sp) Ears.lastSpeech = Date.now();
      if (n - vad.lastSpeechN >= 20) {   // 400 ms hangover
        vad.speech = false; Ears.speaking = false;
        const ms = (vad.lastSpeechN - vad.startN - 20 + 1) * 20;
        emit("end", { from: vad.startN, to: n, ms: ms, burst: ms >= 300 });
      }
    }
    emit("frame", n);
  }
  Ears.burstMs = () => vad.speech ? (Ears.n - 1 - vad.startN - 20 + 1) * 20 : 0;

  // ---- the mic
  const WORKLET = `class EarsTap extends AudioWorkletProcessor {
    constructor(){ super(); this.b = new Float32Array(2048); this.n = 0; }
    process(inputs){ const ch = inputs[0] && inputs[0][0]; if (!ch) return true;
      for (let i = 0; i < ch.length; i++) { this.b[this.n++] = ch[i]; if (this.n === this.b.length) { this.port.postMessage(this.b.slice(0)); this.n = 0; } }
      return true; } }
  registerProcessor('ears-tap', EarsTap);`;
  let ctx = null, retry = 0;
  async function start() {
    if (Ears.state === "on" || Ears.state === "starting") return;
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { Ears.state = "no (not on this page)"; return; }
    Ears.state = "starting";
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      try { ctx = new AudioContext({ sampleRate: RATE }); } catch (e) { ctx = new AudioContext(); }   // some WebViews refuse 16 kHz
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      const src = ctx.createMediaStreamSource(stream);
      const GL = window.GeminiLive, chain = GL && GL.micChain ? GL.micChain(ctx) : null;
      if (chain) src.connect(chain.input);
      const out = chain ? chain.output : src, rate = ctx.sampleRate;
      if (ctx.audioWorklet) {
        await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" })));
        const node = new AudioWorkletNode(ctx, "ears-tap");
        node.port.onmessage = (e) => feed(e.data, rate);
        out.connect(node);
      } else {   // old WebView: the deprecated processor still works
        const sp = ctx.createScriptProcessor(2048, 1, 1);
        sp.onaudioprocess = (e) => feed(e.inputBuffer.getChannelData(0).slice(0), rate);
        const mute = ctx.createGain(); mute.gain.value = 0;
        out.connect(sp); sp.connect(mute); mute.connect(ctx.destination);
      }
      stream.getAudioTracks().forEach((t) => t.addEventListener("ended", () => { Ears.state = "no (mic ended)"; setTimeout(start, 5000); }));
      Ears.state = "on"; retry = 0;
      setInterval(() => { if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {}); }, 5000);
    } catch (e) {
      Ears.state = "no (" + (e.name || e) + ")";   // no mic permission: she just doesn't hear; tried again later
      setTimeout(start, Math.min(300000, 30000 * Math.pow(2, retry++)));
    }
  }
  if (!/[?&]noears/.test(location.search)) setTimeout(start, 300);
})();
