// Farida 2: she talks (he said Dec 19: «عايزها تسمعني و تتفاعل معايا و لما اكلمها تتكلم زي فالمكالمات ب gemini api»).
// The call's فريدة, face to face: when her ears (ears.js) hear someone speak, a Gemini Live session opens (the phone's
// live.js, models + voice as his phone's, the key/voice/name from his phone app through the NAS: nas/farida/conf.json),
// fed first with the pre-roll so his first words count, then his voice while he talks; closed after ~45 s of quiet.
// Her tools are the call's (desk, device_internet, house_status, send_command, reply_house, end_call), run through the
// NAS's tablet endpoints, plus show_screen (she fetches a gadget screen) and face (her eyes answer the moment). The
// house's answers to her commands come from nas/farida/out and are spoken into the session as house text.
// No key: she looks tired and grey and the line under her eyes says it comes from his phone app. Quota: she backs off
// (1, 2, 5, 10 min), and a daily quota stops her voice until 10:00 Cairo. Her chirps are never an answer.
//
// Dec 19, he said: «متتكلمش غير لما حد يرد عليها باسمها فريده» → THE WAKE GATE. Her ears listen all the time, but
// nothing reaches Gemini Live until her NAME is heard: each burst of speech (its first 3.5 s, then each next 3.5 s of a
// long one) is written down by a cheap, short Gemini call (generateContent, flash-lite, the same key, never a Live
// session; at most 600 a day, one a second, one per 6 s when nobody is in front of her) and only when it holds «فريدة»
// (فريده / Farida …) does a Live session open, fed from the start of that burst so it hears the name and what followed.
// No local keyword model for Egyptian Arabic is good enough on this tablet (none trained on her name, no recordings of
// it to train one), so this is the reliable way that costs no Live session per voice in the room.
// When the check can't run (no internet to it, refused, its daily share used) she falls back to a GATED Live session:
// it opens on speech, her answers are held back (never played, no tool runs) until the live transcript holds her name;
// what wasn't for her is dropped. Once awake a talk goes on without the name until goodbye (end_call, or her own «مع
// السلامة») or ~9 s of quiet after her last word (he said: «لما اسكت تقفل الكلام عشان توفر وقت دقايق الكلام»), then she
// sleeps (eyes closed) and the next «فريدة» opens a fresh session (resumed, so she keeps the context).
// Her eyes always say her state (Face.mode): asleep / idle / attentive (heard her name) / thinking / speaking /
// offline (grey: no internet, key, NAS or mic) / quota. The minutes of open sessions are counted per day (#mins).
(function () {
  "use strict";
  const NAT = window.FaridaNative || null;
  const T = () => window.FaridaTablet || null, FV = () => window.FaridaVoice || null;
  const $ = (id) => document.getElementById(id);
  const MODELS = ["gemini-2.5-flash-native-audio-preview-12-2025"];
  const BACKOFF = [1, 2, 5, 10];   // minutes, after 1011 / 429
  // our own daily caps (Google doesn't publish the free tier's Live minutes per key). The minutes are the real limit; build 21:
  // her real talks (opened by her name, a tap, the house) may be many in a day (the whole family calls her), the gated
  // fallback stays at 40, so a runaway loop still stops and the minutes still hold
  const BUDGET = { sessions: 120, gated: 40, audioMin: 90 };
  const IDLE_MS = 9000, CAP_MS = 10 * 60000, STREAM_TAIL_MS = 1200, HANDLE_MS = 100 * 60000, GATED_CAP_MS = 3 * 60000, GATE_RESERVE = 10;
  // the name check (a short generateContent on the burst's sound)
  // build 9: Google's «-latest» names after the dated ones, so a retired model never silences her (a 404 tries the next)
  const CHECK = { models: ["gemini-2.5-flash-lite", "gemini-flash-lite-latest", "gemini-2.5-flash", "gemini-flash-latest"], plain: {}, gapMs: 1000, lonelyGapMs: 6000, perDay: 600, perMin: 12, winFrames: 175, minMs: 300,
    timeout: 9000, maxWins: 4, errRunMax: 3 };
  /** her name in a transcript: فريدة / فريده / فاريدة / فريد (his male voice), Farida / Fareeda / Frida / Farid */
  const norm = (t) => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase();
  const nameIn = (t) => /فا?ريد/.test(norm(t)) || /\b(farida|fareeda|fareda|faridah|frida|frieda|freeda|fryda|fareedah|farid|fareed|faried)\b/.test(norm(t));
  const BYE = /مع السلامه|باي باي|\bbye\b|goodbye|تصبحي? علي خير|في امان الله/;

  const S = {
    conf: null, confAt: 0, confErr: "", models: MODELS.slice(), voice: "Kore",
    live: null, state: "idle",   // idle | opening | open
    openedAt: 0, lastAct: 0, aiAt: 0, streaming: false, sendFrom: 0,
    handle: "", handleAt: 0, fails: 0, offUntil: 0, offWhy: "",
    sentCmds: [], ownerSaid: "", heard: false, pending: {}, outSince: 0, unsaid: [],
    hb: null, hbAt: 0, nasSeen: 0, devs: null, devsAt: 0, cand: null, speechFrames: [], logs: [],
    // the wake gate (Dec 19)
    awake: false, asleep: false, gated: false, gateText: "", held: [], play0: null, drops: 0, onWake: [], aiTurn: "",
    turnAt: 0, toolN: 0, netDown: false, checkOff: 0, lastCheck: 0, checking: 0, checks: 0, called: 0, checkErr: "",
    idleMs: IDLE_MS, cuts: 0, barge: null, lastEnd: "", countFrom: 0,
    tr: [], trWho: [], trPlace: "home",   // build 20: the talk going on, for her memory (mind.js)
    // build 8: the gate's health for her heartbeat (ok / not her / empty transcripts / errors in a row / median ms), the
    // checks of the last minute, a burst waiting for its turn, where her settings came from (nas | cache | none)
    gate: { ok: 0, no: 0, nil: 0, ms: [], errRun: 0, st: "-" }, checkTimes: [], queued: null, confSrc: "none", sleepWhy: "",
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
  // her own daily count (he asked Dec 19 for a counter of the minutes he can talk to her): from local midnight, the
  // minutes Live sessions were OPEN (what really uses the quota), the sessions, and the name checks
  const localDay = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date(t || Date.now()));
  // build 20: `sessions` = her real talks (her name, a tap, the house), `gated` = the listening-only fallback's sessions
  // (counted apart: Dec 20 the fallback used all 40 while Google's check was refused, and her name opened nothing all day)
  function budget() {
    let b; try { b = JSON.parse(localStorage.getItem("talkBudget") || "null"); } catch (e) { b = null; }
    if (!b || b.day !== localDay()) b = { day: localDay(), sessions: 0, gated: 0, audioMs: 0, openMs: 0, checks: 0, v: 2 };
    if (b.v !== 2) { b.gated = b.sessions || 0; b.sessions = 0; b.v = 2; }   // an older build's count: it was the fallback's
    b.openMs = b.openMs || 0; b.checks = b.checks || 0; b.gated = b.gated || 0;
    return b;
  }
  /** the open session's time so far goes into today's count (every second while open, and when it closes) */
  function countOpen() {
    if (!S.live || !S.countFrom) return;
    const now = Date.now(), b = budget(); b.openMs += now - S.countFrom; S.countFrom = now; saveBudget(b);
  }
  const arDigits = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  /** «١٢ من ٩٠ دقيقة كلام» (small, bottom left by her build number; hidden with her full face) */
  function minutes() {
    const b = budget(), used = Math.ceil(b.openMs / 60000);
    const el = $("mins"); if (el) el.textContent = arDigits(used) + " من " + arDigits(BUDGET.audioMin) + " دقيقة كلام";   // build 14: a chip (#strip), «النهارده» once is enough
    return { min: used, of: BUDGET.audioMin, sessions: b.sessions, max: BUDGET.sessions, checks: b.checks };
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
  // Dec 20 (he takes her to work on mobile data): her settings are KEPT on the tablet (her own storage, never in a log)
  // and refreshed from the NAS whenever it answers (home Wi-Fi, else her Tailscale), so she talks with the NAS out of reach
  const CONF_KEY = "faridaConf";
  function confCached() {
    try { const c = JSON.parse(localStorage.getItem(CONF_KEY) || "null"); return c && typeof c.key === "string" ? c : null; } catch (e) { return null; }
  }
  async function loadConf() {
    let next = 60000;   // a minute: «عرّفها عليّا» on his phone (conf.enroll) is good for 3 min
    try {
      const c = await nasGet("farida/conf.json", 15000);
      const had = S.conf && S.conf.key;
      S.conf = { key: String(c.key || ""), voice: String(c.voice || S.voice), lang: c.lang === "en" ? "en" : "ar", call: String(c.call || ""), v: +c.v || 0, enroll: +c.enroll || 0 };
      try { localStorage.setItem(CONF_KEY, JSON.stringify(Object.assign({}, S.conf, { enroll: 0, at: Date.now() }))); } catch (e) {}
      if (window.Faces) Faces.onConf(S.conf);
      S.confAt = Date.now(); S.confErr = ""; S.confSrc = "nas";
      if (!!had !== !!S.conf.key) log("conf v" + S.conf.v + ": key " + (S.conf.key ? "set" : "none"));
    } catch (e) {
      S.confErr = e.code === 403 ? "not paired" : "no nas"; next = 30000;
      if (!S.conf) { const c = confCached(); if (c) { S.conf = c; S.confSrc = "cache"; log("conf from the tablet's own copy (the NAS: " + S.confErr + ")"); } }
    }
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
    if (b.openMs >= BUDGET.audioMin * 60000) return "budget";
    if (b.sessions >= BUDGET.sessions) return "talks";   // build 21: the count, not the minutes (Dec 20 it said the minutes were over at 29 of 90)
    return "";
  }
  /** what's wrong for her eyes: why() + no internet (Gemini unreachable) + the NAS lost after she had her conf */
  function health() {
    const w = why(); if (w && w !== "wait") return w;
    if (S.netDown || navigator.onLine === false) return "net";
    if (S.conf && !S.conf.key && S.confErr && Date.now() - (S.nasSeen || 0) > 3 * 60000) return "nas";
    return "";
  }
  let lastMood = null;
  function mood() {
    const w = why(), h = health(), t = T(), TX = (t && t.TEXT) || {};
    dot(S.state !== "idle" && S.awake ? "cloud" : window.Ears && Ears.state === "on" ? "listen" : "");
    if (h === lastMood) return w;
    lastMood = h;
    eyes();
    if (h === "nokey") note(TX.noKey);
    else if (h === "core") note(TX.noCore);
    else if (h === "nas") note(TX.noNas || "");
    else if (h === "net") note(TX.noNet || "");
    else if (h === "nomic") note(TX.noMic);
    else if (h === "day" || h === "budget" || h === "talks") { note(h === "day" ? TX.quotaDay : h === "talks" ? (TX.talks || TX.budget) : TX.budget); Face.chirp && Face.chirp([[600, 380, .35]], .1); }
    else if (h === "backoff") { Face.set("sad", 2500); note(TX.backoff ? TX.backoff(Math.max(1, Math.round((S.offUntil - Date.now()) / 60000))) : ""); Face.chirp && Face.chirp([[600, 380, .35]], .1); }
    else note("");
    return w;
  }
  /** her eyes say her state (Face.mode), he reads it at a glance */
  function eyeMode() {
    if (S.awake && S.state !== "idle") {
      if (S.live && S.live.speaking) return "speaking";
      if (S.state === "open" && (S.toolN > 0 || (S.turnAt > S.aiAt && Date.now() - S.turnAt < 15000))) return "thinking";
      return "attentive";
    }
    const h = health();
    if (h === "day" || h === "budget" || h === "talks") return "quota";
    if (h && h !== "backoff") return "offline";
    return S.asleep ? "asleep" : "idle";
  }
  function eyes() {
    try {
      if (!window.Face || !Face.mode) return;
      const m = eyeMode();
      // build 8: «offline» (no key / NAS / internet / mic) is a COLOUR over her sleep, not instead of it: asleep and
      // offline = lids shut and grey (the lamp still goes out), awake and offline = open and grey (Face keeps a doze
      // under "offline", so the lids are put right first)
      if (m === "offline" && !!S.asleep !== !!Face.dozing) Face.mode(S.asleep ? "asleep" : "idle");
      Face.mode(m);
    } catch (e) {}
  }

  // ---- a session
  /** o.gated: the fallback (no name check possible): the session listens, her answers held until she hears her name */
  async function open(from, kick, why0, o) {
    o = o || {};
    if (S.state !== "idle") return false;
    if (window.Shush && Shush.silent) { log("no session: silent (shh)"); return false; }
    const w = mood();
    if (w) { log("no session: " + w); return false; }
    const b = budget();
    if (o.gated && (b.gated >= BUDGET.gated || (b.gated >= BUDGET.gated - GATE_RESERVE && !(window.Faces && Faces.here)))) { log("no gated session: today's are used"); return false; }
    if (o.gated) b.gated++; else b.sessions++;
    saveBudget(b);
    const t = T(), c = S.conf, voice = c.voice || S.voice;
    S.state = "opening"; S.openedAt = S.lastAct = Date.now(); S.heard = false; S.ownerSaid = ""; S.sentCmds = [];
    S.streaming = from != null; S.sendFrom = from == null ? (window.Ears ? Ears.n : 0) : from;
    S.gated = !!o.gated; S.gateText = ""; S.held = []; S.aiTurn = ""; S.turnAt = 0; S.barge = null;
    S.tr = []; S.trWho = window.Mind ? Mind.whoIds() : []; S.trPlace = window.Mind ? Mind.place() : "home";   // build 20: the talk for her memory
    if (!S.gated) { S.awake = true; S.asleep = false; }
    eyes(); dot(S.gated ? "listen" : "cloud");
    const fresh = S.handle && Date.now() - S.handleAt < HANDLE_MS;
    const plug = window.FaridaPlug, plugLater = plug && !S.gated ? plug.laterHint() : null;   // build 9 (plug.js): what waited for her name
    const extra = S.gated ? gateNote(aiName(voice)) : awakeNote(why0) + socialNote() + (plugLater ? plugLater.text : "");
    const live = S.live = new GeminiLive({
      key: c.key, models: S.models, voice: voice, system: t.prompt(voice, c.lang, c.call) + here() + (plug ? plug.contextLine() : "") + (window.Mind ? Mind.note() : "") + extra, tools: t.tools(""),
      external: true, kick: kick == null ? null : kick, resume: fresh ? S.handle : "",
      setupExtra: (m) => t.setupExtra(m, c.lang),
      onResumeHandle: (h) => { S.handle = h; S.handleAt = Date.now(); },
      onText: (role, txt) => {
        if (S.live !== live) return;
        if (window.MindCore) {   // build 20: what was said, for her memory (sent when the talk ends, only if she was awake)
          MindCore.addLine(S.tr, role === "me" ? "he" : "she", txt, Date.now());
          if (role === "me" && window.Mind) for (const id of Mind.whoIds()) if (!S.trWho.includes(id)) S.trWho.push(id);
        }
        if (role === "me") {
          S.ownerSaid += txt; if (txt.trim()) S.heard = true; S.lastAct = Date.now();
          if (S.gated) { S.gateText += " " + txt; if (nameIn(S.gateText)) wake("her name (live)"); }
        } else if (!S.gated) { S.aiAt = Date.now(); S.aiTurn += txt; }
      },
      onLevel: (who, v) => { if (who === "ai" && v > .01 && !S.gated) { S.aiAt = Date.now(); Face.talk(Math.min(1, v * 6)); } },
      onTool: (fc) => tool(fc),
      onTurnDone: () => { if (S.live !== live) return; S.lastAct = Date.now(); if (S.gated) gateTurnDone(live); else turnDone(live); },
      onError: (e) => { if (S.live === live) failed(e.code, e.reason, e.quota, true); },
      onUsage: (u) => { S.tokens = (u && u.totalTokenCount) || S.tokens; },
    });
    // her voice (Dec 19 «الكلام اللي بيقطع»): a 0.35 s cushion before the first chunk (the tablet's WebView is slower than
    // a phone), then chunks back to back on the AudioContext clock (live.js); a cut (the server's barge-in) is counted.
    // While the session is GATED her answers wait here, never played.
    live.cushion = 0.35;
    const play0 = S.play0 = live._play.bind(live);
    live._play = (d) => { if (S.gated && S.live === live) { S.held.push(d); if (S.held.length > 600) S.held.shift(); } else play0(d); };
    const flush0 = live._flush.bind(live);
    live._flush = () => { if (live.sources.length) { S.cuts++; log("her voice cut (interrupted)"); } flush0(); };
    log("open (" + (why0 || "speech") + ")" + (S.gated ? " gated" : "") + (fresh ? " resume" : ""));
    try { NAT && NAT.audioMode && NAT.audioMode(true); } catch (e) {}
    const ok = await live.connect();
    if (S.live !== live) return false;
    if (!ok) { failed(0, live.lastError || "", live.quotaHit, false); return false; }
    await live.begin();
    if (S.live !== live) return false;
    S.state = "open"; S.fails = Math.min(S.fails, 1); S.netDown = false; S.countFrom = Date.now();
    log("open: " + live.model);
    pump();
    poll();
    if (!S.gated) {
      const un = houseOk() ? S.unsaid.splice(0) : []; un.forEach((x) => live.sayWhenFree(x));
      if (plug) {   // build 9: what the first turn's hint held is taken now; anything newer (or a gated start woken while opening) follows
        if (plugLater) plugLater.done();
        const more = plug.laterHint(); if (more.n) { live.sayWhenFree(more.text.trim(), "plug-later"); more.done(); }
        plug.emit("open", { why: why0 || "speech" });
      }
    }
    return true;
  }

  const aiName = (voice) => { const fv = FV(); return fv && fv.aiName ? fv.aiName(voice || (S.conf && S.conf.voice) || S.voice) : "فريدة"; };
  function gateNote(nm) {
    return `\n\n(مهم جدًا: إنتي في البيت والناس بتتكلم حواليكي، وممكن تلفزيون شغال. ماتردّيش ولا تقولي ولا كلمة ولا تنادي أي أداة غير لما حد يناديكي باسمك «${nm}». لو الكلام مش ليكي اسكتي خالص. بعد ما يناديكي كمّلي الكلام معاه عادي من غير ما يحتاج يقول اسمك تاني.)`;
  }
  function awakeNote(why0) {
    return why0 === "tap" ? "" : "\n\n(لسه نادالك باسمك: ردّي عليه على طول. بعد كده الكلام بينكم عادي من غير ما يقول اسمك تاني، لحد ما يودّعك أو يسكت.)";
  }
  /** what happened while she couldn't talk (a greeting by name, «انت مين؟», «خلاص عرفتك»): said in her first answer */
  function socialNote() {
    const now = Date.now(), l = S.onWake.filter((x) => now - x.at < 10 * 60000); S.onWake = [];
    return l.length ? "\n\n(حاجات حصلت قبل ما ينادوكي، قوليها في أول ردك بخفة لو لسه تنفع:)\n" + l.map((x) => x.kick).join("\n") : "";
  }
  /** faces.js: something to say about who's in front. Said now only inside a talk; otherwise at her next wake. */
  function social(kick, key) {
    if (S.state === "open" && S.awake && S.live) { S.live.sayWhenFree(kick, key); return true; }
    S.onWake = S.onWake.filter((x) => (!key || x.key !== key) && Date.now() - x.at < 10 * 60000);
    S.onWake.push({ kick, key, at: Date.now() }); if (S.onWake.length > 4) S.onWake.shift();
    return false;
  }
  /** the gated session heard her name: her held answer plays, the talk goes on as a normal one */
  function wake(how) {
    if (S.awake && !S.gated) return;
    S.gated = false; S.awake = true; S.asleep = false; S.called++;
    log("awake: " + how);
    const h = S.held.splice(0); if (S.play0) h.forEach((d) => S.play0(d));
    const live = S.live;
    if (live) {
      if (houseOk()) S.unsaid.splice(0).forEach((x) => live.sayWhenFree(x));   // build 9 (office.js): at work, the house's news only with his face
      const sn = socialNote(); if (sn) live.sayWhenFree(sn.trim(), "social");
      const plug = window.FaridaPlug;   // build 9 (plug.js): what waited for her name; only on an open socket (else open() says it)
      if (plug && S.state === "open") {
        const lh = plug.laterHint(); if (lh.n) { live.sayWhenFree(lh.text.trim(), "plug-later"); lh.done(); }
        plug.emit("open", { why: how });
      }
    }
    eyes(); dot("cloud");
  }
  /** a gated turn ended: not for her = dropped (a moment for a late transcript first) */
  function gateTurnDone(live) {
    setTimeout(() => {
      if (S.live !== live || !S.gated) return;
      if (S.held.length) { S.drops++; log("not for her: answer dropped"); }
      S.held = []; S.gateText = "";
    }, 700);
  }
  /** her turn ended: a goodbye of hers («مع السلامة») ends the talk even if she didn't call end_call */
  function turnDone(live) {
    const said = norm(S.aiTurn); S.aiTurn = "";
    if (S.awake && BYE.test(said)) { log("she said goodbye"); setTimeout(() => { if (S.live === live) close("goodbye"); }, live.remainingMs + 600); }
  }

  // who is in front (faces.js): in her prompt at the start, and a short note when it changes during a talk
  function here() { const x = window.Faces ? Faces.context() : ""; return x ? "\n\n(من عينيك على التابلت، دي معلومة ليك مش كلام تقوليه:)\n" + x : ""; }
  if (window.Faces) Faces.on("here", (x) => {
    if (S.state !== "open" || !S.live || !S.awake) return;
    S.live.sayWhenFree("(معلومة من عينيك، ماترديش عليها بكلام: " + (x || "مفيش حد قدامك دلوقتي") + ")", "here");
  });

  function close(why0) {
    const live = S.live; if (!live) return;
    countOpen(); S.countFrom = 0;
    const wasAwake = S.awake;
    // build 20: a talk she was awake for goes to her memory (his words and hers, who was in front, home or work)
    if (wasAwake && why0 !== "shush" && window.Mind && S.tr && S.tr.length) {
      try { Mind.talked({ lines: S.tr, who: S.trWho, place: S.trPlace, mins: (Date.now() - S.openedAt) / 60000 }); } catch (e) { log("mind: " + e.message); }
    }
    S.tr = [];
    S.live = null; S.state = "idle"; S.streaming = false; S.gated = false; S.held = []; S.awake = false; S.barge = null; S.lastEnd = why0;
    if (wasAwake && why0 !== "shush") S.asleep = true;   // the talk is over: her eyes close until her name
    try { live.stop(); } catch (e) {}
    if (live.audioIn > 0) S.fails = 0;
    try { NAT && NAT.audioMode && NAT.audioMode(false); } catch (e) {}
    if (window.Ears) Ears.boost = 0;
    log("close (" + why0 + ")" + (live.audioIn ? " audio " + live.audioIn : "") + (wasAwake && why0 !== "shush" ? ", asleep" : ""));
    lastMood = null; mood(); minutes();
    if (window.FaridaPlug) FaridaPlug.emit("close", { why: why0 });   // build 9 (plug.js)
  }

  /** the «shh» gesture (shush.js): stop at once, mid-word. The session's socket and both its audio contexts are closed
   *  (nothing queued plays), and nothing waiting to be said survives: not the greeting, not the house's news. */
  function hush() {
    S.unsaid.length = 0; S.onWake.length = 0; S.cand = null; S.streaming = false;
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
    if (!wasOpen && !quota && (code === 0 || code === 1006) && !/quota|key|permission|denied/i.test(reason)) S.netDown = true;   // no answer at all: no internet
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
    if (quiet) { live.endAudio(); S.streaming = false; S.turnAt = Date.now(); log("his turn sent"); }
  }

  // ---- engagement. Inside a talk: his bursts go on to Gemini (while SHE speaks, only a clearly louder one held ≥ 0.7 s:
  //      her own voice coming back through the mic must never cut her off, Dec 19 «الكلام اللي بيقطع»).
  //      Outside a talk: the name check on each burst; only her name opens a session (the wake gate).
  const herVoice = () => !!(S.live && (S.live.speaking || S.live.remainingMs > 0 || Date.now() - S.aiAt < 400));
  function onStart(ev) {
    if (S.state === "open") {   // inside a talk: any burst goes on
      if (herVoice() && !S.streaming) { S.barge = ev; return; }   // decided in onFrame (louder and held)
      if (!S.streaming) { S.streaming = true; S.sendFrom = Math.max(S.sendFrom, ev.from); }   // never a frame twice
      S.lastAct = Date.now();
      return;
    }
    S.cand = { from: ev.from, at: ev.at, wins: 0, checkedTo: ev.from };
  }
  function onEnd(ev) {
    S.barge = null;
    const c = S.cand;
    if (!c || S.state !== "idle" || (window.Shush && Shush.silent) || !useChecks()) return;
    if (ev.ms >= CHECK.minMs && ev.to - c.checkedTo >= 15) check(c, Math.max(c.from, c.checkedTo - 25), ev.to);
  }
  function busyRoom() { const f = S.speechFrames; return f.length > 3000 && f.filter(Boolean).length / f.length > .7; }
  function onFrame() {
    S.speechFrames.push(Ears.speaking ? 1 : 0); if (S.speechFrames.length > 6000) S.speechFrames.shift();   // 120 s
    Ears.boost = herVoice() ? 18 : 0;   // her own voice in the room: only a much louder voice counts
    if (S.state === "open") {
      if (S.barge && !S.streaming && Ears.speaking && Ears.burstMs() >= 700) {   // he talks over her: he wins
        S.streaming = true; S.sendFrom = Math.max(S.sendFrom, S.barge.from); S.barge = null; S.lastAct = Date.now(); log("he talks over her");
      }
      pump(); return;
    }
    if (S.state !== "idle" || !S.cand) return;
    if (window.Shush && Shush.silent) { S.cand = null; return; }   // silent: a voice (a meeting's) never wakes her
    if (!Ears.speaking) { S.cand = null; return; }
    const c = S.cand;
    if (useChecks()) {   // a long burst: each 3.5 s window is checked (a TV's talk: one check per window, capped)
      if (Ears.n - c.checkedTo >= CHECK.winFrames + 20 && c.wins < CHECK.maxWins) check(c, Math.max(c.from, c.checkedTo - 25), Ears.n);
      return;
    }
    // the fallback without the check: a gated Live session (her answers held until her name). Dec 20: she must never
    // stay deaf because of it: someone seen in the last 2 min, or a clear voice near her, is enough (at night only with
    // someone seen)
    const need = busyRoom() ? 800 : 500;
    if (Ears.burstMs() < need) return;
    S.cand = null;
    const sn = window.Senses, seenAgo = sn && sn.cam === "on" ? performance.now() - (sn.seenAt || -1e9) : 0;
    const someone = (window.Faces && Faces.here > 0) || seenAgo < 120000, near = Ears.db > Ears.floorDb + 18;
    if (night() && !someone) { log("night: only a tap or her name"); return; }
    if (!someone && !near) { log("a voice, nobody in front of her"); return; }
    if (window.FaridaPlug && !FaridaPlug.policy("namecheck", { gated: true })) { log("no gated talk: a plug policy"); return; }   // build 9
    open(c.from, null, "speech", { gated: true });
  }

  // ---- the name check: the burst's sound → a short Gemini call that writes it down → her name or not
  // build 20 (Dec 20, «بنادي عليها مش بتسمع اسمها»): her ears on the NAS (faster-whisper, farida/hear) write the burst
  // down first: no tokens, no Google quota. Gemini's check is only the fallback while the NAS's ears don't answer.
  const EARS = { ok: 0, fail: 0, offUntil: 0, last: 0 };
  const earsOn = () => !/[?&]nohear\b/.test(location.search) && Date.now() >= EARS.offUntil;   // ?nohear: tests of Google's check
  function useChecks() {
    if (/[?&]nocheck\b/.test(location.search) || !S.conf || why()) return false;
    if (earsOn()) return true;
    if (!S.conf.key) return false;
    return Date.now() >= S.checkOff && budget().checks < CHECK.perDay;
  }
  function pcmB64(pcm) {
    const u = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.length * 2); let bin = "";
    for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  async function earsCheck(pcm, nm) {
    const M = window.Mind, keep = !!(M && M.keepHeard());   // build 20: at home her ears also feed her memory (the NAS keeps the words in memory only)
    const r = await nasPost("farida/hear", { pcm: pcmB64(pcm instanceof Int16Array ? pcm : Int16Array.from(pcm)), hot: nm, keep, who: keep ? M.whoIds() : [] }, 15000);
    // an answer with no written words in it (an older NAS that doesn't know farida/hear yet) is no hearing: Gemini's check
    if (!r || typeof r.text !== "string") throw Object.assign(new Error("the NAS's ears gave no words"), { code: 502 });
    EARS.ok++; EARS.last = Date.now();
    return { text: r.text, called: false, local: true };
  }
  function wavB64(pcm) {
    const n = pcm.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const w = (o, str) => { for (let i = 0; i < str.length; i++) v.setUint8(o + i, str.charCodeAt(i)); };
    w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
    new Int16Array(buf, 44).set(pcm);
    const u = new Uint8Array(buf); let bin = "";
    for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  // build 12: the check's POST goes through Java when it can (FaridaNative.gemPost): the MatePad's WebView fetch to
  // Google failed every time (status 0, Dec 20). The answer looks like a fetch Response (status, ok, text, json, clone).
  const GEM = { n: 0, cb: {} };
  window.__gemCb = function (id, code, body, err) { const f = GEM.cb[id]; if (f) { delete GEM.cb[id]; f(code, body, err); } };
  function gemPost(url, body, signal) {
    const N = window.FaridaNative;
    if (!N || typeof N.gemPost !== "function") return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, signal });
    return new Promise((ok, no) => {
      const id = "g" + (++GEM.n);
      const resp = (code, text) => ({ status: code, ok: code >= 200 && code < 300, text: () => Promise.resolve(text), json: () => Promise.resolve(JSON.parse(text)), clone() { return resp(code, text); } });
      GEM.cb[id] = (code, text, err) => code ? ok(resp(code, text || "")) : no(Object.assign(new Error(err || "no answer"), { name: "native" }));
      if (signal) signal.addEventListener("abort", () => { if (GEM.cb[id]) { delete GEM.cb[id]; no(Object.assign(new Error("timeout"), { name: "AbortError" })); } });
      try { N.gemPost(id, url, body, CHECK.timeout); } catch (e) { delete GEM.cb[id]; no(e); }
    });
  }
  async function nameCheck(pcm) {
    const nm = aiName(), lat = nm === "فريد" ? "Farid" : "Farida";
    if (earsOn()) {
      try { return await earsCheck(pcm, nm); }
      catch (e) {
        EARS.fail++; EARS.offUntil = Date.now() + (e.code ? 2 * 60000 : 30000);
        log("ears on the NAS: " + String((e && e.message) || e).slice(0, 80) + ": Gemini's check meanwhile");
        if (!S.conf.key) throw Object.assign(new Error("ears down, no key"), { code: 0 });
      }
    }
    { const b = budget(); b.checks++; saveBudget(b); }   // build 20: only Google's checks count to its daily share, the NAS's ears are free
    const ask = `Recording from a room in an Egyptian home (Egyptian Arabic, maybe some English). The home assistant is called «${nm}» (${lat}). ` +
      `Write what is said, in the letters of its language, and whether someone says her name «${nm}» (calls her, e.g. «يا ${nm}» or «${nm} …»). ` +
      `Answer JSON only: {"text": "...", "called": true or false}. No clear words: {"text": "", "called": false}.`;
    const parts = [{ inlineData: { mimeType: "audio/wav", data: wavB64(pcm) } }, { text: ask }];
    const fast = { temperature: 0, maxOutputTokens: 200, responseMimeType: "application/json", thinkingConfig: { thinkingBudget: 0 } };
    // build 9: a model that only works thinking (a «latest» name Google moved) refuses a budget of 0 with a 400 that says
    // so: the same model once more without it (room for its thoughts), remembered for the day so it costs one try
    const plain = { temperature: 0, maxOutputTokens: 2048, responseMimeType: "application/json" };
    const fails = []; let last429 = null;
    for (const m of CHECK.models) {
      let r, g = CHECK.plain[m] ? plain : fast;
      for (;;) {
        const ac = new AbortController(), to = setTimeout(() => ac.abort(), CHECK.timeout);
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(S.conf.key)}`;
        const body = JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: g });
        try { r = await gemPost(url, body, ac.signal); }
        catch (e) { throw Object.assign(new Error("no internet: " + String((e && (e.name + " " + e.message)) || e).slice(0, 120)), { code: 0 }); }
        finally { clearTimeout(to); }
        if (r.status !== 400 || g === plain) break;
        let why = ""; try { why = await r.clone().text(); } catch (e) {}
        if (!/thinking/i.test(why)) break;
        CHECK.plain[m] = true; g = plain;
      }
      if (!r.ok) {
        // build 15: every model's refusal is kept (the 429 named only the last one, Dec 20), and a 429 on one model tries
        // the next (each model has its own free quota)
        let why = ""; try { why = await r.text(); } catch (e) {}
        why = String(why).replace(/\s+/g, " ");
        fails.push(m.replace(/^gemini-/, "") + ":" + r.status + (r.status === 404 ? "" : " " + why.slice(0, 70)));
        if (r.status === 429) { last429 = last429 || { daily: /per.?day|PerDay|daily/i.test(why) }; if (m !== CHECK.models[CHECK.models.length - 1]) continue; }
        else if (r.status === 404 || (r.status === 400 && m !== CHECK.models[CHECK.models.length - 1])) continue;
        const code = last429 ? 429 : r.status;
        throw Object.assign(new Error("http " + fails.join(" | ")), { code, daily: !!(last429 && last429.daily) });
      }
      const j = await r.json(), txt = (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map((p) => p.text || "").join("");
      let o = {}; try { o = JSON.parse(txt.replace(/^```(?:json)?\s*|\s*```$/g, "")); } catch (e) { o = { text: txt, called: false }; }
      return { text: String(o.text || ""), called: o.called === true };
    }
    if (last429) throw Object.assign(new Error("http " + fails.join(" | ")), { code: 429, daily: last429.daily });
    throw Object.assign(new Error("no model: " + fails.join(" | ")), { code: 404 });
  }
  /** when the next check may run (ms from now): the gap after the last one, and ≤ 12 in any minute */
  function checkWait(now) {
    const sn = window.Senses;
    const lonely = sn && sn.cam === "on" && performance.now() - (sn.seenAt || -1e9) > 60000 && !(window.Faces && Faces.here);
    S.checkTimes = S.checkTimes.filter((t) => now - t < 60000);
    let w = Math.max(0, S.lastCheck + (lonely ? CHECK.lonelyGapMs : CHECK.gapMs) - now);
    if (S.checkTimes.length >= CHECK.perMin) w = Math.max(w, S.checkTimes[0] + 60000 - now);
    return w;
  }
  function check(c, from, to) {
    c.wins++; c.checkedTo = to;
    if (window.FaridaPlug && !FaridaPlug.policy("namecheck", { gated: false })) { log("no name check: a plug policy"); return; }   // build 9
    const now = Date.now(), w = checkWait(now);
    if (w <= 0 && !S.queued) return runCheck(c, from, to);
    // too soon: the burst waits for its turn (a newer window of the same burst joins it, ≤ 7 s of sound)
    const q = S.queued;
    if (q && q.c === c) { q.to = to; q.from = Math.max(q.from, to - 350); }
    else S.queued = { c, from, to };
    log("check: waits " + Math.round(w) + " ms");
    clearTimeout(check.t); check.t = setTimeout(nextQueued, Math.max(50, w));
  }
  function nextQueued() {
    const q = S.queued; if (!q) return;
    const w = checkWait(Date.now());
    if (w > 0) { clearTimeout(check.t); check.t = setTimeout(nextQueued, w); return; }
    S.queued = null;
    if (S.state !== "idle" || (window.Shush && Shush.silent) || !useChecks()) return;
    runCheck(q.c, q.from, q.to);
  }
  async function runCheck(c, from, to) {
    const now = Date.now();
    S.lastCheck = now; S.checks++; S.checkTimes.push(now);
    const pcm = Ears.frames(Math.max(from, Ears.oldest()), to);
    S.checking++;
    let r;
    const G = S.gate;
    try { r = await nameCheck(pcm); S.netDown = false; S.checkErr = ""; G.errRun = 0; G.st = "ok"; }
    catch (e) {
      S.checkErr = String(e.code != null ? e.code : e.message);
      S.checkWhy = String(e.message || "").slice(0, 400);   // build 12: the real reason, for her report
      G.errRun++; G.st = "e" + S.checkErr;
      if (e.code === 0) { S.netDown = true; S.checkOff = Date.now() + 30000; }
      else if (e.code === 429) S.checkOff = Date.now() + (e.daily ? 30 * 60000 : 60000);   // the minute's share: back in a minute
      else S.checkOff = Date.now() + 30 * 60000;   // no such model / a refused key: the gated fallback meanwhile
      if (G.errRun >= CHECK.errRunMax) S.checkOff = Math.max(S.checkOff, Date.now() + 10 * 60000);   // failing again and again: never deaf
      log("check failed (" + S.checkErr + "): the gated fallback for now");
      if (G.errRun === CHECK.errRunMax) { try { window.FaridaDiag && FaridaDiag.add("name check", "failed " + G.errRun + "x (" + S.checkErr + (S.checkWhy ? " " + S.checkWhy : "") + "): the gated Live path for 10 min"); } catch (x) {} }
      mood();
      return;
    } finally { S.checking--; }
    const called = r.called || nameIn(r.text);
    const ms = Date.now() - now; G.ms.push(ms); if (G.ms.length > 21) G.ms.shift();
    if (called) G.ok++; else if (!r.text.trim()) G.nil++; else G.no++;
    log("check: " + (called ? "her name" : r.text.trim() ? "not her" : "no words") + " (" + ms + " ms)");
    if (!called || S.state !== "idle" || (window.Shush && Shush.silent)) return;
    if (S.cand === c) S.cand = null;
    S.called++;
    open(Math.max(from, Ears.oldest()), null, "her name");
  }

  // a tap on her face: she wakes for him and says a short «أيوه؟»
  let tapAt = null;
  function tapHook() {
    const cv = $("face"); if (!cv) return;
    cv.addEventListener("pointerdown", (e) => { tapAt = { x: e.clientX, y: e.clientY, t: Date.now() }; });
    cv.addEventListener("pointerup", (e) => {
      const d = tapAt; tapAt = null;
      if (!d || !Face.full || Date.now() - d.t > 500 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 25) return;
      // a double tap = silent (shush.js): the single tap waits 330 ms to be sure it was only one
      clearTimeout(tapHook.t);
      tapHook.t = setTimeout(() => {
        if (window.Shush && (Shush.silent || Shush.justResumed() || Shush.doubleSoon())) return;
        if (S.state === "idle") open(null, "(لمسك وبصلك. قول «أيوه؟» أو كلمة ترحيب قصيرة بس واستنى)", "tap");
      }, 330);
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
    // build 9 (office.js): at work the one talking to her may be a colleague: the house's news waits for his face
    if (S.state === "open" && S.awake && S.live && houseOk()) { S.live.sayWhenFree(say); S.lastAct = Date.now(); return; }
    // she speaks only when called by her name: kept for her next talk, her eyes show something came
    S.unsaid.push(say); if (S.unsaid.length > 5) S.unsaid.shift();
    Face.set("curious", 2500);
  }

  // ---- her tools
  const MOOD_ALIAS = { kiss: "shy", blush: "shy", heart: "love", hearts: "love", laugh: "joy", angry: "angry", mad: "angry" };
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "t-" + Date.now() + "-" + Math.random().toString(36).slice(2));

  /** a gated session runs no tool until her name was heard (a moment for the transcript first) */
  async function tool(fc) {
    if (S.gated) {
      for (let i = 0; i < 15 && S.gated; i++) await new Promise((ok) => setTimeout(ok, 100));
      if (S.gated) { log("tool while not called: " + fc.name); return { result: "(محدش ناداكي باسمك: ماتعمليش حاجة وماتقوليش ولا كلمة، وكمّلي سماع بس)", scheduling: "SILENT" }; }
    }
    S.toolN++;
    try { return await runTool(fc); } finally { S.toolN--; S.lastAct = Date.now(); }
  }
  async function runTool(fc) {
    const a = fc.args || {};
    S.lastAct = Date.now();
    log("tool " + fc.name);
    const plug = window.FaridaPlug;   // build 9 (plug.js): the parts' tools; the parts' guards before any of her own
    if (plug && plug.has(fc.name)) return await plug.run(fc);
    const blocked = plug ? plug.check(fc) : null;
    if (blocked) return blocked;
    if (fc.name === "face") {
      const m = MOOD_ALIAS[a.mood] || a.mood;
      if (Face.moods().includes(m)) { Face.set(m, m === "love" || m === "shy" ? 4500 : 3000); if (m === "love" || m === "joy" || m === "happy") Face.bounce(); }
      if ((m === "love" || m === "heart") && window.Fx) Fx.play("love", { why: "«بحبك»" });   // build 8: hearts float up
      return { result: "ok", scheduling: "SILENT" };
    }
    if (fc.name === "show_screen" || fc.name === "show") {
      const n = a.name || a.what;
      const ok = window.FaridaUI ? await FaridaUI.show(n) : false;
      return { result: ok ? "ok: الشاشة قدامه دلوقتي" : "الشاشة دي مش موجودة. الموجود: " + ["clock", "weather", "cameras", "face"].concat(window.FaridaPlug ? FaridaPlug.screens() : []).join(", ") + ".", scheduling: "SILENT" };
    }
    if (fc.name === "take_photo") {
      const r = window.Photo ? await Photo.take(a.seconds) : { ok: false, say: "الكاميرا مش جاهزة" };
      return { result: (r.ok ? "ok: " : "ماتصورتش: ") + r.say + ". قوليله ده في كلمة صغيرة." };
    }
    // build 8 (Dec 20): her little animations (fx.js), drawing on her screen like Skydive, his drawings, a game (draw.js)
    if (fc.name === "animate") {
      const r = window.Fx ? Fx.play(a.name, { tool: true }) : false;
      return { result: r ? "ok" : "مش موجودة. الموجود: " + (window.Fx ? Fx.names.join(", ") : "-"), scheduling: "SILENT" };
    }
    if (["draw", "clear_drawing", "point_camera", "draw_with_me", "tictactoe"].includes(fc.name)) {
      if (!window.Draw) return { result: "الرسم مش شغال على التابلت دلوقتي." };
      return await Draw.tool(fc.name, a, S.live);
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

  // ---- the clock of a talk: closed ~9 s after her last word with nothing from him (the minutes count only while
  //      open; he said «لما اسكت تقفل الكلام عشان توفر وقت دقايق الكلام»; the house's late answers wait for her next
  //      talk), a tool still running keeps it; 10 min at most; a gated session that never heard her name: 3 min at most
  setInterval(() => {
    if (S.state === "open") {
      countOpen();
      const last = Math.max(S.lastAct, S.aiAt, window.Ears ? Ears.lastSpeech : 0);
      const busy = (S.live && (S.live.speaking || S.live.remainingMs > 0)) || S.toolN > 0 || S.streaming;
      if (!busy && Date.now() - last > S.idleMs) close(S.gated ? "nobody called her" : "quiet");
      else if (Date.now() - S.openedAt > CAP_MS) close("10 min");
      else if (S.gated && Date.now() - S.openedAt > GATED_CAP_MS) close("gated 3 min");
    }
    if (S.offUntil && S.offUntil <= Date.now()) { S.offUntil = 0; S.offWhy = ""; }
    mood(); minutes();
  }, 1000);
  let plugSpeaking = false;   // build 9 (plug.js): "speaking" {on} on each change of her voice in a talk opened by her name
  setInterval(() => {
    eyes();
    const sp = !!(S.live && S.awake && !S.gated && (S.live.speaking || S.live.remainingMs > 0));
    if (sp !== plugSpeaking) { plugSpeaking = sp; if (window.FaridaPlug) FaridaPlug.emit("speaking", { on: sp }); }
  }, 200);

  /** her heartbeat to the NAS (home.json `tk=`): the talk side, no words, no names. Build 8: the name check's health
   *  (gst ok | e<code> | -, its answers: her name / not her / no words, the median ms), her ears, where her settings
   *  came from (nas | cache | none) and whether the NAS answered lately */
  function hb() {
    const m = minutes(), G = S.gate, ms = G.ms.slice().sort((x, y) => x - y);
    const ears = !window.Ears ? "none" : Ears.state === "on" ? "on-" + (Ears.tap || "?") + (Ears.why ? "-warn" : "") : String(Ears.state).replace(/[^A-Za-z]+/g, "-").slice(0, 20);
    return { wake: eyeMode(), why: health() || "-", min: m.min, of: m.of, ses: m.sessions, gses: budget().gated, chk: m.checks, call: S.called, drop: S.drops, cut: S.cuts,
      gate: useChecks() ? "check" : "live", cerr: S.checkErr || "-", gst: G.st, gok: G.ok, gno: G.no, gnil: G.nil, gms: ms.length ? ms[ms.length >> 1] : -1, hear: EARS.ok + "/" + EARS.fail + (earsOn() ? "" : "off"),
      mind: window.Mind ? ((m) => m.f + "/" + m.h + "/" + m.s + (m.q ? "-q" + m.q : "") + (m.err ? "-e" : ""))(Mind.status()) : "-",
      ears: ears, conf: S.conf ? S.confSrc + (S.conf.key ? "" : "-nokey") : "none", nas: S.nasSeen ? (Date.now() - S.nasSeen < 6 * 60000 ? "ok" : "old") : "none" };
  }
  /** the room's light (room.js): the lights went off = she sleeps (the lamp animation, lamp.js); on again = she wakes.
   *  Never in a talk, never while silent (the double tap / «شششش» stays as it is). */
  function sleep(why) {
    if (S.state !== "idle" || S.asleep || (window.Shush && Shush.silent)) return false;
    S.asleep = true; S.sleepWhy = why || ""; log("asleep (" + (why || "?") + ")"); eyes(); return true;
  }
  function wakeUp(why) {
    if (!S.asleep || S.state !== "idle" || (window.Shush && Shush.silent)) return false;
    S.asleep = false; S.sleepWhy = ""; log("awake (" + (why || "?") + ")"); eyes(); return true;
  }

  /** build 9 (office.js): at work the house's news wait for his face in front; a broken office.js never stops her voice */
  function houseOk() { try { return !window.Office || Office.houseOk() !== false; } catch (e) { return true; } }

  // build 9 (plug.js): FaridaPlug.say(text) inside a talk opened by her name goes to her now; false = not now (plug keeps it
  // for his next «فريدة»). Never opens a session.
  if (window.FaridaPlug) FaridaPlug.sayHook = (text, key) => {
    if (S.state !== "open" || !S.awake || S.gated || !S.live) return false;
    S.live.sayWhenFree(text, key ? "plug-" + key : undefined); S.lastAct = Date.now(); return true;
  };
  window.Talk = { S, open, close, hush, unhush, tool, failed, loadConf, mood, why, health, pump, dayKey, localDay, nextReset, BACKOFF, nasPost, night,
    social, wake, nameIn, eyeMode, minutes, hb, budget, CHECK, BUDGET, sleep, wakeUp, check, checkWait,
    get state() { return S.state; }, get awake() { return S.awake; }, get asleep() { return S.asleep; } };

  // ---- start (a reload in the middle of a talk leaves no call audio mode behind)
  try { NAT && NAT.audioMode && NAT.audioMode(false); } catch (e) {}
  { const c = confCached(); if (c) { S.conf = c; S.confSrc = "cache"; } }   // she can talk at once, the NAS refreshes it
  loadConfig().then(loadConf, loadConf);
  if (window.Ears) { Ears.on("start", onStart); Ears.on("end", onEnd); Ears.on("frame", onFrame); }
  minutes();
  tapHook();
})();
