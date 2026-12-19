// Farida 2: she talks (he said Dec 19: «عايزها تسمعني و تتفاعل معايا و لما اكلمها تتكلم زي فالمكالمات ب gemini api»).
// The call's فريدة, face to face: when her ears (ears.js) hear someone speak, a Gemini Live session opens (the phone's
// live.js, models + voice as his phone's, the key/voice/name from his phone app through the NAS: nas/farida/conf.json),
// fed first with the pre-roll so his first words count, then his voice while he talks; closed after ~45 s of quiet.
// Her tools are the call's (desk, device_internet, house_status, send_command, reply_house, end_call), run through the
// NAS's tablet endpoints, plus show_screen (she fetches a gadget screen) and face (her eyes answer the moment). The
// house's answers to her commands come from nas/farida/out and are spoken into the session as house text.
// No key: she looks sleepy and the line under her eyes says it comes from his phone app. Quota: she backs off
// (1, 2, 5, 10 min), and a daily quota stops her voice until 10:00 Cairo. Her chirps are never an answer.
(function () {
  "use strict";
  const NAT = window.FaridaNative || null;
  const T = () => window.FaridaTablet || null, FV = () => window.FaridaVoice || null;
  const $ = (id) => document.getElementById(id);
  const MODELS = ["gemini-2.5-flash-native-audio-preview-12-2025"];
  const BACKOFF = [1, 2, 5, 10];   // minutes, after 1011 / 429
  const BUDGET = { sessions: 40, audioMin: 90 };
  const IDLE_MS = 45000, CAP_MS = 10 * 60000, STREAM_TAIL_MS = 1200, HANDLE_MS = 100 * 60000;

  const S = {
    conf: null, confAt: 0, confErr: "", models: MODELS.slice(), voice: "Kore",
    live: null, state: "idle",   // idle | opening | open
    openedAt: 0, lastAct: 0, aiAt: 0, streaming: false, sendFrom: 0,
    handle: "", handleAt: 0, fails: 0, offUntil: 0, offWhy: "",
    sentCmds: [], ownerSaid: "", heard: false, pending: {}, outSince: 0, unsaid: [],
    hb: null, hbAt: 0, nasSeen: 0, devs: null, devsAt: 0, cand: null, speechFrames: [], logs: [],
  };
  const log = (line) => {
    const s = new Date().toISOString().slice(11, 19) + " " + line;
    S.logs.push(s); if (S.logs.length > 300) S.logs.shift();
    try { NAT && NAT.log && NAT.log("talk: " + line); } catch (e) {}
  };

  // ---- the line under her eyes, and her ears' light
  function note(text) { const el = $("note"); if (!el) return; el.textContent = text || ""; el.classList.toggle("on", !!text); }
  function dot(kind) { const el = $("ears"); if (el) el.className = kind || ""; }

  // ---- the day of the free tier: 10:00 Cairo → 10:00 Cairo
  const dayKey = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date((t || Date.now()) - 10 * 3600e3));
  function nextReset() { const k = dayKey(); let t = Date.now(); for (let i = 0; i < 120 && dayKey(t) === k; i++) t += 15 * 60000; return t; }
  function budget() {
    let b; try { b = JSON.parse(localStorage.getItem("talkBudget") || "null"); } catch (e) { b = null; }
    if (!b || b.day !== dayKey()) b = { day: dayKey(), sessions: 0, audioMs: 0 };
    return b;
  }
  function saveBudget(b) { try { localStorage.setItem("talkBudget", JSON.stringify(b)); } catch (e) {} }
  const night = () => { if (/[?&]night\b/.test(location.search)) return true; if (/[?&]day\b/.test(location.search)) return false; const h = new Date().getHours(); return h >= 23 || h < 6; };

  // ---- the NAS
  async function nasGet(path, ms) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms || 8000);
    try {
      const r = await fetch("nas/" + path, { cache: "no-store", signal: ac.signal });
      if (!r.ok) { const e = new Error("NAS " + r.status); e.code = r.status; throw e; }
      S.nasSeen = Date.now();
      return await r.json();
    } finally { clearTimeout(t); }
  }
  let nasSeq = 0;
  const nasWait = {};
  window.__nasCb = (id, code, body) => { const w = nasWait[id]; if (w) { delete nasWait[id]; w(code, body); } };
  /** POST through the native bridge (the WebView can't proxy a request body); a browser without it uses fetch.
   *  farida/people (her people's backup, faces.js) is a PUT: the bridge picks the method by the path. */
  function nasPost(path, obj, ms) {
    const json = JSON.stringify(obj);
    const done = (code, body) => {
      let b = null; try { b = JSON.parse(body || "null"); } catch (e) {}
      if (code === 0 || code === 502) throw new Error("الـ NAS مش بيرد");
      if (code >= 400) { const e = new Error((b && b.error) || ("NAS " + code)); e.code = code; throw e; }
      S.nasSeen = Date.now();
      return b || {};
    };
    if (NAT && NAT.nasPost) {
      return new Promise((ok, no) => {
        const id = "p" + (++nasSeq) + "-" + Date.now();
        const t = setTimeout(() => { delete nasWait[id]; no(new Error("الـ NAS مارَدّش")); }, (ms || 30000) + 5000);
        nasWait[id] = (code, body) => { clearTimeout(t); try { ok(done(code, body)); } catch (e) { no(e); } };
        NAT.nasPost(id, path, json);
      });
    }
    return fetch("nas/" + path, { method: path === "farida/people" ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: json })
      .then(async (r) => done(r.status, await r.text()), () => done(0, ""));
  }
  const nasDevices = (obj) => nasPost("farida/devices", obj, 130000);

  // ---- her settings from his phone app (through the NAS); the key stays in memory only
  async function loadConf() {
    let next = 60000;   // a minute: «عرّفها عليّا» on his phone (conf.enroll) is good for 3 min
    try {
      const c = await nasGet("farida/conf.json", 8000);
      const had = S.conf && S.conf.key;
      S.conf = { key: String(c.key || ""), voice: String(c.voice || S.voice), lang: c.lang === "en" ? "en" : "ar", call: String(c.call || ""), v: +c.v || 0, enroll: +c.enroll || 0 };
      if (window.Faces) Faces.onConf(S.conf);
      S.confAt = Date.now(); S.confErr = "";
      if (!!had !== !!S.conf.key) log("conf v" + S.conf.v + ": key " + (S.conf.key ? "set" : "none"));
    } catch (e) { S.confErr = e.code === 403 ? "not paired" : "no nas"; next = 30000; }
    mood();
    clearTimeout(loadConf.t); loadConf.t = setTimeout(loadConf, next);
  }
  async function loadConfig() {
    try {
      const r = await fetch("voice/config.json", { cache: "no-store" });
      if (r.ok) { const c = await r.json(); if (Array.isArray(c.models) && c.models.length) S.models = c.models; if (c.voice) S.voice = c.voice; }
    } catch (e) { /* the defaults */ }
  }

  // ---- can she talk now? her face and the line under it say why not (never anything that looks broken)
  function why() {
    const t = T();
    if (!window.GeminiLive || !FV() || !t || !FV().dialPrompt) return "core";
    if (!S.conf) return S.confErr ? "nas" : "wait";
    if (!S.conf.key) return "nokey";
    if (window.Ears && /^no \((NotAllowed|Permission|Security)/.test(Ears.state)) return "nomic";
    if (S.offUntil > Date.now()) return S.offWhy;
    const b = budget();
    if (b.sessions >= BUDGET.sessions || b.audioMs >= BUDGET.audioMin * 60000) return "budget";
    return "";
  }
  let lastMood = null;
  function mood() {
    const w = why(), t = T(), TX = (t && t.TEXT) || {};
    dot(S.state !== "idle" ? "cloud" : window.Ears && Ears.state === "on" ? "listen" : "");
    if (w === lastMood) return w;
    lastMood = w;
    if (w === "nokey") { Face.base("sleepy"); note(TX.noKey); }
    else if (w === "core") { Face.base("sleepy"); note(TX.noCore); }
    else if (w === "nas") { Face.base(null); note(""); }
    else if (w === "nomic") { Face.base(null); note(TX.noMic); }
    else if (w === "day" || w === "budget") { Face.base("sad"); note(w === "day" ? TX.quotaDay : TX.budget); Face.chirp && Face.chirp([[600, 380, .35]], .1); }
    else if (w === "backoff") { Face.base(null); Face.set("sad", 2500); note(TX.backoff ? TX.backoff(Math.max(1, Math.round((S.offUntil - Date.now()) / 60000))) : ""); Face.chirp && Face.chirp([[600, 380, .35]], .1); }
    else { Face.base(null); note(""); }
    return w;
  }

  // ---- a session
  async function open(from, kick, why0) {
    if (S.state !== "idle") return false;
    if (window.Shush && Shush.silent) { log("no session: silent (shh)"); return false; }
    const w = mood();
    if (w) { log("no session: " + w); return false; }
    const b = budget(); b.sessions++; saveBudget(b);
    const t = T(), c = S.conf, voice = c.voice || S.voice;
    S.state = "opening"; S.openedAt = S.lastAct = Date.now(); S.heard = false; S.ownerSaid = ""; S.sentCmds = [];
    S.streaming = from != null; S.sendFrom = from == null ? (window.Ears ? Ears.n : 0) : from;
    Face.set("listening", 4000); dot("cloud");
    const fresh = S.handle && Date.now() - S.handleAt < HANDLE_MS;
    const live = S.live = new GeminiLive({
      key: c.key, models: S.models, voice: voice, system: t.prompt(voice, c.lang, c.call) + here(), tools: t.tools(""),
      external: true, kick: kick == null ? null : kick, resume: fresh ? S.handle : "",
      setupExtra: (m) => t.setupExtra(m, c.lang),
      onResumeHandle: (h) => { S.handle = h; S.handleAt = Date.now(); },
      onText: (role, txt) => {
        if (role === "me") { S.ownerSaid += txt; if (txt.trim()) S.heard = true; S.lastAct = Date.now(); }
        else S.aiAt = Date.now();
      },
      onLevel: (who, v) => { if (who === "ai" && v > .01) { S.aiAt = Date.now(); Face.talk(Math.min(1, v * 6)); } },
      onTool: (fc) => tool(fc),
      onTurnDone: () => { S.lastAct = Date.now(); },
      onError: (e) => { if (S.live === live) failed(e.code, e.reason, e.quota, true); },
      onUsage: (u) => { S.tokens = (u && u.totalTokenCount) || S.tokens; },
    });
    log("open (" + (why0 || "speech") + ")" + (fresh ? " resume" : ""));
    try { NAT && NAT.audioMode && NAT.audioMode(true); } catch (e) {}
    const ok = await live.connect();
    if (S.live !== live) return false;
    if (!ok) { failed(0, live.lastError || "", live.quotaHit, false); return false; }
    await live.begin();
    if (S.live !== live) return false;
    S.state = "open"; S.fails = Math.min(S.fails, 1);
    log("open: " + live.model);
    pump();
    poll();
    const un = S.unsaid.splice(0); un.forEach((x) => live.sayWhenFree(x));
    return true;
  }

  // who is in front (faces.js): in her prompt at the start, and a short note when it changes during a talk
  function here() { const x = window.Faces ? Faces.context() : ""; return x ? "\n\n(من عينيك على التابلت، دي معلومة ليك مش كلام تقوليه:)\n" + x : ""; }
  if (window.Faces) Faces.on("here", (x) => {
    if (S.state !== "open" || !S.live) return;
    S.live.sayWhenFree("(معلومة من عينيك، ماترديش عليها بكلام: " + (x || "مفيش حد قدامك دلوقتي") + ")", "here");
  });

  function close(why0) {
    const live = S.live; if (!live) return;
    S.live = null; S.state = "idle"; S.streaming = false;
    try { live.stop(); } catch (e) {}
    if (live.audioIn > 0) S.fails = 0;
    try { NAT && NAT.audioMode && NAT.audioMode(false); } catch (e) {}
    if (window.Ears) Ears.boost = 0;
    log("close (" + why0 + ")" + (live.audioIn ? " audio " + live.audioIn : ""));
    lastMood = null; mood();
  }

  /** the «shh» gesture (shush.js): stop at once, mid-word. The session's socket and both its audio contexts are closed
   *  (nothing queued plays), and nothing waiting to be said survives: not the greeting, not the house's news. */
  function hush() {
    S.unsaid.length = 0; S.cand = null; S.streaming = false;
    if (S.live) close("shush");
    log("hush");
  }
  /** touched again: she listens again, saying nothing about what piled up meanwhile */
  function unhush() { S.unsaid.length = 0; S.cand = null; log("unhush"); }

  /** a refusal / drop: quota for today → off till 10:00 Cairo; 1011 / 429 / no answer → back off 1, 2, 5, 10 min */
  function failed(code, reason, quota, wasOpen) {
    reason = String(reason || "");
    log("failed " + code + " " + reason.slice(0, 80) + (quota ? " quota" : ""));
    const daily = /per.?day|daily|PerDay|RPD|requests per day/i.test(reason);
    if (code === 1007 && S.handle) { S.handle = ""; }   // a stale resumption: the next one starts fresh
    if (code === 1000 || (wasOpen && code === 1006 && !quota)) { close("closed " + code); return; }
    if (daily) { S.offUntil = nextReset(); S.offWhy = "day"; }
    else { const m = BACKOFF[Math.min(S.fails, BACKOFF.length - 1)]; S.fails++; S.offUntil = Date.now() + m * 60000; S.offWhy = "backoff"; }
    close("failed " + code);
  }

  // his voice to Gemini: from the pre-roll on, until 1.2 s of local silence (then audioStreamEnd)
  function pump() {
    const live = S.live;
    if (!live || S.state !== "open" || !S.streaming || !window.Ears) return;
    const n = Ears.n; let from = Math.max(S.sendFrom, Ears.oldest());
    const quiet = !Ears.speaking && Date.now() - Ears.lastSpeech > STREAM_TAIL_MS;
    let sent = 0;
    while (n - from >= 5 || (quiet && n > from)) {
      const to = Math.min(n, from + 5);
      if (live.feed(Ears.frames(from, to))) sent += to - from;
      from = to;
    }
    S.sendFrom = from;
    if (sent) { const b = budget(); b.audioMs += sent * 20; saveBudget(b); }
    if (quiet) { live.endAudio(); S.streaming = false; log("his turn sent"); }
  }

  // ---- engagement: speech ≥ 500 ms (800 ms when the room talks all the time, a TV), nobody moving in front of her
  //      for long = she doesn't open for voices alone; at night only a tap
  function onStart(ev) {
    if (S.state === "open") {   // inside a talk: any burst goes on
      if (!S.streaming) { S.streaming = true; S.sendFrom = Math.max(S.sendFrom, ev.from); }   // never a frame twice
      S.lastAct = Date.now();
      return;
    }
    S.cand = ev;
  }
  function busyRoom() { const f = S.speechFrames; return f.length > 3000 && f.filter(Boolean).length / f.length > .7; }
  function onFrame() {
    S.speechFrames.push(Ears.speaking ? 1 : 0); if (S.speechFrames.length > 6000) S.speechFrames.shift();   // 120 s
    Ears.boost = S.live && S.live.speaking ? 12 : 0;   // her own voice in the room: only a louder voice cuts in
    if (S.state === "open") { pump(); return; }
    if (S.state !== "idle" || !S.cand) return;
    if (window.Shush && Shush.silent) { S.cand = null; return; }   // silent: a voice (a meeting's) never wakes her
    if (!Ears.speaking) { S.cand = null; return; }
    const need = busyRoom() ? 800 : 500;
    if (Ears.burstMs() < need) return;
    const c = S.cand; S.cand = null;
    if (night()) { log("night: only a tap"); return; }
    const sn = window.Senses;
    if (sn && sn.cam === "on" && performance.now() - (sn.seenAt || -1e9) > 20000) { log("a voice, nobody in front of her"); return; }
    open(c.from, null, "speech");
  }

  // a tap on her face: she wakes for him and says a short «أيوه؟»
  let tapAt = null;
  function tapHook() {
    const cv = $("face"); if (!cv) return;
    cv.addEventListener("pointerdown", (e) => { tapAt = { x: e.clientX, y: e.clientY, t: Date.now() }; });
    cv.addEventListener("pointerup", (e) => {
      const d = tapAt; tapAt = null;
      if (!d || !Face.full || Date.now() - d.t > 500 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 25) return;
      if (S.state === "idle" && !(window.Shush && (Shush.silent || Shush.justResumed()))) open(null, "(لمسك وبصلك. قول «أيوه؟» أو كلمة ترحيب قصيرة بس واستنى)", "tap");
    });
  }

  // ---- the house's answers to her commands (and its reports while she listens)
  function pendingCmd() { const now = Date.now(); for (const k in S.pending) if (now - S.pending[k] > 10 * 60000) delete S.pending[k]; return Object.keys(S.pending).length > 0; }
  async function poll() {
    clearTimeout(poll.t);
    const want = S.state === "open" || pendingCmd();
    if (!want) return;
    if (!S.outSince) S.outSince = Date.now() / 1000 - 5;
    try {
      const items = await nasGet("farida/out?since=" + S.outSince.toFixed(3), 8000);
      for (const it of Array.isArray(items) ? items : []) {
        if (!(it.t > S.outSince - 1e-6)) continue;
        S.outSince = Math.max(S.outSince, +it.t || 0);
        if (it.id && S.pending[it.id]) delete S.pending[it.id];
        deliver(it);
      }
    } catch (e) { /* the next round */ }
    poll.t = setTimeout(poll, S.state === "open" ? 3000 : 10000);
  }
  function deliver(it) {
    const text = String(it.text || "").trim(); if (!text) return;
    log("house " + it.kind + (it.id ? " " + it.id : ""));
    const say = it.kind === "answer"
      ? `(البيت رد على طلبه: «${text}». قوله الرد ده بالمصري في جملة أو اتنين، من غير ما تقول إنك قريته من رسالة.)`
      : `(البيت بيقول: «${text}». لو ده يهمه قوله في جملة قصيرة بالمصري.)`;
    if (S.state === "open" && S.live) { S.live.sayWhenFree(say); S.lastAct = Date.now(); return; }
    S.unsaid.push(say); if (S.unsaid.length > 5) S.unsaid.shift();
    Face.set("curious", 2500);
    const sn = window.Senses, near = (sn && performance.now() - (sn.seenAt || -1e9) < 5 * 60000) || (window.Ears && Date.now() - Ears.lastSpeech < 5 * 60000);
    if (near && it.kind === "answer" && S.state === "idle") open(null, S.unsaid.shift(), "house answer");
  }

  // ---- her tools
  const MOOD_ALIAS = { kiss: "shy", blush: "shy", heart: "love", hearts: "love", laugh: "joy", angry: "angry", mad: "angry" };
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "t-" + Date.now() + "-" + Math.random().toString(36).slice(2));

  async function tool(fc) {
    const a = fc.args || {};
    S.lastAct = Date.now();
    log("tool " + fc.name);
    if (fc.name === "face") {
      const m = MOOD_ALIAS[a.mood] || a.mood;
      if (Face.moods().includes(m)) { Face.set(m, m === "love" || m === "shy" ? 4500 : 3000); if (m === "love" || m === "joy" || m === "happy") Face.bounce(); }
      return { result: "ok", scheduling: "SILENT" };
    }
    if (fc.name === "show_screen" || fc.name === "show") {
      const n = a.name || a.what;
      const ok = window.FaridaUI ? await FaridaUI.show(n) : false;
      return { result: ok ? "ok: الشاشة قدامه دلوقتي" : "الشاشة دي مش موجودة. الموجود: clock, weather, cameras, face.", scheduling: "SILENT" };
    }
    if (["meet", "remember", "forget", "who_is_here"].includes(fc.name)) {
      const r = window.Faces ? Faces.tool(fc.name, a) : null;
      return r || { result: "عينيك مش شغالة دلوقتي." };
    }
    const fv = FV();
    if (fc.name === "house_status") {
      const quick = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("slow")), ms))]);
      try { S.hb = await quick(nasGet("farida/hb", 3000), 3000); S.hbAt = Date.now(); } catch (e) { /* what she last knew */ }
      const h = S.hb, age = h && h.t ? Date.now() / 1000 - h.t : Infinity;
      return fv.houseStatusText(h, h ? h.u : null, { quiet: Math.min(age, (Date.now() - (S.nasSeen || 0)) / 1000), age: age }) + fv.HOUSE_SAY;
    }
    if (fc.name === "send_command") {
      const c = String(a.command || "").trim();
      if (fv.sameRequest(S.sentCmds, c)) return fv.CMD_DUP;
      const id = uuid(), said = S.ownerSaid.trim().replace(/\s+/g, " ");
      try { await nasPost("farida/cmd", { id: id, text: c, said: said }, 15000); }
      catch (e) { return fv.nasError(e); }
      S.sentCmds.push(c); S.ownerSaid = ""; S.pending[id] = Date.now(); poll();
      return fv.CMD_SENT;
    }
    if (fc.name === "desk") {
      const d = fv.deskArgs(a);
      if (d.say) return d.say;
      S.sentCmds.push(d.note);
      S.pending.desk = Date.now();   // the talk stays open while it moves
      try { return fv.deskResult(await nasDevices({ op: "act", what: "desk", args: d.args })); }
      catch (e) { return fv.deskError(e); }
      finally { delete S.pending.desk; }
    }
    if (fc.name === "device_internet") {
      // the device list from the NAS's «على الشبكة» (the tablet keeps no usage cache of its own)
      if (!S.devs || Date.now() - S.devsAt > 3 * 60000) {
        try { const b = await nasDevices({ op: "net" }); if (Array.isArray(b.net)) { S.devs = b.net; S.devsAt = Date.now(); } } catch (e) {}
      }
      const r = fv.netPick(fv.netList(S.devs || [], null, false), a, { now: new Date(), loc: "ar-EG" });
      if (r.say) return r.say;
      S.sentCmds.push(r.note);
      try {
        const b = await nasDevices(r.cmd);
        if (/^✓/.test(b.result || "")) (S.devs || []).forEach((x) => { if (x.mac === r.cmd.mac) { if (r.cmd.what === "pause") x.paused = r.min ? Date.now() / 1000 + r.min * 60 : 0; else if (r.cmd.what === "resume") delete x.paused; } });
        return fv.netResult(b);
      } catch (e) { return fv.nasError(e); }
    }
    if (fc.name === "reply_house") return fv.REPLY_NONE;   // no house question waits on the tablet
    if (fc.name === "end_call") {   // she goes quiet and back to listening
      const live = S.live;
      setTimeout(() => { if (S.live === live) close("end_call"); }, (live ? live.remainingMs : 0) + 1500);
      return "ok";
    }
    return "unknown";
  }

  // ---- the clock of a talk: idle close after 45 s (a command still running keeps it), 10 min at most
  setInterval(() => {
    if (S.state === "open") {
      const last = Math.max(S.lastAct, S.aiAt, window.Ears ? Ears.lastSpeech : 0);
      const busy = (S.live && S.live.speaking) || pendingCmd() && Date.now() - S.openedAt < 3 * 60000;
      if (!busy && Date.now() - last > IDLE_MS) close("idle");
      else if (Date.now() - S.openedAt > CAP_MS) close("10 min");
    }
    if (S.offUntil && S.offUntil <= Date.now()) { S.offUntil = 0; S.offWhy = ""; }
    mood();
  }, 1000);

  window.Talk = { S, open, close, hush, unhush, tool, failed, loadConf, mood, why, pump, dayKey, nextReset, BACKOFF, nasPost, night, get state() { return S.state; } };

  // ---- start (a reload in the middle of a talk leaves no call audio mode behind)
  try { NAT && NAT.audioMode && NAT.audioMode(false); } catch (e) {}
  loadConfig().then(loadConf);
  if (window.Ears) { Ears.on("start", onStart); Ears.on("frame", onFrame); }
  tapHook();
})();
