// Gemini Live: real-time two-way voice conversation over WebSocket.
(function () {
  const WS = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=";

  const WORKLET = `
  class Mic extends AudioWorkletProcessor {
    constructor(){ super(); this.buf = new Int16Array(1600); this.n = 0; }
    process(inputs){
      const ch = inputs[0] && inputs[0][0];
      if (!ch) return true;
      let sum = 0;
      for (let i = 0; i < ch.length; i++) {
        const s = Math.max(-1, Math.min(1, ch[i])); sum += s*s;
        this.buf[this.n++] = s < 0 ? s * 0x8000 : s * 0x7fff;
        if (this.n === this.buf.length) { this.port.postMessage({pcm: this.buf.slice(0).buffer}); this.n = 0; }
      }
      this.port.postMessage({rms: Math.sqrt(sum / ch.length)});
      return true;
    }
  }
  registerProcessor('mic', Mic);`;

  function b64(buf) {
    const u = new Uint8Array(buf); let s = "";
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(s) {
    const bin = atob(s), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u.buffer;
  }

  // deep merge for opts.setupExtra: objects merge, anything else (arrays, `tools`) replaces
  function merge(a, b) {
    const o = Object.assign({}, a);
    for (const k of Object.keys(b || {})) {
      const v = b[k];
      if (v === undefined) continue;
      if (v === null) { delete o[k]; continue; }
      o[k] = k !== "tools" && v && typeof v === "object" && !Array.isArray(v) && o[k] && typeof o[k] === "object" && !Array.isArray(o[k]) ? merge(o[k], v) : v;
    }
    return o;
  }

  class GeminiLive {
    /** opts: {key, models[], voice, system, tools, onText(role,text), onLevel(who,v), onTool(call)->result, onTurnDone(), onError(msg), onReady()}
     *  Opt-ins (all off by default; the phone uses none of them, the tablet does):
     *  external: true = no getUserMedia here: the host feeds 16 kHz PCM16 with feed(buf) (one shared mic, a pre-roll)
     *  kick: null = begin() sends no opening text (he already spoke: the pre-roll is his turn)
     *  setupExtra(model) -> object deep-merged into the setup (a null value deletes a key; `tools` replaces)
     *  onTool may return {result, scheduling} (e.g. "SILENT") instead of a string
     *  resume: a session-resumption handle ("" = ask for handles without one); onResumeHandle(handle) gets the new ones
     *  onUsage(usageMetadata), url: the WebSocket endpoint instead of the key URL, micBoost: the gain instead of localStorage */
    constructor(opts) { this.o = opts; this.muted = !!opts.startMuted; this.sources = []; this.closed = false; }

    /** Opens the Gemini session without touching mic/speaker (can run while the phone is still ringing). */
    async connect() {
      const saved = localStorage.getItem("liveModel");
      const order = saved && this.o.models.includes(saved) ? [saved, ...this.o.models.filter((m) => m !== saved)] : [...this.o.models];
      const bad = this.o.avoid;   // the model that was just silent goes last on the retry
      if (bad && order.includes(bad)) { order.splice(order.indexOf(bad), 1); order.push(bad); }
      for (const m of order) {
        if (this.closed) return false;
        if (await this._connect(m)) { try { localStorage.setItem("liveModel", m); } catch (e) {} return true; }
        if (this.quotaHit) break;
      }
      return false;
    }
    /** Starts mic + speaker on an open session and lets the model speak first. */
    /** While it still rings: ask for the hello now and hold what comes back, so it plays the moment he answers. */
    prime() {
      if (this.closed || !this.ws || this.ws.readyState !== 1 || this.primed) return;
      this.held = []; this.primed = true;
      if (this.o.kick === null) return;
      this.ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text: this.o.kick || "(هو رفع السماعة دلوقتي ولسه ماقالش ولا كلمة. ابدأ إنت الكلام بصوتك على طول وقول الرسالة.)" }] }], turnComplete: true } }));
    }
    async begin() {
      if (this.closed) return false;
      await this._audio();
      if (this.closed) { this._release(); return false; }   // hung up while the mic was opening
      if (!this.ws || this.ws.readyState !== 1) return false;
      this.o.onReady && this.o.onReady(this.model);
      this.beganAt = performance.now();
      try { if (this.outCtx.state !== "running") await this.outCtx.resume(); } catch (e) {}   // answered from the notification: no tap in the page, the speaker may start paused
      if (this.primed) {
        const h = this.held || []; this.held = null; this.heldN = h.length;
        // the hello plays as ONE buffer (no joins between its pieces to crack or cut), then the rest of what came
        const chunks = [];
        const bare = h.map((m) => {
          const sc = m.serverContent, parts = sc && sc.modelTurn && sc.modelTurn.parts;
          if (!parts) return m;
          parts.forEach((p) => { if (p.inlineData && p.inlineData.data) chunks.push(new Int16Array(unb64(p.inlineData.data))); });
          return Object.assign({}, m, { serverContent: Object.assign({}, sc, { modelTurn: Object.assign({}, sc.modelTurn, { parts: parts.filter((p) => !(p.inlineData && p.inlineData.data)) }) }) });
        });
        if (chunks.length) {
          const all = new Int16Array(chunks.reduce((n, c) => n + c.length, 0)); let o = 0;
          chunks.forEach((c) => { all.set(c, o); o += c.length; });
          this.audioIn = (this.audioIn || 0) + chunks.length; this.firstAudioMs = Math.round(performance.now() - this.beganAt);
          this.busy = true; this._playPcm(all);
        }
        bare.forEach((m) => this._handle(m));
        return true;
      }
      if (this.o.kick === null) return true;   // no opening: he spoke first (opts.kick null)
      // Dec 28: the mic is already on here (unlike prime(), before it): a clientContent turn after mic audio is what the
      // native-audio models drop with 1007 «CONTENT_TYPE_AUDIO is not supported» a turn or two later (a call not primed, and
      // every reconnect, which is never primed: it dropped again 11 s later). The opening goes as realtime text, like say().
      this.ws.send(JSON.stringify({ realtimeInput: { text: this.o.kick || "(هو رفع السماعة دلوقتي ولسه ماقالش ولا كلمة. ابدأ إنت الكلام بصوتك على طول وقول الرسالة.)" } }));
      this.sentLast = { what: "kick", at: Date.now() };
      return true;
    }
    /** what came back, for a call that stayed silent */
    diag() { return { model: this.model, primed: !!this.primed, held: this.heldN || 0, helloSec: this.heldSec || 0, helloRms: this.heldRms || 0, helloBad: !!this.heldBad, reprimes: this.reprimes || 0, toolsWhilePrimed: this.toolsWhilePrimed || 0, repeatsDropped: this.repeatsDropped || 0, msgs: this.msgs || 0, txt: this.textOnly || 0, last: this.lastKeys || "", ws: this.ws ? this.ws.readyState : -1, ctx: this.outCtx ? this.outCtx.state : "" }; }
    async start() { return (await this.connect()) && (await this.begin()); }
    /** external mic (opts.external): one 16 kHz PCM16 chunk (ArrayBuffer / Int16Array) from the host; false = not sent */
    feed(pcm) {
      const buf = pcm && pcm.buffer && !(pcm instanceof ArrayBuffer) ? pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength) : pcm;
      this.micChunks = (this.micChunks || 0) + 1;
      if (!buf || this.muted || !this.ready || !this.ws || this.ws.readyState !== 1) return false;
      this.ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64(buf), mimeType: "audio/pcm;rate=16000" } } }));
      this._keep(buf);
      return true;
    }
    /** the Live API's «the mic stopped» (local silence): it ends his turn; the next feed() starts the audio again */
    endAudio() {
      if (this.ready && this.ws && this.ws.readyState === 1) { try { this.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } })); return true; } catch (e) {} }
      return false;
    }
    /** ms of model audio still queued to play. */
    get remainingMs() { return this.outCtx ? Math.max(0, (this.nextTime - this.outCtx.currentTime) * 1000) : 0; }

    async _audio() {
      if (!this.o.external) this.inCtx = new AudioContext({ sampleRate: 16000 });
      this.outCtx = new AudioContext({ sampleRate: 24000 });
      this.outGain = this.outCtx.createGain(); this.outGain.gain.value = 1.0;
      this.analyser = this.outCtx.createAnalyser(); this.analyser.fftSize = 256;
      this.outGain.connect(this.analyser); this.analyser.connect(this.outCtx.destination);
      this.nextTime = 0;
      if (this.o.external) { this._levelLoop(); return; }   // the host owns the mic and calls feed()
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: {
        echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1, voiceIsolation: true } });
      const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
      await this.inCtx.audioWorklet.addModule(url);
      const src = this.inCtx.createMediaStreamSource(this.stream);
      this.node = new AudioWorkletNode(this.inCtx, "mic");
      const chain = GeminiLive.micChain(this.inCtx, this.o.micBoost != null ? +this.o.micBoost : +(localStorage.getItem("micBoost2") || 1.6));
      src.connect(chain.input); chain.output.connect(this.node);
      this.node.port.onmessage = (e) => {
        if (e.data.rms !== undefined) {
          this.micMax = Math.max(this.micMax || 0, e.data.rms);
          this.o.onLevel && this.o.onLevel("me", this.muted ? 0 : e.data.rms); return; }
        this.micChunks = (this.micChunks || 0) + 1;
        if (!this.ready || !this.ws || this.ws.readyState !== 1) return;
        // muted = nothing goes out: setMuted told Gemini the mic is off (audioStreamEnd), so it ends his turn and
        // answers instead of waiting. Streaming digital silence instead (zeros) was followed by a 1011 drop that
        // ended the call the moment he muted (Dec 11).
        if (this.muted) return;
        this.ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64(e.data.pcm), mimeType: "audio/pcm;rate=16000" } } }));
        this._keep(e.data.pcm);
      };
      this._levelLoop();
    }

    /** The voice clean-up before Gemini hears it (shared: the tablet's own mic goes through the same chain).
     *  Returns {input, output} nodes on ctx. */
    static micChain(ctx, boost) {
      // clean + lift the voice before Gemini hears it: cut rumble, even out loud/quiet, then boost.
      // Quiet or far-away speech (phone on the table, speaker on) was the main reason it missed words.
      const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 90;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -42; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
      // 2.2 on top of the phone's own gain and the compressor clipped loud words, and the speech-to-text got them wrong
      const lift = ctx.createGain(); lift.gain.value = boost == null ? 1.6 : boost;
      const limit = ctx.createDynamicsCompressor();   // a ceiling: nothing reaches Gemini clipped
      limit.threshold.value = -3; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.001; limit.release.value = 0.1;
      hp.connect(comp); comp.connect(lift); lift.connect(limit);
      return { input: hp, output: limit };
    }

    _setup(model, s) {
      if (this.o.resume != null) s.sessionResumption = this.o.resume ? { handle: this.o.resume } : {};
      if (this.o.setupExtra) { const x = this.o.setupExtra(model); if (x) s = merge(s, x); }
      return s;
    }

    _connect(model) {
      return new Promise((resolve) => {
        let settled = false;
        const done = (v) => { if (!settled) { settled = true; resolve(v); } };
        this.ready = false;
        const ws = this.ws = new WebSocket(this.o.url || WS + encodeURIComponent(this.o.key));
        const timer = setTimeout(() => { try { ws.close(); } catch (e) {} done(false); }, 12000);
        ws.onopen = () => ws.send(JSON.stringify({ setup: this._setup(model, {
          model: "models/" + model,
          generationConfig: { responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: this.o.voice } } } },
          systemInstruction: { parts: [{ text: this.o.system }] },
          tools: this.o.tools,
          inputAudioTranscription: {}, outputAudioTranscription: {},
          realtimeInputConfig: { automaticActivityDetection: {
            startOfSpeechSensitivity: "START_SENSITIVITY_HIGH", endOfSpeechSensitivity: "END_SENSITIVITY_LOW",
            prefixPaddingMs: 300, silenceDurationMs: 850 } }   // 1100 felt slow: it answered long after he stopped
        }) }));
        ws.onmessage = async (ev) => {
          const txt = typeof ev.data === "string" ? ev.data : await ev.data.text();
          let m; try { m = JSON.parse(txt); } catch (e) { return; }
          if (m.setupComplete) {
            clearTimeout(timer); this.ready = true; this.model = model; done(true);
            return;
          }
          this._handle(m);
        };
        ws.onclose = (e) => {
          clearTimeout(timer);
          if (ws !== this.ws) { done(false); return; }   // an earlier model's socket closing late: not this session's problem
          const why = (e.reason || "") + " " + e.code;
          if (/quota|exhaust|rate|429|limit/i.test(why)) this.quotaHit = true;
          if (!this.ready) { console.warn("model failed", model, e.code, e.reason); this.lastError = e.reason || ("code " + e.code); done(false); return; }
          // `after`: the last thing sent besides the mic, and how long before the drop (Dec 27: 1007 twice mid-call, 1011 twice after a tap; to find what brings it)
          if (!this.closed) this.o.onError && this.o.onError({ after: this.sentLast ? this.sentLast.what + " " + (Date.now() - this.sentLast.at) + "ms" : "", code: e.code, reason: e.reason || "", quota: !!this.quotaHit });
        };
        ws.onerror = () => {};
      });
    }

    // his words as sound, kept from the end of Claude's talk until it answers (at most 30 s), so the page can write
    // them down better than the live transcript (he said Dec 17 «معظم الوقت بيكون غلط»: the live model's own
    // transcription of Egyptian Arabic): `onUtterance(chunks, start)` when Claude starts answering or calls a tool
    _keep(buf) {
      if (!this.o.onUtterance) return;
      const pcm = new Int16Array(buf);
      let sq = 0; for (let i = 0; i < pcm.length; i += 4) { const v = pcm[i] / 32768; sq += v * v; }
      const loud = Math.sqrt(sq / Math.ceil(pcm.length / 4)) > 0.02;
      if (this.speaking && !this.uttVoice) return;   // Claude's own voice coming back through the mic, not his
      if (!this.utt) this.utt = [];
      if (loud && !this.uttVoice) this.uttVoice = Date.now() - 300;
      this.utt.push(pcm);
      if (this.utt.length > 300) this.utt.shift();   // 30 s of 100 ms chunks
      if (!this.uttVoice && this.utt.length > 10) this.utt.shift();   // silence before he speaks: 1 s is enough
    }
    _uttEnd() {
      const u = this.utt, start = this.uttVoice; this.utt = []; this.uttVoice = 0;
      if (u && start && u.length >= 5 && this.o.onUtterance) { try { this.o.onUtterance(u, start); } catch (e) {} }
    }

    _handle(m) {
      this.msgs = (this.msgs || 0) + 1; this.lastKeys = Object.keys(m.serverContent || m).join(",");
      // letters that came as text and not as sound (the model's own thinking): what a silent call was busy with (Dec 28)
      for (const p of (m.serverContent && m.serverContent.modelTurn && m.serverContent.modelTurn.parts) || []) if (p.text) this.textOnly = (this.textOnly || 0) + p.text.length;
      if (this.held) {   // primed hello: keep it until he answers
        // the house's calls log (Dec 13, the decision call with no voice): the «hello» it made while ringing was a
        // submit_answer, not words, so nothing was held, and on answer the refusal + nudge cost seconds of silence.
        // Before he answers no tool may run: refuse at once and ask for the hello in words, which is then held
        if (m.toolCall && m.toolCall.functionCalls) {
        if (!this.busy) this._uttEnd();
          this.toolsWhilePrimed = (this.toolsWhilePrimed || 0) + 1;
          // Dec 21 (a call that said the message twice): the hello is already held (real speech), so «say it from the start» made it say it all again.
          // Tell it it was said, and drop whatever it says after (the rest of the turn it is in still comes).
          const said = (this.heldSamples || 0) >= 14400 && (this.heldN4 ? Math.sqrt(this.heldSq / this.heldN4) : 0) > 0.004;
          if (said) { if (this.heldTurnDone) this.dropRepeat = true; else this.dropNextTurn = true; this.repeatsDropped = this.repeatsDropped || 0; }
          const result = said ? "إنت قلت الكلام اللي معاك خلاص. ماتعيدوش ولا تلخصه ولا تقول حاجة دلوقتي. اسكت واستنى رده."
            : "هو لسه ماردش، التليفون لسه بيرن. ماتسجلش رد ولا تعمل حاجة: قول الكلام اللي معاك بصوتك من أوله، بالمصري، وبعدين استنى رده.";
          const responses = m.toolCall.functionCalls.map((fc) => ({ id: fc.id, name: fc.name, response: { result } }));
          if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify({ toolResponse: { functionResponses: responses } }));
          return;
        }
        const scd = m.serverContent;
        if (this.dropRepeat && scd) { this.repeatsDropped = (this.repeatsDropped || 0) + 1; return; }   // a repeat of the message: never joins the held hello
        this.held.push(m);
        if (scd && scd.turnComplete) { this.heldTurnDone = true; if (this.dropNextTurn) { this.dropNextTurn = false; this.dropRepeat = true; } }
        // he asked Dec 13 «قبل المكالمه ماتبتدي تتاكد ان الصوت سليم و تكون عامل buffer لل greeting»: the phone rings
        // only once the WHOLE hello is here (or 4 s of it) and it is real sound; a hello with no sound is asked again once
        const sc0 = m.serverContent, pp = (sc0 && sc0.modelTurn && sc0.modelTurn.parts) || [];
        for (const p of pp) if (p.inlineData && p.inlineData.data) {
          const pcm = new Int16Array(unb64(p.inlineData.data));
          this.heldSamples = (this.heldSamples || 0) + pcm.length;
          let sq = 0; for (let i = 0; i < pcm.length; i += 4) { const v = pcm[i] / 32768; sq += v * v; }
          this.heldSq = (this.heldSq || 0) + sq; this.heldN4 = (this.heldN4 || 0) + Math.ceil(pcm.length / 4);
        }
        if (this.heldOk) return;
        const sec = (this.heldSamples || 0) / 24000, rms = this.heldN4 ? Math.sqrt(this.heldSq / this.heldN4) : 0;
        this.heldSec = +sec.toFixed(2); this.heldRms = +rms.toFixed(4);
        const whole = !!(sc0 && sc0.turnComplete);
        if (!whole && sec < 4) return;   // still coming
        if (sec >= 0.6 && rms > 0.004) { this.heldOk = true; this.o.onPrimed && this.o.onPrimed({ sec: this.heldSec, rms: this.heldRms, whole }); return; }
        if (!(this.reprimes > 0) && this.ws && this.ws.readyState === 1) {   // no real sound: ask for the hello again, once
          this.reprimes = 1; this.held = []; this.heldSamples = this.heldSq = this.heldN4 = 0;
          this.ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text: "(الصوت ماوصلش. قول التحية تاني بصوتك من الأول.)" }] }], turnComplete: true } }));
          return;
        }
        this.heldOk = true; this.heldBad = true; this.o.onPrimed && this.o.onPrimed({ sec: this.heldSec, rms: this.heldRms, whole, bad: true });
        return;
      }
      if (m.goAway) this.o.onGoAway && this.o.onGoAway(m.goAway);
      if (m.sessionResumptionUpdate && m.sessionResumptionUpdate.newHandle && m.sessionResumptionUpdate.resumable !== false && this.o.onResumeHandle) this.o.onResumeHandle(m.sessionResumptionUpdate.newHandle);
      if (m.usageMetadata && this.o.onUsage) this.o.onUsage(m.usageMetadata);
      const sc = m.serverContent;
      if (sc) {
        if (sc.interrupted) this._flush();
        const parts = (sc.modelTurn && sc.modelTurn.parts) || [];
        if (parts.length && !this.busy) this._uttEnd();   // Claude starts answering: his turn is over
        for (const p of parts) if (p.inlineData && p.inlineData.data) {
          this.audioIn = (this.audioIn || 0) + 1;
          if (!this.firstAudioMs && this.beganAt) this.firstAudioMs = Math.round(performance.now() - this.beganAt);
          this.busy = true; this._play(p.inlineData.data);
        }
        if (sc.turnComplete || sc.interrupted) this.busy = false;
        if (sc.inputTranscription && sc.inputTranscription.text) { this.heard = (this.heard || 0) + 1; this.o.onText("me", sc.inputTranscription.text); }
        if (sc.outputTranscription && sc.outputTranscription.text) this.o.onText("ai", sc.outputTranscription.text);
        if (sc.turnComplete) {
          const wait = this.remainingMs;
          setTimeout(() => { if (!this.closed) this.o.onTurnDone && this.o.onTurnDone(); }, wait + 200);
        }
      }
      if (m.toolCall && m.toolCall.functionCalls) {
        // a tool may answer later (a Promise: the desk moves, then says where it stopped)
        Promise.all(m.toolCall.functionCalls.map(async (fc) => {
          let result; try { result = await this.o.onTool(fc); } catch (e) { result = "حصلت مشكلة: " + (e && e.message || e); }
          if (result && typeof result === "object" && "result" in result) {   // {result, scheduling} (opt-in: the phone returns text)
            const r = { result: result.result || "ok" }; if (result.scheduling) r.scheduling = result.scheduling;
            return { id: fc.id, name: fc.name, response: r };
          }
          return { id: fc.id, name: fc.name, response: { result: result || "ok" } };
        })).then((responses) => { if (this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify({ toolResponse: { functionResponses: responses } })); this.sentLast = { what: "tool", at: Date.now() }; } });
      }
    }

    _play(data) { this._playPcm(new Int16Array(unb64(data))); }
    _playPcm(pcm) {
      if (!this.outCtx) { this.noCtx = (this.noCtx || 0) + 1; return; }
      if (this.silenced) return;
      if (this.outCtx.state !== "running") { this.ctxState = this.outCtx.state; this.outCtx.resume().catch(() => {}); }
      const f = new Float32Array(pcm.length);
      for (let i = 0; i < pcm.length; i++) f[i] = pcm[i] / 32768;
      const buf = this.outCtx.createBuffer(1, f.length, 24000);
      const s = this.outCtx.createBufferSource();
      s.buffer = buf; s.connect(this.outGain);
      const now = this.outCtx.currentTime;
      // jitter cushion: a late chunk (nextTime already passed) means a gap you hear as a cut; each one mid-turn
      // makes the cushion bigger for the rest of the call, so a shaky network cuts once instead of all the time
      // it starts at what the last calls needed (saved on the phone), so a shaky network doesn't cut again each call
      if (!this.cushionSet) { this.cushionSet = true; this.cushion = Math.max(this.cushion || 0, GeminiLive.savedCushion()); }
      let t = this.nextTime;
      if (!(t > now + 0.02)) {
        if (this.nextTime && now - this.nextTime < 1.5) { this.gaps = (this.gaps || 0) + 1; this.cushion = Math.min(1, this.cushion + 0.15); }
        t = now + this.cushion;
        for (let i = 0; i < 120 && i < f.length; i++) f[i] *= i / 120;   // starting after a silence: 5 ms fade-in, no click
      }
      buf.copyToChannel(f, 0);
      s.start(t); this.nextTime = t + buf.duration;
      this.sources.push(s);
      s.onended = () => { this.sources = this.sources.filter((x) => x !== s); };
    }
    static savedCushion() {
      try { const v = parseFloat(localStorage.getItem("cushion")); return isFinite(v) ? Math.min(1, Math.max(0.45, v)) : 0.45; } catch (e) { return 0.45; }
    }
    _flush() { this.sources.forEach((s) => { try { s.stop(); } catch (e) {} }); this.sources = []; this.nextTime = 0; }
    get speaking() { return this.sources.length > 0; }

    _levelLoop() {
      const arr = new Uint8Array(128);
      const tick = () => {
        if (this.closed) return;
        this.analyser.getByteTimeDomainData(arr);
        let sum = 0; for (const v of arr) { const d = (v - 128) / 128; sum += d * d; }
        this.o.onLevel && this.o.onLevel("ai", Math.sqrt(sum / arr.length));
        requestAnimationFrame(tick);
      };
      tick();
    }

    setMuted(v) {
      // the Live API's own «the mic is off»: it closes his turn so Claude can answer, and nothing is streamed meanwhile
      if (v && !this.muted && this.ready && this.ws && this.ws.readyState === 1) {
        try { this.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } })); this.sentLast = { what: "mute", at: Date.now() }; } catch (e) {}
      }
      this.muted = v;
    }
    /** Speak something specific by asking the model to say it (e.g. after a tapped answer). */
    // the same note, but only once it has stopped talking (a text mid-answer interrupts it); a newer note of the same key replaces it
    sayWhenFree(instruction, key) {
      this.later = (this.later || []).filter((x) => x.key !== key || !key); this.later.push({ instruction, key });
      clearTimeout(this.laterH);
      const t0 = Date.now();
      const go = () => {
        if (this.closed) return;
        if ((this.busy && Date.now() - t0 < 20000) || this.remainingMs > 150) { this.laterH = setTimeout(go, Math.max(300, this.remainingMs + 250)); return; }
        const l = this.later || []; this.later = []; l.forEach((x) => this.say(x.instruction));
      };
      go();
    }
    /** A picture of what he shows (camera or the phone's screen), about one a second: the Live API's video input. */
    sendImage(b64, mime) {
      if (!this.ready || !this.ws || this.ws.readyState !== 1) return false;
      this.ws.send(JSON.stringify({ realtimeInput: { video: { data: b64, mimeType: mime || "image/jpeg" } } }));
      this.frames = (this.frames || 0) + 1; return true;
    }
    say(instruction) {
      // mid-call text goes as realtime input: a clientContent turn after the mic audio started is what native-audio
      // sessions dropped with 1007 «CONTENT_TYPE_AUDIO is not supported» (seen right after a tapped answer)
      if (this.ws && this.ws.readyState === 1) {
        this.ws.send(JSON.stringify({ realtimeInput: { text: instruction } })); this.sentLast = { what: "text", at: Date.now() };
      }
    }
    stop() {
      // a session whose mic never opened (a hello held while it rang and nobody answered, a report answered by a button)
      // says nothing about the mic: it doesn't overwrite the last call's (Dec 15 such ones showed «المايك مكانش بيوصل
      // صوت» for good); a session that got Claude's voice / heard him marks Gemini / the mic as fine again
      try {
        if (this.cushionSet && !this.closed) localStorage.setItem("cushion", String(Math.max(0.45, this.gaps ? this.cushion : this.cushion - 0.05)));
        if (this.audioIn) localStorage.setItem("lastGeminiOk", String(Date.now()));
        if (this.heard) localStorage.setItem("lastMicOk", String(Date.now()));
        let prev = null; try { prev = JSON.parse(localStorage.getItem("lastCallDiag") || "null"); } catch (e) {}
        const wasBad = !!(prev && prev.bad && !prev.fixed), bad = window.micBad ? window.micBad({ mic: true, micMax: this.micMax || 0, heard: this.heard || 0, seconds: this.beganAt ? (performance.now() - this.beganAt) / 1000 : 0 }) : false;
        if (this.stream || this.micChunks) localStorage.setItem("lastCallDiag", JSON.stringify({ ts: Date.now(), model: this.model, mic: true, bad, fixed: !bad && wasBad, micMax: +(this.micMax || 0).toFixed(3),
          micChunks: this.micChunks || 0, gaps: this.gaps || 0, cushion: +(this.cushion || 0).toFixed(2), heard: this.heard || 0, inRate: this.inCtx && this.inCtx.sampleRate,
          seconds: this.beganAt ? Math.round((performance.now() - this.beganAt) / 1000) : 0 }));
      } catch (e) {}
      this.closed = true;
      try { this.ws && this.ws.close(); } catch (e) {}
      this._release();
    }
    _release() {
      try { this.stream && this.stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
      for (const c of [this.inCtx, this.outCtx]) try { if (c && c.state !== "closed") c.close().catch(() => {}); } catch (e) {}
    }
  }
  window.GeminiLive = GeminiLive;

  /**
   * Voice sample: returns base64 PCM16 @24kHz of `text` spoken by `voice`.
   * Tries the TTS REST models first, then a short text-only Live session (no microphone).
   */
  async function voiceSample({ key, voice, text, ttsModels, liveModels }) {
    let lastErr = "";
    for (const m of ttsModels || []) {
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(key)}`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: (window.I18N && window.I18N.en() ? "Say in a warm, natural voice: " : "قول بالعامية المصرية وبنبرة دافية وطبيعية: ") + text }] }],
            generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } })
        });
        const j = await r.json();
        const d = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts &&
          j.candidates[0].content.parts.find((p) => p.inlineData);
        if (d) return d.inlineData.data;
        lastErr = (j.error && j.error.message) || "no audio";
        if (j.error && /quota|exhaust/i.test(j.error.message || "")) { const e = new Error(lastErr); e.quota = true; throw e; }
      } catch (e) { if (e.quota) throw e; lastErr = e.message || String(e); }
    }
    for (const m of liveModels || []) {
      const pcm = await new Promise((resolve) => {
        const chunks = [];
        let ws;
        try { ws = new WebSocket(WS + encodeURIComponent(key)); } catch (e) { return resolve(null); }
        const t = setTimeout(() => { try { ws.close(); } catch (e) {} resolve(chunks.length ? chunks : null); }, 15000);
        ws.onopen = () => ws.send(JSON.stringify({ setup: { model: "models/" + m,
          generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
          systemInstruction: { parts: [{ text: window.I18N && window.I18N.en() ? "You read a text aloud in a warm voice. Read exactly the text you are sent, nothing more." : "إنت بتقرا نص بصوت عالي بالعامية المصرية بنبرة دافية. اقرا النص اللي هيتبعتلك بالظبط من غير أي زيادة." }] } } }));
        ws.onmessage = async (ev) => {
          const txt = typeof ev.data === "string" ? ev.data : await ev.data.text();
          let msg; try { msg = JSON.parse(txt); } catch (e) { return; }
          if (msg.setupComplete) { ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text }] }], turnComplete: true } })); return; }
          const sc = msg.serverContent;
          if (sc && sc.modelTurn) for (const p of sc.modelTurn.parts || []) if (p.inlineData) chunks.push(p.inlineData.data);
          if (sc && sc.turnComplete) { clearTimeout(t); ws.close(); resolve(chunks); }
        };
        ws.onclose = (e) => { lastErr = e.reason || lastErr; clearTimeout(t); resolve(chunks.length ? chunks : null); };
      });
      if (pcm && pcm.length) {
        // join base64 chunks into one PCM buffer
        const parts = pcm.map(unb64), len = parts.reduce((a, b) => a + b.byteLength, 0), out = new Uint8Array(len);
        let o = 0; for (const p of parts) { out.set(new Uint8Array(p), o); o += p.byteLength; }
        return b64(out.buffer);
      }
    }
    throw new Error(lastErr || "مفيش صوت");
  }

  let sampleCtx = null, sampleSrc = null;
  function playPcm24(base64, onEnd) {
    if (sampleSrc) { try { sampleSrc.stop(); } catch (e) {} }
    sampleCtx = sampleCtx || new AudioContext({ sampleRate: 24000 });
    const pcm = new Int16Array(unb64(base64)), f = new Float32Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) f[i] = pcm[i] / 32768;
    const buf = sampleCtx.createBuffer(1, f.length, 24000); buf.copyToChannel(f, 0);
    const s = sampleCtx.createBufferSource(); s.buffer = buf; s.connect(sampleCtx.destination);
    s.onended = () => { if (sampleSrc === s) sampleSrc = null; onEnd && onEnd(); };
    sampleCtx.resume(); s.start(); sampleSrc = s;
  }
  function stopSample() { if (sampleSrc) { try { sampleSrc.stop(); } catch (e) {} sampleSrc = null; } }
  window.VoiceSample = { get: voiceSample, play: playPcm24, stop: stopSample };
})();
