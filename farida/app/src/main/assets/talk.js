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
//
// Dec 22 (he said «فريده بتتكلم من غير ماحد ينادي اسمها … ولما نناديها متردش او تتاخر … و سعات كتير ترد غلط … و بتقول مع
// السلامه كتير … المودل مختلف تماما عن فريده اللي عالموبايل»): the way a talk goes was written again, from what was measured
// (Google's side with made-up sentences: home-agent/live_bench.py; her own talks: `house farida talks`):
//  - a session is ready while someone is around (WARM), so her name finds it connected; every talk starts fresh
//  - only HIS turns go to Google, marked by the tablet (turn.js: activityStart / activityEnd), never the room between them
//  - her name is heard twice before a sound of hers comes out (S.doubt: her NAS again, or Google's own words). Since Dec 23 before
//    anything opens at all (S.hunch: 122 of a morning's 124 were the TV, and each kept her busy while somebody really called)
//  - nothing but him makes her talk: what she only has to know goes as a silent note, what she has to say waits for a gap
//  - the code ends a talk, not the model: no end_call, no goodbyes that nobody asked for
//  - short instructions and 13 tools of her own (voice-tablet.js)
(function () {
  "use strict";
  const NAT = window.FaridaNative || null;
  const T = () => window.FaridaTablet || null, FV = () => window.FaridaVoice || null;
  const $ = (id) => document.getElementById(id);
  // her voices, the first that works; one that Google refuses for its quota rests and the next one goes on at once. The fast
  // one first since Dec 22 (he heard both and said try it: 1.2-2.2 s and 11 of 12 asks right, against 3.5-6.6 s and 7 of 12
  // of the phone's); the NAS may put another first (conf.talk.models, `house farida voice <fast|phone>`)
  const MODELS = ["gemini-2.5-flash-native-audio-preview-09-2025", "gemini-2.5-flash-native-audio-preview-12-2025", "gemini-4-live"];
  const BACKOFF = [1, 2, 5, 10];   // minutes, after 1011 / 429
  // our own daily caps (Google doesn't publish the free tier's Live minutes per key). The minutes are the real limit; build 21:
  // her real talks (opened by her name, a tap, the house) may be many in a day (the whole family calls her), the gated
  // fallback stays at 40, so a runaway loop still stops and the minutes still hold
  // 24.21 (Dec 21 21:45 «فريده عالتابلت ملهاش صوت و بتكتب بس»): 120 talks were used by 21:00 with 38 of 90 minutes, so
  // she went to writing only; the minutes are what costs (only real talk counts, 22.3), the count is a guard: 400
  const BUDGET = { sessions: 400, gated: 40, audioMin: 90 };
  // 24.22 (Dec 21 22:15, he said: «ارفع الحد بتاع الصوت عالتابلت لحد ما جيميناي نفسه يرفض الرد بحيث نعرف حد gemini»):
  // no cap of ours (talks or minutes); only Google's own refusal stops her voice, and when it does she keeps what it
  // was (the minutes / talks so far, the code, the time: `gq` in her heartbeat), so we learn Gemini's real limit
  const CAP = false;
  let BARGE_DB = 12, BARGE_MS = 450;   // 24.7: his phone's «barge» (soft 8 dB / 300 ms, normal 12 / 450, hard 18 / 700)
  const NOREPLY_MS = 7000, NR_CAP = 3, IDLE_MS = 15000, ALONE_MS = 10000, GAME_MS = 45000, CAP_MS = 10 * 60000, HANDLE_MS = 100 * 60000, GATED_CAP_MS = 3 * 60000, GATE_RESERVE = 10;
  const ANSWER_MS = 8000, NUDGE_MS = 4500, NAME_MS = 3000, MUTE_MS = 6500, OWN_MS = 4500, ASIDE_MS = 10 * 60000;   // she is waited for / «ناداكي باسمك» once / a voice Google refused rests
  // the name check: her ears on the NAS first (farida/hear), Google's generateContent only while they're really off.
  // Build 23 (Dec 20, «بنادي عليها مش بتسمع»): the first window goes after ~2 s of a burst (100 frames), the next every
  // 3.5 s (175 frames) with 1.5 s (75) of the one before, for as long as the burst lasts; one request in flight at a time,
  // the next `gapMs` after the last ANSWER, one waiting slot that keeps the best window; a window older than 6 s is dropped.
  // The models: Google's «-latest» names first (a retired dated name never silences her), the NAS's conf may name others
  // (conf.models.check); a 404 skips a model for the day, a 400 tries it once without the optional fields, then skips it.
  const CHECK = { models: ["gemini-flash-lite-latest", "gemini-flash-latest", "gemini-2.5-flash-lite", "gemini-2.5-flash"], plain: {}, gapMs: 400, lonelyGapMs: 6000, perDay: 600, perMin: 12, googleGapMs: 1000,
    nearFrames: 65, firstFrames: 100, winFrames: 175, overlap: 75, minMs: 300, maxAgeMs: 6000, mergeMax: 300, hearMs: 8000, timeout: 9000, errRunMax: 3 };
  const MODEL_RE = /^[a-z0-9][a-z0-9.-]{2,80}$/;
  const CHECK_MODELS = CHECK.models.slice();
  /** her name in a transcript: فريدة / فريده / فاريدة / فريد (his male voice), Farida / Fareeda / Frida / Farid.
   *  Build 23: with «يا» in front the NAS's ears may write it short or bent (يا فردة / يافريده / يا فارده, ya freda), so
   *  «يا» + ف-ر-د counts; a bare فرد / أفراد / فردة (a word of its own) doesn't. */
  // words that are hers whatever she thinks: her name in them, or what is only ever asked of her («غنيلي»، «لأ أغنية تانية»، «قوليلي الحل»), unless it is
  // to somebody by name («يا ماما احكيلي…»). Read Dec 23 in a small child's talks: she chose silence for 2 of 75 such lines
  const HERS = / (?:غنيلي|غنيلنا|غني|احكيلي|احكيلنا|ارسمي|ارسميلي|العبي|قوليلي|قوليلنا|كملي) |^ (?:(?:طب|طيب|يلا|بس) )?(?:لا|عايز|عايزه|عايزين|نفسي|كمان|هاتي) (?:\S+ ){0,3}(?:فزوره|حدوته|نكته|اغنيه|غنوه|لعبه|كرتون|كارتون) /;
  const toHer = (x) => { const t = " " + norm(x).replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() + " "; return / يا فريده /.test(t) || (HERS.test(t) && t.trim().split(" ").length <= 7 && !/ يا (?!فريده )\S|^ (?:ماما|بابا|تيته|تيتا|جدو|خالتو|عمتو|عمو|خالو) /.test(t)); };
  /** an order about the house right after another one («رجعي الصوت» after «سكتي التلفزيون»): it is hers too (she called stay_quiet, Dec 23) */
  const nextOrder = (x) => { const t = " " + norm(x).replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() + " ", F = window.FaridaSure; return (S.sentCmds || []).length > 0 && t.trim().split(" ").length <= 5 && !/ يا (?!فريده )\S/.test(t) && /^ (?:(?:طب|طيب|لا) )?و?(?:رجعي|وطي|علي|اقفلي|قفلي|شغلي|افتحي|اطفي|طفي|خلي|غيري|سكتي) /.test(t) && !!(/ (?:ال)?صوت /.test(t) || (F && F.item && F.item(x))); };
  const norm = (t) => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase();
  const nameIn = (t) => { const s = norm(t); return /فا?ريد/.test(s) || /(^|[^\u0600-\u06FF])يا ?ف[اي]?ر[اي]?د/.test(s) ||
    /\b(farida|fareeda|fareda|faridah|frida|frieda|freeda|fryda|fareedah|farid|fareed|faried)\b/.test(s) || /\bya ?f[aeiy]{0,2}r[aeiy]{0,2}d/.test(s); };
  /** her name as Google's ears write a child's or a far «فريدة» (measured Dec 22): «يا فايدة», «يا فاريتا», «يا فريتا». Only with
   *  «يا», and never a name or a word of its own (فؤاد, فادي, «مفيش فايدة») */
  const BENT = /(^|[^\u0620-\u064A])يا\s*(ف[اي]?ر?[اي]{0,2}[دتط][اه]|ف[اي]?ر[اي]{0,2}[دتط])(?![\u0620-\u064A])/;
  const bentName = (t) => BENT.test(norm(t));
  /** his first words, with her name written right: she knows it's her he calls */
  function nameRight(t) {
    if (nameIn(t)) return t;
    const l = String(t || "").split(/(\s+)/);
    for (let i = 0; i < l.length; i++) {
      if (/^يا/.test(norm(l[i])) && bentName(l[i])) { l[i] = "يا فريدة"; return l.join(""); }
      if (norm(l[i]) === "يا" && l[i + 2] && bentName("يا " + l[i + 2])) { l[i + 2] = "فريدة" + (/[،,.؟!]+$/.exec(l[i + 2]) || [""])[0]; return l.join(""); }
    }
    return t;
  }
  /** a ف-ر-د shaped word that wasn't taken as her name (counted for her heartbeat, `nm`: is her name being missed?) */
  const nearMiss = (t) => /ف\S{0,2}ر\S{0,2}د/.test(norm(t));
  const BYE = /مع السلامه|باي باي|\bbye\b|goodbye|تصبحي? علي خير|في امان الله/;

  const S = {
    conf: null, confAt: 0, confErr: "", models: MODELS.slice(), voice: "Kore",
    toldWho: [], live: null, state: "idle",   // idle | opening | open
    openedAt: 0, lastAct: 0, aiAt: 0, streaming: false, sendFrom: 0,
    handle: "", handleAt: 0, fails: 0, offUntil: 0, offWhy: "",
    sentCmds: [], ownerSaid: "", heard: false, pending: {}, outSince: 0, unsaid: [],
    hb: null, hbAt: 0, nasSeen: 0, devs: null, devsAt: 0, cand: null, speechFrames: [], logs: [],
    // the wake gate (Dec 19)
    awake: false, asleep: false, gated: false, gateText: "", held: [], play0: null, drops: 0, onWake: [], aiTurn: "",
    turnAt: 0, toolN: 0, netDown: false, checkOff: 0, lastCheck: 0, checking: 0, checks: 0, called: 0, checkErr: "",
    idleMs: IDLE_MS, noReplyMs: NOREPLY_MS, cuts: 0, cutWhy: { w: 0, b: 0, n: 0 }, bargeAt: 0, barge: null, lastEnd: "", countFrom: 0,
    // Dec 22, his turns (turn.js) and her answers: the turn going on, the last one, since when she is waited for (and from
    // his last loud moment), his level and the room's, what she has to say in the next gap, what she only has to know
    turn: null, cur: null, waitAt: 0, waitReal: 0, hisLv: null, roomLv: null, kind: "", tells: [], notes: {}, quietN: 0, nudged: false, heBye: 0, tl: [], tlAt: 0,
    turns: 0, answers: 0, quiets: 0, noAns: 0, caps: 0, byes: 0, late: 0,
    // her name heard once (quickly): her sound and her tools wait for the second hearing; counted yes / no / trusted
    doubt: false, again: "", hushed: false, dbtEnd: false, dbt: { yes: 0, no: 0, trust: 0 }, aside: {}, toHear: null, hearFrom: 0, nowAt: 0, lisN: 0, roomN: 0, waited: [], ready: false,
    // Dec 23: maybe her name (nothing is open yet), a noise that goes on behind her (S.hum: a turn with no word in it), their counts
    hunch: null, hunches: 0, wrongAt: [], clearAt: 0, talkAt: [], loose: 0, noisy: false, herLast: "", tvLv: null, callLv: null, tvN: 0, herN: 0, looked: 0, penJob: null, penAt: 0, hum: null, hums: 0, humLv: null, humAt: 0, falseAt: [], lags: [], stoodAt: 0, doneN: 0, herFrom: 0, callWait: 0,
    tr: [], trWho: [], trPlace: "home",   // build 20: the talk going on, for her memory (mind.js)
    // build 8: the gate's health for her heartbeat (ok / not her / empty transcripts / errors in a row / median ms), the
    // checks of the last minute, a burst waiting for its turn, where her settings came from (nas | cache | none)
    gate: { ok: 0, no: 0, nil: 0, ms: [], errRun: 0, st: "-" }, checkTimes: [], queued: null, confSrc: "none", sleepWhy: "",
    // build 23: the last window a policy refused (checked after all if a face comes within 5 s), Google's own pause (away:
    // an hour after a timeout / 429), ف-ر-د words not taken as her name, deaf (nothing can hear her name), the last try
    // to open while backing off, the page's start (her heartbeat's `pup`)
    refused: null, silw: 0, ofl: 0, oflOk: 0, oflSaid: 0, oflBy: "", spot: 0, spw: 0, spotSaid: 0, spotC: null, spotYes: false, gOffUntil: 0, nm: 0, oq: 0, nu: 0, real: false, openWhy: "", nr: 0, wc: 0, nrAt: [], nrTap: [], offN: 0, deaf: false, backoffTry: 0, bursts: 0, startAt: Date.now(), eto: 0, eer: 0, emx: [], path: "",
  };
  const log = (line) => {
    const s = new Date().toISOString().slice(11, 19) + " " + line;
    S.logs.push(s); if (S.logs.length > 300) S.logs.shift();
    try { NAT && NAT.log && NAT.log("talk: " + line); } catch (e) {}
  };
  window.FaridaLog = log;   // build 24: spot.js writes to her log too

  // ---- the line under her eyes, and her ears' light
  function note(text) { clearTimeout(note.t); const el = $("note"); if (!el) return; el.textContent = text || ""; el.classList.toggle("on", !!text); }
  /** 22.5: a line about her voice shows for a few seconds and goes (never stuck under her eyes); her written lines win */
  function flashNote(text, ms) { if (WR.showing) return; note(text); if (text) note.t = setTimeout(() => { if (!WR.showing) note(""); }, ms || 6000); }
  function dot(kind) { const el = $("ears"); if (el) el.className = kind || ""; }

  // ---- the day of the free tier: 10:00 Cairo → 10:00 Cairo
  const CAIRO = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" });   // build 76: made once: making one is slow, and it was made several times a second
  const dayKey = (t) => CAIRO.format(new Date((t || Date.now()) - 10 * 3600e3));
  function nextReset() { const k = dayKey(); let t = Date.now(); for (let i = 0; i < 120 && dayKey(t) === k; i++) t += 15 * 60000; return t; }
  // her own daily count (he asked Dec 19 for a counter of the minutes he can talk to her): from local midnight, the
  // minutes Live sessions were OPEN (what really uses the quota), the sessions, and the name checks
  const localDay = (t) => CAIRO.format(new Date(t || Date.now()));
  // build 20: `sessions` = her real talks (her name, a tap, the house), `gated` = the listening-only fallback's sessions
  // (counted apart: Dec 20 the fallback used all 40 while Google's check was refused, and her name opened nothing all day)
  function budget() {
    let b; try { b = JSON.parse(localStorage.getItem("talkBudget") || "null"); } catch (e) { b = null; }
    if (!b || b.day !== localDay()) b = { day: localDay(), sessions: 0, gated: 0, audioMs: 0, openMs: 0, checks: 0, v: 2, gfix: 1 };
    if (b.v !== 2) { b.gated = b.sessions || 0; b.sessions = 0; b.v = 2; }   // an older build's count: it was the fallback's
    b.openMs = b.openMs || 0; b.checks = b.checks || 0; b.gated = b.gated || 0;
    // build 23, once: Dec 20 the fallback's 40 were used up by office chatter while her ears were refused, so today's
    // fallback was gone (and with it her last way to hear her name): that day's count starts again, one time only
    // build 22.4, once: Dec 21's count was a night of hum while he slept (78 min, 120 talks): that day starts again
    if (b.day === "2026-12-21" && b.sessions >= 100 && b.openMs >= 70 * 60000 && !localStorage.getItem("talkF224")) {
      b.openMs = 0; b.sessions = 0; b.sw = {}; localStorage.setItem("talkF224", "1"); saveBudget(b);
      try { log("Dec 21's count (a night of hum) starts again (once)"); } catch (e) {}
    }
    if (!b.gfix) { if (b.gated >= BUDGET.gated) { b.gated = 0; try { log("the fallback's count of today starts again (once)"); } catch (e) {} } b.gfix = 1; saveBudget(b); }
    return b;
  }
  /** the open session's time so far goes into today's count (every second while open, and when it closes) */
  // build 22.3 (he said Dec 20 night: «الدقايق تتحسب علي الكلام الحقيقي بس»): only while someone talks: his voice (a burst
  // going on, or speech in the last 2 s) or hers (speaking, audio still queued, or a word in the last 2 s); the open but
  // silent time is free. The real open time stays in `openAll` for her heartbeat (`oall`, minutes)
  function countOpen() {
    if (!S.live || !S.countFrom) return;
    const now = Date.now(), b = budget(), dt = Math.max(0, Math.min(now - S.countFrom, 5000));
    const talking = S.streaming || (S.live.speaking || S.live.remainingMs > 0) || now - (S.aiAt || 0) < 2000 ||
      (window.Ears && now - (Ears.lastSpeech || 0) < 2000);
    if (talking && S.real) b.openMs += dt;   // build 22.4: only once he answered her (or asked for something): her hello to a hum is free
    b.openAll = (b.openAll || 0) + dt;
    S.countFrom = now; saveBudget(b);
  }
  const arDigits = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  /** today's minutes: a ring at the bottom left (build 146, rings.js), full at his phone's «أقصى كلام في اليوم». It only shows: her mic is closed and opened from his phone, and by the big button while it is closed */
  function minutes() {
    const b = budget(), used = Math.ceil(b.openMs / 60000);
    const el = $("mins");
    if (el && window.FaridaRings) { const k = used / BUDGET.audioMin; FaridaRings.set(el, k, String(used), "دقيقة", k >= .9 ? "bad" : k >= .7 ? "warn" : ""); }   // (out of his phone's number, at once when it changes; the line «من 90» under it is gone: he said so Dec 31)
    return { min: used, of: CAP ? BUDGET.audioMin : null, sessions: b.sessions, max: CAP ? BUDGET.sessions : null, checks: b.checks };
  }
  function saveBudget(b) { try { localStorage.setItem("talkBudget", JSON.stringify(b)); } catch (e) {} }
  /** today's numbers for his phone (Dec 23, «احصائيات»), kept on the tablet by day: talks in which she answered somebody, her
   *  answers, and her name as it was heard: sure . not her name (nothing said) . nobody could tell. Her phone tab had counted
   *  every time her ears pricked up («اتكلمت 261 مرة») and three counters of an old way that stay 0 */
  function dayUp(k) { const b = budget(), d = b.dc = b.dc || {}; d[k] = (d[k] || 0) + 1; saveBudget(b); }
  function dayTalk(o) { dayUp("a"); if (o && !o.dayT) { o.dayT = true; dayUp("t"); } }
  function dayBeat() { const d = budget().dc || {}; return ["t", "a", "yes", "no", "trust"].map((k) => d[k] || 0).join("."); }
  function dbtUp(k) { S.dbt[k]++; dayUp(k); }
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
  // the bridge's answer (build 23): code = the HTTP status, 0 = never reached the NAS (or the line broke before an
  // answer), -1 = it took the request but no answer came in time; err = a short reason. An older APK calls with 3 args.
  window.__nasCb = (id, code, body, err) => { const w = nasWait[id]; if (w) { delete nasWait[id]; w(code, body, err); } };
  /** a failed POST as an Error: e.code (-1 / 0 / HTTP status), e.kind "timeout" | "unreachable" | "http", e.why */
  function nasErr(code, b, err) {
    if (code === -1) return Object.assign(new Error("الـ NAS اتأخر في الرد"), { code: -1, kind: "timeout", why: String(err || "").slice(0, 80) });
    if (!(code > 0)) return Object.assign(new Error("الـ NAS مش بيرد"), { code: 0, kind: "unreachable", why: String(err || "").slice(0, 80) });
    return Object.assign(new Error(code === 502 ? "الـ NAS مش بيرد" : (b && b.error) || ("NAS " + code)), { code: code, kind: "http" });
  }
  /** build 23: the bridge is told how long the page waits (Java gives up 1.5 s before, and says why); an older APK has
   *  only the 3-argument call (a wrong count throws): that one from then on */
  let nat4 = true;
  function natPost(id, path, json, waitMs) {
    if (nat4) { try { NAT.nasPost(id, path, json, Math.round(waitMs)); return; } catch (e) { nat4 = false; } }
    NAT.nasPost(id, path, json);
  }
  /** POST through the native bridge (the WebView can't proxy a request body); a browser without it uses fetch.
   *  farida/people (her people's backup, faces.js) is a PUT: the bridge picks the method by the path.
   *  o.grace: how long after `ms` the page stops waiting itself (the bridge's own timeout comes first; default 5 s);
   *  o.late(code): the bridge answered after the page stopped waiting (the NAS is alive, only slow). */
  function nasPost(path, obj, ms, o) {
    o = o || {};
    const json = JSON.stringify(obj);
    const done = (code, body, err) => {
      let b = null; try { b = JSON.parse(body || "null"); } catch (e) {}
      if (!(code >= 200 && code < 400)) throw nasErr(code, b, err);
      S.nasSeen = Date.now();
      return b || {};
    };
    if (NAT && NAT.nasPost) {
      return new Promise((ok, no) => {
        const id = "p" + (++nasSeq) + "-" + Date.now();
        const t = setTimeout(() => {   // the last resort: the bridge never called back
          nasWait[id] = (code) => { if (code > 0) S.nasSeen = Date.now(); try { o.late && o.late(code); } catch (e) {} };
          setTimeout(() => { delete nasWait[id]; }, 120000);
          no(nasErr(-1, null, "no answer from the bridge"));
        }, (ms || 30000) + (o.grace != null ? o.grace : 5000));
        nasWait[id] = (code, body, err) => { clearTimeout(t); try { ok(done(code, body, err)); } catch (e) { no(e); } };
        try { natPost(id, path, json, (ms || 30000) + (o.grace != null ? o.grace : 5000)); } catch (e) { clearTimeout(t); delete nasWait[id]; no(nasErr(0, null, e.message)); }
      });
    }
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), (ms || 30000) + (o.grace != null ? o.grace : 5000));
    return fetch("nas/" + path, { method: path === "farida/people" ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: json, signal: ac.signal })
      .then(async (r) => { clearTimeout(t); return done(r.status, await r.text()); }, (e) => { clearTimeout(t); return done(e && e.name === "AbortError" ? -1 : 0, "", e && e.message); });
  }
  const nasDevices = (obj) => nasPost("farida/devices", obj, 130000);
  /** build 129: an order to a device; from his car the house may want his «أيوه» first (car.js) */
  async function carOrder(key, cmd) {
    const C = window.FaridaCar; if (!C || !C.on) return nasDevices(cmd);
    const y = C.yes(key, S.cur, hisOf(S.cur));
    try { return await nasDevices(y ? Object.assign({}, y.v, { sure: true }) : cmd); }
    catch (e) { if (e.code === 409) e.say = C.ask(key, cmd, S.cur, hisOf(S.cur)); else if (e.code === 403) e.say = "ماتعملتش: " + e.message + ". قوليله كده في جملة قصيرة."; throw e; }
  }
  window.FaridaNasPost = nasPost;   // Dec 22: namem.js (her name's takes and model, POST farida/name with her key)
  // build 23 (Dec 20 «يفضل برضو تعمل caching لكل قرايات الاجهزه و البيت بحيث لما تتسال تبقي الاجابه جاهزه عندها local علي
  // طول»): the house's readings (its heartbeat: power, lines, usage, cameras, desk, TVs; and the devices on the network)
  // are kept on the tablet (localStorage, ≤ 24 h) and refreshed in the background: every 3 min on the home Wi-Fi, every
  // 12 min away (data), never while the screen is off. A question is answered at once from what she holds when it's
  // fresh, else after ≤ 1.5 s with how old it is.
  const HC = { home: [3 * 60000, 5 * 60000], away: [12 * 60000, 30 * 60000], keep: 24 * 3600000, n: 0, fails: 0 };
  try { const c = JSON.parse(localStorage.getItem("houseCache") || "null"); if (c && Date.now() - (c.at || 0) < HC.keep) { if (c.hb) { S.hb = c.hb; S.hbAt = c.hbAt || 0; } if (c.devs) { S.devs = c.devs; S.devsAt = c.devsAt || 0; } } } catch (e) {}
  function cacheSave() { try { localStorage.setItem("houseCache", JSON.stringify({ at: Date.now(), hb: S.hb || null, hbAt: S.hbAt || 0, devs: S.devs || null, devsAt: S.devsAt || 0 })); } catch (e) {} }
  async function cacheTick() {
    if (window.FaridaAsleep || document.hidden) return;
    const away = !!(window.Office && Office.conn && Office.conn() && Office.conn() !== "home"), w = away ? HC.away : HC.home, now = Date.now();
    let got = false;
    if (now - (S.hbAt || 0) >= w[0]) { try { const h = await nasGet("farida/hb", 8000); if (h) { S.hb = h; S.hbAt = Date.now(); got = true; } } catch (e) { HC.fails++; } }
    if (now - (S.devsAt || 0) >= w[1]) { try { const b = await nasDevices({ op: "net" }); if (Array.isArray(b.net)) { S.devs = b.net; S.devsAt = Date.now(); got = true; } } catch (e) { HC.fails++; } }
    if (got) { HC.n++; cacheSave(); }
  }
  setTimeout(() => { cacheTick(); setInterval(cacheTick, 60000); }, 20000);

  // ---- her settings from his phone app (through the NAS); the key stays in memory only
  // Dec 20 (he takes her to work on mobile data): her settings are KEPT on the tablet (her own storage, never in a log)
  // and refreshed from the NAS whenever it answers (home Wi-Fi, else her Tailscale), so she talks with the NAS out of reach
  const CONF_KEY = "faridaConf";
  function confCached() {
    try { const c = JSON.parse(localStorage.getItem(CONF_KEY) || "null"); return c && typeof c.key === "string" ? c : null; } catch (e) { return null; }
  }
  async function loadConf() {
    let next = 20000;   // 24.7: 20 s (his phone's commands come this way; «عرّفها عليّا» is good for 3 min)
    try {
      const c = await nasGet("farida/conf.json" + (window.FaridaCar && FaridaCar.q ? FaridaCar.q() : "") + (window.FaridaKid && FaridaKid.q ? FaridaKid.q() : ""), 15000);
      try { if (window.FaridaCarPlaces) FaridaCarPlaces(c); } catch (e) {}   // build 136, his car: his places go to the box and nowhere else
      try { if (window.FaridaCar && FaridaCar.words) FaridaCar.words(c.box); } catch (e) {}   // Jan 2, 2027: his switches of what the box does by itself
      try { if (window.FaridaKid && FaridaKid.follow) { if (FaridaKid.on) FaridaKid.hers(c.me); FaridaKid.follow(c.f); } } catch (e) {}   // Dec 30: his switches for this phone, and whose it is
      const had = S.conf && S.conf.key, oldKey = S.conf ? S.conf.key : null;
      S.conf = { key: String(c.key || ""), voice: String(c.voice || S.voice), lang: c.lang === "en" ? "en" : "ar", call: String(c.call || ""), v: +c.v || 0, enroll: +c.enroll || 0,
        models: c.models && typeof c.models === "object" ? c.models : null, hear: c.hear && typeof c.hear === "object" ? { v: +c.hear.v || 0 } : null, talk: c.talk && typeof c.talk === "object" ? c.talk : null };
      if (oldKey != null && oldKey !== S.conf.key) skipClear();   // a new key: every model gets its chance again
      applyModels();
      try { localStorage.setItem(CONF_KEY, JSON.stringify(Object.assign({}, S.conf, { enroll: 0, at: Date.now(), tune: c.tune || null }))); } catch (e) {}
      if (window.Faces) Faces.onConf(Object.assign({}, S.conf, { meet: c.meet && c.meet.name ? c.meet : null }));   // (24.15, «اتعرفي على وشه» on his phone: till build 85 that order was left out here and never reached her eyes)
      applyTune(c.tune); runActs(c.acts);   // 24.7
      try { if (window.FaridaName) FaridaName.conf(c.name, S.tune); } catch (e) {}   // Dec 22: her name's session / model
      try { if (window.FaridaApps) FaridaApps.conf(c.apps); } catch (e) {}   // build 84: the tablet's apps (their list's version)
      try { if (window.FaridaCount) FaridaCount.conf(c.count); } catch (e) {}   // Jan 2, 2027: her countdown's sentences, which of them the house has
      try { if (window.FaridaMeet) FaridaMeet.conf(c); } catch (e) {}   // build 85: is his last meeting's summary ready?
      try { if (window.FaridaVoices && FaridaVoices.have) FaridaVoices.have(c.vx); } catch (e) {}   // build 100: whose voices the house knows, before the first turn is sent there
      S.confAt = Date.now(); S.confErr = ""; S.confSrc = "nas"; next = c.hot ? 1500 : placeAway() ? 20000 : 5000;   // build 150: what he changes in his app shows at once (away it costs internet: only while he is on her page there)
      if (!!had !== !!S.conf.key) log("conf v" + S.conf.v + ": key " + (S.conf.key ? "set" : "none"));
    } catch (e) {
      S.confErr = e.code === 403 ? "not paired" : "no nas"; next = 30000;
      if (!S.conf) { const c = confCached(); if (c) { S.conf = c; S.confSrc = "cache"; applyModels(); applyTune(c.tune); log("conf from the tablet's own copy (the NAS: " + S.confErr + ")"); } }
    }
    mood();
    clearTimeout(loadConf.t); loadConf.t = setTimeout(loadConf, next);
  }
  // ---- 24.7 (Dec 21, «عايز تحكمات اكتر اقدر اعملها من farida mobile»): his phone's tune (conf.tune, kept on the
  //      tablet with her conf) and his one-off commands (conf.acts: each done once, the last id kept here and sent back
  //      in the heartbeat `act`). The words of «say» are never logged.
  const TUNE0 = { idle_s: 15, barge: "normal", minutes: 90, sky: true, anims: "normal", spot: true, greet: true, nudge: true, touch: true, dance: true, mirror: true, namem: false, listen: true, sounds: "normal" };   // 24.28 listen: her Whisper (listen.js); sounds (build 93): off, soft, normal, loud
  const BARGES = { soft: [8, 300], normal: [12, 450], hard: [18, 700] };
  S.tune = Object.assign({}, TUNE0);
  function applyTune(t) {
    const n = Object.assign({}, TUNE0, t && typeof t === "object" ? t : {});
    n.idle_s = Math.max(8, Math.min(60, Math.round(+n.idle_s) || 15)); n.minutes = Math.max(30, Math.min(240, Math.round(+n.minutes) || 90));
    if (!BARGES[n.barge]) n.barge = "normal";
    if (!["few", "normal", "many"].includes(n.anims)) n.anims = "normal";
    if (!["off", "soft", "normal", "loud"].includes(n.sounds)) n.sounds = "normal"; try { if (window.FaridaSfx) FaridaSfx.tune = n.sounds; } catch (e) {}
    n.sky = n.sky !== false; n.spot = n.spot !== false; n.greet = n.greet !== false; n.nudge = n.nudge !== false; n.touch = n.touch !== false; n.dance = n.dance !== false; n.mirror = n.mirror !== false; n.namem = n.namem === true;
    try { if (window.Face) Face.touchGames = n.touch; } catch (e) {}
    try { if (window.Gaze) { Gaze.on = n.mirror; if (!n.mirror && window.Face && Face.lean) Face.lean(0); } } catch (e) {}   // cycle 27: his phone can stop her copying him (glances, head leans)
    try { if (window.Beat) { Beat.enabled = n.dance; if (!n.dance) Beat.stop("off"); } } catch (e) {}   // night 1: his phone can stop her dancing   // night 1: his phone can turn her touch games off
    const was = JSON.stringify(S.tune); S.tune = n;
    if (!S.tuned || was !== JSON.stringify(n)) S.idleMs = n.idle_s * 1000; S.tuned = true; BARGE_DB = BARGES[n.barge][0]; BARGE_MS = BARGES[n.barge][1]; BUDGET.audioMin = n.minutes;
    try { if (window.FaridaSky) FaridaSky.on = n.sky && !/[?&]nosky\b/.test(location.search); } catch (e) {}
    try { if (window.Fx) Fx.idleScale = n.anims === "few" ? 2.5 : n.anims === "many" ? .45 : 1; } catch (e) {}
    if (was !== JSON.stringify(n)) { log("tune: idle " + n.idle_s + " s, barge " + n.barge + ", " + n.minutes + " min, sky " + n.sky + ", anims " + n.anims + ", spot " + n.spot + ", greet " + n.greet); try { minutes(); } catch (e) {} }
  }
  const ACT_KEY = "faridaActDone";
  S.actDone = (() => { try { return +localStorage.getItem(ACT_KEY) || 0; } catch (e) { return 0; } })();
  S.acts = 0; S.bad = {};
  function runActs(list) {
    if (!Array.isArray(list)) return;
    for (const a of list) {
      const id = +(a && a.id) || 0;
      if (id <= S.actDone) continue;
      S.actDone = id; S.acts++;
      try { localStorage.setItem(ACT_KEY, String(id)); } catch (e) {}
      let ok = false; S.actNews = a.cmd === "news_on" ? id : 0; S.actId = id;
      try { ok = doAct(String(a.cmd || ""), String(a.arg || "")); } catch (e) { log("act " + a.cmd + ": " + e.message); }
      if (!ok && a.cmd === "map" && window.FaridaArrive) { const Sc = window.FaridaScreen, w = FaridaArrive.not(); FaridaArrive.tell(String(a.arg || ""), w || (Sc && Sc.meet ? "meeting" : Sc && Sc.off ? "screen off" : "error")); }   // build 153
      log("his phone: " + a.cmd + (ok ? "" : " (not now)"));
    }
  }
  function doAct(cmd, arg) {
    const Sh = window.Shush, UI = window.FaridaUI, Sc = window.FaridaScreen, Ap = window.FaridaApps, M = window.FaridaMeet;
    if (cmd === "update" && window.FaridaKid && FaridaKid.on && FaridaKid.his) return FaridaKid.his(S.actId, !!(Sc && Sc.meet));   // Jan 2, 2027: «حدّث دلوقتي» from this phone's row on his
    // build 85: a meeting from his phone. Never behind a dark screen: who sits there must see that it is on; over another app she comes in front first
    if (cmd === "meet_on") { if (!M || !M.can() || (Sc && Sc.off) || S.test) return false; return M.on || (Sc && Sc.away ? !!Ap && Ap.back(() => M.start("phone")) : M.start("phone")); }
    if (cmd === "meet_off") return !!M && (!M.on || M.stop("phone"));
    if (Sc && Sc.meet && !/^(?:silent_on|mic_on|mic_off|cam_on|cam_off)$/.test(cmd)) return false;   // … and nothing else of his phone's that lights, shows or sounds is done in one
    // build 84: another app is in front: what needs her face brings her back first (her silence and her sleep don't)
    if (Sc && Sc.away && Ap && /^(?:app|show|wake|say|game|photo|map)$/.test(cmd)) { if (Sc.off) return false; return cmd === "app" && arg === Sc.away ? true : Ap.back(() => { if (!(cmd === "show" && arg === "face")) doAct(cmd, arg); }); }
    if (cmd === "app") { if (!Ap || window.FaridaAsleep) return false; if (S.asleep) { try { if (window.Lamp && Lamp.enabled && Lamp.dark) Lamp.wake(); } catch (e) {} wakeUp("phone"); } return Ap.open(arg, "phone") === "ok"; }
    if (cmd === "selftest") return !!(window.SelfTest && SelfTest.run());
    if (cmd === "silent_on") return !!(Sh && (Sh.silent || (Sh.on("phone"), true)));
    if (cmd === "mic_on" || cmd === "mic_off") return !!window.Ears && (micShut() === (cmd === "mic_off") || micMute(cmd === "mic_off", false, "his phone"));   // build 79
    if (cmd === "cam_on" || cmd === "cam_off") return !!(window.Senses && Senses.shut && Senses.shut(cmd === "cam_off", "his phone"));   // Dec 31: her camera, as the button on her screen
    if (cmd === "silent_off") return !!(Sh && (!Sh.silent || (Sh.off("phone"), true)));
    if (cmd === "sleep") {
      if (S.state !== "idle") close("his phone");
      try { if (window.Lamp && Lamp.enabled) Lamp.sleep(); } catch (e) {}
      return sleep("phone");
    }
    if (cmd === "wake") {
      try { if (window.Lamp && Lamp.enabled && Lamp.dark) Lamp.wake(); } catch (e) {}
      try { if (Face.sleeping) Face.seen("touch"); } catch (e) {}   // (build 94: asleep by herself too, the button on his phone says so)
      const ok = wakeUp("phone"); try { Face.set("happy", 1500); } catch (e) {} return ok || !S.asleep;
    }
    if (cmd === "news_on" || cmd === "news_off") {   // Dec 31 (he said «لما اقول لاي فريده شغليلي النشره عالعربيه»): his bulletin, from another Farida through the house (the car's own list)
      const N = window.FaridaNews; if (!N) return false; if (cmd === "news_off") { N.stop("said"); return true; }
      if (S.state !== "idle") close("the bulletin"); try { if (window.FaridaNative && FaridaNative.carFace) FaridaNative.carFace("show"); } catch (e) {}
      N.go("asked").then((ok) => { log("news from the house: " + (ok ? "on" : "no, " + N.no)); try { nasPost("farida/carmsg", { kind: "news", id: S.actNews || 0, ok: !!ok, why: ok ? "" : String(N.no || "").slice(0, 40) }, 8000).catch(() => {}); } catch (e) {} }, () => {}); return true;
    }
    if (cmd === "update" || cmd === "behind") return !!(window.FaridaCar && FaridaCar.on && FaridaCar.his && FaridaCar.his(cmd, S.actId));   // Jan 2, 2027: from the car's row on his phone
    if (cmd === "play") return hisVoice(arg);
    if (cmd === "map") { const Ar = window.FaridaArrive; if (!Ar || Ar.not()) return false; Ar.show(arg, (t) => doAct("say", t)).then((ok) => { if (!ok) log("the arrival map: " + Ar.why); }).catch((e) => log("the arrival map: " + e.message)); return true; }   // build 139
    if (cmd === "say") {
      const t = arg.replace(/[\u0000-\u001f«»]/g, " ").trim().slice(0, 200);
      if (!t) return false;
      // said as it is, word for word; an order («قولي لماما العشا جاهز») is done, in her own words (Dec 23: she had answered him «تمام، هقول…»)
      const to = toThem(t), x = to || t, k = !to && SAY_ORDER.test(plain(t)) ? { text: "(طارق كاتبلك ده من موبايله دلوقتي وهو مش قدامك: «" + t + "». اعمليه إنتي على طول بصوتك للي قاعدين حواليكي، في جملة، من غير ما تردي عليه ولا تقولي حاضر، وكلّميهم هم: «قوليلها تنام» يبقى كلامك «يلا نامي يا حبيبتي»، مش «هقولها».)" } : { text: exactly(x), exact: x, again: [exactAgain(x)] };
      if (S.state === "opening" || (S.state === "open" && S.live)) { tell(k.text, "phone " + t, null, { exact: k.exact, again: k.again }); return true; }   // (two in a row are both said)
      if (S.state !== "idle") return false;
      open(null, k, "phone").catch(() => {}); return true;
    }
    if (cmd === "show") {   // his phone's buttons are on / off (Dec 23): what one puts on stays until it is put off (app.js `kept`); asleep she opens her eyes for it
      if (!UI || !["clock", "weather", "cameras", "face", "apps"].includes(arg) || (window.FaridaAsleep && arg !== "face")) return false;
      if (arg !== "face" && S.asleep) { try { if (window.Lamp && Lamp.enabled && Lamp.dark) Lamp.wake(); } catch (e) {} wakeUp("phone"); }
      UI.show ? UI.show(arg, arg === "face" ? { his: true } : { keep: true, his: true }) : UI.go(arg); return true;   // (`his`, build 105: his own phone needs no face for the cameras, and takes what his face opened away)
    }
    if (cmd === "game") {   // cycle 28: his phone starts a game on her screen (looks and words only, never while asleep)
      const id = arg === "count" ? "fingers" : arg === "many" ? "count" : arg; if (window.FaridaGames && (id === "next" || Object.prototype.hasOwnProperty.call(FaridaGames.GAMES, id)) && phoneGame(id)) return true;   // («count» is his phone's old fingers button; «many» = «كام واحدة؟», counting the pictures, Dec 25)   // build 83 (games.js): with her voice; silent: the quiet ones below
      if (!window.Rps || window.FaridaAsleep || S.asleep || Rps.busy || Rps.hiding) return false;
      if (arg === "hide") { Rps.hide().catch(() => {}); return true; }
      if (arg === "count") { Rps.count().catch(() => {}); return true; }
      if (arg === "rps") { Rps.tool({ action: "play" }).catch(() => {}); return true; }   // cycle 33
      return false;
    }
    if (cmd === "photo") { if (!window.Photo || Photo.busy) return false; Photo.take(3).catch(() => {}); return true; }
    return false;
  }
  async function loadConfig() {
    try {
      const r = await fetch("voice/config.json", { cache: "no-store" });
      if (r.ok) { const c = await r.json(); if (c.voice) S.voice = c.voice; }   // the phone's voice name; its list of models is the phone's
    } catch (e) { /* the defaults */ }
    applyModels();
  }
  /** build 23: the NAS's conf may name the models (conf.models {check: [], live: [], at}): the check's list replaces ours
   *  when it holds a valid name; the Live models are the phone's config.json list, then the conf's extras */
  function modelList(l) { return Array.isArray(l) ? l.filter((m) => typeof m === "string" && MODEL_RE.test(m)).slice(0, 8) : []; }
  const voiceNames = (l) => modelList(l).filter((m) => /live|native-audio/.test(m) && !/translate/.test(m));   // the translator never talks for her
  /** the voices that may be tried now: one Google refused for its quota rests till then (S.aside, kept over a restart) */
  const ASIDE_KEY = "faridaAside";
  try { const a = JSON.parse(localStorage.getItem(ASIDE_KEY) || "{}"); if (a && typeof a === "object") S.aside = a; } catch (e) {}
  const rested = () => { const now = Date.now(); return S.models.filter((m) => !(S.aside[m] > now)); };
  function voices() {
    const now = Date.now(), t = T(); let l = rested();
    // all of them rest and none for the whole day: the one whose rest ends first is tried all the same (Dec 22: a talk with nothing
    // to try said «no internet» and waited longer and longer)
    if (!l.length) l = S.models.filter((m) => S.aside[m] - now <= ASIDE_MS).sort((a, b) => S.aside[a] - S.aside[b]).slice(0, 1);
    return S.pen && S.pen.down && t && t.readsWords ? l.filter((m) => !t.readsWords(m)).concat(l.filter((m) => t.readsWords(m))) : l;   // nobody writes his words down now: first the voices that hear well by themselves
  }
  function aside(m, until) {
    if (!m) return;
    S.aside[m] = until; try { localStorage.setItem(ASIDE_KEY, JSON.stringify(S.aside)); } catch (e) {}
    log("voice " + m + " rests for " + Math.round((until - Date.now()) / 60000) + " min (Google's limit)");
  }
  function applyModels() {
    const m = (S.conf && S.conf.models) || {}, chk = modelList(m.check), live = modelList(m.live);
    CHECK.models = chk.length ? chk : CHECK_MODELS.slice();
    const was = S.models[0];
    S.models = Array.from(new Set(voiceNames(S.conf && S.conf.talk && S.conf.talk.models).concat(MODELS, voiceNames(live))));   // what the NAS found on his key comes last: a retired name never silences her
    if (S.models[0] !== was) { log("her first voice: " + S.models[0]); if (S.warm) dropWarm("another voice"); }
  }
  // a model Google refused for good (404 no such model, a 400 twice) waits for the next day (her own storage, by day)
  const SKIP_KEY = "faridaSkip";
  function skipped() {
    let o = null; try { o = JSON.parse(localStorage.getItem(SKIP_KEY) || "null"); } catch (e) { o = null; }
    return o && o.day === localDay() && o.m && typeof o.m === "object" ? o.m : {};
  }
  function skipModel(m, why) {
    const s = skipped(); s[m] = why;
    try { localStorage.setItem(SKIP_KEY, JSON.stringify({ day: localDay(), m: s })); } catch (e) {}
    log("check: " + m + " skipped for today (" + why + ")");
  }
  function skipClear() { try { localStorage.removeItem(SKIP_KEY); } catch (e) {} }
  const checkModels = () => { const s = skipped(); return CHECK.models.filter((m) => !s[m]); };

  // ---- can she talk now? her face and the line under it say why not (never anything that looks broken)
  function why() {
    const t = T();
    if (!window.GeminiLive || !FV() || !t || !FV().dialPrompt) return "core";
    if (!S.conf) return S.confErr ? "nas" : "wait";
    if (!S.conf.key) return "nokey";
    if (window.Ears && /^no \((NotAllowed|Permission|Security)/.test(Ears.state)) return "nomic";
    if (S.offUntil > Date.now()) return S.offWhy;
    const b = budget();
    if (CAP && b.openMs >= BUDGET.audioMin * 60000) return "budget";
    if (CAP && b.sessions >= BUDGET.sessions) return "talks";   // build 21: the count, not the minutes (Dec 20 it said the minutes were over at 29 of 90)
    return "";
  }
  /** what's wrong for her eyes: why() + no internet (Gemini unreachable) + the NAS lost after she had her conf */
  function health() {
    const w = why();
    if (w === "backoff" && deafNow()) return "deaf";
    if (w && w !== "wait") return w;
    if (S.netDown || offLine()) return "net";
    if (S.conf && !S.conf.key && S.confErr && Date.now() - (S.nasSeen || 0) > 3 * 60000) return "nas";
    if (deafNow()) return "deaf";
    return "";
  }
  /** build 23 (Dec 20 «بنادي عليها مش بتسمع»): nothing can hear her name now: her ears on the NAS are off, Google's check
   *  can't run, and the gated fallback would be refused. Her eyes go grey and the line says a tap still reaches her. */
  function deafNow() {
    if (!S.conf || !window.Ears || /[?&]nocheck\b/.test(location.search) || (window.Shush && Shush.silent)) return false;
    return !earsOn() && !googleOk() && !gatedOk();
  }
  /** the gated Live fallback could open now (its count, no backoff, at work only with HIS face in the last 20 s) */
  function gatedOk() {
    if (!S.conf || !S.conf.key || why()) return false;
    if (budget().gated >= BUDGET.gated) return false;
    try { if (window.Office && Office.place && Office.place() !== "home" && !(Office.ownerSeenAgo() <= 20000)) return false; } catch (e) {}
    return true;
  }
  let lastMood = null;
  /** the browser's word that there is no network. Not believed in his car (Jan 1: she said «مفيش إنترنت» on a box whose SIM was working): there only a try that failed counts */
  const offLine = () => navigator.onLine === false && !(window.FaridaCar && FaridaCar.on);
  /** his car: the house doesn't answer, and why, in codes; "" = it does */
  const houseWhy = () => { try { const N = window.FaridaNative; return DRIVER && N && N.houseWhy ? String(N.houseWhy() || "").slice(0, 80) : ""; } catch (e) { return ""; } };
  /** his car, 181 (seen on the emulator with Google shut, and his own words: «مفيش إنترنت» with the SIM working): the house answered her over the net a moment ago, so the net is there and it is Google that doesn't answer */
  const netByHouse = () => DRIVER && Date.now() - (S.nasSeen || 0) < 120000;
  function mood() {
    const w = why(), h = health(), t = T(), TX = (t && t.TEXT) || {};
    dot(S.state !== "idle" && S.awake ? "cloud" : window.Ears && Ears.state === "on" ? "listen" : "");
    const hw = (!h || h === "nas" || h === "deaf" || (h === "net" && !S.netGone)) ? houseWhy() : "", ng = (h === "net" || (h === "backoff" && S.offNet)) && !hw && netByHouse(), key = h + hw + (ng ? " google" : "");   // (the internet is there and only the house is missing: that is what the line says, never «no internet»)
    if (key === lastMood) return w;
    lastMood = key;
    eyes();
    if (hw) { note("البيت مش بيرد · " + hw); return w; }
    if (ng) { if (!WR.showing) note("النت شغال، بس جوجل مش بترد. جرّبني كمان شوية"); return w; }
    if (h === "nokey") note(TX.noKey);
    else if (h === "core") note(TX.noCore);
    else if (h === "nas") note(TX.noNas || "");
    else if (h === "net") { if (!WR.showing) note(earsOn() && !placeAway() ? "النت فاصل، بس ناديني وهرد عليك من جوه البيت" : TX.noNet || ""); }   // build 24 p3: the house still answers
    else if (h === "nomic") note(TX.noMic);
    else if (h === "deaf") note(TX.deaf || "المسني عشان أسمعك");
    // 22.5 (Dec 21, a photo of «اتكلمنا كتير أوي النهارده…» stuck under her eyes): her voice's limits are said once,
    // then the line goes; she answers in writing meanwhile (writeTalk)
    else if (h === "day" || h === "budget" || h === "talks") { flashNote(h === "day" ? TX.quotaDay : h === "talks" ? (TX.talks || TX.budget) : TX.budget); Face.chirp && Face.chirp([[600, 380, .35]], .1); }
    else if (h === "backoff") { Face.set("sad", 2500); flashNote(TX.backoff ? TX.backoff(Math.max(1, Math.round((S.offUntil - Date.now()) / 60000))) : ""); Face.chirp && Face.chirp([[600, 380, .35]], .1); }
    else note("");
    return w;
  }
  /** her eyes say her state (Face.mode), he reads it at a glance */
  function eyeMode() {
    if (S.awake && S.state !== "idle") {
      if (S.live && S.live.speaking) return "speaking";
      if (S.state === "open" && (S.toolN > 0 || S.waitAt)) return "thinking";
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
      Face.mode(m); if (S.awake && window.EarSign) EarSign.look();   // (her ear: while she listens)
    } catch (e) {}
  }

  /** Dec 22 (he said «مش بتاخد صور مع انها بتقول انها انحفظت فالمعرض»): his «صوريني» in a talk takes the photo HERE, not
   *  only if the voice model calls take_photo (it sometimes just said «saved»). Her tool, if it comes, waits for the same
   *  photo (Photo.take). One per 20 s. */
  /** build 149 (he said Dec 28 «بتصورني من غير ما اطلب منها»): only a clear ask (report.js), read once his words have stopped for a moment: «تصوريني … ليه؟» is none */
  let photoWords = "", photoWordsAt = 0;
  function photoAsked(txt, whole) {
    if (Date.now() - photoWordsAt > 6000) photoWords = "";
    photoWords = (whole ? String(txt || "") : photoWords + String(txt || "")).slice(-240); photoWordsAt = Date.now(); clearTimeout(photoAsked.t);
    const R = window.FaridaReport; if (!R || !window.Photo) return;
    if (Photo.busy) { if (Photo.counting && R.stop(photoWords)) Photo.cancel("his words"); return; }
    if (R.photo(photoWords)) photoAsked.t = setTimeout(photoNow, 700);
  }
  function photoNow() {
    if (S.doubt && Date.now() - photoWordsAt < 5000) { photoAsked.t = setTimeout(photoNow, 700); return; }
    if (!FaridaReport.photo(photoWords) || Photo.busy || Date.now() - (S.photoAt || 0) < 20000 || window.FaridaAsleep || S.state !== "open" || S.gated || S.doubt) return;
    S.photoAt = Date.now(); S.photoWords = (S.photoWords || 0) + 1; photoWords = ""; tl("photo-words"); const pu = S.cur; if (pu) pu.photoed = "tried";
    log("his words asked for a photo: taking it");
    Photo.take(3).then((r) => { if (pu && r && r.ok) pu.photoed = "ok"; }).catch(() => {});
  }

  // ---- a session. live.js (the phone's too) keeps the connection and plays the sound; what the tablet does its own way is
  //      put over it here: his turns' marks, silent notes, her tools' answers, her sound held until her name is sure
  const sendJs = (live, o) => { try { if (live && live.ready && live.ws && live.ws.readyState === 1) { live.ws.send(JSON.stringify(o)); return true; } } catch (e) {} return false; };
  /** this voice takes a silent note at any time (voice-tablet.js); the older ones close on it once his sound came (1007) */
  const newer = (live) => { const t = T(); return !!(live && live.model && t && t.notesAnytime && t.notesAnytime(live.model)); };
  const anytime = (live) => newer(live) || !!(live && live.words);   // … or it never gets his sound: everything reaches it in writing
  /** the talk's own timeline: ms since it opened + a code (numbers and letters only, never a word of his), for the review of every talk */
  function tl(code) { if (S.test) S.test.ev.push([Date.now() - S.test.t0, code]); S.tl.push(Math.max(0, Date.now() - S.tlAt) + " " + code); if (S.tl.length > 240) { const g = / more-(\d+)$/.exec(S.tl[60]); S.tl.splice(60, 2, S.tl[61].split(" ")[0] + " more-" + (g ? +g[1] + 1 : 2)); } }   // (a long talk: how it began and its last minutes; more-57 = so many marks between them are not kept)
  const CUSHION_KEY = "faridaCushion76";   // build 76: from the start again: it had grown on a page that stood still at every look, not on her line
  const cushion0 = () => { try { const v = parseFloat(localStorage.getItem(CUSHION_KEY)); return isFinite(v) ? Math.max(.25, Math.min(.8, v)) : .3; } catch (e) { return .3; } };

  /** her voice on the tablet's small speakers (Dec 23, he said «وحسن فالصوت»). Measured: the phone's voice comes at -18 to -21 LUFS
   *  with single peaks at the very top, so it is quiet and can't just be turned up. Evened out, a little more of what makes the
   *  letters clear (3 kHz), without the lows a small speaker only rattles with, and a ceiling: 4-5 dB louder, never clipped.
   *  LOUD_KEY = dB taken off again when her louder voice came back into her own mic and stopped her for nothing (2 times in a talk) */
  const LOUD_KEY = "faridaLoud", quieter = () => { try { return Math.max(0, Math.min(6, parseFloat(localStorage.getItem(LOUD_KEY)) || 0)); } catch (e) { return 0; } };
  function speakerChain(c) {
    const node = (kind, o) => { const n = c["create" + kind](); for (const k of Object.keys(o)) if (k === "type") n.type = o.type; else n[k].value = o[k]; return n; };
    const l = [node("BiquadFilter", { type: "highpass", frequency: 130, Q: .7 }), node("BiquadFilter", { type: "peaking", frequency: 3000, Q: .8, gain: 2.5 }),
      node("DynamicsCompressor", { threshold: -24, knee: 12, ratio: 3, attack: .004, release: .16 }), node("Gain", { gain: 1.2 }),
      node("DynamicsCompressor", { threshold: -4, knee: 0, ratio: 20, attack: .001, release: .06 }), node("Gain", { gain: .95 * Math.pow(10, -quieter() / 20) })];
    l.forEach((n, i) => { if (i) l[i - 1].connect(n); });
    return { input: l[0], output: l[l.length - 1] };
  }
  function speaker(live) {
    const c = live.outCtx, a = live.analyser; if (!c || !a || !c.createDynamicsCompressor || !c.createBiquadFilter) return;
    try { const x = speakerChain(c); x.output.connect(c.destination); a.disconnect(); a.connect(x.input); live.spk = x; }   // after the meter: her mouth moves as before
    catch (e) { log("speaker: " + e.message); try { a.disconnect(); a.connect(c.destination); } catch (x) {} }
  }

  /** what her sessions are made with right now (selftest.js times her line with it) */
  function lineOpts() {
    const t = T(), c = S.conf; if (!t || !c || !c.key) return null;
    return { key: c.key, models: voices(), voice: c.voice || S.voice || "Kore", system: sysOf(t, c, c.voice || S.voice, window.FaridaPlug), tools: t.tools(""), external: true, kick: null, resume: "",
      setupExtra: (m) => t.setupExtra(m, c.lang), scribe: () => t.scribeSetup(c.lang, penNames()) };
  }
  /** build 107 (Dec 26, measured on the house's bench with her real setup: words that ask for a game or a song broke Google's line on 7 of 12 with the games' tool in it, «Internal error», on both of
   *  her voices, and never without it): the line that opens again after such a break has no such tool, so the second try doesn't fall on the same words. What they want to play the tablet starts by itself
   *  when they name it */
  const LEAN = "\n\n(أداة الألعاب والأغاني مش معاكي دلوقتي: ماتناديهاش وماتقوليش إنك بدأتي لعبة. لو عايزين يلعبوا اسأليهم بجملة قصيرة: فزورة، ولا استغماية، ولا لعبة الحروف؟ ولو عايزين أغنية قوليلهم يقولوا «غني» واسم الأغنية. اللي يختاروه التابلت بيبدأه لوحده.)";
  const noPlay = (l) => (l || []).map((x) => x && x.functionDeclarations ? Object.assign({}, x, { functionDeclarations: x.functionDeclarations.filter((d) => d.name !== "play") }) : x);
  function makeLive(t, c, voice, system, resume, lean) {
    const live = new GeminiLive({
      key: c.key, models: voices(), voice: voice, system: system + (lean ? LEAN : ""), tools: lean ? noPlay(t.tools("")) : t.tools(""),
      external: true, kick: null, resume: resume || "",
      setupExtra: (m) => { const x = t.setupExtra(m, c.lang); return lean && x && x.tools ? Object.assign({}, x, { tools: noPlay(x.tools) }) : x; },
      onResumeHandle: (h) => { if (S.live === live) { S.handle = h; S.handleAt = Date.now(); } },
      onText: (role, txt) => { if (S.live === live && !(role === "ai" && reads(live, txt))) onWords(role, txt); },
      onLevel: (who, v) => { if (S.live === live && who === "ai" && v > .01 && !S.gated && !S.doubt) { S.aiAt = Date.now(); Face.talk(Math.min(1, v * 6)); } },
      onTurnDone: () => { if (S.live === live) herTurnDone(live); },
      onError: (e) => { if (S.live === live) broke(live, e.code, e.reason, e.quota); else if (S.warm && S.warm.live === live) warmLost(e.code, e.reason, e.quota); },
      onUsage: (u) => { S.tokens = (u && u.totalTokenCount) || S.tokens; },
    });
    live.cancelled = {};
    const audio0 = live._audio.bind(live);
    live._audio = async () => { await audio0(); speaker(live); };
    const conn0 = live._connect.bind(live);
    live._connect = async (m) => { live.trying = m; const ok = await conn0(m); live.words = !!ok && inWords(m); if (ok) inOrder(live); return ok; };   // which voice a refusal is about
    // her voice (Dec 19 «الكلام اللي بيقطع»): a short cushion before the first chunk, then back to back; it grows by itself
    // on a line that cuts and is kept for the next talk (live.js's own starts at 0.45 s, the phone's)
    live.cushionSet = true; live.cushion = cushion0();
    live._play = (d) => {
      if (S.live !== live || live.old || (S.turn && !live.words)) return;   // the rest of an answer he talked over (or didn't wait for)
      const pcm = pcmOf(d), a = answerOf(live); a.sound(pcm, 24000); if (a.hush) return; if (a.bad) cutTail(live);
      live.toolTurn = live.whole = false; live.spoke = true; if (!hisNow(live)) heardHer();
      S.held.push(pcm); if (S.held.length > 900) S.held.shift();
      letOut(live);
    };
    const pcm0 = live._playPcm.bind(live);
    live._playPcm = (pcm) => {   // where each piece is in her answer, so its end can still be kept from the speaker (tail.js)
      const a = live.ans, at = live.outMs || 0, n = live.sources.length; live.outMs = at + pcm.length / 24;
      if (a && a.cutAt != null && !a.pass) { const k = Math.round((a.cutAt - at) * 24); if (k <= 0) return; if (k < pcm.length) pcm = pcm.slice(0, k); }
      const g0 = live.gaps || 0, end = live.nextTime; pcm0(pcm);
      if ((live.gaps || 0) > g0) { const ms = Math.max(0, Math.round((live.outCtx.currentTime - end) * 1000)); let by = ""; try { const n = performance.now(); by = Busy.near(n - Math.max(ms, 400) - 900, n); } catch (e) {} tl("hole-" + ms + (by ? "." + by : "")); }   // build 153: her sound ran dry here, how long, and what held the page then (nothing named = the line)
      if (live.recs && live.sources.length > n) live.recs.push({ s: live.sources[live.sources.length - 1], at, from: live.nextTime - pcm.length / 24000, to: live.nextTime });
    };
    const flush0 = live._flush.bind(live);
    // 24.5 (Dec 21 «بتقطع كلامها»): why each cut: he talked over her (b), his turn went on (w), nothing of his (n)
    live._flush = () => {
      if (live.sources.length) {
        S.cuts++; const k = Date.now() - S.bargeAt < 3000 ? "b" : S.turn ? "w" : "n"; S.cutWhy[k]++; tl("cut-" + k);
        log("her voice cut (" + (k === "w" ? "his turn went on" : k === "b" ? "he talked over her" : "nothing of his sent") + ")");
      }
      S.held = []; flush0();
    };
    const handle0 = live._handle.bind(live);
    live._handle = (m) => {
      const sc = m.serverContent;
      if (live.putAt) { const k = Date.now() - live.putAt; live.putAt = 0; latAdd("k", k); mark("ack-" + k); }   // the first word from Google after an ask: the way there and back
      if (sc && sc.turnComplete && !live.old && !live.skip && live.ans && !live.ansOver && live.ans.wait) {   // her last words were waited for: now they are known
        const u = live.ans.to, k = u ? u.tailN || 0 : -1; live.ans.settle();
        if (live.ans.bad && reads(live, "", true, true) && live.ans.hush) { live.skip = true; if (!u || (u.tailN || 0) === k) live.asked = false; }   // (not asked again: nothing of hers is on its way, his next words are a plain ask)
      }
      if (m.toolCall && !live.old) live.skip = false;
      if (!live.old && (m.toolCall || (sc && (sc.modelTurn || sc.outputTranscription || (sc.turnComplete && !live.skip))))) live.got = Date.now();   // a sign of the answer she was asked for (what is left of a cut one isn't)
      if (sc && sc.interrupted) live.skip = true;
      else if (sc && sc.modelTurn && !live.old) live.skip = false;   // a new answer began: the cut one is behind
      if (sc && sc.turnComplete && !live.skip && !live.old) live.asked = false;   // the end of the answer he cut isn't the end of the new one
      if (sc && sc.turnComplete) { live.done = { at: Date.now(), tool: !!live.toolTurn && !live.words /* (the phone's voice ends a turn only after its tool is answered: measured Dec 23) */, skip: !!(live.skip || (live.words ? live.old : S.turn)), spoke: !!live.spoke }; live.toolTurn = live.skip = live.spoke = false; }
      if (sc && live.old) {   // he talked over her: what is left of that answer is dropped until Google says it is over
        if (sc.interrupted || sc.turnComplete) live.old = false;
        const x = Object.assign({}, sc); delete x.modelTurn; delete x.outputTranscription; m = Object.assign({}, m, { serverContent: x });
      }
      if (m.toolCallCancellation) for (const id of m.toolCallCancellation.ids || []) live.cancelled[id] = 1;
      if (m.toolCall && m.toolCall.functionCalls) { live.toolTurn = true; if (live.old) log("a tool of the answer that was cut: left"); else if (S.live === live) runCalls(live, m.toolCall.functionCalls); m = Object.assign({}, m); delete m.toolCall; }
      handle0(m);
      if (sc && (sc.turnComplete || sc.interrupted) && live.ans) { live.ansOver = true; clearTimeout(live.settleT); live.ans.end(); if (live.ans.bad && !live.ans.hush) cutTail(live); }
    };
    // the other parts (drawings, games, faces, plug.js) speak into her talk by these two names: said in the next gap
    live.sayWhenFree = (text, key, o) => { const im = S.img && Date.now() - S.img.at < 4000 ? S.img : null; S.img = null; tell(text, key, im, o); };
    live.say = (text) => { tell(text, ""); };
    live.sendImage = (data, mime) => { if (!live.ready || live.closed) return false; S.img = { data, mime: mime || "image/jpeg", at: Date.now() }; return true; };
    return live;
  }
  /** Google's messages are bytes: read here and now. live.js reads each through a Blob, by another process of this WebView and each in its own time: a
   *  small «the turn is over» could come before the big piece of sound it followed, and every piece waited for its reading */
  const DEC = typeof TextDecoder === "undefined" ? null : new TextDecoder();
  function inOrder(live) {
    const ws = live.ws, h = ws && ws.onmessage; if (!h || !DEC) return;
    try { ws.binaryType = "arraybuffer"; } catch (e) { return; }
    ws.onmessage = (ev) => {
      const b = ev.data && typeof ev.data !== "string" && ev.data.byteLength != null, d = b ? DEC.decode(ev.data) : ev.data;
      if (S.test && live.rx > 0 && typeof d === "string") { live.rx--; mark("rx-" + Math.round(d.length / 102.4) / 10 + (/"interrupted"/.test(d) ? "i" : "") + (/"modelTurn"/.test(d) ? "a" : "") + (/"outputTranscription"/.test(d) ? "t" : "") + (/"turnComplete"/.test(d) ? "d" : "") + (/"toolCall"/.test(d) ? "c" : "")); }   // (the self test: what came after an ask, how big, when)
      h(b ? { data: d } : ev);
      if (typeof d === "string" && /"generationComplete":\s*true/.test(d.length < 3000 ? d : d.slice(0, 200) + d.slice(-300))) live.whole = true;   // the answer is all here (Google says «done» only when it thinks the sound is over)
    };
  }
  const pcmOf = (d) => { const b = atob(d), n = b.length >> 1, p = new Int16Array(n); for (let i = 0; i < n; i++) p[i] = b.charCodeAt(2 * i) | (b.charCodeAt(2 * i + 1) << 8); return p; };

  // ---- her words are read before they are heard (Dec 23, tail.js): a goodbye nobody said to her («بتقول مع السلامه كتير»), an offer
  //      at the end or instead of the answer. The end is cut in the quiet place before it; when it is all she had, she is asked again
  const BACK = { bye: "(لسه بتتكلموا، ومحدش قال مع السلامة. ردّي على آخر كلامه في جملة.)\n\n", offer: "(من غير ما تعرضي ولا تسألي: جاوبيه إنتي دلوقتي في جملة كاملة.)\n\n", code: "(ردّي عليه بكلام عادي بصوتك، ولو طالب حاجة تتعمل نادي أداتها بجد.)\n\n", leak: "(ردّي على كلامه هو، اللي مكتوب هنا.)\n\n" };
  const NOTAIL = { word() {}, sound() {}, end() {}, settle() {} };   // the voice that hears him itself: his words may come after hers
  function answerOf(live) {
    if (live.ans && !live.ansOver) return live.ans;
    const u = S.cur; live.ansOver = false; live.recs = []; live.outMs = 0;
    live.ans = window.FaridaTail && live.words && !S.gated && S.tune.tail !== false ? FaridaTail.make({ said: () => hisOf(u), bye: () => !!S.heBye, tools: () => !!(u && u.tools), friend: () => gameOn() || !!(u && u.exact) || !!(window.FaridaPals && FaridaPals.friend()) }) : Object.assign({}, NOTAIL);
    live.ans.to = u && u.asked && !u.at1 ? u : null; return live.ans;   // (to = the words of his that this one answers; not a note she speaks about by herself)
  }
  /** a piece of her writing, before its sound → true: not to be kept, it won't be heard */
  function reads(live, txt, later, done) {   // (later: no word came for a quarter of a second, so what she just wrote was the end; done: Google's turn is over too)
    if (live.old) return false; const a = answerOf(live); if (a.pass) return false; if (a.bad && !later) return true;
    if (!later) a.word(txt); if (!a.bad) { clearTimeout(live.settleT); if (a.wait) live.settleT = setTimeout(() => { if (S.live === live && live.ans === a && !live.ansOver) { a.settle(); if (a.bad) reads(live, "", true); } }, 250); return false; }
    clearTimeout(live.settleT); const u = a.to, why = a.bad.why, first = a.text.slice(0, a.text.length - txt.length), drop = (t) => (first && t.endsWith(first) ? t.slice(0, t.length - first.length) + a.bad.kept : t);
    if (a.bad.all && why === "offer" && (!(u && !u.tailN) || (u.own && !hisOf(u)))) { a.pass = true; return false; }   // the same again: let her
    S.tails = (S.tails || 0) + 1; tl("tail-" + why); log((a.bad.all ? "not heard: " : "its end not heard: ") + why); S.aiTurn = drop(S.aiTurn);
    const z = S.tr[S.tr.length - 1]; if (z && z.r === "she") { z.t = drop(String(z.t || "")); if (!z.t.trim()) S.tr.pop(); }
    if (!a.bad.all) { cutTail(live); return true; }
    a.hush = true; S.held = []; for (const s of live.sources) { try { s.stop(); } catch (e) {} } live.sources = []; live.nextTime = 0;
    if (u && (u.tailN || 0) < 2) { u.tailN = (u.tailN || 0) + 1; S.waitAt = Date.now(); live.asked = true; S.msgs0 = live.msgs || 0; put(live, BACK[why] + u.asked, !done); }
    return true;
  }
  /** what is already on its way to the speaker stops where the unwanted words begin */
  function cutTail(live) {
    const a = live.ans, c = live.outCtx; if (!a || a.cut || a.pass || a.cutAt == null || !c) return; a.cut = true; let end = c.currentTime;
    for (const r of live.recs) {
      const t = r.from + (a.cutAt - r.at) / 1000;
      if (r.at >= a.cutAt) { r.s.onended = null; try { r.s.stop(); } catch (e) {} live.sources = live.sources.filter((x) => x !== r.s); }
      else { if (t < r.to) try { r.s.stop(Math.max(c.currentTime + .01, t)); } catch (e) {} end = Math.max(end, Math.min(t, r.to)); }
    }
    live.nextTime = live.recs.length ? end : live.nextTime;
  }
  /** he is speaking, or his turn is over and she wasn't asked with it yet (its words are on their way), or only with a part of it («شغّلي المروحة» …
   *  a breath … «بس بعد ساعة»: review of build 74, she answered and the house got the half): what still comes of her answer before it waits */
  const OWED_MS = 3000, owed = (u) => !u.at1 && Date.now() - S.turnAt < OWED_MS && u.parts.some((j) => !j.fin) && !(u.own === "hers" && !heardOf(u));
  const hisNow = (live) => { const u = S.cur; return !!(S.turn || S.paused || (live.words && S.waitAt && u && u.parts && u.parts.length && (!u.asked || owed(u)))); };
  /** her sound, once it may be heard: her speaker is ready, her name is sure, the talk isn't the gated one */
  function letOut(live) {
    if (!live || S.live !== live || S.gated || S.doubt || S.toMeet || !live.begun || (hisNow(live) && !S.soft)) return;   // (only softer: the rest of the same answer goes on)
    const l = S.held.splice(0), u = S.toHear, now = Date.now();
    // the cushion is there for sound that comes late; what waited here for the end of his turn is a cushion already, and so is Google's first message
    // (Dec 23, 16 answers of 16: .96 s of her at once, the rest close behind): she is heard .06 s after it came
    const have = l.reduce((a, p) => a + p.length / 24000, 0), c = live.cushion; if (have > .15) live.cushion = Math.max(.06, c - have);
    l.forEach((p, i) => { live._playPcm(p); if (!i && live.cushion < c) live.cushion = c; });
    if (l.length && live.doneSoon) { live.doneSoon = false; setTimeout(() => { if (S.live === live) herTurnDone(live); }, live.remainingMs + 200); }   // it was whole before it could be heard
    if (l.length && S.cur && !S.soft) houseDo(S.cur);
    if (l.length && u) { S.toHear = null; tl("aloud"); if (hisOf(u)) latAdd("r", now - S.hearFrom); if (u.first) latAdd("a", now - S.openedAt); }
  }
  function connectLive(live) {   // her own order of voices, not the last one that worked
    const t0 = Date.now(); try { localStorage.removeItem("liveModel"); } catch (e) {}
    return Promise.resolve(live.connect()).then((ok) => { const k = Date.now() - t0; if (ok && !S.test) { latAdd("o", k); S.slowLine = Math.max(S.slowLine || 0, k); } return ok; });   // (how long her line takes to open: is it the way to Google?)
  }

  // ---- what is said to her besides his words
  /** something she only has to know (who came, a tool's late news): it goes silently just before his next turn */
  function know(text, key) { if (text && S.state !== "idle") S.notes[key || "n" + Object.keys(S.notes).length] = text; }
  function takeNotes() { try { if (S.notes.ink && window.Ink && Ink.there && !Ink.there()) delete S.notes.ink; } catch (e) {} const l = Object.keys(S.notes).map((k) => S.notes[k]); S.notes = {}; return l.join("\n"); }
  function sendNotes(live) {
    const nt = takeNotes(); if (!nt || !anytime(live)) return false;   // the older voices can't take one in the middle: they do without
    return sendJs(live, { clientContent: { turns: [{ role: "user", parts: [{ text: nt }] }], turnComplete: false } });
  }
  /** something she has to say herself (the house answered, a drawing of his, a film a child picked): in the next gap only,
   *  never while he talks, never instead of his answer, never over her own words. o.later: after his ask is answered */
  const TELL_MS = 90000;
  function tell(text, key, img, o) {
    if (!text) return false;
    S.tells = S.tells.filter((x) => !key || x.key !== key);
    S.tells.push({ text, key: key || "", img: img || null, at: Date.now(), later: !!(o && o.later), his: (o && o.his) || "", exact: (o && o.exact) || "", again: (o && o.again) || null, under: !!(o && o.under) }); if (S.tells.length > 6) S.tells.shift();
    tellNow(); return true;
  }
  /** build 141 (his.js): what is his alone, said only to him. "ans": he asked for it; "news": nobody did. Else it waits (S.unsaid) */
  const His = () => (window.FaridaCar && FaridaCar.on ? null : window.FaridaHis || null);
  const hisOk = (k) => { const H = His(); return !H || (k === "ans" ? H.asks(S.cur) || (H.alone() && !playing()) : H.news(S.cur) && !playing()); };
  function hisBack(x) { S.unsaid.push({ kick: x.text || x.kick, at: x.since || x.at, his: x.his }); if (S.unsaid.length > 5) S.unsaid.shift(); }
  /** a talk opens, or he asks something: what waited for him is said, if it is he and he is alone */
  function hisNews() {
    const H = His(), now = Date.now(), l = S.unsaid.filter((x) => x && x.his); if (!l.length) return; S.unsaid = S.unsaid.filter((x) => !(x && x.his));
    for (const x of l) if (H && now - x.at < H.NEWS_MS) { if (houseOk() && hisOk(x.his)) { tell(x.kick, "", null, { later: true, his: x.his }); const t = S.tells[S.tells.length - 1]; if (t && t.his) t.since = x.at; } else S.unsaid.push(x); }
  }
  /** ... and once more when he has spoken again in the same talk (a child had come between his question and the answer) */
  const hisSoon = () => { if (S.unsaid.some((x) => x && x.his)) setTimeout(() => { if (S.state === "open" && S.live) hisNews(); }, 1500); };
  function tellNow() {
    const live = S.live, now = Date.now(); S.tells = S.tells.filter((x) => now - x.at < TELL_MS || (x.his && (hisBack(x), false)));
    const x = S.tells[0], under = !!(x && x.under && live && keptOn(live));   // (build 97: asked while a kept sentence of hers is still heard, so what comes of it follows right behind)
    if (!x || !live || live.over || S.state !== "open" || S.gated || S.doubt || S.turn || S.waitAt || S.toolBusy || live.busy || (herVoice() && !under)) return false;
    if (!under && window.Ears && Ears.speaking && now - x.at < 4000) return false;   // someone is talking: a moment
    if (x.later && (now - (S.herDoneAt || 0) < 1500 || (S.cur && (S.cur.nameOnly || !S.cur.at1)))) return false;   // after «أيوه؟» it's his turn
    if (x.his && !hisOk(x.his)) { S.tells.shift(); hisBack(x); tl("his-held"); return tellNow(); }   // build 141: asked again at the very moment it would be said: a child came, a game began
    if (x.his) { S.hisTold = true; if (window.FaridaHis) FaridaHis.S.said++; }
    S.tells.shift(); say(live, x.text, x.img, x.exact, x.again); tl(x.key === "game" ? "play" : "tell" + ((/^[a-z]+(?:-[a-z]+)?/.exec(x.key) || [""])[0] ? "." + /^[a-z]+(?:-[a-z]+)?/.exec(x.key)[0] : "")); return true;   // (build 108: which part of her asked for it, by its name only: Dec 25 22:36, one every six seconds and nobody could say whose)
  }
  /** a line she is to say word for word (a game's, games.js): asked like this it came out exactly 8 times of 8 (Dec 23); again = when it came back empty */
  const SAY_ORDER = /^(?:يا فريده )?(?:قولي|قوليله|قوليلها|قوليلهم|قوليلنا|اسالي|اساليه|اساليها|اساليهم|هزري|نادي|رحبي|غني|غنيله|غنيلها|غنيلهم|احكي|احكيله|احكيلها|احكيلهم|صالحي|باركي|شجعي|دلعي)(?: |$)/;
  /** build 100: typed on his phone for somebody there («قوليلها كلمي بابا», «قولي لماما العشا جاهز») → the sentence itself, said TO them («يا ماما، العشا جاهز!»), or "" when it needs her
   *  own words: somebody else's verb («قوليلها تنام»), himself («إني هتأخر»), a joke. (Dec 24, 21:37: left to Google she said about it «هقولها: كلمي بابا») */
  const TOALL = { "عيال": "ولاد", "ولاد": "ولاد", "اولاد": "ولاد", "بنات": "بنات", "كل": "جماعة", "ناس": "جماعة", "جماعه": "جماعة" }, KIN = /^(?:ماما|بابا|تيته|تيتا|جدو|خالو|خالتو|عمو|عمتو|طنط|نانا|نينا)$/,
    OWNW = /^(?:نكته|نكت|فزوره|حدوته|حكايه|قصه|سر|معلومه|حاجه|كلام|كلمه|كلمتين|جمله|الساعه|الوقت|التاريخ|الجو|رايك|اسمك|عن|علي|ليه|ازاي|بلاش|مش|ما|لا|لو|لما|انا|اني|انه|انها|انهم|احنا|اننا|هو|هي|هما)$/, HIMW = / (?:و)?(?:انا|اني|جاي|جايه|جايين|راجع|راجعه|معايا|عندي|ليا|بحب\S+|وحشت\S+|وحشوني|مستني\S*|عايز\S*|عاوز\S*|محتاج\S*|ه(?:اجي|ارجع|رجع|كون|كلم|جيب|جيبل|تاخر|خلص|وصل|عدي)\S*) /,
    ASKW = / (?:ايه|فين|ليه|امتي|كام|مين|ازاي|ازيك|ازيكم|عامل|عامله|عاملين|هل) /;
  function toThem(text) {
    let w = String(text || "").trim().split(/\s+/), f = w.map((x) => plain(x)); const cut = (n) => { w = w.slice(n); f = f.slice(n); }; if (f[0] === "يا" && f[1] === "فريده") cut(2);
    let who = "", m;
    if (f[0] === "قولي" && (m = /^ل(.{2,})$/.exec(f[1] || ""))) {
      const all = /^ل(.+)$/.exec(m[1]), x = w[1].replace(/[،,:.!؟?]+$/, "").slice(1);
      if (all) { if (!TOALL[all[1]]) return ""; who = "يا " + TOALL[all[1]]; } else if (KIN.test(m[1]) || hisNames().some((n) => plain(n).split(" ")[0] === m[1])) who = "يا " + x; else return "";
      cut(2);
    } else if ((m = /^قوليل(ه|ها|هم)$/.exec(f[0] || ""))) { who = m[1] === "هم" ? "" : inFront(m[1] === "ها" ? 1 : 0); cut(1); } else return "";
    if (f[0] === "ان" && !OWNW.test(f[1] || "")) cut(1);
    if (!f[0] || w.length > 14 || OWNW.test(f[0]) || HIMW.test(" " + f.join(" ") + " ") || / (?:هي|هو|هما|و?(?:قوليل|اساليه|اساليها)\S*) /.test(" " + f.join(" ") + " ")) return "";
    if (/^[تي]./.test(f[0]) && !/^(?:يا|يلا|يله|يوم|يارب|تعالي|تعالوا|تصبحي?|تصبحوا|تسلمي?|تمام)$/.test(f[0])) return "";   // «قوليلها تنام»: another person's verb is turned by her
    const t = w.join(" ").replace(/[\s،,:]+$/, ""); if (f[0] === "يا") who = ""; return (who ? who + "، " : "") + t + (/[.!؟?…]$/.test(t) ? "" : ASKW.test(" " + f.join(" ") + " ") ? "؟" : "!");
  }
  const folk = () => { try { return (window.Faces && Array.isArray(Faces.people) && Faces.people) || []; } catch (e) { return []; } };
  const hisNames = () => { const l = []; try { for (const p of folk()) { if (!p || p.unk) continue; l.push(String(p.name || "")); const n = window.Mind && Mind.nick && Mind.nick(p.id); if (n) l.push(String(n)); } } catch (e) {} return l.filter((x) => x.trim().length > 1); };
  /** «يا …» for the one known person in front, when it is a girl or a woman (g 1) / a boy or a man (0) as he said, or "" */
  function inFront(g) {
    try {
      const l = Faces.presentIds(), p = l.length === 1 && folk().find((x) => x.id === l[0]); if (!p || p.unk || !String(p.name || "").trim()) return "";
      const s = Mind.girl ? Mind.girl(p.id) : null; return (s === null || s === undefined ? p.role !== "owner" || g === 0 : s === g) ? "يا " + String(p.name).trim().split(/\s+/).slice(0, 2).join(" ") : "";
    } catch (e) { return ""; }
  }
  const exactly = (t, how) => "قولي بصوتك الجملة دي زي ما هي يا فريدة" + (how ? "، " + how : "") + ": «" + t + "»", exactAgain = (t, how) => "(قولي بصوتك دلوقتي على طول" + (how ? "، " + how : "") + ": «" + t + "» وبس.)\n\nفريدة، قوليها!";
  /** her turn from a text (and a picture): she answers it with her voice */
  function say(live, text, img, exact, again) {
    S.waitAt = S.waitReal = Date.now(); S.lastAct = Date.now(); S.cur = live.words ? ownAsk("tell", exact ? { text, exact, again: [exactAgain(exact)] } : { text, img, again }) : null;
    if (anytime(live)) { live.asked = true; S.msgs0 = live.msgs || 0; return sendJs(live, { clientContent: { turns: [{ role: "user", parts: (img ? [{ inlineData: { mimeType: img.mime, data: img.data } }] : []).concat([{ text }]) }], turnComplete: true } }); }
    if (img) sendJs(live, { realtimeInput: { video: { data: img.data, mimeType: img.mime } } });
    sendJs(live, { realtimeInput: { activityStart: {} } });   // an older voice that got his sound: a text is answered only between our marks (measured Dec 22: 4 of 4 never, before)
    sendJs(live, { realtimeInput: { text } });
    return sendJs(live, { realtimeInput: { activityEnd: {} } });
  }

  // ---- his words and her answers
  const callsHer = (t) => nameIn(t) || bentName(t) || /(?:(?:^|[^\u0620-\u064A])فا?ري[دت][اه]|(?:^|[^\u0620-\u064A])يا\s+فا?ري?[دت][اه])(?![\u0620-\u064A])/.test(norm(t)) || NEAR_LATIN.test(t);
  const NEAR_LATIN = /\b(h?erida|fari[dt]a?|ferida|frid[ao]|fred[dy]?a?|farita|verida)\b/i;   // «فريدة» as another language's ears write it
  const words = (t) => String(t || "").replace(/<[^>]*>/g, " ").split(/[^\p{L}\p{M}\p{N}]+/u).filter((x) => /\p{L}/u.test(x));
  /** Dec 31 («فريدة تعرف فريدة»): she says her own name: the house knows it, so her other devices in the room don't take it for a call. Only that and for how long, never the words */
  function ownName(live) {
    if (!live || silentNow() || S.test) return; if (live.nameSeq !== S.herSeq) { live.nameSeq = S.herSeq; live.nameAt = 0; } const from = Math.min(live.nameAt || 0, S.aiTurn.length);
    if (!nameIn(S.aiTurn.slice(from))) return; live.nameAt = S.aiTurn.length; live.saidMe = Date.now();
    nasGet("farida/again?say=" + Math.round(Math.min(12000, Math.max(0, live.remainingMs || 0) + 3000)), 4000).catch(() => {});
  }
  function onWords(role, txt, ask) {
    if (S.test) S.test.words.push([role, txt]);
    if (window.MindCore) {   // build 20: what was said, for her memory (sent when the talk ends, only if she was awake)
      MindCore.addLine(S.tr, role === "me" ? "he" : "she", txt, Date.now());
      if (role === "me" && VX() && (ask || S.cur)) FaridaVoices.said(ask || S.cur, S.tr[S.tr.length - 1]);   // build 98
      if (role === "me" && window.Mind) for (const id of Mind.whoIds()) if (!S.trWho.includes(id)) S.trWho.push(id);
    }
    if (role !== "me") { if (!S.gated) { S.aiTurn += txt; softEcho(); ownName(S.live); taleMove(S.live); facesSaid(S.live, S.aiTurn); feelSaid(S.live); kidShape(S.live); } return; }
    S.ownerSaid += txt; if (txt.trim()) S.heard = true;
    const u = ask || S.cur; if (u) { if (!u.words) tl("w"); u.words += txt; if (u.nameOnly && moreThanName(u.words)) u.nameOnly = false; }
    if (S.gated) { S.gateText += " " + txt; if (nameIn(S.gateText)) wake("her name (live)"); return; }
    if (S.doubt) { if (u && callsHer(u.words)) sure("google"); return; }
    photoAsked(txt); if (u && !inWords((S.live || {}).model)) { lookAsked(u, u.words, true); meetSoon(u); }   // (asked in writing, ask() did it already)
    if (BYE.test(norm(txt)) || (window.FaridaSure && FaridaSure.bed && FaridaSure.bed(txt)) || /^\s*سلام[.!؟]?\s*$/.test(norm(txt))) S.heBye = Date.now();
  }
  /** her first sound of an answer: how long he waited since his last loud moment (heartbeat `lat`, third number) */
  function heardHer() {
    const u = S.cur; if (u) { u.spoke = true; u.owed = ""; if (u.blank && !u.saved) { u.saved = true; S.blankOk = (S.blankOk || 0) + 1; } }
    if (!S.waitAt) return;
    S.waitAt = 0; if (S.gated) return;
    if (S.live) S.bad[S.live.model] = []; S.retryAt = 0; S.brokeOn = "";   // it answers again: the next line that breaks is a new one
    S.quietN = 0; S.answers++; tl("her"); if (S.nudged === true) { S.nudged = 1; S.nudgeOk = (S.nudgeOk || 0) + 1; }
    if (u && !u.at1) { u.at1 = S.herAt1 = Date.now(); if (u.askAt) latAdd("g", u.at1 - u.askAt); S.toHear = u; S.hearFrom = S.waitReal; if (words(u.words).length && !u.nameOnly) S.real = true; }
    if (S.real) dayTalk(S.openO);
  }
  /** a turn of hers is over and played out (live.done: when Google said so, whether it was only a tool's call or was cut) */
  function herTurnDone(live) {
    const d = live.done || {}, u = S.cur; if (d.spoke) S.lastAct = S.herDoneAt = Date.now();
    if (S.gated) return gateTurnDone(live);
    const said = S.aiTurn; S.aiTurn = ""; if (said.trim()) { S.herLast = said.trim(); S.herSeq = (S.herSeq || 0) + 1; S.hers = (S.hers || []).concat({ n: S.herSeq, t: S.herLast }).slice(-4); } if (d.spoke) { tl("done"); if (said.trim() && window.FaridaCarry) FaridaCarry.told(u); }   // (hers: her last answers, counted: did she say the line that asks for his voice? voxHeard())
    if (S.held.length || hisNow(live)) {   // not heard yet: he is still in his turn
      if (d.spoke) live.doneSoon = true; else if (u && u.askN && !d.tool && !d.skip) u.mute = u.askN;
      return;
    }
    if (S.waitAt && d.at >= ((live.words && u && u.askAt) || S.waitAt) && !d.tool && !d.skip && !S.turn && !S.toolBusy) {
      if (u && !u.spoke && !u.tools) return blank(live, u) || quiet("nowords");
      if (u && u.owed && !u.told && live.words && u.asked) {   // … and not a word about what a tool answered: the answer again with his own words, once
        u.told = true; S.owed = (S.owed || 0) + 1; S.waitAt = Date.now(); live.asked = true; S.msgs0 = live.msgs || 0; tl("owed"); log("nothing said about what a tool answered: asked again with it");
        return put(live, "(" + u.owed + ")\n\n" + u.asked);
      }
      S.waitAt = 0;   // she had nothing more to say about it
    }
    if (live.words && u && u.asked && d.spoke && !d.skip && !u.tools && !u.told && !u.toHouse && !u.toLoud && !u.exact && !u.toApp && !u.toSum && !S.turn && !S.waitAt && !S.toolBusy && !S.doubt && emptyPromise(hisOf(u), said) && !(/صو?ر/.test(bare(u.asked)) && Date.now() - (S.photoAt || 0) < 15000)) {   // said, not done: told to do it, once
      u.told = true; S.empty = (S.empty || 0) + 1; S.waitAt = Date.now(); live.asked = true; S.msgs0 = live.msgs || 0; tl("empty"); log("she said it was done and called nothing: told to do it");
      return put(live, DOIT + u.asked);
    }
    if (live.words && u && u.call && !u.told && d.spoke && !d.skip && !hisOf(u) && !S.turn && !S.waitAt && !S.toolBusy && window.FaridaPals) {   // build 78: she called a child who passes and stopped after the name («زياد زياد،», measured 4 times in 24): the rest of it, once
      const rest = FaridaPals.unfinished(said); if (rest) { u.told = true; S.calls = (S.calls || 0) + 1; S.waitAt = Date.now(); live.asked = true; S.msgs0 = live.msgs || 0; tl("rest-call"); return put(live, rest); }
    }
    if (S.heBye && d.spoke && !S.turn && !S.waitAt && !S.toolBusy && !S.doubt) { S.byes++; close("goodbye"); }   // he said goodbye and she answered it: her eyes close
  }
  /** an empty turn, no word and no tool, is a slip of Google's, not her silence (that one is stay_quiet). Measured Dec 23 in whole
   *  talks: an answer of ONE word («باريس»، «مياو») is dropped and the turn ends in half a second (voice-tablet.js: never one bare
   *  word). The question stays in the talk: the same words again came back empty too (0 of 4, 1 of 4), what anybody says then
   *  didn't in 6 of 10. Twice at most, half a second each */
  const AGAIN = ["ها يا فريدة؟ مستنيك تردي.", "طب قولي يا فريدة، ها؟"];
  function blank(live, u) {
    const n = u.blank || 0, l = u.own && u.again && !hisOf(u) ? u.again : u.exact ? [exactAgain(u.exact, u.tone)] : u.sayIt ? [FaridaMovesSay.again(u.sayIt)] : u.voxNote && u.voxAsk ? [exactAgain(u.voxAsk)] : AGAIN; if (!live.words || !u.asked || n >= l.length || S.doubt || S.gated || (u.first && S.openWhy === "her name" && S.tune.nudge === false)) return false;   // (his phone's switch «تفوق لوحدها لو سكتت»)
    u.blank = n + 1; S.blankN = (S.blankN || 0) + 1; S.waitAt = Date.now(); live.asked = true; S.msgs0 = live.msgs || 0; tl("blank"); log("an empty turn: asked again");
    put(live, l[n]); return true;
  }
  /** she kept quiet on what she heard (how: stay = her stay_quiet, nowords = an empty turn, none = nothing came): a second
   *  time in a row ends the talk. Her name was sure and it was all he said, or nothing came of it: told once more */
  function quiet(how) {
    if (S.cur && S.cur.own && !hisOf(S.cur)) { S.waitAt = 0; tl("quiet-" + how); log("nothing came of what she was to say by herself (" + how + ")"); return; }   // (nobody asked her anything: the talk isn't closed for it)
    S.waitAt = 0; S.quiets++; S.quietN++; tl("quiet-" + how); log("she kept quiet (" + how + ")");
    if (S.doubt) { S.hushed = true; return doubtNow(); }
    if ((how !== "stay" || (S.cur && S.cur.nameOnly)) && nudge()) return;
    if (S.quietN >= 2) return close("not for her");
    if (S.paused && !S.turn && S.live && S.state === "open") goOn(S.live);   // build 87: what was said over her wasn't said to her: she goes on from the same word (she stood still till the next turn)
  }
  /** her name was sure and nothing came of it: she is told once that it was for her */
  function nudge() {
    const u = S.cur; if (!S.live || S.nudged || S.doubt || S.gated || S.openWhy !== "her name" || !u || !u.first || u.at1 || S.sureBy === "trust" || S.tune.nudge === false) return false;   // (his phone's switch «تفوق لوحدها لو سكتت»)
    S.nudged = true; S.nudgeN = (S.nudgeN || 0) + 1; tl("nudge"); log("her name was sure: told once more to answer");
    if (S.live.words) { u.asked = ""; u.parts = [{ fin: true, text: "يا فريدة، ردّي عليا" + (moreThanName(nameRight(u.words)) ? ": " + u.words.trim() : "") }]; ask(u); return true; }
    say(S.live, "(ده كان ليكي: ناداكي باسمك. ردّي عليه دلوقتي على اللي قاله، ولو مسمعتيش كلامه قولي «أيوه؟» بس.)"); S.cur = u; return true;
  }
  /** her tools' answers. A quiet one (a face, a screen) stays quiet only if she already said something: else she says a small
   *  word about it, so he knows she heard him. The newer voice takes `scheduling` BESIDE the answer (live.js writes it inside,
   *  where Google never saw it: she talked again after every face) */
  const TELLS = /^(house_status|people)$/;   // what they answer is said even after a «ثانية» of hers; a thing done needs no more words then
  /** what touches the whole house moves only when he spoke of it (Dec 23: «العيال اتأخروا على المدرسة» put the cameras on the TV;
   *  he had said «الكاميرات اشتغلت لوحدها … مش ده اللي انا عايزه»). By his own last words in this talk, however they were heard */
  const NEEDS = [
    [(n, a) => (n === "tv" && a.do === "cameras_on") || (n === "send_command" && /ك[اا]?م[يا]*ر/.test(norm(a.command))), / \S*(?:كام[يا]*ر|كم[يا]+ر|تلفز|تليفز|شاشه|الباب|المدخل|الشارع|الجراج|السلم|الجنينه|بره|برا)\S* /],
    [(n, a) => n === "device_internet" && a.action !== "status", / \S*(?:نت|انترن|واي|راوتر|قفل|فصل|قطع|وقف|رجع|افتح|احرم|امنع|شبكه)\S* /],
    [(n, a) => n === "desk" && a.action !== "status", / \S*(?:مكتب|قعد|قعاد|وقوف|واقف|قاعد|سنتي|ارتفاع)\S* | (?:ا|ه|ن)قف | سم /, / \S*(?:وقف|رفع|نزل|طلع|علي|وطي|كفايه|خلاص|بس|خالص|شويه|كمان|تاني)\S* /, () => Date.now() - (S.deskAt || 0) < 10 * 60000],   // «كفاية», «كمان شوية» are the desk's only while it is what they talk about (Dec 23: «كفاية» alone stopped it, 2 of 2)
  ];
  function unasked(fc) {
    if (S.cur && S.cur.exact && !/^(?:stay_quiet|end_call|reply_house)$/.test(fc.name)) { S.unasked = (S.unasked || 0) + 1; tl("unasked"); log("a game's line was all she had to say: " + fc.name + " left"); return exactAgain(S.cur.exact).replace(/\n\n.*$/, ""); }
    if (S.cur && S.cur.sayIt && !/^(?:stay_quiet|end_call|reply_house)$/.test(fc.name)) { S.unasked = (S.unasked || 0) + 1; tl("unasked"); log("a move of her face was all he asked: " + fc.name + " left"); return FaridaMovesSay.again(S.cur.sayIt).replace(/\n\n.*$/, ""); }
    const n = NEEDS.find((x) => x[0](fc.name, fc.args || {})); if (!n || S.tune.needs === false) return "";
    const said = " " + norm((S.asks || []).slice(-5).concat(S.cur ? [S.cur.words, hisOf(S.cur)] : []).join(" ")) + " "; if (n[1].test(said) || (n[2] && n[3]() && n[2].test(said))) { if (fc.name === "desk") S.deskAt = Date.now(); return ""; }
    S.unasked = (S.unasked || 0) + 1; tl("unasked"); log("nobody asked for " + fc.name + ": left"); return "محدش طلب ده فماتعملش. ردّي على كلامه بس، من غير ما تجيبي سيرته.";
  }
  /** nothing after this point of her answer is heard (what is playing now goes on to its end) */
  function endHere(live) { const a = live.ans; if (a && !a.pass && (a.cutAt == null || a.cutAt > (live.outMs || 0))) a.cutAt = live.outMs || 0; }
  async function runCalls(live, calls) {
    const u = S.cur, k = u && u.askN;
    if (hisNow(live)) {   // asked before his turn was over: nothing moves until it is, and not at all if he went on
      S.callWait++; for (let i = 0; i < 150 && S.live === live && hisNow(live) && (!u || u.askN === k); i++) await new Promise((r) => setTimeout(r, 100)); S.callWait--;
      if (S.live !== live || (u && u.askN !== k)) return;
      if (S.waitAt) S.waitAt = Date.now();
    }
    // Dec 23: a joke told, then her stay_quiet, then a game nobody asked for and «ها أحط فين؟» to herself, a tool after a tool: once she chose to be
    // quiet, or at the ninth round of tools of one ask (a loop: a drawing takes a few), nothing more runs and nothing more is heard of this answer
    const over = u && k != null && (u.hushed === k || (u.rounds = u.roundsOf === k ? (u.rounds || 0) + 1 : 1) > 8); if (u) u.roundsOf = k;
    if (over) { tl("enough"); S.enough = (S.enough || 0) + 1; endHere(live); sendJs(live, { toolResponse: { functionResponses: calls.map((fc) => Object.assign({ id: fc.id, name: fc.name, response: { result: "كفاية كده: ماتقوليش حاجة تاني دلوقتي." } }, anytime(live) ? { scheduling: "SILENT" } : {})) } }); return; }
    S.toolBusy = (S.toolBusy || 0) + 1; if (u) u.tools += calls.length; tl("tool-" + calls.map((c) => c.name + (c.name === "play" && c.args && c.args.game ? "." + c.args.game : "")).join("+").replace(/[^\w.+-]/g, "").slice(0, 40));
    let out = [];
    try {
      out = await Promise.all(calls.map(async (fc) => {
        let r; try { r = unasked(fc) || await tool(fc); } catch (e) { r = "حصلت مشكلة: " + ((e && e.message) || e); }
        const o = r && typeof r === "object" && "result" in r ? r : { result: r };
        return { id: fc.id, name: fc.name, text: String(o.result || "ok"), quiet: o.scheduling === "SILENT", mute: (fc.name === "stay_quiet" && o.scheduling === "SILENT") || o.mute };   // (a «stay quiet» that was refused owes an answer like any other)
      }));
    } finally { if (S.live === live && S.toolBusy > 0) S.toolBusy--; }   // (a session that broke meanwhile: close() has let go of it)
    if (S.live !== live) return;
    const any = anytime(live); let owes = false;
    const rs = out.filter((x) => !live.cancelled[x.id]).map((x) => {
      const hush = x.mute || (x.quiet && (!u || u.spoke || S.held.length > 0)); if (!hush) owes = true;
      const f = { id: x.id, name: x.name, response: { result: x.quiet && !hush ? x.text + ". قولي كلمة صغيرة خفيفة عليها بس." : x.text } };
      if (any && hush) f.scheduling = "SILENT";
      return f;
    });
    if (!rs.length) return;
    sendJs(live, { toolResponse: { functionResponses: rs } });
    if (owes) {
      S.waitAt = Date.now(); if (!S.waitReal) S.waitReal = S.waitAt;
      if (u) u.owed = out.filter((x) => !live.cancelled[x.id] && !x.mute && !x.quiet && (!u.spoke || TELLS.test(x.name))).map((x) => x.text).join(". ").slice(0, 900);
    } else if (S.waitAt && u) S.waitAt = 0;
  }

  // ---- her name, heard twice (Dec 22 «بتتكلم من غير ماحد ينادي اسمها»): the quick hearing knows which name to expect, so
  //      it also finds it in a TV's babble. The talk opens on it, but no sound of hers comes out and no tool runs until it is
  //      heard again: by her NAS without the hint (it does that anyway, farida/again) or in Google's own words
  const DOUBT_MS = 3500;
  function sure(by) {
    if (!S.doubt) return;
    S.doubt = false; dbtUp(by === "trust" ? "trust" : "yes"); S.sureBy = by; if (by === "nas" && S.turn && S.turn.job) S.turn.job.spoken = true; tl("sure-" + by); log("her name is sure (" + by + ")");
    if (S.cur && meetSaid(S.cur.asked)) return meetNow();   // (asked while she wasn't sure yet: what she was to answer is dropped)
    if (S.cur && hushSaid(S.cur.asked)) return hushNow();
    { const q = S.cur && S.cur.asked ? songIn(S.cur.asked) : null; if (q && singNow(q, S.cur.asked)) return; }
    { const u = S.cur, q = u && u.asked && !u.at1 && !u.own && S.live && !plainAsk(u, u.asked) ? lettersSaid(u.asked) : ""; if (q && lettersNow(u, q, S.live)) return; }
    if (S.cur && S.live && !S.live.words) meetSoon(S.cur);
    letOut(S.live); eyes(); albumDo(S.cur);
    if (S.cur && S.cur.whatsLate && window.FaridaWhatsNew) { S.cur.whatsLate = false; S.cur.whats = true; FaridaWhatsNew.show(); }
    if (S.cur && S.cur.words) { photoAsked(S.cur.words, true); howShow(S.cur); if (!S.cur.how && !drawAsked(S.cur, S.cur.words)) lookAsked(S.cur, S.cur.words); if (BYE.test(norm(S.cur.words))) S.heBye = Date.now(); }
    if (S.hushed) { S.hushed = false; if (!S.turn) nudge(); }   // she had kept quiet on it: it was hers after all
  }
  function notHer(why0) {
    if (!S.doubt) return;
    if (S.openO && S.openO.clear && !(S.cur && words(S.cur.words).length > 2)) S.clearAt = Date.now();   // he may call again: that one counts
    S.doubt = false; S.held = []; dbtUp("no"); S.tr = []; tl("not-her"); log("not her name after all (" + why0 + "): nothing said");
    close("not her name");
  }
  async function askAgain(id, live) {
    let r = null; try { r = await nasGet("farida/again?id=" + encodeURIComponent(id), 7000); } catch (e) {}
    if (S.live !== live || !S.doubt) return;
    if (r && r.name === true) { S.again = "yes"; return sure("nas"); }
    S.again = r && r.name === false ? "no" : "?";
    doubtNow();
  }
  /** what is known so far decides (each answer, and every 200 ms while in doubt) */
  function doubtNow() {
    if (!S.doubt || S.state !== "open") return;
    const u = S.cur, now = Date.now(), ours = (u ? words(u.words) : []).filter((x) => /[\u0600-\u06FF]/.test(x)).length, wait = S.turnAt && !S.turn ? now - S.turnAt : 0;
    const other = ours >= 2 && !S.turn;   // real words of ours without her name in them
    if (S.turn && now - S.readyAt > (S.again === "no" ? 4000 : 7000)) { S.dbtEnd = true; endTurn("doubt"); return; }   // a TV that goes on: enough heard
    if (S.again && S.hushed) return notHer("kept quiet");
    if (S.again === "no" && !other && S.openO && S.openO.clear && wait > 700 && !silentNow() && (now - S.clearAt < HUNCH.twiceMs || seenWithin(STRICT_MS))) return sure("clear");   // build 94: her pen is down, so no hunch was made of it (hunchNow has the same rule)
    if (S.again === "no" && (other || wait > 2000)) return notHer(other ? "both" : "the second hearing");
    if (S.again === "?" && other) return notHer("Google's words");
    if (wait > DOUBT_MS) return S.hushed ? notHer("kept quiet") : sure("trust");   // nobody could tell: the first hearing counts
  }

  // ---- his turns (turn.js): from his first word (a little before it) until he stops, whatever the TV does behind him
  // a finger on the glass is a noise at the mic itself: the marks say which of her stops were one (Dec 24, 09:01: she stood still twice in a minute while he drew)
  // Build 100: the frames its knock is heard in are left out where she looks for somebody who talks over her (turn.js noKnock), so a tap doesn't stop her sentence; while a finger draws, a voice
  // has to go on for half a second to be one. In silence a knock still begins a turn (a word said right with it isn't lost), but when it was only that, what she has to say doesn't wait for it
  let fingerAt = 0; const FG = { downs: [], moved: 0, probe: 0 }, CHAIN = 200, SAID = 8, RUBS = 24, KNOCKED = 30;
  function finger(e) {
    const now = Date.now(), what = e && e.type; fingerAt = now; if (what === "pointermove") FG.moved = now; if (what !== "pointerdown" || !window.Ears) return;
    let late = 0; try { if (e.timeStamp > 0) late = Math.max(0, Math.min(3000, performance.now() - e.timeStamp)); } catch (x) { /* it is now */ }   // (a page that was busy hears of it later than the mic did)
    const d = Ears.n + Math.round((now - late - (S.frameAt || now)) / 20), l = FG.downs; if (l.length && Math.abs(d - l[l.length - 1]) < 2) return; if (l.length && d < l[l.length - 1]) l.length = 0;   // (her ears began to count again)
    l.push(d); if (l.length > 60) l.shift(); if (!FG.probe) FG.probe = d;
  }
  try { for (const e of ["pointerdown", "pointermove", "pointerup"]) window.addEventListener(e, finger, { capture: true, passive: true }); } catch (e) { /* only a mark */ }
  /** loud frames in [from, to) that no knock explains: at least `need`, and what is heard while a finger draws has to be longer than a rub */
  function voiced(from, to, line, over) {
    const kind = S.kind || "post", near = FG.downs.some((d) => d + FaridaTurn.KNOCK.POST >= from && d - FaridaTurn.KNOCK.PRE < to), draws = over && Date.now() - FG.moved < 400; if (over && !near && !draws) return true;
    let c = 0; for (const x of FaridaTurn.noKnock(Ears.levels(from, to, kind), from, FG.downs, CHAIN, line)) if (x != null && x >= line) c++; return c >= (draws ? RUBS : SAID);
  }
  const floorOf = () => { const f = S.kind === "raw" ? Ears.rawFloor : Ears.floorDb; return f == null || !isFinite(f) ? -60 : f; };
  const overLine = () => Math.max(S.hisLv == null ? -99 : S.hisLv - 8, floorOf() + 9 + (+Ears.boost || 0)), quietLine = () => Math.max(S.hisLv == null ? -99 : S.hisLv - (faceNow() ? 16 : 10), S.roomLv == null ? floorOf() + 9 : S.roomLv + 8);
  /** somebody has said something in this turn, though nothing of it is written yet */
  const speaks = (t) => voiced(t.from, Ears.n, quietLine());
  /** nothing but a finger began it, and .6 s have gone by since */
  const knockOnly = (t, n) => { const d = FG.downs[FG.downs.length - 1]; return d != null && d >= t.from - FaridaTurn.KNOCK.POST && n - d >= KNOCKED && !speaks(t); };
  /** how loud a real finger's knock is and how long after the touch it comes, for the review of the real talks: tap<dB>.<ms> */
  function probeTap() {
    const d = FG.probe, n = Ears.n; if (!d || n < d + 26) return; FG.probe = 0; if (S.tl.filter((x) => / tap-?\d/.test(x)).length >= 6) return;
    let m = -99, at = 0; Ears.levels(d - 2, d + 26, S.kind || "post").forEach((x, i) => { if (x != null && x > m) { m = x; at = i - 2; } }); if (m > -99) tl("tap" + Math.round(m) + "." + at * 20);
  }
  function beginTurn(from, first) {
    const live = S.live; if (!live || S.turn || !window.Ears || !window.FaridaTurn) return false;
    if (S.hum) { const h = S.hum; S.hum = null; pen.leave(h.job); if (h.lv != null) S.roomLv = h.lv; }   // he talks over the noise: that is how loud the room is
    const n = Ears.n, kind = Ears.levelKind ? Ears.levelKind() : "post"; from = Math.max(Math.min(from, n), Ears.oldest());
    if (kind !== S.kind) { S.kind = kind; S.hisLv = S.roomLv = S.tvLv = null; }
    if (S.roomLv == null) S.roomLv = FaridaTurn.room(Ears.levels(from - 100, from - 5, kind));
    if (S.tvLv == null || !S.cur) S.tvLv = FaridaTurn.level(Ears.levels(Math.max(from - 150, S.herN + 10), from - 5, kind));
    if (live.words) pauseHer(live);   // in words her voice only waits: a cough or a door isn't him, she goes on from the same word
    else { if (live.busy || live.speaking || live.remainingMs > 0) { live.old = !!live.busy; live._flush(); } S.held = []; S.toHear = null; }
    if (anytime(live) && Date.now() - S.nowAt > 120000) { S.nowAt = Date.now(); if (window.FaridaPlug) know(FaridaPlug.contextLine().trim(), "now"); }   // a long talk: the time moves on
    if (!live.words) { sendNotes(live); sendJs(live, { realtimeInput: { activityStart: {} } }); }
    const u = S.cur, more = !!(u && !u.at1 && S.waitAt && !u.tools);   // he goes on before she answered: the same ask
    if (more && u.asked) u.goes = (u.goes || 0) + 1;
    if (!more) { S.cur = newAsk(from, u); S.cur.first = !!first; S.cur.nameOnly = !!(first && S.nameOnly); S.cur.nameBare = !!(first && S.nameBare); S.heBye = 0; if (u) u.before = null; }
    S.turn = { from, next: from, kind, hot: -1, his: null, job: null }; S.turns++;
    const had = S.penJob; S.penJob = null;   // the moment her name was heard in (S.hunch) is being written already: it goes on
    if (live.words) { const l = more && S.cur.parts[S.cur.parts.length - 1], j = S.turn.job = had && had === pen.cur ? had : l && pen.more(l, from) ? l : pen.begin(from); j.live = live; j.u = S.cur; if (j === l) j.fin = false; else S.cur.parts.push(j); if (first && S.openWhy === "her name" && !S.doubt && S.sureBy !== "trust") j.spoken = true; } else if (had) pen.drop();
    S.streaming = true; S.waitAt = 0; S.waitReal = 0; S.barge = null; tl("he"); if (Date.now() - fingerAt < 400) tl("finger"); softEcho();
    pump(); return true;
  }
  const newAsk = (from, before) => ({ first: false, nameOnly: false, words: "", from, tools: 0, spoke: false, at1: 0, parts: [], asked: "", before });
  /** what she says by herself (a hello, her call to a child who passes, «أيوه؟» to a touch, the house's news) is an ask like his words are. Dec 23,
   *  «الاولاد بيعدوا … و فريده مش بتنادي عليهم»: a hello at 16:06 was never heard. Google had answered it with an empty turn (2 of 6 measured), which only
   *  an ask gets repeated for, and a noise in the room had wiped out that she was to say something. So now: an empty answer is asked again
   *  (again: other ways to ask it), a line that breaks takes it along, a noise only waits. kind: tap | hers | tell; x.call: a child who passes */
  function ownAsk(kind, x) {
    return Object.assign(newAsk(window.Ears ? Ears.n : 0, null), { own: kind, call: !!x.call, img: x.img || null, again: x.again || null, exact: x.exact || "", parts: [{ fin: true, own: true, text: x.text }], asked: x.text, askN: 1, askAt: Date.now(), mine: true, nameOnly: kind === "tap" });
  }
  /** what HE said in it (nothing, mostly, in one of hers) */
  const heardOf = (u) => u.parts.filter((j) => !j.own).map((j) => (j.fin ? j.text : j.hint)).filter(Boolean).join(" ").trim(), hisOf = (u) => (!u ? "" : u.own ? heardOf(u) || u.words.trim() : u.asked || u.words);
  /** his sound to Google, and is he done? */
  function pump() {
    const live = S.live, t = S.turn; if (!live || !t || S.state !== "open" || !window.Ears) return;
    const n = Ears.n; if (t.next < Ears.oldest()) t.next = Ears.oldest();
    let sent = 0;
    if (t.job) sent = pen.push(n); else while (n - t.next >= 5) { if (live.feed(Ears.frames(t.next, t.next + 5))) sent += 5; t.next += 5; }
    if (sent) { const b = budget(); b.audioMs += sent * 20; saveBudget(b); }
    if (n - t.from < 10) return;
    const u = S.cur, k = t.job, now = Date.now(), said = k ? heardOf(k.u) : "", j = judge(Ears.levels(t.from, n, t.kind), { his: S.hisLv, room: S.roomLv, tv: S.tvLv, cap: k && t.his != null && S.tvLv != null && S.tvLv > t.his - FaridaTurn.T.OVER_TV && S.tvLv > (S.roomLv == null ? -99 : S.roomLv) + 4 ? FaridaTurn.T.TV_CAP : 0,
      nameOnly: said ? onlyName(said) : !!(u && !u.own && u.nameOnly && t.hot < (S.nameTo || 0) + 15) }, t.job);
    t.his = j.his; t.hot = j.hot < 0 ? -1 : t.from + j.hot; t.tv = !!j.tv;
    if (k && !t.tv && t.his != null && n - t.from > 130 && n - (t.tvAt || 0) >= 15 && !tvTalks()) {   // nothing talked before this turn, as far as is known: in its first seconds, maybe
      t.tvAt = n; const b = FaridaTurn.before(Ears.levels(t.from, n, t.kind), t.his); if (b != null && b > (S.roomLv == null ? -99 : S.roomLv) + 6 && FaridaTurn.between(t.his, b) != null) { S.tvLv = b; S.tvN = n; }
    }
    const own = !!(k && k.u.own && !k.u.at1 && !k.u.words), hello = own && k.u.own === "hers";
    if (hello && (S.held.length || k.u.mute)) { if (!said) return setAside(); if (!hisToo(k.u, said)) return herFirst(k.u); }
    if (k && wordless(k) && (own || S.paused || S.held.length) && !S.callWait && knockOnly(t, n)) return setAside();   // build 100: a finger's knock is nobody
    const far = t.his == null || t.his < NEAR_LV, wait = hello ? MUM_HER : S.callWait ? (far ? DO_FAR : MUM_DO) : far ? MUM_FAR : MUM_NEAR;
    if (k && (own || S.paused || S.held.length || S.callWait || (k.flowAt && now - k.flowAt > 4000)) && (pen.mum(k, wait) || (!said && dry(k.u, now) > wait))) return setAside();
    if (k && S.paused && !said && !S.callWait && now - S.stoodAt > standEnd(t.his)) return setAside();   // whatever her pen waits for (another turn's words, a line being opened)
    if (k && !j.done && onlyCalled(t, u, t.hot < 0 ? 0 : n - t.hot)) { endTurn("name"); if (S.cur === u && !u.here && !u.asked && hereOk(u)) hereNow(u); return; }
    if (j.done) endTurn(j.done); else if (k && stands(k, now) > STILL_END && (stands(k, now) > STILL_LONG || loudRoom(t))) endTurn("words"); else if (k && wordsOver(t, k.u, now)) { t.over = true; endTurn("words"); } else if (k) early(t, n);
  }
  /** the room is as loud as he is, so his level never falls: his words have stood still for so long though they keep coming (each 0.25 s; a slow
   *  line stops for 2.5 s at most: after that it has nothing more to write) */
  const SOON_MS = 500, STILL_ASK = 900, STILL_END = 1600, STILL_LONG = 3500, loudRoom = (t) => t.his != null && ((S.roomLv != null && S.roomLv > t.his - 14) || FaridaTurn.drowned(Ears.levels(t.from, Ears.n - Math.round((Date.now() - t.job.newAt) / 20), t.kind), t.his));   // (in a quiet room it is he who says «امممم»: he is waited for)
  const stands = (j, now) => (j.hint && j.newAt && (now - j.hintAt < 1200 || now - j.hintAt > 2600) ? now - j.newAt : 0);
  /** loud and not a word of it written: nobody speaks (ms). A voice right at her is written after 0.6-1.3 s, a child across the room after 2-2.9 s */
  const NEAR_LV = -33, MUM_NEAR = 1500, MUM_FAR = 2300, MUM_HER = 1200, MUM_DO = 2300, DO_FAR = 3300;   // MUM_DO, DO_FAR: something waits to be done in the house, it may be «… بس بعد ساعة» on a slow line (a word that comes later stops her, but what is done is done)
  // ---- build 87: A ROOM WITH CHILDREN IN IT (Dec 23, the marks of his real talks: thirty times she stood still in the middle of a word for a noise nobody had said a word in, ten of
  //      them for 4 to 10 s, «صوتها بيقطع»; and an ask with noise right behind it waited 3-8 s). A noise in bursts makes a piece of each, and each was waited for in its turn. So it is
  //      his WORDS that decide, all pieces together: since the last one was written (or since the sound began to go), how long has sound gone out with nothing of it written?
  const STAND_NEAR = 1600, STAND_FAR = 2200, DRY_FAR = 2300, DRY_DO = 2600;
  const loudOfHim = (u) => (S.turn && S.turn.job && S.turn.job.u === u ? S.turn.his : u.lv), isFar = (lv) => lv != null && lv < NEAR_LV;
  /** how long this voice's first word takes to be written (ms; 0 = not known): in this ask, else in the last ones about as loud as it is (the father beside her says nothing about his girl
   *  across the room) */
  function lagOf(u) {
    const g = Math.max(0, ...u.parts.map((j) => (j.lagN || 0) * 20)); if (g) return g; const lv = loudOfHim(u), l = S.lags.filter((x) => lv == null || x.lv == null || Math.abs(x.lv - lv) <= 6).map((x) => x.ms).sort((a, b) => a - b); return l[l.length >> 1] || 0;
  }
  const standEnd = (lv) => (lv == null || isFar(lv) ? STAND_FAR : STAND_NEAR);
  const wordy = (j) => !j.own && !!(j.hint || j.text), wordless = (j) => !j.own && !j.fin && !wordy(j);   // (wordless: and it is still waited for)
  /** when the last word of it was written (0 = none was) · its pieces after the last one with a word in it */
  const wordAt = (u) => u.parts.reduce((a, j) => (wordy(j) ? Math.max(a, j.newAt || 0, j.doneAt || 0) : a), 0), after = (u) => { let i = u.parts.length; while (i && !wordy(u.parts[i - 1])) i--; return u.parts.slice(i).filter((j) => !j.own); };
  /** ms of sound at Google's since then, and not a word */
  function dry(u, now) { let f = 0; for (const j of after(u)) { const a = j.flowAt || (j.allAt ? j.allAt - 200 : 0); if (a && (!f || a < f)) f = a; } if (f) return now - Math.max(f, wordAt(u)); const j = u.parts[u.parts.length - 1]; return j && !j.closed && !j.fin && wordy(j) ? stands(j, now) : 0; }
  /** … after which nobody speaks in it: this voice's own lag (how long its first word took to be written) and a little; what the house is to do waits longer («شغلي المروحة… بس بعد ساعة») */
  function dryEnd(u) {
    const g = lagOf(u), far = isFar(loudOfHim(u)); if (S.callWait || WANTS.test(bare(soFarOf(u)))) return far ? DO_FAR : DRY_DO;
    return g ? Math.max(MUM_NEAR, Math.min(DRY_FAR, g + 800)) : far ? DRY_FAR : MUM_NEAR;   // (42 evenings with slow voices: a longer wait for everything broke more than it mended)
  }
  /** what goes on since his last word was written isn't his voice: it comes in bursts, or clearly softer or louder than he was. (One long sound as loud as he is, in a quiet room, is
   *  «امممم»: he is waited for.) t.after = how loud it is */
  function notHim(t, u, now) {
    const w = u.parts.filter(wordy).pop(); if (!w) return false; const n = Ears.n, m = Math.max(n - Math.round((now - wordAt(u)) / 20), w.to == null ? 0 : w.to), l = Ears.levels(m, n, t.kind), a = t.after = FaridaTurn.level(l), b = FaridaTurn.level(Ears.levels(w.from, m, t.kind));
    if (a == null || b == null) return false; if (Math.abs(a - b) >= 4) return true;
    let gap = 0, was = false; for (const x of l) if (x != null && x >= a - 14) { if (was && gap >= 12) return true; was = true; gap = 0; } else gap++;
    return false;
  }
  /** all its sound is at Google's and it isn't waited for: a noise behind his words. (What the house is to do may still be «… بس بعد ساعة»: only a knock isn't waited for) */
  const gone = (j, u) => !!j.allAt && ((j.loudMs || 0) < KNOCK_MS || !(S.callWait || WANTS.test(bare(soFarOf(u)))));
  /** its pieces with no word in them are nobody's: a word in one later is a new ask of his (in the old one, answered by then, it was lost) */
  function letGo(u) { for (const j of u.parts.filter(wordless)) { u.parts = u.parts.filter((x) => x !== j); pen.leave(j); j.fin = true; lost(j, ""); j.u = newAsk(j.from, u); j.u.parts.push(j); } }
  /** his words are all here and the room goes on: his turn is over, she is asked with them, the noise goes on behind her */
  const wordsOver = (t, u, now) => { if (u.own || !wordAt(u)) return false; const d = dry(u, now); return d > STILL_LONG || (d > dryEnd(u) && (S.held.length > 0 || S.callWait > 0 || d > DRY_DO) && notHim(t, u, now)); };
  // ---- noise (Dec 23, his first talk of the morning: something loud in the room, and her «صباح الخير» came after 6 s). A second and a
  //      half of it with not a word written is nobody: whatever she has goes on, and it goes on behind her, its turn still open at
  //      Google. The first word written in it makes it his turn again
  function setAside() {
    const t = S.turn; let j = t.job; S.turn = null; S.streaming = false; S.hum = t; S.hums++;
    const on = t.shut && t.hot > t.shut ? t.shut : Ears.n;   // (he had gone on since that breath: from there)
    if (j.to != null && !pen.more(j, on)) { const k = pen.begin(on), u = j.u; k.live = S.live; k.u = u; u.parts = u.parts.map((x) => (x === j ? k : x)); j.fin = true; t.job = j = k; }
    t.shut = 0;   // build 87: closed at a breath of the noise it was never opened again, so not a word he said into it was written («a word in the noise» could not come)
    j.fin = true; tl("hum"); log("only noise so far: she goes on");
    t.lv = t.his; if (j.u.over) j.falseAt = falseStop(t.his);
    { const u = j.u, l = u.parts.filter((x) => x !== j).map((x) => (x.fin ? x.text : x.hint)).filter(Boolean).join(" ").trim(); if (l && !u.own && !u.at1 && !u.tools && S.live && !(u.asked && sameAsk(u, l))) { u.parts = u.parts.filter((x) => x !== j); letGo(u); j.u = newAsk(t.from, u); j.u.parts.push(j); if (S.cur === u) { S.turnAt = S.waitAt = Date.now(); if (!S.waitReal) S.waitReal = S.waitAt; ask(u); } return; } }   // (build 87)
    if (j.u.asked) { const u = j.u; u.parts = u.parts.filter((x) => x !== j); j.u = newAsk(t.from, u); j.u.parts.push(j); if (S.cur === u) S.cur = j.u; }   // (a word in it later is a new ask of his: in the old one, answered by then, it was lost)
    if (S.live && S.cur === j.u) nothingSaid(j.u, S.live);
  }
  /** a noise had stopped her: as loud as that doesn't again for a while, and each one more has to be clearly louder still (children: every burst has a loudness of its own) */
  function falseStop(lv) {
    const now = Date.now(); if (lv == null || now - (S.falseAt[S.falseAt.length - 1] || 0) < 300) return 0; const on = now - S.humAt < 30000;
    S.falseAt = S.falseAt.concat(now).slice(-6); S.humLv = on && S.humLv != null ? Math.max(S.humLv, lv) : lv; S.humAt = now; return now;
  }
  /** words came of it after all, late: it was somebody, no false stop */
  function wasHim(j) { if (!j.falseAt) return; S.falseAt = S.falseAt.filter((x) => x !== j.falseAt); j.falseAt = 0; S.humAt = 0; }
  const louder = () => 4 + 2 * Math.min(3, Math.max(0, S.falseAt.filter((x) => Date.now() - x < 30000).length - 1));
  /** her hello is ready and what is said in the room isn't said to her (a TV, others): she is heard first, those words are left */
  function herFirst(u) {
    const t = S.turn, j = t.job; S.turn = null; S.streaming = false; S.sendFrom = Ears.n; u.parts = u.parts.filter((x) => x.own); u.tvCap = true; pen.leave(j); j.fin = true; j.u = newAsk(t.from, null); j.dropped = true;
    tl("hum"); log("others talk in the room: her hello is heard first"); stillOwed(u, S.live); goOn(S.live);
  }
  function behind() {
    const h = S.hum, live = S.live, n = Ears.n; if (!live || !live.words) { S.hum = null; return; }
    if (h.here && herVoice() && (n > h.here + 25 || (S.aiTurn && S.aiTurn !== h.hers))) h.here = 0;   // (another sentence of hers)
    if (h.here) { pen.push(n); if (n < h.here + 30 || S.hum !== h) return; h.here = 0; if (!Ears.speaking) { S.hum = null; S.sendFrom = n; pen.leave(h.job); } return; }   // her «أيوه؟»: what he says under it is heard (hearOn)
    if (herVoice()) { if (h.skip == null) h.skip = h.job.sent; h.job.sent = Math.max(h.job.sent, n); h.skipTo = n; } else { if (h.skip != null && n - h.skipTo > 40) h.skip = null; pen.push(n); }   // her own voice in the room is no word of his
    if (S.hum !== h || n - h.from < 10) return;
    const x = judge(Ears.levels(Math.max(h.from, n - 300), n, h.kind), { room: S.roomLv }), long = n - h.from > 3000; if (x.done !== "tail" && !long) return;
    S.hum = null; S.sendFrom = n; if (long && x.his != null) S.roomLv = x.his;   // a minute of it: that is how loud the room is
    pen.leave(h.job); log("the noise is over");
  }
  /** a word in what was taken for noise */
  function hisAfterAll(j) {
    const t = S.hum; S.hum = null; S.humAt = 0; if (S.state !== "open" || S.turn || !S.live) return;
    if (t.skip != null && !j.closed) { j.sent = Math.max(t.skip, Ears.n - 200, Ears.oldest()); t.skip = null; }   // what he said while she had gone on over him goes too
    j.fin = false; claim(j); t.from = Math.max(t.from, Ears.n - 75); t.hot = -1; t.his = null; S.turn = t; S.streaming = true; S.waitAt = S.waitReal = 0; S.barge = null; tl("he"); log("a word in the noise: his turn"); pauseHer(S.live, true);
  }
  /** words where nobody seemed to speak: whose ask are they? He went on before she answered = the same one, else a new one */
  function claim(j) {
    const c = S.cur, u = j.u; if (!c || c === u) { S.cur = u; return u; }
    if (!c.at1 && !c.tools && (S.turn || (S.waitAt && c.asked))) { u.parts = u.parts.filter((x) => x !== j); const k = S.turn ? c.parts.indexOf(S.turn.job) : -1; c.parts.splice(k < 0 ? c.parts.length : k, 0, j); j.u = c; return c; }
    u.before = c; S.cur = u; S.heBye = 0; return u;
  }
  const judge = (lv, o, words) => FaridaTurn.judge(lv, words && !o.nameOnly ? Object.assign(o, { tail: WORDS_TAIL }) : o);
  /** a breath of his (0.36 s) closes what he said so far at Google, so its final words come now, and she is asked with them already. Her sound and
   *  her tools wait till his turn is really over; if he goes on, that is a new piece of the same turn and she is asked again with all of it. So a
   *  turn may wait for a longer breath (a child's) for free. (Till Dec 23 she was asked with the words that come while he speaks: 24 real phrases
   *  showed that these lack the last word for a second after it was said, so nearly every ask was made twice. Closed at the breath, the same
   *  phrases came back 0.25-0.5 s later, the very words they had after a second and a half) */
  const EARLY = 18, EARLY_TV = 30, EARLY_NAME = 38, WORDS_TAIL = 45, PIECES = 5, KNOCK_MS = 160;   // only her name so far: what he wants usually comes after a breath
  const soFarOf = (u) => u.parts.map((j) => (j.fin ? j.text : j.hint)).filter(Boolean).join(" ").trim(), allIn = (u) => u.parts.every((j) => j.fin), onlyName = (w) => !moreThanName(nameRight(w)),
    bareName = (t) => { const w = nameRight(t).replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter((x) => x && x !== "يا"); return w.length > 0 && w.every(nameIn); };   // … and not a word more: «فريدة غني» is a wish
  function early(t, n) {
    const u = S.cur, j = t.job, q = t.hot < 0 ? 0 : n - t.hot, now = Date.now(); if (!u || S.gated) return;
    if (t.shut && t.hot > t.shut) {   // … and he goes on
      if (pen.more(j, t.shut)) { j.fin = false; t.pieces--; } else { const k = pen.begin(t.shut); k.live = S.live; k.u = u; u.parts.push(k); t.job = k; }
      t.shut = 0; return;
    }
    const at = wordAt(u), so = at && !t.shut && now - at > SOON_MS && (t.asks || 0) < 3 ? soFarOf(u) : "";   // (build 87)
    if (so && t.askedOf !== so && !DRAWS.test(so) && now - at > (onlyName(so) ? STILL_END - 200 : notHim(t, u, now) ? SOON_MS : STILL_ASK) && !(u.asked && sameWords(u.asked, so))) { t.askedOf = so; t.asks = (t.asks || 0) + 1; ask(u, true); return; }
    if (t.shut) {
      if (t.askedAt === t.shut || (t.asks || 0) >= 3 || !allIn(u)) return;
      const w = soFarOf(u); if (!w || DRAWS.test(w) || (q < EARLY_NAME && onlyName(w))) return;
      t.askedAt = t.shut; t.asks = (t.asks || 0) + 1; ask(u, true); return;
    }
    if (q >= (t.tv ? EARLY_TV : EARLY) && (t.pieces || 0) < PIECES) { t.pieces = (t.pieces || 0) + 1; t.shut = n; closePiece(t, n); return; }
    if ((t.asks || 0) >= 3 || !j.hint || DRAWS.test(j.hint)) return;
    if (stands(j, now) > (onlyName(soFarOf(u)) ? STILL_END - 200 : STILL_ASK) && t.askedOf !== j.hint) { t.askedOf = j.hint; t.asks = (t.asks || 0) + 1; ask(u, true); }   // (a loud room: by his words alone)
  }
  /** its final words, please. → true: nobody spoke in it */
  function closePiece(t, n) {
    voiceOf(t, n);   // build 98
    const j = t.job; j.loudMs = t.hot < 0 ? 0 : loudOf(t, n, j.from); if (j.loudMs >= 600 || (j.u.first && S.openWhy === "her name")) j.wait = isFar(t.his) && (S.callWait || WANTS.test(bare(soFarOf(j.u)))) ? DO_FAR : 2600;   // somebody was loud in it, or had just called her: its words may be slow
    if (!pen.end(n)) return false; j.fin = true; lost(j, ""); return true;
  }
  function endTurn(how) {
    const live = S.live, t = S.turn; if (!t) return;
    const n = Ears.n;
    if (!t.job) { while (n > t.next) { const to = Math.min(n, t.next + 5); live.feed(Ears.frames(t.next, to)); t.next = to; } sendJs(live, { realtimeInput: { activityEnd: {} } }); }
    S.turn = null; S.streaming = false; S.sendFrom = S.doneN = n; if (how === "cap") S.caps++;
    if (how === "cap" && t.job) {   // it never got quiet: what goes on now is not him, and that is how loud it is
      if (S.cur && n - t.from < FaridaTurn.T.CAP) S.cur.tvCap = true;
      const lv2 = FaridaTurn.level(Ears.levels(n - 100, n, t.kind)); if (lv2 != null && t.his != null && lv2 < t.his - 3) { S.tvLv = lv2; S.tvN = n; }
    }
    const lv = S.hisLv; if (t.his != null) S.hisLv = S.cur && S.cur.over && lv != null ? Math.min(t.his, lv + 3) : t.his;   // (over her voice he is louder than he is: his next words, softer again, are still him)
    if (t.job && t.his != null) { const u = t.job.u; u.lv = Math.max(u.lv == null ? -99 : u.lv, t.his); if (u.first) S.callLv = u.lv; }
    S.msgs0 = live.msgs || 0; S.turnAt = S.waitAt = Date.now(); S.waitReal = S.waitAt - (t.hot < 0 ? 0 : (n - t.hot) * 20); tl("end-" + how);
    log("his turn: " + Math.round((n - t.from) / 5) / 10 + " s (" + how + ")");
    if (t.job) {
      const j = t.job, u = j.u, now = Date.now(); if (!t.shut) closePiece(t, n); voiceOf(t, n, true);
      if (t.over) { if (!j.closed) letGo(u); if (t.after != null) { S.humLv = t.after; S.humAt = now; } }
      if (!j.fin && !j.hint && u.parts.length > 1 && j.loudMs < KNOCK_MS) { pen.leave(j); j.fin = true; }   // a knock after his words: nobody
      if (allIn(u)) { if (!heardOf(u)) S.hisLv = lv; ask(u); }   // (not a word while it was on: a cough, a door. She goes on at once)
      else if (u.asked && !u.at1 && !j.hint && !sameWords(u.asked, soFarOf(u))) ask(u);   // his final words came in the middle of a noise after them: more than she was asked
      else if (how === "words" || j.hintAt >= now - (n - t.hot) * 20 + HINT_MS) ask(u);   // his last words are in it already
      else if (j.hint) setTimeout(() => { if (S.live === live && S.cur === u && !S.turn && S.waitAt && !allIn(u)) ask(u); }, SLOW_MS);   // Google is slow with the final ones today: the words so far
      if ((how === "words" || (how === "name" && t.over)) && S.state === "open" && !S.turn) { const u = newAsk(n, S.cur), k = pen.begin(n); k.live = live; k.u = u; k.fin = true; u.parts.push(k); if (!t.over) S.noisy = true; S.hum = { from: n, next: n, kind: t.kind, hot: -1, his: null, lv: t.his, job: k }; }   // … and the room goes on behind her answer
    }
  }

  /** how long he was really loud in it (ms). Against the letters that were written it tells words lost on the way (Dec 23, clips from 3 m
   *  away with a TV on: 10-19 letters a loud second when all of it was read, under 7 when words were missing). Counted only (grd) */
  function loudOf(t, n, from) { let k = 0; const top = t.his == null ? S.hisLv : t.his; if (top == null) return 0; for (const x of Ears.levels(from == null ? t.from : from, n, t.kind)) if (x > top - 14) k++; return k * 20; }
  function lost(j, txt) {
    const ms = j.loudMs || 0, n = plain(txt).replace(/\s/g, "").length; if (ms < 800 || S.gated || j.counted) return; j.counted = true;
    if (!n) { S.mum = (S.mum || 0) + 1; tl("mum"); } else if (n < ms * .0065) { S.thin = (S.thin || 0) + 1; tl("thin"); } else return;
    earsToo(j);
  }
  // ---- build 98 (Dec 24, he said «عايز فريده … تتعرف علي اصوات اللي بيكلموها و تربطهم بشخصياتهم / ولو العيال حاولوا يضحكوا عليها و يقوللها انهم حد تاني تقولهم لا مش هتعرفوا تضحكوا عليا انت
  //      فلان مثلا و انا عارفاك كويس»): whose voice is it. voices.js decides, the house's ears know the voices; here is only where a turn's sound, its words and her answer meet
  const VX = () => (S.test || S.gated || S.doubt || !window.FaridaVoices || !window.Ears || !Ears.frames ? null : FaridaVoices);
  const soundOf = (a, b) => { const pcm = Ears.frames(Math.max(a, Ears.oldest ? Ears.oldest() : 0), b); return !pcm || pcm.length < 9600 ? null : useUlaw() ? { ulaw: b64(ulaw(pcm)), fmt: "ulaw" } : { pcm: pcmB64(pcm), fmt: "pcm" }; };
  /** his breath, or his turn's end: its sound goes to the house (never out of it), whose voice it is comes back in half a second */
  function voiceOf(t, n, end) {
    const V = VX(); if (!V || !t.job || t.hot < 0 || placeAway()) return;
    const over = !!t.her, clean = over ? t.from + 40 : 0;   // (he began over her voice: she is silent 0.8 s later at the latest; with her in it, it is nobody's voice)
    try { V.turn({ from: t.from, clean, n: Math.min(n, t.hot + 10), now: Ears.n, u: t.job.u, ms: loudOf(t, n, clean || null), far: isFar(t.his), over, tv: !!t.tv, end: !!end, sound: soundOf }); } catch (e) { log("voices: " + e.message); }
  }
  const LESSON_ASK = /^(?:(?:يا|فريده|طب|طيب|بس|هو|هي|و|اه|ايوه|لا) )*(?:ليه|ازاي|امتي|فين|كام|مين|ايه|هل|انتي|تعرفي|عارفه|بتعرفي|بتحبي|ممكن|قولي\S*|احكي\S*|غني\S*|العبي\S*|يلا|نلعب|عا[يو]ز\S* (?:العب|نلعب|اسمع|اشوف|تلعبي)|اعملي\S*|وريني|ليكي) |؟\s*$/;   // … and what he asks her is answered as always; the lesson goes on after it
  // (the third review: «خلاص» / «كفاية» / «بعدين» / «مش عايزة» / «زهقت» end it in a short sentence or at the head of one; in the middle of a long one they are his answer: «رحت الشغل بعدين رجعت وطبخت»)
  const END_SURE = /(?:^| )(?:بس كده|بطلي|وقفي|اسكتي|سلام|مع السلامه)(?: |$)/, END_SHORT = /(?:^| )(?:خلاص|كفايه|مش عايز\S*|مش عاوز\S*|بعدين|زهقت)(?: |$)/, END_HEAD = /^(?:(?:يا|فريده|طب|طيب|يعني) )*(?:لا+[ءه]?|تؤ|خلاص|كفايه|بس) /;
  const LESSON_END = { test: (p) => END_SURE.test(p) || ((words(p).length <= 4 || END_HEAD.test(p)) && END_SHORT.test(p)) };
  if (window.FaridaVoices) { FaridaVoices.post = nasPost; FaridaVoices.mark = (m) => tl(m); FaridaVoices.call = () => (S.conf && S.conf.call) || ""; }
  const ordered = (t) => { if (WANTS.test(bare(t))) return true; try { return !!(window.FaridaSure && FaridaSure.house && FaridaSure.house(nameRight(t))); } catch (e) { return false; } };
  const PLAYS = /(?:^| )\S*(?:لعب|فزور|حدوت|حكاي|غني|اغني|ارسم|استغماي|نكت|احزر|سباق|مسابق)\S*(?: |$)/;   // (he asks for a game, a song, a drawing: that comes, and no lesson is offered on top of it)
  // Dec 25 (the review of build 104: the line that asks for his voice never reached her, and the lesson had begun all the same). She asks in three steps (voices.js offer()): at a turn's end
  //   he is found to be one to ask; her line goes with the put of his NEXT turn, last of all that may go before his words (beside()), and counts as said only when she answers that very put
  //   (voxTold()); what he says then begins the lesson, or drops it without a word. When she may: in a talk HE opened (her name, a tap: never her own hello, her stars, a song), never on an
  //   order or what follows one up («وطيه شوية كمان»), a game, a song, a goodbye, away from home, at night, silent, or when what he said hurts
  const hurts = (t) => { const P = window.FaridaPals; return !!(P && P.calm && P.calm(t)) && (!P.hurt || !!P.hurt(t) || words(plain(t)).length <= 4); };   // (the third review: what hurts counts at any length; a «بعدين» / «مش عايزة» only in a short sentence: «رحت الشغل بعدين رجعت وطبخت» is her answer)
  // the second review (Dec 25): «خليه على عشرين» / «كمان شوية» after an order are orders that no rule of hers knows: for a minute after anything he had her do, she asks for no voice, and what he
  //   says is no answer to her asking. And did she really SAY the line? Only her own words say so (voxHeard): Google answered «ماشي يا قمر», and his next sentence began a lesson nobody announced
  const afterOrder = () => Date.now() - (S.orderAt || 0) < 60000;
  const voxHeard = () => { const p = VX().S.reply, a = p && p.u, n = a && a.voxSeq != null ? a.voxSeq : 1e9, her = " " + plain((S.aiTurn || "") + " " + (S.hers || []).filter((x) => x.n > n).map((x) => x.t).join(" ")) + " "; if (!her.trim()) return false;
    if ((/صوت/.test(her) && /حا?فو?ظ|تعلم/.test(her)) || / (?:قولي?|قولوا?|رددي?) (?:ورا\S*|بعدي\S*) /.test(her)) return true; const w = words(plain((/«([^»]+)»/.exec((p && p.note) || "") || [])[1] || "")); for (let i = 0; i + 2 < w.length; i++) if (her.includes(" " + w[i] + " " + w[i + 1] + " " + w[i + 2] + " ")) return true; return false; };   // (she spoke of keeping his voice, or of the game, or said three words in a row of the «…» she was to say)
  const offerOk = (u, his) => (S.openWhy === "her name" || S.openWhy === "tap") && !afterOrder() && !playing() && !singing() && !placeAway() && !night() && !S.heBye && !(window.Shush && Shush.silent) && !PLAYS.test(plain(his)) && !LESSON_END.test(plain(his)) && !hurts(his) && !ordered(his) && !plainAsk(u, his);   // (the rules of his words last: they cost, and run only when there is somebody to ask)
  // a no, in the ways people and children say it: a bare «لا» / «لأه» / «تؤ» / «بلاش»; what is a no at any length («مش هقول», «مش لاعبة», «سيبيني», «مش عايزة ألعب»); and what is one only in a short sentence or after a «لا»
  // («مش عايزة», «بعدين», «مش دلوقتي», «بلاش», «عايزة ماما», «زهقت»: the third review: «رحت الشغل بعدين رجعت وطبخت» and «بحب المكرونة بس بلاش الصلصة» are answers, as «لا أنا بحب المكرونة» is)
  const NO_BARE = /^(?:(?:يا|فريده|طب|طيب|بس|يعني) )*(?:لا+[ءه]?|بلاش|تؤ(?: تؤ)*)(?: (?:لا+[ءه]?|بلاش|شكرا|يا|فريده|خلاص|بقي|كده))*$/, NO_HEAD = /^(?:(?:يا|فريده|طب|طيب|بس|يعني) )*(?:لا+[ءه]?|تؤ) /,
    NO_SURE = /(?:^| )(?:مش ه(?:قول|تكلم|اتكلم|عمل|لعب|رد|حكي|احكي)\S*|مش لاعب\S*|سيبيني|سيبني|مش عا[يو]ز\S* (?:اقول|العب|اتكلم|احكي|ارد|حاجه))(?: |$)/,
    NO_SHORT = /(?:^| )(?:مش عا[يو]ز\S*|مش دلوقتي|بعدين|مش وقته|مش قادر\S*|مش حاب\S*|بلاش|عا[يو]ز\S* (?:ماما|بابا)|زهقت|كفايه)(?: |$)/;
  const REFUSES = { test: (p) => NO_BARE.test(p) || NO_SURE.test(p) || ((words(p).length <= 4 || NO_HEAD.test(p)) && NO_SHORT.test(p)) };
  const voiceNeeds = (t, u) => { try { return ((FaridaVoices.lesson() || FaridaVoices.awaits(u)) && !gameOn() && !WANTS.test(bare(t))) || !!FaridaVoices.asked(nameRight(t), { game: gameOn() }); } catch (e) { return false; } };   // (awaits: she has asked for his voice, and this is his answer)
  /** his final words: does he say he is somebody else, or ask her who he is? → true: they wait for the voice that is on its way (a second at most). u.voice = what she answers with, word for word ("" = as always), u.voxNote = what goes before his words in a lesson */
  function voiceAsk(u, his) {
    const V = VX(), live = S.live; if (!V || u.own || u.voiceOf === his) return false; let q = null, les = false, rep = false; if (WANTS.test(bare(his))) S.orderAt = Date.now();
    try {
      q = V.asked(nameRight(his), { game: gameOn() }); V.words(u, words(his).length, q); les = !q && V.lesson(); if (q && (q.who || q.pend || q.again) && ordered(his)) q = null;   // («أنا بابا، افتحي النور»: what he wants done comes first, whoever he is)
      const p = plain(his), hurt = hurts(his), order = () => ordered(his) || !!plainAsk(u, his), asks = LESSON_ASK.test(p + " " + (/[؟?]\s*$/.test(his) ? "؟" : "")); if (hurt) V.spare();   // (Dec 25: what follows an order up is an order, in his own lesson too; an upset child is asked for nothing in this talk)
      if (les && (gameOn() || LESSON_END.test(p) || hurt || (V.S.les.own && REFUSES.test(p)) || order())) { V.endLesson(); les = false; } else if (les && asks) les = false;   // (in a lesson an order of his is an order still, and what hurts him comes before it)
      rep = !les && V.awaits(u); if (rep && !voxHeard()) { if (REFUSES.test(p)) V.reply(u, true); else V.unheard(); rep = false; }   // (her answer never said the line: he was asked nothing, and this is no answer. But a no right after it is a no to it, however she worded it: dropped, asked for today)
      if (rep && (q || gameOn() || PLAYS.test(p) || LESSON_END.test(p) || S.heBye || asks || REFUSES.test(p) || afterOrder() || order())) { V.reply(u, true); rep = false; }   // (she had asked for his voice, and this is no answer to it: dropped, and he is answered as always)
    } catch (e) { log("voices: " + e.message); }
    if (q || les || rep) { const ms = V.wait(u); if (ms > 0) { V.then(u, ms, () => { if (S.live === live && S.cur === u && !S.turn) ask(u); }); return true; } }
    u.voiceOf = his; u.voice = u.voxNote = ""; try { let x = q ? V.line(u, q) : les ? V.teach(u) : rep ? V.reply(u) : ""; if (!x && q && q.who && q.who.length && !gameOn() && V.lesson()) x = V.teach(u);
      if (!x && !q && !les && !rep && V.may() && offerOk(u, his)) V.offer(u);   // build 104: is he one to ask for his voice? Nothing is said now (step 0)
      if (x && x.note) { u.voxNote = x.note; u.voxAsk = (/«([^»]+)»/.exec(x.note) || [])[1] || ""; } else u.voice = x || ""; } catch (e) { log("voices: " + e.message); }
    if (u.voice && u.trick && !u.tricked) { u.tricked = true; tl("trick"); try { Face.set("joy", 2600); Face.bounce(); } catch (e) {} moveNow({ style: "m:trick", names: ["detective"] }, "trick"); } return false;
  }
  /** build 86: were there words in it? (Dec 23: one turn in four Google wrote nothing for.) Her ears at home hear the same sound once more, and only HOW MANY words they write goes into the talk's
   *  line (`ears-4`, or why they wrote none) and into `mwd` (turns they heard . with words in them): not a word is kept, nothing is asked or said with it. Measured first; what to do with such a turn comes after */
  function earsToo(j) {
    if (S.test || S.doubt || !window.Ears || !Ears.frames || !(EARS.v >= 2) || placeAway() || S.earsToo || (S.earsD === new Date().toDateString() && S.earsN >= 60)) return;
    const n = j.to || Ears.n, pcm = Ears.frames(Math.max(j.from, n - 400), n), d = new Date().toDateString(); if (S.earsD !== d) { S.earsD = d; S.earsN = 0; } if (!pcm || pcm.length < 9600) return;   // (8 s at most)
    const live = S.live, u = useUlaw(); S.earsToo = true; S.earsN = (S.earsN || 0) + 1;
    nasPost("farida/hear", Object.assign(u ? { ulaw: b64(ulaw(pcm)), fmt: "ulaw" } : { pcm: pcmB64(pcm) }, { v: 2, hot: "", strict: true, keep: false, who: [], wait: 9000 }), 9000)
      .then((r) => {
        if (!r || typeof r.text !== "string") return; const no = r.why && r.why !== "ok" ? String(r.why).replace(/[^a-z]/g, "").slice(0, 8) : "", k = no ? 0 : plain(r.text).split(" ").filter(Boolean).length;
        S.earsT = (S.earsT || 0) + 1; if (k) S.earsW = (S.earsW || 0) + 1; if (S.live === live) tl("ears-" + (no || k));
      }, () => {}).then(() => { S.earsToo = false; });
  }

  // ---- his words in writing (scribe.js): for a voice that answers what it reads better than what it hears (the phone's, the
  //      one he chose; measured Dec 22: a child's words reached it as noise, even with the phone's own setup)
  // Dec 23 (measured in whole talks: «بعته» with no send_command behind it, 1 in 40 requests): what he asked needs a tool, and
  // her short answer says it's done (or «حاضر» and no more) while she called none
  const B0 = "(?:^|[\\s،.!؟])(?:[وف]|طب |ممكن )?", B1 = "(?=[\\s،.!؟]|$)";
  const WANTS = new RegExp(B0 + "(?:شغل|شغلي|شغليلي|شغللي|افتح|افتحي|افتحيلي|اقفل|اقفلي|قفلي|اطفي|طفي|ولع|ولعي|وطي|وقف|وقفي|وقفيه|ابعت|ابعتي|قولي? لياسمينا|خلي ياسمينا|رجع|رجعي|اقطع|اقطعي|نزل|نزلي|نزليه|ارفع|ارفعي|ارفعيه|ارسم|ارسمي|ارسملي|ارسميلي|صورني|صورنا|صوريني|صورينا|هاتي? (?:كرتون|فيلم|قناة))" + B1);
  const CLAIM = new RegExp(B0 + "(?:(?:ه?بعت|ه?شغل|ه?قفل|ه?فتح|ه?وطي|ه?علي|ه?رفع|ه?نزل|[به]?رسم|ه?صور|ه?وقف)(?:ت)?(?:ه|ها|لك|لكم|لها|له|لي|ك|كم)?)" + B1);
  const HADER = new RegExp("^\\s*(?:حاضر|ماشي|من عنيا|من عيني|من عيوني|عنيا|أوكي|اوكي|تمام|يلا|طبعا|أكيد|بصلي)" + B1);
  const DOIT = "(ماناديتيش الأداة، فمفيش حاجة حصلت لسه. ناديها دلوقتي.)\n\n";
  const bare = (t) => String(t || "").replace(/<[^>]*>/g, " ").replace(/[\u064B-\u0652\u0640]/g, "").replace(/\s+/g, " ").trim();
  /** did she only SAY it? his words (asked), hers (said) */
  function emptyPromise(asked, said) {
    const a = bare(asked), s = bare(said), n = words(s).length;
    return !!n && n <= 14 && WANTS.test(a) && !/[؟?]\s*$/.test(s) && (CLAIM.test(s) || (n <= 5 && HADER.test(s)));
  }
  const DRAWS = /رسم|لو[ّ]?ني/;   // a drawing is a long tool: cut while it is being made, the next ask got nothing at all (3 of 3), and it takes 3-5 s
  const SLOW_MS = 400, HINT_MS = 700;   // a hint that came this long after his last loud moment holds his last word, mostly (24 real phrases, Dec 23: 0.2-1.5 s behind him)
  const pen = S.pen = window.FaridaScribe && window.Ears ? new FaridaScribe({
    key: () => (S.conf && S.conf.key) || "", setup: () => T().scribeSetup(S.conf && S.conf.lang, penNames()), log,
    frames: (a, b) => Ears.frames(a, b), oldest: () => Ears.oldest(), now: () => Ears.n,
    word: () => (window.FaridaWord ? FaridaWord.pcm() : null),
    onHint: heardSoFar, onDone: written, onFail: (j, why) => { if (S.hunch && S.hunch.job === j) { S.hunch.job = null; return hunchNow(); } if (S.live && j.live === S.live) { S.handle = ""; failed(1006, "her ears at Google", false, true); } } }) : null;
  /** what he was saying when a line broke waits for the next one (S.penJob): some seconds, and not at all once she mustn't hear (silent, the
   *  screen off, her mic closed). Review of build 74: without this the room went on being sent until the next talk */
  const KEEP_MS = 9000;
  function keepPen(j) { S.penJob = j || null; S.penAt = Date.now(); }
  const owes = (j) => !!(j && pen && !j.fin && !j.dropped && (j === pen.cur || pen.jobs.includes(j)));   // (its words are still on their way)
  function penKept() {
    if (!S.penJob) return false;
    if (S.state !== "idle" || (Date.now() - S.penAt < KEEP_MS && !silentNow() && !window.FaridaAsleep && !window.FaridaRec && !Ears.muted)) return true;
    S.penJob = null; pen.drop(); log("nobody's words any more: her pen lets go"); return false;
  }
  const inWords = (m) => { const t = T(); return !!(pen && !pen.down && t && t.readsWords && t.readsWords(m)); };
  /** the names she knows: written right when he says one */
  /** the names of the house's people and what they are called at home, for her ears at Google. (Till build 99 this asked faces.js for a list it never had: her ears knew nobody's name) */
  const penNames = () => Array.from(new Set(hisNames().concat(String((S.conf && S.conf.call) || "")).map((x) => x.trim()).filter((x) => x.length > 1 && x.length < 30))).slice(0, 40);
  /** his words so far, while he still speaks: enough to know her name in them */
  function heardSoFar(j, t) {
    if (S.hunch && S.hunch.job === j) return hunchNow();
    const u = j.u; if (!u || j.live !== S.live) return; wasHim(j);
    if (j.lagN && !j.lagIn) { j.lagIn = true; S.lags = S.lags.concat({ ms: j.lagN * 20, lv: loudOfHim(u) }).slice(-8); }
    if (S.gated) { if (nameIn(t)) { S.gateText = t; wake("her name (live)"); } return; }
    if (S.hum && S.hum.job === j) hisAfterAll(j);
    if (S.soft && t && (S.turn && S.turn.job ? S.turn.job.u === u : S.cur === u) && (STOPW.test(" " + plain(t) + " ") || !maybeHers(j, t))) pauseHer(S.live, true);   // (Jan 1, the advisor: a short «استني» whose turn had ended before its first word was written didn't stop her; a stop word is never taken for her own echo)
    if (S.doubt && S.cur === u && callsHer(t)) sure("google");
  }
  /** a turn of his is written for good */
  function written(j, t) {
    if (S.hunch && S.hunch.job === j) return hunchNow();
    const live = S.live; let u = j.u; if (!u) return; if (!live || j.live !== live) { j.fin = true; return; }   // her voice's line is being opened again: his words are kept for it
    if (t) wasHim(j); if (t && S.cur !== u && !u.asked) { u = claim(j); if (!S.turn) S.waitAt = Date.now(); }   // taken for a cough, and there were words after all
    if (S.soft && t && S.cur === u) pauseHer(live, true);
    if (t && !(j.hint && sameWords(j.hint, t))) j.doneAt = Date.now(); j.fin = true; lost(j, t || ""); if (t) onWords("me", (u.words ? " " : "") + t, u);
    if (S.live === live && S.cur === u) ask(u);
  }
  /** his turn is over, its final words aren't here, but words of it are and have stood still for half a second: she is asked with those; the final ones ask again
   *  only if they say more. (Dec 23, 21:08, his first «ازيك يا فريدة»: they came after his turn's end, and she waited all of the 2.6 s for the final ones) */
  const STOOD_MS = 500;
  function stoodWords(u) {
    if (u.at1 || u.tools || allIn(u)) return; const now = Date.now(), l = u.parts.filter((j) => !j.fin), at = wordAt(u);
    if (at && l.some(wordless) && dry(u, now) > dryEnd(u)) { letGo(u); return ask(u); }   // build 87: nothing in the last pieces of it: they aren't waited for one by one
    if (l.every((j) => (j.hint ? j.newAt && now - j.newAt >= STOOD_MS : at && gone(j, u) && now - Math.max(at, j.allAt) >= STOOD_MS)) && soFarOf(u) && !sameWords(u.asked || "", soFarOf(u))) { S.stood = (S.stood || 0) + 1; ask(u); }
  }
  /** build 87: she stands still for a noise that is over, and what it was isn't written yet: not for longer than a word takes. It comes after all = his turn again */
  function standsStill() {
    const u = S.cur, live = S.live; if (!S.paused || S.turn || !live || !live.words || S.state !== "open" || !u || u.own || heardOf(u) || u.first || Date.now() - S.stoodAt <= standEnd(u.lv)) return;
    letGo(u); if (!u.parts.length) u.parts = [{ fin: true, text: "" }]; nothingSaid(u, live);
  }
  const plain = (t) => norm(t).replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
  /** has b a word more than a? His last one is written a moment after the others («… لأ»، «… بكرة»). What only fills the air is none */
  const FILL = /^(?:[اه]+|ايو[هاة]|يعني|بق[يى]|طب|طيب|يا|فريد[هة]|كد[هاة]|ا?م+)$/;
  function saysMore(a, b) { const l = (t) => plain(t).split(" ").filter((w) => w && !FILL.test(w)), x = l(a), y = l(b); return y.length > x.length && y.join("").length >= x.join("").length + 2; }
  /** the final words against the ones she was asked with: the same but for a letter or two? */
  function sameWords(a, b) {
    if (saysMore(a, b)) return false; a = plain(a); b = plain(b); if (a === b) return true;
    const x = a.split(" "), y = b.split(" "); if (Math.abs(x.length - y.length) > 1) return false;
    const c = (l) => l.join(""), p = c(x), q = c(y), m = p.length, n = q.length; if (Math.abs(m - n) > 3) return false;
    let r = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) { const s = [i]; for (let k = 1; k <= n; k++) s[k] = Math.min(r[k] + 1, s[k - 1] + 1, r[k - 1] + (p[i - 1] === q[k - 1] ? 0 : 1)); r = s; }
    return r[n] <= Math.max(1, Math.floor(Math.max(m, n) * .15));
  }
  /** build 87: is b only the beginning, or the end, of what she was asked with? (now and then the final words lack the last one the words so far had: she was asked a second time, with less) */
  function within(a, b) { const x = plain(a).split(" "), y = plain(b).split(" "); return y.length < x.length && y.length * 2 >= x.length && (y.every((w, i) => w === x[i]) || y.every((w, i) => w === x[x.length - y.length + i])); }
  const sameAsk = (u, txt) => sameWords(u.asked, txt) || (!WANTS.test(bare(txt)) && within(u.asked, txt));   // (never what the house is to do)
  /** the final words came late and say no more than she was asked: her answer is almost here (it takes 1.1-1.9 s), another one would be 2 s later */
  const tooLate = (u, txt) => Date.now() - u.askAt > 1200 && !saysMore(u.asked, txt) && !WANTS.test(bare(txt));   // (never what the house is to do)
  /** his turn is over: she is asked, in writing, with what she only has to know. Asked with the words that came while he
   *  spoke; the final ones, a quarter of a second later, only ask again if they are others */
  function ask(u, soon) {
    const live = S.live; if (!live || !live.words || S.cur !== u || (S.turn && !soon) || S.state !== "open") return;
    if (S.gated) { u.parts = []; S.waitAt = 0; return; }   // nobody called her in it
    const done = allIn(u), txt = soFarOf(u), his = u.own ? heardOf(u) : txt; if (!soon && !u.asked && !done && u.parts.some((p) => !p.fin && !p.hint && pen.jobs.includes(p) && !(gone(p, u) && Date.now() - p.allAt >= 300))) return;   // a piece of it has no word yet (a line that broke is written again): she is asked with all of it
    if (!txt) { if (done) nothingSaid(u, live); return; }
    if (u.own && his && !u.hisOk && !(u.hisOk = hisToo(u, his))) { if (soon || !done) return; u.parts = u.parts.filter((x) => x.own); u.words = ""; stillOwed(u, live); return goOn(live); }
    if (!u.asked && gameOn() && FaridaGames.own && !S.doubt) {   // build 97, hide and seek: her eyes are shut and she counts: «لسه!» = more, and what the children shout to each other isn't said to her
      const g = u.did || FaridaGames.own(nameRight(his || txt), !soon && done, callsHer(his || txt), !(loudAs(u) < 0 || farOff(u))); if (g && g !== "wait") u.did = g;
      if (g) { if (!soon && done && !u.pass) { u.pass = true; S.waitAt = 0; tl(g); goOn(live); const left = Math.max(0, (S.keptTill || 0) - Date.now()); if (S.aiTurn && (S.hearTill || 0) > Date.now()) hearOn(S.aiTurn, left, S.hearTill - Date.now() - left); } return; }
    }
    if (!u.asked && gameOn() && FaridaGames.echo(txt)) { if (!soon && done && !u.pass) { u.pass = true; S.waitAt = 0; tl("echo"); goOn(live); } return; }   // «أسد»، and «أسد» again from her sister: her «برافو» goes on
    if (!u.asked && !u.own && !S.doubt && his && !gameOn() && window.FaridaReport && !callsHer(his) && FaridaReport.butt(his)) { if (soon || !done) return; gripeSent("butt", his); S.talkAt = S.talkAt.concat(Date.now()).slice(-4); return close("not for her"); }   // build 149: «محدش كلمك»: not a word
    if (!u.asked && !forHer(u, txt)) { if (!soon && done && !u.pass) { u.pass = true; if (gameOn()) { S.waitAt = 0; tl("room"); goOn(live); } else quiet("room"); } return; }   // (a game ends by its own clock, not by the grown-ups' talk)
    if (u.first && !u.asked && bareName(txt)) { if (u.here) { if (!soon) goOn(live); return; } if (!soon && !u.noHere && hereOk(u) && S.openWhy === "her name") return hereNow(u); }   // build 91: she has answered it, or does now
    if (meetSaid(his)) { if (soon || !done) return; if (!S.doubt) return meetNow(); }   // build 85: only his final words count («… بكرة» may still come)
    if (hushSaid(his)) { if (soon || !done) return; if (!S.doubt) return hushNow(); }   // build 86
    const sg = songSaid(his); u.songs = !!(sg && sg.list); if (sg && !sg.list && !u.noSong) { if (soon || !done) return; if (!S.doubt) { if (singNow(sg, his)) return; u.noSong = true; } }   // build 91
    const rg = u.asked || u.own || S.doubt || plainAsk(u, his) ? "" : lettersSaid(his); if (rg) { if (soon || !done) return; if (lettersNow(u, rg, live)) return; }   // build 106: the letters' game begins with nobody's help
    if (his && !u.asked && VX() && !u.own && voiceNeeds(his, u)) { if (soon || !done) return; }   // build 98: only his final words count, and his voice
    if (done && !soon && his && voiceAsk(u, his)) return;
    if (u.asked && (u.at1 ? true : sameAsk(u, txt) || (!soon && done && tooLate(u, txt)))) {   // she is answering it
      if (soon) return;
      if (u.mute && u.mute === u.askN) { u.mute = 0; return blank(live, u) || quiet("nowords"); }   // … with nothing, while he was still in his turn
      if (done) { u.toHouseOk = true; goOn(live); newsTold(u); voxTold(u); houseSoon(u); hisSoon(); } return;
    }
    if (S.toSing && his) { S.toSing = null; tl("no-sing"); }   // (she was about to sing, and he said something else or more: his words come first)
    if (u.here && !u.asked) { u.at1 = 0; u.spoke = false; }   // (she had said «أيوه؟», and there was more in it)
    if (u.asked) { S.fixes = (S.fixes || 0) + 1; tl("fix"); } u.asked = txt; u.tailN = 0; if (his) S.asks = (S.asks || []).concat(his).slice(-6); u.askN = (u.askN || 0) + 1; u.askAt = Date.now();
    if (his && !u.voice && !u.own && VX()) try { const x = FaridaVoices.note(u); if (x) know(x, "ear"); } catch (e) { log("voices: " + e.message); }
    if (VX() && !u.own) try { const y = FaridaVoices.owed(() => !!(u.voice || u.voxNote || gameOn() || afterOrder() || (his && ordered(his)))); if (y) know(y, "vox"); } catch (e) { log("voices: " + e.message); }   // (a lesson she asked for ended without his voice: her voice must know it)   // build 98: somebody she doesn't see, by his voice
    if (WHO_HERE.test(plain(txt)) && !u.voice) know(eyesNote(window.Faces ? Faces.context() : ""), "here");
    if (/ (?:ال)?صوت /.test(" " + plain(txt) + " ") && window.FaridaSfx && FaridaSfx.mine) try { const m = FaridaSfx.mine(); if (m) know(m, "snd"); } catch (e) { log("sfx: " + e.message); }   // (Dec 30, 21:34: her own sound, «موتوسيكل في الشارع»)
    if (window.FaridaTaste && !u.own && !gameOn()) try { const m = FaridaTaste.ask(txt); if (m) know(m, "taste"); } catch (e) { log("taste: " + e.message); }   // (idea 10, Dec 31: her taste is one taste)
    const nt = takeNotes(), over = !!(live.asked || live.busy || live.old); S.held = []; live.doneSoon = false; goOn(live, true);
    live.asked = true; S.msgs0 = live.msgs || 0; if (!soon) { S.waitAt = Date.now(); if (!S.waitReal) S.waitReal = S.waitAt; } tl(soon ? "soon" : "ask");
    // the very same words broke Google's line 6 times of 6 (Dec 23, «أنا زعلانة»: 1011), anything else around them never did
    const cut = S.brokeOn && sameWords(S.brokeOn, txt), hers = u.own && u.own !== "tap" ? (cut && u.again && !his ? u.again[0] : u.parts[0].text) + (his ? "\n\n" : "") : "";
    const r0 = Date.now(), by = hers && !his ? "" : beside(u, hers ? his : txt); if (Date.now() - r0 > 120) tl("rules-" + (Date.now() - r0));   // build 91: his words' rules held her page (ready.js says why): it is seen from the house
    const back = cut ? "(الخط قطع لحظة ورجع. ردّي على آخر حاجة اتقالتلك عادي:)\n\n" : "";
    if (nt && u.exact && by) know(nt, "kept");   // (a game's line goes alone: what she only has to know waits for the next one)
    put(live, (nt && !(u.exact && by) ? nt + "\n\n" : "") + (hers && !his ? hers : u.exact && by ? back + exactly(u.exact, u.tone) : !hers && u.sayIt && by ? back + FaridaMovesSay.sayIt(u.sayIt) : hers + by + back + (hers ? his : u.first && S.openWhy === "her name" ? nameRight(txt) : txt)), over, hers && !his ? u.img : null);
    u.toHouseOk = done && !soon; if (done && !soon) { newsTold(u); voxTold(u); houseSoon(u); hisSoon(); }
  }
  /** build 85 (Dec 23, he said «تعرف اني فاجتماع»): «أنا في اجتماع» in his words → not a word of hers: the talk closes and she writes the meeting down (meet.js) */
  const meetSaid = (t) => !S.test && !!window.FaridaMeet && FaridaMeet.asked(t) === "on";
  function meetNow() { tl("meet"); FaridaMeet.start("voice"); }
  /** build 86 (Dec 23, 22:24: «لو سمحتي ما تعمليش صوت عشان بسجل», and she said aloud, five times, that she won't make a sound): told to be quiet she is quiet, at once, without a word:
   *  the talk is over, a line under her eyes says so, and for ten minutes she starts none by herself. «فريدة» and she is back (her silence, orange, stays the double tap's) */
  const HUSH_MS = 10 * 60000, hushSaid = (t) => !S.test && !!t && ((S.hushMute = voiceSwitch(t) === "on") || (!!window.FaridaSure && !!FaridaSure.quiet && FaridaSure.quiet(nameRight(t), playing())));
  function hushNow() { S.hushN = (S.hushN || 0) + 1; tl("hush"); log("told to be quiet: she is"); close("told to be quiet"); S.last = null; hushFor(); }
  // ---- build 146 (Dec 28, he said «عايز التابلت يستجيب لأوامر الصوت بالميوت والانميوت … تقول له اتكلم او انميوت يعمل انميوت لنفسه، مش لازم ان انا اقوم بنفسي ادوس»): her silence (the orange eyes) goes on and
  //      off by voice too, as by his two taps. The whole sentence must be that («اعملي ميوت للتلفزيون» isn't). «انميوت» needs no name; «اتكلمي» does (people say it to each other in a meeting)
  const SWORD = "(?:يا|فريد[هة]|فريد|طب|طيب|يلا|خلاص|بقي|بقى|دلوقتي|لو|سمحتي|سمحت|ممكن|من|فضلك|تاني|معانا|معايا|انتي|انت|حبيبتي|عادي|please|now|كده|بس)", UNMUTE = "(?:(?:اعملي |اعمل )?(?:ان|انا|ال|un)[ -]?(?:ميوت|ميوتي|مويت|mute)|(?:شيلي|شيل|فكي|فك|الغي|اقفلي|اقفل|بطلي) (?:ال)?(?:ميوت|mute|صامت|سايلنت)|(?:رجعي|رجع|افتحي|افتح|شغلي|شغل) (?:صوتك|الصوت))";
  const RE_UN = new RegExp("^(?:" + SWORD + " )*" + UNMUTE + "(?: " + SWORD + ")*$"), RE_TALK = new RegExp("^(?:" + SWORD + " )*(?:اتكلمي|اتكلم|تكلمي|تكلم)(?: " + SWORD + ")*$");
  const RE_MUTE = new RegExp("^(?:" + SWORD + " )*(?:(?:اعملي |اعمل |خليكي |خليك |ادخلي |حطي نفسك )?(?:نفسك )?(?:علي )?(?:ال)?(?:ميوت|ميوتي|ميوط|مويت|ميووت|mute|سايلنت|صامت|silent)(?: (?:لنفسك|نفسك|خالص))?|(?:اقفلي|اقفل|اكتمي|اكتم) (?:صوتك|الصوت))(?: (?:" + SWORD + "|ميوت|ميوتي|ميوط|mute))*$");   // (Dec 30 night, his ticket #11: «ميوت يا فريدة ميوت»: the word said twice)
  /** "on" (be silent) | "off" (her voice back) | "" */
  function voiceSwitch(t) {
    const p = plain(t); if (!p || !window.Shush || p.split(" ").length > 8) return "";
    if (Shush.silent) return RE_UN.test(p) || (RE_TALK.test(p) && nameIn(nameRight(t))) ? "off" : ""; return RE_MUTE.test(p) && !RE_UN.test(p) ? "on" : "";
  }
  function voiceBack() { dropHunch("her voice is back"); WR.at = 0; WR.turns = []; Shush.off("voice"); flashNote("صوتي رجع، أنا معاكم", 4000); }
  function hushFor() { if (S.hushMute) { S.hushMute = false; Shush.on("voice"); flashNote("صوتي مقفول. قولوا «فريدة انميوت» ويرجع.", 6000); return; } S.hushTill = Date.now() + HUSH_MS; try { Face.set("pleased", 1500); } catch (e) {} flashNote("حاضر، ساكتة. ناديني لما تعوزني.", 5000); }
  // ---- build 91 (Dec 23, he said «عايز فريده تابلت … تتعلم تغني مقاطع من اغاني زي if you haby and you know it و حجات كده للاطفال»): a wish for a song is answered with
  //      the song itself (songs.js: her own voice with a small band, made at home). Nobody is asked at Google: it begins as soon as his words are known. Sung to its end she
  //      asks for one more, and listens; her name, a finger, her silence end it at once
  const OFFER_MS = 25000, SONGYES = /^ (?:(?:يا|فريده|طب|طيب|هييه|ياي) )*(?:ا?يوه|ايوا|اه+|ماشي|اوكي?|يلا|طبعا|اكيد|حاضر|موافق\S*|عايز\S*|عاوز\S*|نغني|غني|غنيها|yes|yeah|ok|okay)(?: (?:يلا|نغني|غني|بينا|يا|فريده|ماشي|معاكي|سوا|بقي|اه|ايوه|اوي|حبيبتي|تاني|كمان|واحده|please))* $/;
  const newsOn = () => !!(window.FaridaNews && FaridaNews.on), singing = () => !!(window.FaridaSongs && FaridaSongs.on) || newsOn();
  /** who calls her is heard: her song ends, her bulletin (build 146) waits */
  const singOff = () => { if (window.FaridaSongs && FaridaSongs.on) FaridaSongs.stop("talk"); if (newsOn()) FaridaNews.wait("talk"); };
  /** build 146: his words for the bulletin («قوليلي الأخبار»، «كفاية» while it waits …): {news} | null */
  function newsSaid(t) { const N = window.FaridaNews; if (!t || S.test || !N || DRIVER) return null; const q = N.asked(nameRight(t)); return q && (q.stop || q.next || q.tv || q.back || N.open || N.ready()) ? { news: q } : null; }
  function newsNow(q, said) {
    const N = window.FaridaNews, h = q.stop || q.tv ? "" : N.held(); if (h) { S.toSing = null; log("no news now: " + h); return false; }
    const open1 = S.state !== "idle"; S.toSing = null; log("the news: " + Object.keys(q)[0]); if (open1) { tl("news"); if (S.cur && words(S.cur.words).length) S.real = true; close("the news"); }
    if (q.tv) { N.toTv().then((ok) => { if (!ok && said && S.state === "idle" && !silentNow()) open(null, { text: "(النشرة ماطلعتش على التلفزيون: " + N.tvWhy + ". قوليله ده في جملة قصيرة وبس.)\n\n" + said }, "news"); }, () => {}); return true; }   // Dec 31: «شغّليها على التلفزيون»
    if (!q.play && !q.go) { N.act(q); return true; }
    setTimeout(() => { if (S.state === "idle") N.go("voice").then((ok) => { if (!ok) { log("no news: " + N.no); if (said && S.state === "idle" && !silentNow()) open(null, { text: said }, "news"); } }, () => {}); }, open1 ? 250 : 0); return true;
  }
  /** the song his words ask for: null | {id, more, same} | {list}. Every sentence goes through it (songs.js keeps in mind what else he asked for: «كمان واحدة» after a joke is a joke) */
  function songSaid(t) {
    const nq = newsSaid(t); if (nq) return nq; const F = window.FaridaSongs; if (!t || S.test || !F || !F.ready) return null; const w = nameRight(t), q = F.asked(w); if (q) return q.stop ? null : q;
    if ((S.toSing || Date.now() - (S.songOffer || 0) < OFFER_MS) && SONGYES.test(" " + plain(w) + " ")) return S.toSing && S.toSing.news ? { news: S.toSing.news } : { id: S.toSing ? S.toSing.id : "", more: !S.toSing };   // «نغني واحدة تانية؟» … «أيوه»; «يلا» to her «يلا نغني سوا!»
    const P = window.FaridaPals; return P && P.agreed && P.agreed(w) === "song" ? { id: "" } : null;   // … or she had called a child to sing with her (pals.js)
  }
  /** she sings it now: the talk closes, the song begins. false = she can't just now (a prayer's calm minutes …, songs.js .no): then she answers him as she always did */
  function singNow(q, said) {
    if (q.news) return newsNow(q.news, said);
    const F = window.FaridaSongs, s = F.start(q.id || "", "voice"); if (!s) { S.toSing = null; log("no song now: " + F.no); return false; }
    const open1 = S.state !== "idle", done = "(غنّت أغنية «" + s.title + "»)"; S.songN = (S.songN || 0) + 1; S.songWhy = "voice"; S.songOffer = 0; S.toSing = null; if (!q.more) S.songRow = 0; log("she sings: " + s.id);
    if (open1) { tl("sing"); if (S.cur && words(S.cur.words).length) S.real = true; if (window.MindCore) MindCore.addLine(S.tr, "she", done, Date.now()); close("sings"); }
    setTimeout(() => {   // (her speaker goes back from a call's sound to music: a quarter of a second)
      if (S.state !== "idle") return; F.go().then((ok) => {
        if (ok) return; log("no song: " + F.no); if (S.last && S.last.lines) S.last.lines = S.last.lines.filter((x) => x.t !== done); if (!/^no sound/.test(F.no) || !said || S.state !== "idle" || silentNow()) return;
        S.songAsk = said; open(null, { text: (sureLine(said) || "(المزيكا ماشتغلتش المرة دي: غنّي إنتي سطرين صغيرين بصوتك.)\n\n") + said }, "song");
      }, () => {});
    }, open1 ? 250 : 0); return true;
  }
  // ---- build 106 (Dec 25, 23:13-23:46: «شغلي لعبة الحروف يا فريدة», «ماشي» to her own offer of it: Google's line broke on those words every time they were said, and the game began only
  //      once, in writing). His wish for it is heard here, and her hello is a kept sentence, as all the rest of that game: not one word goes to Google. While that line is well and a child
  //      whose name she says is in front of her, the hello stays Google's (the name is in it)
  const BROKE_MS = 10 * 60000, unwell = () => !!S.brokeOn || Date.now() - (S.brokeAt || 0) < BROKE_MS;
  function lettersSaid(t) {
    const F = window.FaridaGames, R = window.FaridaRead; if (!t || !F || !R || !R.hello || !F.GAMES.read.can() || S.gated || S.test || S.tune.games === false || (window.Kids && Kids.open && !F.busy)) return "";
    const w = nameRight(t); let x = ""; try { x = R.wish(w) ? w : F.busy ? "" : R.agreed(w, lastOfHers()); } catch (e) { log("letters: " + e.message); } return x && (unwell() || !R.nicked()) ? x : "";
  }
  /** what she said last, if nothing but his answer came after it, and not long ago */
  function lastOfHers() { const l = S.tr || []; for (let i = l.length - 1; i >= Math.max(0, l.length - 2); i--) if (l[i] && l[i].r === "she") return l[i].at && Date.now() - l[i].at > 90000 ? "" : String(l[i].t || ""); return ""; }
  function lettersNow(u, t, live) {
    const F = window.FaridaGames, R = window.FaridaRead, w = R.wish(t), q = F.on === "read" && F.state && F.state.q, same = q && (!w || w.k === q.kind), done = () => { u.pass = true; S.real = true; S.waitAt = 0; S.lookLast = null; S.tells = S.tells.filter((x) => x.key !== "game"); tl("letters"); return true; };
    if (same && q.st === "hello" && R.saying()) { done(); goOn(live); return true; }   // (asked again over her hello: it goes on)
    if (same && q.st === "ask") { done(); F.GAMES.read.repeat(); return true; }   // (… or over a question: she asks it again)
    if (!(same && q.st === "hello") && (!F.hear(t, u) || F.on !== "read")) return false;
    const g = !!(live.busy || live.asked); if (S.paused || g || live.speaking || live.remainingMs > 0) goOn(live, true); live.old = g; live.asked = false; S.held = [];   // (what she was telling stops for it, as for a star's sentence: readyOver)
    if (!R.hello()) return false; S.plays = (S.plays || 0) + 1; return done();
  }
  /** «بتعرفي أغاني إيه؟»: three of them, those sung longest ago; the name of one is then enough (songs.js) */
  function songsLine() {
    const l = FaridaSongs.list(), ar = l.filter((x) => x.lang === "ar").concat(l.filter((x) => x.lang !== "ar")).slice(0, 3).map((x) => x.title.replace(/[«»!؟?.،,]/g, "").trim()); return "بعرف أغاني كتير! " + ar.join("، و") + ". أغنيلكم أنهي واحدة؟";
  }
  /** a song was heard and is over. To its end, for somebody who asked for it: one more? And she listens: «أيوه», «غني التعلب», anything (three times in a row; then she only listens) */
  async function songOver(id, full, why0) {
    log("the song is over: " + id + (full ? "" : " (" + why0 + ")")); if (!full || S.songWhy !== "voice" || singing() || S.state !== "idle" || window.FaridaAsleep || S.asleep || micShut() || mustWrite() || (window.FaridaMeet && FaridaMeet.on)) return;
    const t = (FaridaSongs.list().find((x) => x.id === id) || {}).title || ""; S.songRow = (S.songRow || 0) + 1;
    try { if (!(await open(null, null, "song", { wait: 9000 }))) return; } catch (e) { return; }
    const note = "(لسه مغنية لهم بصوتك أغنية «" + t + "»"; if (S.openWhy !== "song") return; know(note + ".)", "song"); if (S.turn || S.songRow > 3) return;
    const x = await sayKept("more"); if (x && S.openWhy === "song") { S.songOffer = Date.now(); know(note + "، وسألتيهم: «" + x.t + "»)", "song"); }
  }
  /** a little sentence of hers kept as sound (kept.js), heard now like any answer of hers. Google knows nothing of it: a note goes with the next words */
  async function sayKept(kind, still) {
    const live = S.live, K = window.FaridaKept, x = K && live ? K.pick(kind) : null; if (!x) return null; let p = null; try { p = await K.pcm(x); } catch (e) { log("kept: " + e.message); }
    if (!p || S.live !== live || S.state !== "open" || !live.begun || S.gated || S.doubt || S.turn || (still ? !still() : S.waitAt) || live.busy || herVoice()) return null;
    if (still) heardHer(); K.said(x); tl("kept"); live.ans = Object.assign({}, NOTAIL); live.ansOver = false; live.recs = []; live.outMs = 0; S.aiTurn = x.t; ownName(live); if (window.MindCore) MindCore.addLine(S.tr, "she", x.t, Date.now());
    for (let i = 0; i < p.length; i += 4800) S.held.push(p.slice(i, i + 4800)); letOut(live); if (kind === "here") hearOn(x.t, live.remainingMs); live.ansOver = true; live.done = { at: Date.now(), tool: false, skip: false, spoke: true };
    setTimeout(() => { if (S.live === live && S.aiTurn === x.t) herTurnDone(live); }, live.remainingMs + 200); return x;
  }
  // ---- build 100 (Dec 24, he said «لما بنضغط عالنجوم او الاكس فالتابلت تبقي اسرع فشرح السبب»): a sentence of hers that is there as sound before anybody asks for it (board.js: the house
  //      made it when he gave the star, farida_say.py) is heard the moment it is touched. Till then a touch asked Google for it: 2-3 s, and the finger's own knock cut it in the middle. The
  //      newest touch counts: what she was saying stops for it; his words, and an answer somebody waits for, come first. With a ready line a talk opens with it, so what the child says back
  //      is heard; with none (no internet, a closed mic, the line isn't there yet) the tablet says it by itself, in her own voice all the same
  const READY = { n: 0, alone: null, talk: 0, solo: 0, ms: [] }, READY_OWED = 9000, READY_OPEN = 3500, READY_STEADY = 700;
  const readyNo = () => (silentNow() ? "silent" : window.FaridaAsleep ? "asleep" : window.FaridaMeet && FaridaMeet.on ? "meeting" : document.hidden ? "hidden" : window.FaridaApps && FaridaApps.away && FaridaApps.away() ? "app" : "");
  /** somebody is speaking to her, or waits for her answer */
  const hisWait = () => !!((S.turn && (!S.turn.job || heardOf(S.turn.job.u) || speaks(S.turn))) || S.toolBusy > 0 || S.toMeet || (S.waitAt && S.cur && (!S.cur.own || hisOf(S.cur))));
  /** x: {t: her words, pcm: their sound (24 kHz, 16 bits), kick: how Google is asked for it where its voice hears by itself, note: what Google has to know of it, at: when it was touched, solo: never a talk opened for it (her countdown: nobody answers it, and the numbers can't wait)}
   *  → "talk" | "alone" = heard · "newer" = another one was touched meanwhile · "no" = not a sound now · "" = it couldn't be said */
  async function sayReady(x) {
    const n = ++READY.n, mine = () => READY.n === n, wait = (ms) => new Promise((r) => setTimeout(r, ms)), t0 = Date.now(); if (!x || !x.pcm || !x.pcm.length) return "";
    if (readyNo()) return "no"; soloOff("another one"); x.mine = mine; x.at = x.at || t0;
    let owed = false; const later = () => { if (S.state === "opening") return Date.now() - t0 < READY_OPEN; if (S.state !== "open" || Date.now() - t0 > READY_OWED) return false; if (hisWait()) return (owed = true); return !S.live.begun || (owed && !!(S.live.busy || herVoice())); };   // (an answer that was owed when the star was touched is heard first)
    while (later()) { await wait(30); if (!mine()) return "newer"; if (readyNo()) return "no"; }
    if (S.state === "open") return S.live.words && !S.gated && !S.doubt && readyOver(S.live, x) ? "talk" : "";
    if (S.state === "idle" && !x.solo && S.warm && S.warm.ok && S.warm.live.words && !warmNo()) { try { if (await open(null, { text: x.kick || exactly(x.t), ready: x, exact: x.t }, "board")) return x.said ? "talk" : mine() ? "" : "newer"; } catch (e) { log("ready: " + e.message); } if (!mine()) return "newer"; if (S.state !== "idle") return ""; }
    return S.state === "idle" ? soloSay(x) : "";
  }
  /** it is her answer now: what is heard, held or on its way stops, a noise that nobody had said a word in (the finger's own knock) is put aside */
  function readyOver(live, x) {
    if (S.live !== live || S.state !== "open" || !live.begun || !live.outCtx) return false; if (S.turn) { if (!S.turn.job || heardOf(S.turn.job.u)) return false; S.waitAt = 0; setAside(); if (S.turn || hisWait()) return false; }
    if (hisWait()) return false;   // (the review of build 100: after the 9 s of sayReady an answer he still waits for was thrown away for the star's sentence; now Google says it after that answer)
    const going = !!(live.busy || live.asked); if (S.paused || going || live.speaking || live.remainingMs > 0) goOn(live, true); live.old = going; live.asked = false; live.skip = false; S.held = []; S.toHear = null; clearTimeout(live.settleT);
    S.cur = ownAsk("hers", { text: x.t }); S.cur.asked = ""; S.cur.kept = S.cur.here = true; S.waitAt = S.waitReal = Date.now(); heardHer(); tl("star"); live.doneSoon = false;
    live.ans = Object.assign({}, NOTAIL); live.ansOver = false; live.recs = []; live.outMs = 0; S.aiTurn = x.t; ownName(live); if (window.MindCore) MindCore.addLine(S.tr, "she", x.t, Date.now());
    for (let i = 0; i < x.pcm.length; i += 4800) S.held.push(x.pcm.slice(i, i + 4800)); letOut(live); live.ansOver = true; live.done = { at: Date.now(), tool: false, skip: false, spoke: true }; S.steady = Date.now() + READY_STEADY; S.lastAct = Date.now(); x.said = true; READY.talk++; readyMs(x);
    const cur = S.cur; if (x.note) know(x.note, "star"); setTimeout(() => { if (S.live === live && S.cur === cur && S.aiTurn === x.t) { live.done = { at: Date.now(), tool: false, skip: false, spoke: true }; herTurnDone(live); } }, live.remainingMs + 200); return true;
  }
  // ---- build 133 (Dec 26, he said «سجّلي رسالة ابعتيها لي اللي في البيت، تاخد صوتي وتسجّله وتبعته في رسالة تتذاع على التابلت»): his own voice from the car (car-tools.js), heard once here after she said
  //      whose it is. The house keeps it an hour, in memory only; while she is silent, asleep, in a meeting or in a talk it waits. Never kept on the tablet
  const HIS = { l: [], timer: 0, okAt: 0, busy: false, played: 0, lost: 0 }, HIS_KEEP = 55 * 60000, HIS_CALM = 900;
  function hisVoice(id) {
    if (DRIVER || !/^[0-9a-f]{12}$/.test(id) || HIS.l.some((x) => x.id === id)) return false;
    HIS.l.push({ id, at: Date.now(), n: 0 }); if (!HIS.timer) HIS.timer = setInterval(hisTick, 300); return true;
  }
  const hisCalm = () => !readyNo() && !singing() && !S.hunch && !HIS.busy && (S.state === "idle" || (S.state === "open" && S.live && S.live.begun && !S.live.busy && !S.live.asked && !S.waitAt && !herVoice() && !hisWait() && !Ears.speaking));
  async function hisTick() {
    HIS.l = HIS.l.filter((x) => { const keep = Date.now() - x.at < HIS_KEEP && x.n < 4; if (!keep) { HIS.lost++; log("a voice from the car wasn't heard (" + x.n + " tries)"); } return keep; });
    if (!HIS.l.length) { clearInterval(HIS.timer); HIS.timer = 0; return; }
    if (!hisCalm()) { if (!HIS.busy) HIS.okAt = 0; return; }
    if (!HIS.okAt) { HIS.okAt = Date.now(); return; } if (Date.now() - HIS.okAt < HIS_CALM) return;
    const x = HIS.l[0]; HIS.busy = true; HIS.okAt = 0; x.n++;
    try {
      if (!x.pcm) {
        const r = await fetch("nas/farida/carmsg/" + x.id, { cache: "no-store" }); if (r.status === 404) x.n = 9; if (!r.ok) throw new Error("the house: " + r.status);
        const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, f = (await new O(1, 1, 24000).decodeAudioData(await r.arrayBuffer())).getChannelData(0), o = new Int16Array(f.length);
        let top = 0; for (let i = 0; i < f.length; i++) top = Math.max(top, Math.abs(f[i])); const g = top > 0 ? Math.min(6, .9 / top) : 1;   // (a car's far microphone: as loud as hers)
        for (let i = 0; i < f.length; i++) o[i] = Math.round(f[i] * g * 32767); x.pcm = o;
      }
      const how = await sayReady({ t: "(رسالة صوتية من طارق وهو في العربية، اتسمعت بصوته هو)", pcm: x.pcm, note: "(اتذاعت دلوقتي رسالة طارق الصوتية من العربية بصوته هو. إنتي ماسمعتيش كلامها، فماتقوليش قال إيه.)" });
      if (how === "talk" || how === "alone") { HIS.l.shift(); HIS.played++; log("his voice from the car: heard (" + how + ")"); }
    } catch (e) { log("his voice from the car: " + String((e && e.message) || e).slice(0, 60)); await new Promise((r) => setTimeout(r, 3000)); }
    HIS.busy = false;
  }
  const readyMs = (x) => { READY.ms.push(Math.max(0, Math.round(Date.now() - x.at))); if (READY.ms.length > 12) READY.ms.shift(); };   // (from the touch to her voice on its way to the speaker)
  /** … with no talk */
  const solo = () => !!READY.alone;
  function soloOff(why) {
    const a = READY.alone; if (!a) return false; READY.alone = null; clearInterval(a.timer); a.src.onended = null;
    try { const g = a.g.gain, t = a.c.currentTime; g.setValueAtTime(1, t); g.linearRampToValueAtTime(0, t + .03); } catch (e) { /* it is closed below */ }
    setTimeout(() => { try { a.c.close().catch(() => {}); } catch (e) { /* fine */ } }, why === "end" ? 200 : 60); if (why !== "end") log("her sentence stopped: " + why); return true;
  }
  async function soloSay(x) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return ""; let c = null; const drop = (how) => { try { c && c.close().catch(() => {}); } catch (e) { /* fine */ } return how; };
    try {
      c = new C({ latencyHint: "interactive" }); if (c.state !== "running") await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 1500))]);
      if (!x.mine()) return drop("newer"); if (readyNo() || singing() || S.hunch) return drop("no"); if (c.state !== "running" || S.state !== "idle") return drop("");   // (the review: not over her song, nor over him saying her name)
      const b = c.createBuffer(1, x.pcm.length, 24000), d = new Float32Array(x.pcm.length), src = c.createBufferSource(), g = c.createGain(); for (let i = 0; i < d.length; i++) d[i] = x.pcm[i] / 32768; b.copyToChannel(d, 0);
      let out = c.destination; try { const k = speakerChain(c); k.output.connect(out); out = k.input; } catch (e) { log("speaker: " + e.message); } src.buffer = b; src.connect(g); g.connect(out);
      const a = READY.alone = { c, g, src, timer: setInterval(() => { const no = readyNo() || (S.state !== "idle" ? "a talk" : singing() ? "a song" : S.hunch ? "her name" : ""); if (no && READY.alone === a) soloOff(no); }, 100) }; src.onended = () => { if (READY.alone === a) soloOff("end"); }; src.start(); READY.solo++; readyMs(x); return "alone";
    } catch (e) { log("solo: " + e.message); return drop(""); }
  }
  // ---- build 97, hide and seek (Dec 24, he said «فريده تغمض عنيها عالتابلت … لكن فالحقيقه الكاميرا شغاله و بترصد الاطفال فين استخبوا و تقولهم»): her count, «خلاويص؟» and what she saw are
  //      kept sentences too: on an even beat, and said the moment her eyes open, however slow the line is
  const keptOn = (live) => S.live === live && (S.keptTill || 0) > Date.now() && live.remainingMs > 0;
  /** kept sentences in a row. l = [[kind (or the id of one), how long after the one before BEGAN (s; null = after it ENDED), gap after its end (s)], …]
   *    o.steady  nothing that is said stops her voice (a count)      o.hear  for so long (ms) after it, too, every word said counts, however softly it is said
   *    o.behind  it may follow a kept sentence that is still heard   o.line  what her talk's lines keep of it
   *  → {ms, end (when it is over), at(): which one is heard now (-1 = none yet, how many = all were), on()} or null: not now */
  async function sayRow(l, o) {
    o = o || {}; const live = S.live, K = window.FaridaKept, row = []; if (!live || !K || !live.outCtx || !live.words) return null;
    for (const [kind, step, gap] of l) { const x = K.pick(kind) || K.one(kind); let p = null; if (x) try { p = await K.pcm(x); } catch (e) { log("kept: " + e.message); } if (!p) return null; row.push({ x, p, step, gap }); }
    const behind = !!o.behind && keptOn(live); if (S.live !== live || S.state !== "open" || !live.begun || S.gated || S.doubt || S.turn || S.paused || S.waitAt || S.toolBusy || S.toMeet || (live.busy && !live.old) || (herVoice() && !behind)) return null;   // (live.old: an answer that was dropped is still being made: nobody hears it)
    let n = 0, a = 0; row.forEach((r, i) => { a = r.from = !i ? 0 : r.step != null ? a + Math.round(r.step * 24000) : n + Math.round((r.gap == null ? .1 : r.gap) * 24000); n = Math.max(n, a + r.p.length); });
    const all = new Int16Array(n); for (const r of row) for (let i = 0; i < r.p.length; i++) { const v = all[r.from + i] + r.p[i]; all[r.from + i] = v > 32767 ? 32767 : v < -32768 ? -32768 : v; }
    const t = row.map((r) => r.x.t).join(" "); row.forEach((r) => K.said(r.x)); tl(o.steady ? "count" : "kept"); live.ans = Object.assign({}, NOTAIL); live.ansOver = false; live.recs = []; live.outMs = 0; S.aiTurn = t; if (window.MindCore) MindCore.addLine(S.tr, "she", o.line || t, Date.now());
    for (let i = 0; i < n; i += 4800) S.held.push(all.subarray(i, i + 4800)); letOut(live); const left = live.remainingMs, end = live.nextTime; S.keptTill = Date.now() + left; S.steady = o.steady ? S.keptTill : 0; S.lastAct = Date.now(); S.hearTill = o.hear ? S.keptTill + o.hear : 0;
    hearOn(t, left, o.hear); live.ansOver = true; live.done = { at: Date.now(), tool: false, skip: false, spoke: true };
    setTimeout(() => { if (S.live === live && S.aiTurn === t) herTurnDone(live); }, left + 200);
    const late = () => { try { return window.FaridaSfx && FaridaSfx.lag ? FaridaSfx.lag() : .05; } catch (e) { return .05; } };
    return { ms: left, end: Date.now() + left, on: () => S.live === live && S.aiTurn === t,
      at() { if (S.live !== live || !live.outCtx || S.aiTurn !== t) return row.length; const s = live.outCtx.currentTime - late() - (end - n / 24000); if (s >= n / 24000) return row.length; let i = -1; row.forEach((r, k) => { if (s >= r.from / 24000) i = k; }); return i; } };
  }
  /** what is heard of a kept row stops now («استني، لسه!» in the middle of her count) */
  function rowOff() {
    const live = S.live; S.steady = S.hearTill = 0; if (!live || !keptOn(live)) return false; for (const s of live.sources) { s.onended = null; try { s.stop(); } catch (e) {} } live.sources = []; live.nextTime = 0; S.held = []; S.keptTill = 0; tl("off"); if (!S.turn) herTurnDone(live); else S.aiTurn = ""; return true;
  }
  /** her «أيوه؟» comes a second after her name, so what he wants often begins right under it, and only a voice clearly louder than hers is heard over her own: said softly, or in a room that
   *  isn't quiet, that sentence was lost whole (measured with a made-up room: 1.1-1.7 s after her name, at -38 dB). So her pen hears on through it, and it is his words that count, however
   *  loud they are (S.hum: a word in it is his turn); her own sentence coming back through the room is taken out of what it writes (scribe.js, j.echo). ms = how long she is heard yet */
  const ECHO_MS = 2600;   // (the last word of it can still be written so long after it)
  function hearOn(t, ms, after) {   // (after: ms more, build 97)
    const live = S.live, n = Ears.n; if (!live || !live.words || !pen) return;
    if (!S.hum) { const u = newAsk(n, S.cur), k = pen.begin(n); k.live = live; k.u = u; k.fin = true; u.parts.push(k); S.hum = { from: n, next: n, kind: Ears.levelKind ? Ears.levelKind() : "post", hot: -1, his: null, lv: S.hisLv, job: k }; }
    S.hum.here = n + Math.round((ms + (after || 0)) / 20); S.hum.hers = t; S.hum.job.echo = plain(t).split(" ").filter(Boolean); S.hum.job.echoTill = Date.now() + ms + ECHO_MS;
  }
  setTimeout(() => { if (window.FaridaKept) FaridaKept.warm(["here"]); }, 6000);   // (decoded before anybody calls her)
  if (window.FaridaSongs) { FaridaSongs.talk.over = songOver; FaridaSongs.hello = () => { const K = window.FaridaKept, x = K && K.pick("sing"); return x ? K.buf(x).then((b) => { K.said(x); return b; }) : null; }; }   // («يلا نغني سوا!» over its first notes)
  // ---- build 91 (Dec 23, «لما نناديها متردش او تتاخر فالرد»: from her name to her first sound, half of his calls took more than 5.2 s; 2 s and more of it only for Google to say
  //      «أيوه؟»): only her name was said and he waits, or he touched her: «أيوه؟ أنا هنا.» at once, a kept sentence of hers. Nobody is asked for it; what he says then is asked
  //      with a word that she has answered him already
  const HERE_LOUD = 1100;   // a name takes 0.5-0.9 s: what was loud for longer has more in it, its words are waited for
  const hereOk = (u) => !!(u && !u.here && !u.at1 && !u.tools && !u.noHere && u.nameOnly && S.cur === u && S.live && S.state === "open" && S.live.begun && !S.live.busy && !S.doubt && !S.gated && !S.test && S.tune.here !== false && window.FaridaKept && FaridaKept.has("here") && !herVoice());
  /** he only called her: is it so for sure, and has he stopped? (q = quiet frames). A room that never gets quiet (Dec 24, 07:03, a television: her name, and «أيوه، أنا هنا» came 10.6 s after it):
   *  her ears at home wrote her name and no more, and what goes on after it is clearly softer than he was; or it is as the room was before he called (each half second's loudest, the middle one),
   *  and nobody has written a word of it in 1.6 s (from afar 2.4). As loud as he was in a room that was softer: he is still speaking, and his words come */
  function onlyCalled(t, u, q) {
    if (!u.first || S.openWhy !== "her name" || !u.nameBare || !hereOk(u)) return false; const w = soFarOf(u); if (w && !bareName(w)) return false;
    if (q >= EARLY_NAME) return w && allIn(u) ? true : t.his != null && loudOf(t, Ears.n) <= HERE_LOUD;
    const top = (l) => l.filter((x) => x != null && isFinite(x)).sort((x, y) => y - x)[7];   // the loudest 0.16 s
    const n = Ears.n, end = Math.max(S.nameTo || 0, t.from + 30), l = Ears.levels(t.from, Math.min(n, end + 25), t.kind), k = end - t.from, a = top(l.slice(0, k)); if (a == null) return false;
    let e = l.length - 1; while (e > 0 && !(l[e] >= a - 5)) e--; e += t.from;   // (the last moment as loud as he was: her name is over. What was heard at home may end in the middle of it: 0.4 s more is still her name)
    const b = top(Ears.levels(e + 8, n, t.kind));
    if (!(n - e >= 45 && (b == null || b < a - 5) && l.slice(k).filter((x) => x >= a - 5).length <= 20)) {
      if (n - end < (isFar(a) ? 120 : 80)) return false;
      const room = (from, to) => { const r = []; for (let i = from; i + 25 <= to; i += 25) { const x = Ears.levels(i, i + 25, t.kind).filter((y) => y != null && isFinite(y)).sort((x, y) => y - x)[4]; if (x != null) r.push(x); } return r.length > 1 ? r.sort((x, y) => x - y)[r.length >> 1] : null; };
      const was = room(Math.max(Ears.oldest(), end - 325), end - 75), is = room(end + 25, n); if (was == null || is == null || is > was + 3) return false;
    }
    t.over = true; t.after = b; return true;
  }
  function hereNow(u) {
    u.here = true; S.waitAt = S.waitAt || Date.now(); S.waitReal = S.waitReal || S.waitAt; const n = S.turns;
    sayKept("here", () => S.cur === u && !u.at1 && S.turns === n).then((x) => {
      if (x) { S.hereN = (S.hereN || 0) + 1; know("(" + (u.own ? "لمسك" : "ناداكي باسمك") + " ورديتي عليه خلاص: «" + x.t + "». ردّي على اللي هيقوله على طول.)", "here-said"); return; }
      if (S.cur === u && !u.at1 && !S.turn && S.live && S.state === "open") { u.here = false; u.noHere = true; if (u.own) { u.asked = u.parts[0].text; u.askAt = S.waitAt = Date.now(); const nt = takeNotes(), over = !!S.live.asked; S.live.asked = true; S.msgs0 = S.live.msgs || 0; put(S.live, (nt ? nt + "\n\n" : "") + u.asked, over); } else { if (!u.parts.some((j) => j.text || j.hint)) u.parts.push({ fin: true, text: "يا فريدة" }); ask(u); } }   // (no sound of it after all: her voice at Google, as before)
    });
  }
  /** … to a voice that hears by itself: his words come written in pieces («… بكرة» may still come): 0.7 s, and what she says meanwhile waits unheard */
  const songIn = (t) => { const q = songSaid(t); return q && !q.list ? q : null; };
  function meetSoon(u) {
    clearTimeout(S.meetT); const was = S.toMeet; S.toMeet = meetSaid(u.words) || hushSaid(u.words) || songIn(u.words) ? u : null; if (!S.toMeet) { if (was) letOut(S.live); return; }
    S.meetT = setTimeout(() => { if (S.turn && S.cur === u && (u.meetN = (u.meetN || 0) + 1) < 12) return meetSoon(u);   // (he is still speaking: «اسكتي… لأ استني، قوليلي»)
      S.toMeet = null; const on = S.live && S.cur === u && forHer(u, u.words); if (on && meetSaid(u.words)) meetNow(); else if (on && hushSaid(u.words)) hushNow(); else { const q = on ? songIn(u.words) : null; if (!q || !singNow(q, u.words)) letOut(S.live); } }, 700);
  }
  // ---- whose words are they? (Dec 23, made-up rooms: a TV as loud as he is was answered eleven times in a row in a talk he had opened: «بتتكلم
  //      من غير ماحد ينادي اسمها».) Hers for sure: the call itself, her name, a face in front, an answer to what she asked, a game, an order or
  //      two words («كمان واحدة»), and whoever is as loud as who called her while the TV is softer. Any others, in a row: three are answered (he may
  //      be on the sofa), one where a loud room or other people's talk is known, four with a face in front there; then she lets them pass, and the
  //      second time the talk closes. Her name and she answers again
  const TO_HER = /(?:^| )(?:و|ف|طب |طيب |ممكن |لو سمحتي )?(?:قولي|قوليلي|احكي|احكيلي|كملي|غني|غنيلي|اعملي|اعمليلي|شوفي|شوفيلي|هاتي|هاتيلي|وريني|ارسمي|ارسميلي|شغلي|شغليلي|اقفلي|افتحي|وطي|علي (?:الصوت|صوتك|شويه)|اسمعي|بصي|استني|اسكتي|العبي|كرري|عيدي|فكريني|افتكري|ابعتي|دوري|ترجمي|احسبي|اكتبي|امسحي|صوري|صوريني|وقفي|انتي|عندك|تقدري|تعرفي|بتعرفي|فاكره|سامعاني|رايك|اسمك|معاكي|ليكي|بحبك)(?: |$)/;
  const gameOn = () => !!(window.FaridaGames && FaridaGames.busy);
  /** Dec 25, «كل سؤال يبقي ليه وقت اقصي ٦٠ ث»: a question of the reading game waits a minute for its answer: the talk's own clock (45 s in a game) doesn't close it first */
  const gameWaits = () => { try { return (window.FaridaGames && FaridaGames.waits && FaridaGames.waits()) || 0; } catch (e) { return 0; } };
  const playing = () => gameOn() || playing0(), playing0 = () => Date.now() - (S.playAt || 0) < 90000 || !!((window.Rps && (Rps.busy || Rps.hiding)) || (window.Draw && Draw.busy) || (window.FaridaSure && FaridaSure.asking && FaridaSure.asking()));   // (a riddle of hers is open: he is thinking)
  /** how loud this ask is against who called her and what else talks here (S.callLv, S.tvLv): 1 = as who called, -1 = as the TV, 0 = nobody can tell */
  const tvTalks = () => S.tvLv != null && S.tvLv > (S.roomLv == null ? -99 : S.roomLv) + 6;   // (something else talks here, and how loud it is is known)
  function loudAs(u) { const mid = tvTalks() ? FaridaTurn.between(S.callLv, S.tvLv) : null, lv = S.turn && S.turn.job && S.turn.job.u === u ? S.turn.his : u.lv; return mid == null || lv == null ? 0 : lv >= mid ? 1 : -1; }
  /** much softer than who called her: somebody at the other end of the room */
  const farOff = (u) => { const lv = S.turn && S.turn.job && S.turn.job.u === u ? S.turn.his : u.lv; return S.callLv != null && lv != null && lv < S.callLv - 10; };
  const sheAsked = () => /[؟?]/.test(S.herLast.slice(-60)) && Date.now() - (S.herDoneAt || 0) < 20000;
  /** others talk here: a TV as loud as who called her, a loud room, people's talk in the last minutes */
  const othersTalk = () => (S.callLv != null && tvTalks() && S.tvLv > S.callLv - 5) || S.noisy || S.talkAt.filter((t) => Date.now() - t < 10 * 60000).length >= 2;
  /** his words came while she was about to say something herself: do they go with it? (a TV's don't) */
  const hisToo = (u, his) => u.own === "tap" || clearly(u, his) || !othersTalk();
  /** a talk she opened by calling a child who isn't in front any more: what is said now is said to her only when it surely is (a TV can't be her friend) */
  const kidGone = () => !!(S.openO && S.openO.pal && window.FaridaPals && FaridaPals.near && !FaridaPals.near(20000) && !(window.FaridaVoices && FaridaVoices.near && FaridaVoices.near(S.openO.pal.ids, 60000)));   // (build 113, a real talk of Dec 24: she sat at the table, out of the camera, her voice surely known, and «البطاطس والبطاطا قرايب؟» was taken for the room's talk)
  /** build 149 («بتتدخل في الحديث وانا بكلم حد»): somebody else is called in it by name («يا ماما تعالي», «يا كريم هات المفتاح») and she isn't */
  function toElse(txt) {
    if (callsHer(txt) || sheAsked()) return false; const t = " " + plain(txt) + " "; if (/ (?:قولي|قوليل\S*|تقولي|نادي|اندهي|كلمي|سلمي|غني|غنيل\S*|ارسمي\S*) /.test(t)) return false;
    const m = / يا (\S+)/.exec(t); return !!m && (KIN.test(m[1]) || hisNames().some((n) => plain(n).split(" ")[0] === m[1]));
  }
  function forHer(u, txt) {
    if (u.mine) return true; if (gameOn() && !u.first && (loudAs(u) < 0 || farOff(u)) && !callsHer(txt) && !FaridaGames.fits(txt)) return false;   // (a television, the grown-ups at the table in the middle of a game: only what answers the question)
    if (!u.first && !u.own && !gameOn() && toElse(txt)) { if (!u.toElse) S.talkAt = S.talkAt.concat(Date.now()).slice(-4); u.toElse = true; return false; }
    if (kidGone() && !clearly(u, txt)) return false; const w = words(txt), as = loudAs(u), face = faceNow(), others = othersTalk();
    if (u.first || (face && as >= 0 && !others) || (w.length && w.length <= 2) || clearly(u, txt)) { S.loose = 0; return u.mine = true; }
    if (!u.loose) u.loose = ++S.loose;
    return u.loose <= (face ? 2 : others || as < 0 ? 1 : 3);
  }
  /** her name, an order or a question to her, what she asked for herself, or as loud as who called her: said to her, whoever else talks here */
  const clearly = (u, txt) => callsHer(txt) || loudAs(u) > 0 || (sheAsked() && !kidGone()) || playing0() || (gameOn() && loudAs(u) >= 0 && (faceNow() || Date.now() - (S.herDoneAt || 0) < 25000)) || TO_HER.test(" " + plain(txt) + " ") || WANTS.test(bare(txt));
  /** nobody spoke in it (a cough, a door, a laugh): she goes on as if nothing was */
  function nothingSaid(u, live) {
    tl("nil"); if (u.over) { if (!u.finger) S.falseCut = (S.falseCut || 0) + 1; S.falseN = (S.falseN || 0) + 1; falseStop(u.lv); }   // «he talks over her» and nobody did: maybe her own voice
    if (u.first && S.openWhy === "her name" && !u.asked) {   // her name was heard and Google wrote nothing down: she answers her name
      if (S.doubt) { S.hushed = true; S.waitAt = 0; return doubtNow(); }
      u.parts.push({ fin: true, text: "يا فريدة" }); return ask(u);
    }
    if (!u.asked) { S.waitAt = 0; if (u.before) stillOwed(S.cur = u.before, live); }   // the one before it goes on
    else stillOwed(u, live);
    goOn(live);
  }
  /** the noise is over, and what she was asked before it (or was to say herself) has no answer yet: it is waited for again. Till Dec 23 a noise over
   *  an ask on its way made her forget it: an answer that came back empty meanwhile was never asked for again */
  function stillOwed(u, live) {
    if (!u.asked || u.at1 || (u.tools && !u.owed)) return;
    if (u.mute && u.mute === u.askN) { u.mute = 0; if (!blank(live, u)) quiet("nowords"); return; }
    S.waitAt = Date.now(); if (!S.waitReal) S.waitReal = u.askAt || S.waitAt;
  }
  /** a text she answers. over = Google still makes (or was just asked for) another answer: then the text goes between our two
   *  marks, which stop that answer and make this the only thing asked. Measured Dec 22: a clientContent alone waits for the old
   *  answer's end (a story: 42 s); after two empty marks Google answered the OLD ask first and this one 6 s later */
  function put(live, text, over, img) {   // (img: the picture an ask of hers is about, build 94: it goes in the same turn, before the words)
    live.ansOver = true; live.whole = false; live.putAt = Date.now(); live.rx = 14;   // what comes next is another answer
    if (!over) return sendJs(live, { clientContent: { turns: [{ role: "user", parts: (img ? [{ inlineData: { mimeType: img.mime, data: img.data } }] : []).concat([{ text }]) }], turnComplete: true } });
    live.old = true; sendJs(live, { realtimeInput: { activityStart: {} } }); sendJs(live, { realtimeInput: { text } }); return sendJs(live, { realtimeInput: { activityEnd: {} } });
  }
  /** her voice waits (he talks) … and goes on, or what was left of it is dropped (he said something) */
  //  Her voice «cuts in the middle of a word and comes back» (open since Dec 23). His evening of Dec 31, read off her own marks: 12 of the 25 times her voice stopped, nobody had said a word;
  //  it stood still 1.5 s (2.3 at most) and went on from the same letter. So a sound in the room only makes her speak SOFTER (S.soft); she stops when a word of it is written, as before, and a
  //  cough, a door, a laugh across the room never stops her. Marks: «low» = softer, «still» = a word came and she stopped. S.tune.soften === false = she stops at any sound, as till page 52 (the car and the phones: that way for now, softens())
  const SOFT = .2, SOFT_ECHO = 2600;
  /** the tablet first (he said yes to it there, Jan 1): the car and the phones stay as they were till an evening of real talk on the tablet is compared; S.tune.soften = true / false says it for any */
  const STOPW = / (?:بس|استني|استنى|استنا|اسكتي|اسكت|اسكتوا|كفايه|خلاص|فريده|ششش|شش|هس|اقفي|بطلي) /;
  const softens = () => !S.test && (S.tune.soften != null ? S.tune.soften !== false : !((window.FaridaCar && FaridaCar.on) || (window.FaridaKid && FaridaKid.on)));
  const loudness = (live, v) => { const g = live.outGain && live.outGain.gain; if (!g) return false; try { const t = live.outCtx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, .03); } catch (e) { g.value = v; } return true; };
  function pauseHer(live, word) {
    if (S.soft && word) { S.soft = false; tl("still"); try { live.outCtx.suspend().catch(() => {}); } catch (e) {} return; }   // somebody does speak: now she waits, and goes on or not as ever
    if (S.paused || (S.steady || 0) > Date.now() || !live.outCtx || !(live.speaking || live.remainingMs > 0)) return; S.paused = true; S.stoodAt = Date.now();
    if (!word && softens() && loudness(live, SOFT)) { S.soft = true; tl("low"); return; }
    try { live.outCtx.suspend().catch(() => {}); } catch (e) {}
  }
  /** one or two words that she is saying herself just now: maybe her own voice in the room, maybe a child who says it after her. She isn't stopped for it; it is asked as his when his turn is over */
  function maybeHers(j, t) { const w = plain(t).split(" ").filter(Boolean), e = " " + (j.echo || []).join(" ") + " "; return w.length < 3 && e.includes(" " + w.join(" ") + " "); }
  /** she speaks on, softly, while what is heard goes to her pen: three and more of her own words in their order are hers, coming back through the room (scribe.js) */
  function softEcho() { const j = S.soft && S.turn && S.turn.job; if (!j) return; j.echo = plain(S.aiTurn).split(" ").filter(Boolean).slice(-400); j.echoMin = 3; j.echoTill = Date.now() + SOFT_ECHO; }
  function goOn(live, drop) {
    if (drop && live.sources && live.sources.length) { if (S.paused) S.bargeAt = Date.now(); live._flush(); }
    if (S.paused) {
      const low = S.soft; S.paused = S.soft = false; loudness(live, 1); if (!low) try { live.outCtx.resume().catch(() => {}); } catch (e) {} if (!drop) tl("on");
      if (low && !drop && live.doneSoon && !S.held.length) { live.doneSoon = false; setTimeout(() => { if (S.live === live) herTurnDone(live); }, live.remainingMs + 200); }   // (her answer ended while she spoke softly)
    }
    if (!drop && S.held.length && !hisNow(live)) { heardHer(); letOut(live); }   // what came of it meanwhile
  }
  /** a talk is open and he isn't in a turn: did he start one? His own level (from his turns before) keeps the TV out */
  function listen() {
    const live = S.live, n = Ears.n; if (!live || (S.doubt && (S.dbtEnd || (S.again === "no" && S.turnAt)))) return;   // what he says meanwhile waits in the ring
    if (S.hum && (S.hum.here || !herVoice())) return;   // a noise is on: his words decide, not how loud it is
    const u0 = S.cur; if (live.words && u0 && u0.asked && !u0.at1 && S.waitAt && (u0.tvCap || u0.goes >= 2 || u0.call)) return;   // a TV as loud as he is, or he went on twice already, or a child is running past: now she is heard first
    if (herVoice()) {   // her own voice in the room: only a clearly louder one, held, is him
      if (n - S.herN > 25 || n < S.herN) S.herFrom = n; S.herN = n;
      const h = S.hum && n - S.hum.from > 75 ? S.hum : null, tv = !S.barge && FaridaTurn.between(S.hisLv, S.tvLv) != null && rises(n, S.kind || "post"), b = h || tv ? { from: n - Math.round(BARGE_MS / 20) - 5 } : S.barge;   // (over a noise, or a TV, that goes on: its burst began long ago, so he is known by how much louder he is)
      const past = (x) => (x > 0 && x <= n ? x : 0), since = b ? Math.max(b.from, past(S.doneN), h || tv ? 0 : past(S.herFrom)) : n;   // (build 87: a noise that was on already when she began, or his own words of a moment ago in the same burst, didn't begin over her)
      const him = !!(b && Ears.speaking && loudAsHim(since, n, h) && voiced(since, n, overLine(), true));   // (build 100: and it isn't a finger on her glass)
      if (him && (h || (n - since) * 20 >= BARGE_MS)) { S.bargeAt = Date.now(); log("he talks over her"); const by = Date.now() - fingerAt < 700; if (beginTurn(Math.max(h || tv ? b.from - 15 : b.from, past(S.doneN))) && S.cur) { S.cur.over = true; S.cur.finger = by; if (S.turn) S.turn.her = true; } return; }
      if (!him) S.sendFrom = n;   // her echo never goes
      return;
    }
    if (n - S.lisN < 3 && n >= S.lisN) return;
    S.lisN = n;
    const lo = Math.max(S.sendFrom, n - 150, Ears.oldest()), kind = Ears.levelKind ? Ears.levelKind() : "post";
    if (kind !== S.kind) { S.kind = kind; S.hisLv = S.roomLv = S.tvLv = null; }
    if (n - S.tvN > 50 || n < S.tvN) {   // what talks in the room while nobody talks to her: it goes on for 4 s or more, or it is no TV
      S.tvN = n; if (n - S.herN > 160 && n - S.sendFrom > 160) { const l = Ears.levels(Math.max(n - 300, S.herN + 10, S.sendFrom + 10, Ears.oldest()), n, kind), x = FaridaTurn.level(l.slice(-150)); if (x != null && ((S.tvLv != null && x <= S.tvLv) || (l.length >= 200 && FaridaTurn.steady(l, x)))) S.tvLv = x; }
    }
    const b = FaridaTurn.onset(Ears.levels(lo, n, kind), { his: S.hisLv, room: S.roomLv, tv: S.tvLv, slack: S.waitAt ? 7 : faceNow() ? 16 : 10, over: window.FaridaSfx && FaridaSfx.over ? FaridaSfx.over(kind === "raw" ? 1 : 0, S.roomLv) : null });   // (build 93: a sound effect of hers in the room: just over it)
    if (b > 0) { beginTurn(Math.max(lo, n - b - 15)); return; }
    if (S.hisLv == null && S.roomLv == null && Ears.speaking && Ears.burstMs() >= 200) { beginTurn(Math.max(lo, n - Math.ceil(Ears.burstMs() / 20) - 15)); return; }
    if (!Ears.speaking && (n - S.roomN > 50 || n < S.roomN)) { S.roomN = n; const r = FaridaTurn.room(Ears.levels(Math.max(lo, n - 150), n, kind)); if (r != null) S.roomLv = r; }
  }
  /** what goes on in the room got clearly louder in the last half second (a TV that never pauses, and now him): a TV as loud as he is doesn't */
  function rises(n, kind) { const a = FaridaTurn.level(Ears.levels(n - 160, n - 28, kind)), b = FaridaTurn.level(Ears.levels(n - 28, n, kind)); return a != null && b != null && b >= a + 5; }
  function loudAsHim(from, to, hum) { const l = Ears.levels(from, to, S.kind || "post"), q = FaridaTurn.noKnock(l, from, FG.downs, CHAIN, overLine()), x = FaridaTurn.level(q); if (x == null && q !== l) return false; if (hum) return x != null && hum.lv != null && x >= hum.lv + Math.max(louder(), S.hisLv == null ? 6 : 4) && (S.hisLv == null || x >= S.hisLv - 8); return x == null || ((S.hisLv == null || x >= Math.max(S.hisLv - 8, FaridaTurn.between(S.hisLv, S.tvLv) || -99)) && !(S.humLv != null && Date.now() - S.humAt < 30000 && x < S.humLv + louder())); }

  // ---- a talk opens
  /** who and when: in the setup of a session made now, and again as a silent note when a ready one is taken */
  const nowOf = (plug) => here() + (plug ? plug.contextLine() : "");
  const sysOf = (t, c, voice, plug) => t.prompt(voice, c.lang, c.call) + nowOf(plug) + (window.Mind ? Mind.note() : "") + (t.LAST || "");
  /** the line broke in the middle: what was said so far goes with the new session, so the talk goes on as if nothing was */
  /** a talk that ended a few minutes ago, with the same people: he may go on with it («طب وإيه كمان؟»). A new session knows
   *  nothing of it, so its last lines go as a note with his first words (never at another place, never with somebody else in front) */
  const LAST_MS = 10 * 60000, lineOf = (x, n) => (x.r === "he" ? "هو: " : "إنتي: ") + String(x.t || "").replace(/\s+/g, " ").trim().slice(0, n);   // (mind.js addLine: r = who, t = the words)
  function justSaid() {
    const l = S.last, min = l ? Math.round((Date.now() - l.at) / 60000) : 0; if (!l || Date.now() - l.at > LAST_MS || l.place !== S.trPlace) return "";
    const who = S.trWho || []; if (!l.who.every((x) => who.includes(x)) || !who.every((x) => l.who.includes(x))) return "";
    { const H = His(); if (H && !H.alone() && (l.his || l.lines.some((x) => H.priv(x.t)))) return ""; }   // build 141: he asked of the network, and somebody else calls her now
    return "(" + (min < 1 ? "من شوية صغيرين" : min === 1 ? "من دقيقة" : min === 2 ? "من دقيقتين" : "من " + min + " دقايق") + " خلصتوا كلام، آخره:\n" + l.lines.map((x) => lineOf(x, 160)).join("\n")
      + "\nده فات. ردّي على اللي بيتقال دلوقتي، ولو بيكمّل على الكلام ده كمّلي معاه.)";
  }
  function soFar(redo) {
    const l = S.tr.slice(-14), z = l[l.length - 1];
    if (redo && z && z.r === "he") {   // the words he still waits an answer to are asked again: only what he said before them stays
      const t = String(z.t || "").trim(), w = String(redo.words || "").replace(/\s+/g, " ").trim(), k = w ? t.lastIndexOf(w) : -1; l.pop(); if (k > 0) l.push({ r: "he", t: t.slice(0, k) });
    }
    return l.length ? "\n\n(إنتوا في وسط كلام دلوقتي. آخر كلامكم، كمّلي عليه عادي ومن غير سلام من الأول:)\n" + l.map((x) => lineOf(x, 300)).join("\n") : "";
  }
  /** o.gated: the fallback (no name check possible): the session listens, her answers held until she hears her name
   *  o.doubt / o.hit: her name heard once so far (farida/again?id=hit says the second hearing) · o.nameOnly, o.nameTo */
  async function open(from, kick, why0, o) {
    o = o || {};
    if (S.state !== "idle") return false;
    if (window.Shush && Shush.silent) { log("no session: silent (shh)"); return false; }
    if (window.FaridaAsleep) { log("no session: the screen is off (asleep)"); return false; }   // 22.5
    const w = mood();
    if (w && !(o.pastBackoff && w === "backoff")) { log("no session: " + w); return false; }   // build 23: her name may try once a minute while backing off
    const b = budget(), re = why0 === "reconnect"; if (S.hunch) dropHunch("another talk opens");
    if (o.pastBackoff && (b.openMs >= BUDGET.audioMin * 60000 || b.sessions >= BUDGET.sessions)) { log("no session: today's minutes / talks are used"); return false; }
    if (o.gated && (b.gated >= BUDGET.gated || (b.gated >= BUDGET.gated - GATE_RESERVE && !(window.Faces && Faces.here)))) { log("no gated session: today's are used"); return false; }
    if (!re) {
      if (o.gated) b.gated++; else b.sessions++;
      const rk = o.gated ? "g" : why0 === "tap" ? "t" : why0 === "her name" ? "n" : why0 === "greet" ? "h" : "o";   // 22.3: why each talk opened (heartbeat `sw`)
      b.sw = b.sw || {}; b.sw[rk] = (b.sw[rk] || 0) + 1; saveBudget(b);
    }
    if (singing()) singOff();   // build 91: who calls her in the middle of a song is heard
    soloOff("a talk");
    const t = T(), c = S.conf, voice = c.voice || S.voice, plug = window.FaridaPlug;
    S.state = "opening"; S.openedAt = S.lastAct = Date.now(); S.heard = false; if (!re) S.real = false; S.openWhy = why0 || ""; S.openO = o;
    if (!re) { S.answers0 = S.answers; S.talkMoves = 0; }
    if (why0 === "tap" && (faceNow() || seenWithin(60000))) S.nrAt = [];   // his touch: someone is here, her name is trusted again (build 94: seen, or he answers: see close)
    // 24.6: each talk starts with no command sent yet (a request repeated in a later talk isn't «already sent»)
    S.steady = S.hearTill = S.keptTill = 0; if (!re) { S.hisTold = false; S.ownerSaid = ""; S.sentCmds = []; S.tells = []; S.asks = []; S.tapU = null; S.hisLv = S.callLv = null; S.tr = []; S.trWho = window.Mind ? Mind.whoIds() : []; S.trPlace = window.Mind ? Mind.place() : "home"; S.tl = []; S.tlAt = Date.now(); S.cur = null; S.heBye = 0; S.loose = 0; S.noisy = false; S.herLast = ""; }
    S.nameOnly = why0 === "her name" && (o.nameOnly != null ? !!o.nameOnly : !moreThanName(S.wakeText)); S.nameBare = S.nameOnly && (o.nameBare != null ? !!o.nameBare : bareName(S.wakeText)); S.nameTo = o.nameTo || from || 0; S.wakeText = "";
    S.readyAt = 0; S.herDoneAt = 0; S.turn = null; S.streaming = false; S.waitAt = S.waitReal = 0; S.quietN = 0; S.nudged = false; S.hushed = S.dbtEnd = S.paused = S.soft = false; S.toHear = null; S.notes = {}; S.roomLv = S.tvLv = null; S.tvN = S.herN = 0; S.img = null; S.nowAt = Date.now(); S.openKick = kick || null;
    S.sendFrom = from == null ? (window.Ears ? Ears.n : 0) : from;
    if (why0 === "her name" || why0 === "tap") S.hushTill = 0;
    if (!re && window.FaridaVoices) FaridaVoices.begin();   // build 98
    S.gated = !!o.gated; S.gateText = ""; S.held = []; S.aiTurn = ""; S.turnAt = 0; S.barge = null; S.doneN = S.herFrom = S.herN = 0; S.lastFrom = from;
    S.doubt = !!o.doubt && !S.gated; S.again = ""; S.sureBy = S.doubt ? "" : o.sure || "first"; { const j = o.job || (o.turn && o.turn.job); S.penJob = j && pen && pen.cur === j ? j : null; if (pen && pen.cur && !S.penJob) pen.drop(); } S.hum = null; S.humAt = 0;
    if (!S.gated) { S.awake = true; S.asleep = false; }
    eyes(); dot(S.gated ? "listen" : "cloud"); tl("open-" + (o.gated ? "gated" : String(why0 || "speech").replace(/[^a-z]+/g, "-"))); if (o.sure && !re) tl("sure-" + o.sure + "-" + Math.round(o.hunchMs || 0));
    let wm = S.warm; const take = !!(wm && wm.ok !== false && !S.gated && !re);
    if (wm && !take) dropWarm("not taken"); else if (take) S.warm = null;
    const later = S.gated || re || S.test || why0 === "greet" ? "" : laterText(plug);   // what waited for her name: said after his first ask is answered (never after a hello of her own that nobody answered: it waits for his next call)
    S.ready = take;
    try { NAT && NAT.audioMode && NAT.audioMode(true); } catch (e) {}
    const t0 = Date.now(), redo = re && o.redo || null, resume = re && S.handle && Date.now() - S.handleAt < HANDLE_MS && !inWords(voices()[0]) ? S.handle : "";
    let live = S.live = take ? wm.live : makeLive(t, c, voice, sysOf(t, c, voice, plug) + (S.gated ? gateNote(aiName(voice)) : "") + (re && !resume ? soFar(redo) : ""), resume, re && !resume && !!S.brokeOn); if (re && !resume && S.brokeOn) S.leans = (S.leans || 0) + 1;
    log("open (" + (why0 || "speech") + ")" + (S.gated ? " gated" : "") + (take ? " ready" : "") + (S.doubt ? " in doubt" : ""));
    if (S.doubt && o.hit) askAgain(o.hit, live);
    let ok = take ? (wm.ok != null ? wm.ok : await wm.p) : await connectLive(live);
    if (S.live !== live) return false;
    if (!ok && take) {   // the ready one wasn't: a new one at once
      const dead = live; live = S.live = makeLive(t, c, voice, sysOf(t, c, voice, plug), ""); try { dead.closed = true; dead.stop(); } catch (e) {}
      if (dead.quotaHit) aside(dead.trying, Date.now() + ASIDE_MS); live.old = false; if (S.doubt && o.hit) askAgain(o.hit, live);
      ok = await connectLive(live); if (S.live !== live) return false;
    } else if (take) { S.warmUsed++; tl("ready"); }
    if (!ok) { failed(0, live.lastError || "", live.quotaHit, false); return false; }
    S.toldWho = whoIn(window.Faces ? Faces.context() : "");
    S.state = "open"; S.fails = Math.min(S.fails, 1); S.netDown = false; S.countFrom = S.readyAt = Date.now(); S.lastModel = live.model;
    latAdd("c", Date.now() - t0); tl("up-" + modelCode(live.model));
    if (S.offWhy === "backoff") { S.offUntil = 0; S.offWhy = ""; }   // build 23: her name got through while backing off: Live works again
    if (!re && !S.gated) { const l = justSaid(); if (l) S.notes.last = l; try { const n = window.FaridaTaught ? FaridaTaught.note(S.trPlace) : ""; if (n) S.notes.taught = n; } catch (e) { log("taught: " + e.message); } }   // build 94: what she was asked to keep, whoever is in front
    if (take && ok) { S.notes.now = nowOf(plug).trim(); if (window.Mind) { const mn = Mind.note(); if (mn !== wm.mind) S.notes.mind = mn.trim(); } }
    if (kick) {   // his tap: the phone's voice answers her name, never an order about it (measured: 4 of 4 not a word)
      const K = typeof kick === "string" ? { text: kick } : kick, nw = K.exact ? "" : takeNotes(), k = kick === TAP && live.words ? "يا فريدة" : K.text; S.waitAt = S.waitReal = Date.now(); live.asked = true; S.msgs0 = live.msgs || 0;
      if (live.words) S.cur = ownAsk(kick === TAP ? "tap" : "hers", Object.assign({}, K, { text: k }));
      if (kick === TAP && live.words && !re && S.tune.here !== false && window.FaridaKept && FaridaKept.has("here")) { live.asked = false; S.cur.asked = ""; S.cur.kept = true; if (nw) know(nw, "tapped"); }   // build 91: her kept «أيوه؟», as soon as her speaker is there (below)
      else if (K.ready && live.words && !re) { live.asked = false; S.cur.asked = ""; S.cur.kept = S.cur.here = true; S.cur.ready = K.ready; { const nt = nw || takeNotes(); if (nt) know(nt, "tapped"); } }   // build 100: … and a sentence of hers that is ready
      else put(live, (nw ? nw + "\n\n" : "") + k, false, K.img);
    }
    if (redo && redo.goon) {
      const t = redo.goon; redo.goon = ""; S.cur = redo; if (live.words) { S.waitAt = S.waitReal = Date.now(); live.asked = true; S.msgs0 = live.msgs || 0; tl("goon"); put(live, goOnFrom(t)); }
    } else if (redo && live.words) {   // (what her pen still owes of it comes: nobody dropped it)
      S.cur = redo; redo.asked = ""; for (const j of redo.parts) { j.live = live; if (!j.fin && !pen.jobs.includes(j)) { j.text = j.text || j.hint || ""; j.fin = true; } }
      S.waitAt = Date.now(); if (!S.waitReal) S.waitReal = S.waitAt; ask(redo);
    }
    else if (o.turn && live.words && S.penJob === o.turn.job) { const t = S.turn = o.turn, u = S.cur = t.job.u; S.penJob = null; for (const j of u.parts) j.live = live; u.asked = ""; u.tools = 0; u.owed = ""; u.told = u.spoke = false; u.at1 = 0; t.asks = 0; t.askedAt = t.askedOf = null; S.streaming = true; tl("he"); pump(); }
    else if (from != null) beginTurn(from, why0 === "her name" || !!(redo && redo.first));
    await live.begin();
    if (S.live !== live) return false;
    if (S.test) { try { live.outGain.gain.value = 0; } catch (e) {} }   // selftest.js: not a sound
    live.begun = true; letOut(live);   // a sound that came before her speaker was ready
    if (S.cur && S.cur.kept && !S.cur.here && !S.turn) hereNow(S.cur);
    { const x = S.cur && S.cur.ready; if (x) { S.cur.ready = null; if (x.mine()) readyOver(live, x); else S.waitAt = 0; } }   // (another star was touched while the talk opened: that one is said, by its own touch)
    log("open: " + live.model + ", " + (Date.now() - S.openedAt) + " ms");
    poll();
    if (!S.gated && !re) { if (later) tell(later, "later", null, { later: true }); hisNews(); if (plug) plug.emit("open", { why: why0 || "speech" }); }
    return true;
  }
  const modelCode = (m) => (/gemini-4/.test(m || "") ? "v4" : /09-2025/.test(m || "") ? "v09" : /12-2025/.test(m || "") ? "v12" : "vx");
  /** what waited while she was asleep: the house's answers to his commands, faces.js's words, the parts' (plug.js). What a
   *  short talk had no time for goes back to wait (close), 10 min in all from the moment it came */
  const plainUnsaid = () => { const l = S.unsaid.filter((x) => !(x && x.his)); S.unsaid = S.unsaid.filter((x) => x && x.his); return l; };
  function laterText(plug) {
    const now = Date.now(), l = (houseOk() ? plainUnsaid() : []).map((t) => (t && t.kick ? t : { kick: t, at: now })).concat(S.onWake.filter((x) => now - x.at < 10 * 60000)); S.onWake = [];
    if (plug) { const H = window.FaridaHis, T = window.FaridaTickets, his = !!(H && H.asks && H.asks(S.cur)), had = his && plug.peekLater && plug.peekLater(true).some((x) => x.k === "ticket-over"), p = plug.laterHint(his ? ["whatsnew"] : ["whatsnew", "ticket-over"]); if (p && p.n) { l.push({ kick: p.text.trim(), at: now }); p.done(); if (had && T && T.taken) T.taken(); } }   // (build 150: «البلاغ خلص» is told to him, nobody else)
    S.waited = l;
    return l.length ? "(حاجات حصلت وإنتي ساكتة. لو لسه تنفع قوليها دلوقتي بخفة، في جملة أو اتنين بس:)\n" + l.map((x) => x.kick).join("\n") : "";
  }

  const aiName = (voice) => { const fv = FV(); return fv && fv.aiName ? fv.aiName(voice || (S.conf && S.conf.voice) || S.voice) : "فريدة"; };
  function gateNote(nm) {
    return `\n\n(مهم جدًا: إنتي في البيت والناس بتتكلم حواليكي، وممكن تلفزيون شغال. ماتردّيش ولا تقولي ولا كلمة ولا تنادي أي أداة غير لما حد يناديكي باسمك «${nm}». لو الكلام مش ليكي اسكتي خالص. بعد ما يناديكي كمّلي الكلام معاه عادي من غير ما يحتاج يقول اسمك تاني.)`;
  }
  /** faces.js: something to say about who's in front. Said now only inside a talk; otherwise after his first ask of her next one. */
  function social(kick, key) {
    if (S.state === "open" && S.awake && S.live) { tell(kick, key); return true; }
    S.onWake = S.onWake.filter((x) => (!key || x.key !== key) && Date.now() - x.at < 10 * 60000);
    S.onWake.push({ kick, key, at: Date.now() }); if (S.onWake.length > 4) S.onWake.shift();
    return false;
  }
  /** build 23 (Dec 20 «لما تشوف اي حد تعرفه تسلم عليه باسمه ولو اكتر من حد تسلم عليهم مع بعض»): his one exception to «she
   *  speaks only when called»: a greeting is said ALOUD now: inside a talk when one is open, else a short talk of her own
   *  (why "greet"; nobody answers = closed 7 s after her words, 0 minutes, 22.4). → true when it is being said */
  async function hello(kick, o) {
    for (let i = 0; i < 30 && S.hunch; i++) await new Promise((r) => setTimeout(r, 100));   // maybe he is calling her right now
    const shut = micShut(), ask = shut && !S.mutTold && micFor() > 10 * 60000; if (shut) { if (kick && kick.call) return false; kick = shutKick(kick, ask); }   // build 79
    if (S.state === "open" && S.awake && S.live) { tell(kick.text || kick, "greet"); if (ask) S.mutTold = true; return true; }
    if (S.state !== "idle" || writing() || window.FaridaAsleep || night() || singing() || solo()) return false;   // (who comes in the middle of a song hears it to its end)
    if (Date.now() < (S.hushTill || 0)) return false;   // build 86: she was told to be quiet a moment ago
    if (S.tune.greet === false) return false;   // 24.7: his phone turned her greetings aloud off
    try { const ok = !!(await open(null, kick, "greet", o)); if (ok && ask) S.mutTold = true; return ok; } catch (e) { return false; }
  }
  /** the gated session heard her name: her held answer plays, the talk goes on as a normal one */
  function wake(how) {
    if (S.awake && !S.gated) return;
    S.gated = false; S.awake = true; S.asleep = false; S.called++;
    faceCall("heard");   // build 23: her eyes say she heard her name
    log("awake: " + how); tl("awake");
    const live = S.live, plug = window.FaridaPlug; letOut(live);
    if (live && S.state === "open") { const later = laterText(plug); if (later) tell(later, "later", null, { later: true }); hisNews(); if (plug) plug.emit("open", { why: how }); }
    eyes(); dot("cloud");
  }
  /** build 98: whom she was sure to hear in this talk, seen or not (ids) */
  const heardHere = () => { try { return window.FaridaVoices ? FaridaVoices.heard() : []; } catch (e) { return []; } };
  /** a gated turn ended: not for her = dropped (a moment for a late transcript first) */
  function gateTurnDone(live) {
    setTimeout(() => {
      if (S.live !== live || !S.gated) return;
      if (S.held.length) { S.drops++; log("not for her: answer dropped"); }
      S.held = []; S.gateText = "";
    }, 700);
  }

  // who is in front (faces.js): in her prompt at the start, and a short note when somebody else she knows comes during a talk. (Dec 23, build 83: a face
  // lost and found again had sent its note with every other ask, and she read it aloud: «(قدامك: …)».) Who is there now goes with the words that ask it
  const whoIn = (x) => (String(x || "").match(/قدامك دلوقتي: [^\n(]+/g) || []).map((l) => l.slice(l.indexOf(":") + 1).trim());
  const eyesNote = (x) => "(من عينيك، معلومة بس: " + (x || "مفيش حد قدامك دلوقتي") + ")";
  const WHO_HERE = /(?:^| )(?:انا مين|مين (?:انا|ده|دي|دول|هنا|معايا|معانا|جنبي|اللي (?:قدامك|هنا|جنبي|معايا))|شايف(?:ه|اني|انا|اه|اها|اهم)|عارفاني|فاكراني|قدامك|اسمي)(?: |$)/;
  function here() { const x = window.Faces ? Faces.context() : ""; return x ? "\n\n(من عينيك على التابلت، دي معلومة ليك مش كلام تقوليه:)\n" + x : ""; }
  if (window.Faces) Faces.on("here", (x) => {   // she only knows it (before Dec 22 it was a text she answered: she talked by herself)
    if (S.state !== "open" || !S.live || !S.awake) return; const l = whoIn(x).filter((n) => !S.toldWho.includes(n)); if (!l.length) return;
    S.toldWho = S.toldWho.concat(l); know(eyesNote(x), "here");
  });

  function close(why0) {
    const live = S.live; if (!live) return;
    countOpen(); S.countFrom = 0; tl("close-" + String(why0 || "").replace(/[^A-Za-z0-9]+/g, "-").slice(0, 30));
    const wasAwake = S.awake, back = /^again/.test(why0 || "");   // «again»: the connection broke, the same talk goes on
    // nobody answered her: counted against her name only when nothing confirmed it (a real «فريدة» with nothing after it is his right)
    if (S.real) { S.nrAt = []; S.nrTap = []; } else if (why0 === "no reply" && S.openWhy === "tap" && !faceNow() && !seenWithin(60000)) S.nrTap.push(Date.now());   // build 94: touches that nobody was behind
    if (why0 === "no reply" && S.openWhy !== "song") { S.nr++; if (S.openWhy === "her name" && (S.sureBy === "trust" || (DRIVER && S.sureBy === "clear"))) { S.nrAt.push(Date.now()); S.nrAt = S.nrAt.filter((t) => Date.now() - t < 3600000); } }
    // build 20: a talk she was awake for goes to her memory (his words and hers, who was in front, home or work)
    if (wasAwake && !back && !S.test && why0 !== "not her name" && window.Mind) {
      try { Mind.talked({ lines: why0 === "shush" ? [] : S.tr, who: S.trWho.concat(heardHere().filter((x) => !S.trWho.includes(x))), place: S.trPlace, mins: (Date.now() - S.openedAt) / 60000, log: S.tl, t0: S.tlAt }); } catch (e) { log("mind: " + e.message); }
    }
    if (wasAwake && !S.test && why0 !== "shush" && why0 !== "not her name" && S.sureBy !== "trust" && window.FaridaTaught) { try { FaridaTaught.keep(S.tr, S.trPlace); } catch (e) { log("taught: " + e.message); } }
    if (wasAwake && !back && !S.test && window.FaridaRiddles) { try { FaridaRiddles.heard(S.tr); } catch (e) { log("riddles: " + e.message); } }   // build 100: a riddle Google told by itself is told
    if (!back) { if (wasAwake && !S.test && S.tr.length > 1) S.last = { at: Date.now(), lines: S.tr.slice(-8), who: S.trWho || [], place: S.trPlace, his: !!S.hisTold }; S.tr = []; }
    if (pen && !(back && owes(S.penJob))) { pen.drop(); S.penJob = null; } S.hum = null;   // (a line that broke in the middle of his turn: what was written of it stays)
    S.endAt = Date.now(); S.live = null; S.state = "idle"; S.streaming = false; S.paused = S.soft = false; S.gated = false; S.doubt = false; S.held = []; S.awake = false; S.barge = null; S.taleOf = ""; S.lastEnd = why0;
    S.turn = null; S.waitAt = 0; S.notes = {}; S.img = null; S.toHear = null; S.toolBusy = 0; S.toSing = null;
    if (!back) {
      if (S.tells.some((x) => x.key === "later") && why0 !== "shush") S.onWake = S.waited.concat(S.onWake).slice(-4);   // never said: it waits for her next name
      for (const x of S.tells) if (x.his) hisBack(x);   // (what was to be told him waits for his next talk)
      S.tells = []; S.cur = null; S.songOffer = 0; S.songAsk = "";
    }
    if (!S.test && live.audioIn > 0) { const q = quieter(), k = S.falseCut || 0; try { if (k > 1) localStorage.setItem(LOUD_KEY, String(Math.min(6, q + 1.5))); else if (!k && q) localStorage.setItem(LOUD_KEY, String(Math.max(0, q - .5))); } catch (e) {} } S.falseCut = 0;
    try { localStorage.setItem(CUSHION_KEY, String(Math.max(.25, Math.min(.8, live.gaps ? live.cushion : live.cushion - .06)))); } catch (e) {} S.gaps = (S.gaps || 0) + (live.gaps || 0);   // a line that cut starts with more next time
    // the talk is over: her eyes close until her name; 24.9 («بتنام كتير»): not while someone is in front (seen ≤ 2 min)
    if (wasAwake && !back && why0 !== "shush" && why0 !== "meeting" && why0 !== "sings" && !faceNow() && !seenWithin(120000)) { S.asleep = true; S.sleepWhy = "talk over"; }
    if (why0 === "goodbye" && !S.asleep) { S.asleep = true; S.sleepWhy = "talk over"; S.byeFace = faceNow() ? 3 : 0; }   // agreed: a goodbye closes her eyes; the face that said it doesn't open them again
    try { live.stop(); } catch (e) {}
    if (Date.now() - (live.saidMe || 0) < 12000) nasGet("farida/again?say=0", 4000).catch(() => {});   // her mouth is shut there: a call is a call again
    if (live.audioIn > 0) S.fails = 0;
    try { NAT && NAT.audioMode && NAT.audioMode(false); } catch (e) {}
    if (window.Ears) Ears.boost = 0;
    log("close (" + why0 + ")" + (live.audioIn ? " audio " + live.audioIn : "") + (wasAwake && S.asleep ? ", asleep" : ""));
    lastMood = null; mood(); minutes();
    if (window.FaridaPlug && !back) FaridaPlug.emit("close", { why: why0, real: S.real, heard: S.answers > (S.answers0 || 0) });   // build 9 (plug.js)
  }

  /** the «shh» gesture (shush.js): stop at once, mid-word. The session's socket and both its audio contexts are closed
   *  (nothing queued plays), and nothing waiting to be said survives: not the greeting, not the house's news. */
  const TAP = "(لمسك وبصلك. قول «أيوه؟» أو كلمة ترحيب قصيرة بس واستنى)";
  function hush() {
    S.unsaid.length = 0; S.onWake.length = 0; S.streaming = false; S.refused = null;
    if (Q.slot) { const w = Q.slot; Q.slot = null; giveBack(w.c); }
    dropCand(); dropHunch("silent");
    if (S.live) close("shush");
    log("hush");
  }
  // 22.5: his power press: the talk ends at once (nothing said, nothing waiting), she hears nothing until the screen is on
  if (window.FaridaScreen) FaridaScreen.on((on) => {
    if (!on) { S.offN++; S.unsaid.length = 0; S.onWake.length = 0; S.cand = null; dropHunch("screen off"); if (Q.slot) { const w = Q.slot; Q.slot = null; giveBack(w.c); } if (S.live) close(window.FaridaScreen.meet ? "meeting" : "screen off"); }
    const app = window.FaridaScreen.away; log(on ? "screen on: awake" : app ? "under " + app + ": she rests" : window.FaridaScreen.meet ? "in a meeting: she only writes" : "screen off: asleep"); lastMood = null; mood();
  });
  /** touched again: she listens again, saying nothing about what piled up meanwhile */
  function unhush() { S.hushTill = 0; S.unsaid.length = 0; S.cand = null; log("unhush"); }

  /** 24.22: Google refused for its quota: today's minutes (real talk) and talks then, the code, the time («22:05»);
   *  the first refusal of the day stays (and how many came), kept on the tablet by day */
  const GQ_KEY = "faridaGQ";
  function gqGet() { try { const o = JSON.parse(localStorage.getItem(GQ_KEY) || "null"); return o && o.day === localDay() ? o : null; } catch (e) { return null; } }
  function gqKeep(code, daily) {
    const b = budget(), o = gqGet() || { day: localDay(), min: Math.ceil(b.openMs / 60000), all: Math.round((b.openAll || 0) / 60000), ses: b.sessions,
      code: +code || 0, d: daily ? 1 : 0, at: new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" }).format(new Date()).replace(":", ""), n: 0 };
    o.n++; try { localStorage.setItem(GQ_KEY, JSON.stringify(o)); } catch (e) {}
    log("Google's own limit: " + o.min + " min (" + o.all + " open), " + o.ses + " talks, " + o.code + (o.d ? " daily" : "") + " (" + o.n + ")");
  }
  /** her heartbeat's `gq`: min.all.ses.code.daily.HHMM.n, or - */
  function gqBeat() { const o = gqGet(); return o ? [o.min, o.all, o.ses, o.code, o.d, o.at, o.n].join(".") : "-"; }
  /** a refusal / drop. Dec 22: Google's limit on one voice puts only that voice to rest and the talk goes on with the next
   *  one at once (each has its own limit); a talk that broke comes back once by itself, with what he was saying; only then
   *  she backs off (1, 2, 5, 10 min; the day's limit on every voice: till 10:00 Cairo) */
  // ---- her voice's line breaks while she speaks (Dec 23: she was cut in the middle of a word, though the rest of the sentence was here already, and
  //      then nothing). What has come is heard to its end; on the new line she goes on from there, or is asked the same again if hardly anything was heard
  const BARELY_MS = 2500;
  function broke(live, code, reason, quota) {
    const left = live.words && live.begun && !live.over && !S.turn && !S.paused && !S.gated && !S.doubt ? live.remainingMs : 0;
    if (left < 120) return failed(code, reason, quota, true);
    live.over = true; tl("rest"); log("the line broke: what is here of her answer is heard to its end");
    setTimeout(() => {
      if (S.live === live && live.whole && !S.turn && !S.waitAt) { live.busy = false; live.done = { at: Date.now(), tool: false, skip: false, spoke: true }; herTurnDone(live); }   // that turn of hers is over like any other (his goodbye closes the talk)
      if (S.live === live) failed(code, reason, quota, true);
    }, Math.min(left, 15000) + 60);
  }
  const goOnFrom = (t) => "وبعدين يا فريدة؟ كمّلي، كنتي بتقولي: «" + t + "…»";   // (as he would ask it: 5 of 5 went on from there at Google's; told as a note in brackets, 3 of 5 said nothing)
  /** why a line to Google never opened, in a code of its own for the talk's timeline: «late» = no answer in time, «1006» = cut before it opened, «quota», «key» */
  const failWhy = (r) => !r ? "late" : /quota|exhaust|rate|429|limit/i.test(r) ? "quota" : /key|permission|denied/i.test(r) ? "key" : (/code (\d+)/.exec(r) || [0, "said"])[1];
  function failed(code, reason, quota, wasOpen) {
    reason = String(reason || "");
    const live = S.live, model = live ? (wasOpen ? live.model : live.trying) : "", now = Date.now();
    log("failed " + code + " " + reason.slice(0, 80) + (quota ? " quota" : "") + (model ? " " + model : "")); tl("fail-" + code); if (!wasOpen) tl("why-" + failWhy(reason));
    if (!wasOpen && DRIVER) { try { NAT && NAT.googleWhy && NAT.googleWhy(); } catch (e) {} }   // (the box looks where its way to Google stops, on a thread of its own: CarStats.google)
    const daily = /per.?day|daily|PerDay|RPD|requests per day/i.test(reason);
    if (quota || daily) { gqKeep(code, daily); aside(model, daily ? nextReset() : now + ASIDE_MS); }   // 24.22: Google's own limit, kept
    const noNet = code === 0 && !wasOpen && /network|fetch|offline/i.test(reason);
    const bad = !!model && !quota && !daily && !noNet && (code === 1011 || code === 1007 || code === 1008 || /not a word/.test(reason)), bl = bad ? (S.bad[model] || []).filter((t) => now - t < 120000).concat(now) : [];
    if (bad) S.bad[model] = bl;
    if (bl.length >= 2) { S.bad[model] = []; aside(model, now + 5 * 60000); log(model + " failed twice: it rests, another voice takes over"); }   // Dec 22: Google answered 1011 ten times in a row on one voice
    if (code === 1007 || !wasOpen) S.handle = "";   // a stale resumption: the next one starts fresh
    if (code === 1000) { close("closed " + code); return; }
    const other = (quota || daily || bl.length >= 2) && rested().length > 0;
    if (other || (!quota && !daily && !S.gated && !noNet && now - (S.retryAt || 0) > 60000)) {
      if (!other) S.retryAt = now;
      S.retries = (S.retries || 0) + 1;
      // his words that got no answer yet go again from their start (they are still in her ears' ring); nothing is said about the break
      if (S.turn && S.turn.shut) { S.turn = null; S.streaming = false; S.waitAt = S.turnAt = now; if (!S.waitReal) S.waitReal = now; }   // at a breath of his: his words are known, they are asked again
      const u = S.cur, o = Object.assign({}, S.openO || {}, { hit: S.doubt ? (S.openO || {}).hit : null, doubt: S.doubt, job: null }), why0 = S.openWhy;
      if (live && live.words && wasOpen && u && u.at1 && u.asked && live.busy && !live.whole && !S.turn && !S.waitAt && !S.toolBusy && !u.cut) {   // in the middle of her answer
        const t = words(S.aiTurn); u.cut = true; if (now - u.at1 < BARELY_MS && !u.tools) { u.at1 = 0; S.waitAt = S.turnAt = now; } else if (t.length > 2) u.goon = t.slice(-7).join(" ");
      }
      o.redo = u && u.goon ? u : live && live.words && wasOpen && u && !u.at1 && !S.turn && S.waitAt && (u.asked || (u.parts || []).some((j) => (j.fin ? j.text : j.hint) || owes(j))) ? u : null;   // she was asked in writing (or his words were on their way): the same words again
      o.turn = live && live.words && wasOpen && S.turn && S.turn.job === pen.cur ? S.turn : null;   // he is still speaking: his turn goes on, her pen has its own line
      o.job = !wasOpen && S.penJob && S.penJob === pen.cur ? S.penJob : null; keepPen(o.turn ? o.turn.job : o.job || (o.redo && o.redo.parts.find(owes)));   // (and so have the words of his call, when the line didn't even open)
      const from = S.turn ? S.turn.from : u && !u.at1 && S.waitAt ? u.from : wasOpen ? null : S.lastFrom, kick = u ? null : wasOpen ? (S.waitAt ? S.openKick : null) : S.openKick;
      S.brokeOn = wasOpen && code !== 1006 && u && !u.at1 && u.asked || S.brokeOn || ""; if (S.brokeOn) S.brokeAt = now;
      if (u && from != null && !o.redo && !o.turn) u.words = "";
      if (o.redo && !u.goon) { u.tools = 0; u.owed = ""; u.told = u.spoke = false; u.tailN = 0; }   // review: what the dead session had begun isn't this one's (an empty turn after it was taken for «she did it»: 15 s of silence)
      close("again: " + code);
      setTimeout(() => { if (S.state === "idle") open(from, kick, wasOpen ? "reconnect" : why0 || "retry", o).then((ok) => { if (ok === false && S.state === "idle" && S.penJob) { S.penJob = null; pen.drop(); } }); }, other || (o.redo && code === 1011) ? 50 : 600);
      return;
    }
    const dead = !wasOpen && !quota && (code === 0 || code === 1006) && !/quota|key|permission|denied/i.test(reason); if (dead) S.netDown = true;   // no answer at all: no internet
    if (dead && (S.openWhy === "tap" || S.openWhy === "her name") && !S.doubt && !S.gated) setTimeout(noNetSaid, 150);   // build 106: somebody called her or touched her: he hears why
    const u1 = S.cur, lw = hisOf(u1), left = lw && !u1.at1 && !S.doubt && !S.gated && !S.turn && now - (u1.askAt || S.turnAt || 0) < 25000 ? lw : "";
    if (!quota && !daily) S.netSlowAt = now;   // night 1: her written answers go to the house sooner for 5 min
    if (wasOpen && code === 1006 && !quota) { close("closed " + code); inWriting(left); return; }
    if (daily) { S.offUntil = nextReset(); S.offWhy = "day"; }
    else { const m = BACKOFF[Math.min(S.fails, BACKOFF.length - 1)]; S.fails++; S.offUntil = now + m * 60000; S.offWhy = "backoff"; S.offNet = dead; }
    close("failed " + code); inWriting(left);
  }
  /** her voice broke again and again while he waits for this very answer: it comes in writing under her eyes (its own model, its
   *  own limit), so he never waits for nothing (24.42) */
  function inWriting(words) {
    if (!words || S.test || S.state !== "idle" || window.FaridaAsleep) return;
    S.wrote = (S.wrote || 0) + 1; log("her voice broke while he waited: she answers in writing"); faceCall("heard"); writeTalk(words, true);
  }

  // ---- engagement. Inside a talk: his bursts go on to Gemini (while SHE speaks, only a clearly louder one held ≥ 0.7 s:
  //      her own voice coming back through the mic must never cut her off, Dec 19 «الكلام اللي بيقطع»).
  //      Outside a talk: the name check on the burst's windows; only her name opens a session (the wake gate).
  const herVoice = () => !!(S.live && (S.live.speaking || S.live.remainingMs > 0 || Date.now() - S.aiAt < 400));
  function onStart(ev) {
    if (S.state !== "idle") { S.barge = ev; return; }   // inside a talk: listen() decides, by how loud he is
    if (window.FaridaRec) { S.cand = null; return; }   // Dec 22: he is recording her name for her: nothing wakes her
    // a burst: its first window after ~2 s, then every 3.5 s (build 23)
    S.cand = { id: "b" + (++S.bursts) + "-" + (Date.now() % 1e8).toString(36), from: ev.from, at: ev.at, next: ev.from + CHECK.firstFrames, lastTo: ev.from,
      wins: 0, token: false, sent: false, ended: false };
    // Dec 22: with somebody in front (or a voice right at her) the first look at his words is after 1.3 s, not 2: she answers sooner
    if (faceNow() || seenWithin(60000)) S.cand.next = ev.from + CHECK.nearFrames;
  }
  function onEnd(ev) {
    S.barge = null;
    if (S.spotC && S.spotC.from === ev.from) spotVerify(S.spotC, ev.to);
    const c = S.cand;
    if (!c || !c.id) return;
    c.ended = true;
    // the burst's last words (after its last window, or the whole of a short one)
    if (S.state === "idle" && useChecks() && ev.ms >= CHECK.minMs && ev.to - 20 - c.lastTo >= 15)
      makeWin(c, c.wins ? Math.max(c.from, c.lastTo - CHECK.overlap) : c.from, ev.to);
    giveBack(c);
  }
  function busyRoom() { const f = S.speechFrames; return f.length > 3000 && f.filter(Boolean).length / f.length > .7; }
  /** build 93: her sound effects (sfx.js) and her ears. While one of them is in the room (and .4 s after it) a voice has to be a little clearer than they are to be somebody's; they give way:
   *  "his" = somebody speaks to her: not a sound of them · "maybe" = somebody speaks, her pen listens for his words in a noise, or a talk is opening: low · "hers" = under her own voice ·
   *  "" = the room is theirs */
  function sfxHear(her) { const x = window.FaridaSfx; if (!x || !x.hear) return 0; const r = Ears.levels ? Ears.levels(Ears.n - 1, Ears.n, "raw") : []; return x.hear([Ears.db, r.length ? r[0] : null], [Ears.floorDb, Ears.rawFloor], her); }
  function air() { if (S.turn || S.hunch) return "his"; if (S.hum) return "maybe"; if (herVoice() || solo()) return "hers"; return (S.state === "opening" && S.openWhy !== "ink") || Ears.speaking ? "maybe" : ""; }   // (a talk that a drawing opens: nobody has spoken, the drawing may be heard waking)
  function onFrame() {
    S.speechFrames.push(Ears.speaking ? 1 : 0); if (S.speechFrames.length > 6000) S.speechFrames.shift();   // 120 s
    const her = herVoice() || singing() || solo(), fx = sfxHear(her); Ears.boost = her ? BARGE_DB : fx;   // her own voice in the room: only a clearly louder voice counts (24.6: 18 → 12 dB, 700 → 450 ms); a sound effect of hers (build 93): as much as it comes back to her
    const at = Date.now(), gap = at - (S.frameAt || at); S.frameAt = at;
    if (S.state === "open" && gap > 400 && gap < 20000) { S.stalls = (S.stalls || 0) + 1; S.stallMax = Math.max(S.stallMax || 0, gap); let by = ""; try { const n = performance.now(); by = Busy.near(n - gap, n); } catch (e) {} tl("stall-" + gap + (by ? "." + by : "")); }   // the tablet itself was busy: her hearing comes every 20 ms
    if (S.state === "open") { probeTap(); if (S.turn) pump(); else { if (S.hum) behind(); listen(); } return; }
    if (S.hunch || penKept()) pen.push(Ears.n);   // the moment her name was heard in, being written
    // a talk that closed in the middle of a noise (a TV, people talking): that noise goes on, so it has no new start, and she was deaf to her name
    // till the room was quiet for 0.7 s (Dec 23, «ولما نناديها متردش»). What goes on now is looked at like any other
    if (S.cand || S.state !== "idle" || !Ears.speaking) S.candN = Ears.n; else if (Ears.n - S.candN > 40 && !S.hunch && !window.FaridaAsleep && useChecks()) { S.candN = Ears.n; onStart({ from: Ears.n - 5, at: Date.now() }); }
    if (S.state !== "idle" || !S.cand) return;
    // 24.3 (Dec 21 «double click … تسكت لكن مش تبطل تسمع او حتي تكتب عالشاشه … عشان لو انا فاجتماع»): silent = no voice;
    // she still hears her name and answers in WRITING under her eyes (wakeByName → writeTalk)
    if (!Ears.speaking) { S.cand = null; return; }
    const c = S.cand;
    if (useChecks()) {   // a long burst: a window every 3.5 s for as long as it lasts (a TV's talk too: one request at a time)
      if (c.id && Ears.n >= c.next) {
        const early = !c.wins && Ears.n - c.from < CHECK.firstFrames;   // a short first look: the next one takes it in again
        makeWin(c, c.wins && !c.early ? Math.max(c.from, c.lastTo - CHECK.overlap) : c.from, Ears.n);
        c.next = Ears.n + (early ? 85 : CHECK.winFrames); c.early = early;
      } else if (c.id && c.wins && Ears.n % 2 === 0) overIt(c);
      return;
    }
    // the fallback without the check: a gated Live session (her answers held until her name). Dec 20: she must never
    // stay deaf because of it: someone seen in the last 2 min, or a clear voice near her, is enough (at night only with
    // someone seen)
    const need = busyRoom() ? 800 : 500;
    if (Ears.burstMs() < need) return;
    S.cand = null;
    const sn = window.Senses, seenAgo = sn && sn.cam === "on" ? performance.now() - (sn.seenAt || -1e9) : 0;
    const someone = (window.Faces && Faces.here > 0) || seenAgo < 120000, near = nearOf(c.from, Ears.n);
    if (night() && !someone) { log("night: only a tap or her name"); return; }
    if (!someone && !near) { log("a voice, nobody in front of her"); return; }
    if (window.FaridaPlug && !FaridaPlug.policy("namecheck", { gated: true })) { log("no gated talk: a plug policy"); return; }   // build 9
    open(c.from, null, "speech", { gated: true });
  }

  // ---- the name check: the burst's sound → written down → her name or not
  // build 20 (Dec 20, «بنادي عليها مش بتسمع اسمها»): her ears on the NAS (faster-whisper, farida/hear) write the burst
  // down first: no tokens, no Google quota. Gemini's check is only the fallback while the NAS's ears are really off.
  // Build 23: a slow answer while the NAS answered in the last 2 min is the NAS being busy, never deafness; an unreachable
  // NAS gets one more try a second later; «ears down» (503) turns them off for a minute only the second time in a row.
  const EARS = { ok: 0, fail: 0, offUntil: 0, last: 0, v: 0, noUlaw: false, run503: 0, unreach: 0 };
  const earsOn = () => !/[?&]nohear\b/.test(location.search) && Date.now() >= EARS.offUntil;   // ?nohear: tests of Google's check
  /** the request queue: ONE farida/hear (or Google check) in flight, one window waiting (the best), dropped = `qd` */
  const Q = { busy: null, slot: null, lastAnswer: 0, qd: 0, t: 0 };
  /** may a window be sent now? (her ears, or Google's check while they're off; also while backing off: only a refused
   *  key, no settings, the daily quota or silence stop the checks) */
  function useChecks() {
    if (/[?&]nocheck\b/.test(location.search) || !S.conf) return false;
    const w = why();
    // build 22.1 (Dec 20 23:15 «لسه مش بتسمع اسمها»): today's minutes / talks over must never make her deaf: her ears on
    // the NAS are free, they keep checking; her name then shows she heard and says why she can't talk (wakeByName)
    if (overQuota(w)) return earsOn();
    if (w && w !== "backoff") return false;
    return earsOn() || googleOk();
  }
  const overQuota = (w) => w === "budget" || w === "talks" || w === "day";   // 24.22: Google's own daily refusal too: her ears on the NAS still hear her name, she answers in writing
  /** Google's check may run now (a key, not paused, today's share, a model not skipped for the day) */
  function googleOk() {
    if (/[?&]nocheck\b/.test(location.search) || !S.conf || !S.conf.key) return false;
    const now = Date.now();
    return now >= S.checkOff && now >= S.gOffUntil && budget().checks < CHECK.perDay && checkModels().length > 0;
  }
  /** how she hears her name right now (her heartbeat's `gate`): ears | google | live (the gated fallback) | deaf */
  function hearPath() {
    if (!S.conf) return "-";
    if (earsOn()) return "ears";
    if (googleOk()) return "google";
    return gatedOk() ? "live" : "deaf";
  }
  const placeAway = () => { try { return !!(window.Office && Office.place && Office.place() !== "home"); } catch (e) { return false; } };
  const faceNow = () => !!(window.Faces && Faces.here > 0);
  /** build 22.4: someone was seen in front in the last `ms` (her eyes' last sight of a person) */
  const DRIVER = !!(window.FaridaCar && FaridaCar.on);   // build 132: his car has no camera and always somebody in it: she stays as ready as with a face seen just now (it waited for one that never comes)
  const seenWithin = (ms) => { if (DRIVER) return true; const sn = window.Senses; return !!(sn && sn.cam === "on" && performance.now() - (sn.seenAt || -1e9) < ms); };
  const STRICT_MS = 10 * 60000;   // nobody seen for 10 min: the NAS hears her name again without the hot word (strict)
  /** his first words hold more than her name («فريدة، الجو ايه؟»): a real ask even before she answers */
  const moreThanName = (t) => String(t || "").replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter((x) => x && x !== "يا" && !nameIn(x)).length >= 2;
  /** a voice right at her (ears.js: the raw level ≥ the room's + 15 dB); an older ears.js: the window's loud frames
   *  (its 90th percentile) 18 dB over the room. With no level before the chain (the raw tap couldn't be made, or it
   *  isn't known yet) near() is always false: the old test then, or "near" would never pass */
  function nearOf(from, to) {
    if (!window.Ears) return false;
    try {
      if (typeof Ears.near === "function" && (typeof Ears.rawDb !== "function" || (Ears.rawFloor != null && Ears.rawDb(from, to) !== null))) return !!Ears.near(from, to);
    } catch (e) {}
    try {
      const pcm = Ears.frames(from, to), n = Math.floor(pcm.length / 320), db = [];
      for (let i = 0; i < n; i++) { let sq = 0; for (let k = i * 320, e = k + 320; k < e; k++) { const v = pcm[k] / 32768; sq += v * v; } db.push(20 * Math.log10(Math.max(Math.sqrt(sq / 320), 1e-5))); }
      if (!db.length) return false;
      db.sort((a, b) => a - b);
      return db[Math.floor(db.length * .9)] > Ears.floorDb + 18;
    } catch (e) { return false; }
  }
  /** her face says what her ears do (face.js; an older face.js has none of these) */
  function faceCall(f, arg) { try { const F = window.Face; if (F && typeof F[f] === "function") F[f](arg); if (f === "heard" && window.EarSign) EarSign.look(true); } catch (e) {} }   // (ear.js: her ear comes out with it)

  // ---- a session kept ready (Dec 22 «بمجرد ماتصل بيها بترد فثواني»: the phone's call is connected before he answers). While
  //      someone is around (a face in the last 5 min, or a voice right at her) one session waits, connected, with nothing of
  //      the room sent to it (a tick of silence every 50 s keeps it: measured 276 s and more); her name takes it and the next
  //      one is made when the talk ends. It costs no tokens until it is used. Never while silent, asleep, out of internet or
  //      with the mic closed. Heartbeat `wrm` = made.used.dropped.ready(1/0).why none
  const WARM = { nearMs: 5 * 60000, tickMs: 50000, gapMs: 4000, max: 400, life: (m) => (/2\.5/.test(m || "") ? 4 : 12) * 60000 };   // the older voices keep the time they were told at the start: renewed sooner
  const NOWARM = /[?&]nowarm\b/.test(location.search);   // tests that count her sessions
  S.warm = null; S.warmN = 0; S.warmUsed = 0; S.warmDrop = 0; S.warmAt = 0; S.warmOff = 0; S.warmFails = 0; S.warmWhy = "-"; S.nearAt = 0;
  S.lat = { o: [], c: [], a: [], r: [], k: [], g: [] }; S.hangs = 0;   // connect · open → her first sound · his end → her sound · an ask → Google's first word back · the last ask → her sound
  function latAdd(k, ms) { const l = S.lat[k]; l.push(Math.round(ms)); if (l.length > 12) l.shift(); }
  const med = (l) => { if (!l.length) return -1; const x = l.slice().sort((a, b) => a - b); return x[Math.floor(x.length / 2)]; };
  /** why no session should wait now, or "" */
  function warmNo() {
    if (NOWARM) return "off"; if (S.state !== "idle") return "talk";
    if (!S.conf || !S.conf.key || !T() || typeof GeminiLive === "undefined") return "nokey";
    if (window.Shush && Shush.silent) return "silent"; if (window.FaridaAsleep) return "screen"; if (window.Ears && Ears.muted) return "mic";
    if (why()) return "off-" + why(); if (S.netDown || offLine()) return "net"; if (!rested().length) return "quota";
    if (S.test) return S.test.ready ? "" : "test";
    const now = Date.now(), face = faceNow();
    if (night() && !face && !DRIVER) return "night";
    if (!someoneNear()) return "alone";
    if (now < S.warmOff) return "rest"; if ((budget().warm || 0) >= WARM.max) return "max";
    return "";
  }
  function warmTick() {
    const wm = S.warm, now = Date.now(), no = S.warmWhy = warmNo();
    if (!wm) { if (!no && now - S.warmAt > WARM.gapMs) warmUp(); return; }
    if (no && no !== "rest" && no !== "max" && !(no === "alone" && now < wm.hold)) return dropWarm(no);
    if (!wm.ok) return;
    if (now - wm.at > WARM.life(wm.live.model)) { dropWarm("old"); if (!no) warmUp(); return; }
    if (now - wm.tickAt > WARM.tickMs) { wm.tickAt = now; wm.live.feed(new Int16Array(1600)); }
  }
  const someoneNear = () => faceNow() || seenWithin(WARM.nearMs) || Date.now() - S.nearAt < WARM.nearMs || Date.now() - (S.fingerAt || 0) < 60000;
  /** a finger opened the stars board, or touched a star: who it is may be too small for her camera, and a line waits all the same (build 100) */
  function near() { S.fingerAt = Date.now(); if (S.state === "idle" && !S.warm) { try { warmUp(); } catch (e) { log("warm: " + e.message); } } }
  /** a line of her pen waits with the ready session; and, while she may only write, for the moment somebody seems to call her */
  const penWanted = () => (!S.warmWhy ? inWords(voices()[0]) : S.state === "idle" && !window.FaridaAsleep && !(window.Ears && Ears.muted) && mustWrite() && penOk() && (!night() || DRIVER) && someoneNear());
  setInterval(() => { try { warmTick(); S.penWant = penWanted(); } catch (e) { log("warm: " + e.message); } }, 2000);
  /** hold: somebody seems to call from where nobody was seen: a session for that moment */
  function warmUp(hold) {
    const no = warmNo(); if (S.warm || (no && !(hold && no === "alone"))) return false;
    const b = budget(); b.warm = (b.warm || 0) + 1; saveBudget(b);
    const t = T(), c = S.conf, voice = c.voice || S.voice, plug = window.FaridaPlug, now = Date.now();
    const live = makeLive(t, c, voice, sysOf(t, c, voice, plug), "");
    const wm = S.warm = { live, at: now, tickAt: now, ok: null, mind: window.Mind ? Mind.note() : "", hold: hold ? now + 9000 : 0 };
    S.warmAt = now; S.warmN++;
    wm.p = connectLive(live).then((ok) => { wm.ok = !!ok; if (ok) { S.warmFails = 0; wm.at = wm.tickAt = Date.now(); log("a session is ready (" + (Date.now() - now) + " ms, " + live.model + ")"); } else if (S.warm === wm) warmLost(0, live.lastError || "", live.quotaHit); return wm.ok; }, () => { wm.ok = false; if (S.warm === wm) warmLost(0, "", false); return false; });
    return true;
  }
  function warmLost(code, reason, quota) {
    const wm = S.warm; if (!wm) return;
    const daily = /per.?day|daily|PerDay|RPD/i.test(reason || ""), m = wm.live.model || wm.live.trying;
    if (quota || daily) aside(m, daily ? nextReset() : Date.now() + ASIDE_MS);
    if (!wm.ok || quota) S.warmFails++;
    S.warmOff = Date.now() + (S.warmFails ? Math.min(10 * 60000, 15000 * Math.pow(2, S.warmFails - 1)) : DRIVER ? 20000 : 1000);
    dropWarm("lost " + code + " " + String(reason || "").slice(0, 60));
  }
  function dropWarm(why0) {
    const wm = S.warm; if (!wm) return;
    S.warm = null; S.warmDrop++;
    try { wm.live.closed = true; wm.live.stop(); } catch (e) {}
    log("the ready session closed: " + why0);
  }
  /** a long burst is a TV, or people talking: it is looked at every 3.5 s, so who called her over it waited up to 4 s to be heard. Somebody
   *  louder than it (5 dB over the 3 s before) is looked at by himself, after his first 1.2 s and once more when he stops. Measured Dec 23 on
   *  110 real sentences over a TV: none missed from 6 dB on, and the TV does it to itself 0.3 times in 10 s */
  const OVER_DB = 5, OVER_N = 60, OVER_END = 25;
  function overIt(c) {
    if (!window.FaridaTurn || !Ears.levels) return;
    const n = Ears.n, kind = Ears.levelKind ? Ears.levelKind() : "post", tv = c.up ? c.upLv : n - c.from < 200 ? null : FaridaTurn.level(Ears.levels(Math.max(c.from, n - 210), n - OVER_N, kind)); if (tv == null) return;
    let k = 0; for (const x of Ears.levels(n - 10, n, kind)) if (x != null && x >= tv + OVER_DB) k++;
    if (k >= 6) { c.loudN = n; if (!c.up) { c.up = n - 10; c.upLv = tv; c.upSeen = 0; } }
    if (!c.up) return;
    const look = () => { c.upSeen = n; S.overs = (S.overs || 0) + 1; makeWin(c, Math.max(c.from, c.up - 25), n, c.up); };
    if (n - c.loudN >= OVER_END) { if (c.loudN - c.upSeen > 10) look(); c.up = 0; }
    else if (!c.upSeen && n - c.up >= OVER_N) look();
    else if (n - c.up > 500) c.up = 0;   // it got louder for good
  }
  function makeWin(c, from, to, up) {
    c.wins++; if (!up) c.lastTo = to;
    const w = { c, from, to, up: up || 0, at: Date.now(), near: nearOf(from, to), face: faceNow() };
    if (w.near) S.nearAt = Date.now();
    if (offer(w)) { try { warmTick(); } catch (e) { log("warm: " + e.message); } }
  }
  /** the office's policy is asked BEFORE the window counts as checked; a refused one waits 5 s for a face (one slot) */
  function offer(w) {
    const c = w.c;
    const plug = window.FaridaPlug;
    if (plug && !plug.policy("namecheck", { gated: false, burst: c.id, first: !c.token, near: !!w.near })) {
      if (!c.token) refund(c);   // another policy said no after the office gave a token
      S.refused = w; w.refusedAt = Date.now();
      log("no name check: a plug policy");   // build 9
      return false;
    }
    c.token = true;
    enqueue(w);
    return true;
  }
  const rank = (w) => (w.near ? 2 : 0) + (w.face ? 1 : 0);
  function enqueue(w) {
    const s = Q.slot;
    if (s && s.c === w.c && !s.again) {   // the same burst: one window, the newest sound (≤ 6 s of it)
      s.to = w.to; s.from = Math.max(w.up ? w.from : s.from, w.to - CHECK.mergeMax); s.up = w.up; s.near = s.near || w.near; s.face = s.face || w.face; s.at = w.at;
    } else if (s) {   // one slot: the better one stays (a voice at her > a face in front > the newer)
      Q.qd++;
      if (rank(w) >= rank(s)) { Q.slot = w; log("check: a newer window takes the slot"); giveBack(s.c); }
      else { log("check: a window dropped (the waiting one is better)"); giveBack(w.c); }
    } else Q.slot = w;
    kick();
  }
  /** a window is still worth sending: in the ring and its last sound ≤ 6 s ago */
  function fresh(w) {
    const age = Math.max((Ears.n - w.to) * 20, Date.now() - w.at);
    return age <= CHECK.maxAgeMs && w.to > Ears.oldest() + 15;
  }
  /** a burst that holds the office's token and never got a window sent: the token goes back (once it can't be sent) */
  function giveBack(c) {
    if (!c || !c.token || c.sent || !c.ended || (Q.slot && Q.slot.c === c) || (Q.busy && Q.busy.c === c)) return;
    refund(c);
  }
  /** the burst being heard is let go mid-way (silence, «shh»): it never ends for onEnd, so its unsent token goes back here */
  function dropCand() { const c = S.cand; S.cand = null; if (c && c.id) { c.ended = true; giveBack(c); } }
  function refund(c) { c.token = false; try { if (window.Office && typeof Office.refund === "function") Office.refund(c.id); } catch (e) {} }
  function isLonely() {
    const sn = window.Senses;
    return !!(sn && sn.cam === "on" && performance.now() - (sn.seenAt || -1e9) > 60000 && !(window.Faces && Faces.here));
  }
  /** when the waiting window may go (ms from now): `gapMs` after the last answer (6 s with nobody around and no voice at
   *  her), and Google's own pace while it is Google's turn */
  function hearWait(now, w) {
    let t = Q.lastAnswer + (!w.near && isLonely() ? CHECK.lonelyGapMs : CHECK.gapMs) - now;
    if (!earsOn()) t = Math.max(t, checkWait(now, w.near));
    return Math.max(t, (w.notBefore || 0) - now);
  }
  function kick() {
    clearTimeout(Q.t);
    if (Q.busy || !Q.slot) return;
    const w = Q.slot;
    if (S.state !== "idle") { Q.slot = null; giveBack(w.c); return; }   // a talk: not needed (24.3: silent still hears her name)
    if (!fresh(w)) { Q.slot = null; Q.qd++; log("check: a window got too old, dropped"); giveBack(w.c); return; }
    const t = hearWait(Date.now(), w);
    if (t > 0) { Q.t = setTimeout(kick, Math.max(30, t)); return; }
    Q.slot = null;
    run(w);
  }
  /** once more, later: only the same window once, only while fresh and nothing newer waits */
  function requeue(w, ms) {
    if (w.again || Q.slot || !fresh(w)) return false;
    w.again = true; w.notBefore = Date.now() + (ms || 0); Q.slot = w;
    return true;
  }
  /** Dec 31 («فريدة تعرف فريدة»): it was her name, and another of her devices answers it (or said it): nothing to learn from as «not her name» */
  const elsewhere = (r) => !!r && (r.why === "other" || r.why === "self");
  async function run(w) {
    const c = w.c, t0 = Date.now();
    Q.busy = w; c.sent = true;
    const cut = trimWin(Math.max(w.from, Ears.oldest()), w.to);
    const perk = !!w.near;   // a voice right at her: she pricks up her ears while it's being checked
    if (perk) faceCall("perk", true);
    S.checking++;
    let r = null;
    try { r = await hearOnce(w, cut.pcm); }
    catch (e) { r = null; log("check: " + String((e && e.message) || e).slice(0, 80)); }
    finally { S.checking--; Q.busy = null; Q.lastAnswer = Date.now(); }
    const called = !!r && heard(r, Date.now() - t0, w);
    if (r && !S.test && S.state === "idle" && !window.FaridaAsleep) {   // build 146: «انميوت» / «فريدة اتكلمي» / «فريدة ميوت»: done at once, nobody is asked
      const sw = elsewhere(r) ? "" : voiceSwitch((called && !nameIn(r.text) ? "فريدة " : "") + String(r.text || "")); if (sw === "off" || (sw === "on" && called)) { S.wakeText = ""; if (S.cand === c) S.cand = null; log("by voice: silent " + sw); if (sw === "off") voiceBack(); else { S.hushMute = true; hushFor(); } if (perk) faceCall("perk", false); return kick(); }
    }
    if (r && !called && newsOn()) { const q = FaridaNews.asked(String(r.text || "")); if (q && (q.stop || q.next || q.more)) FaridaNews.act(q); } else if (r && !called && singing()) { const q = FaridaSongs.asked(String(r.text || "")); if (q && q.stop) FaridaSongs.stop("said"); }   // build 91: «كفاية» over a song needs no name
    if (r && window.Spot && !elsewhere(r)) { try { if (!called && Spot.nearNext) Spot.nearNext(!!w.near); Spot.label(cut.from, w.to, called); } catch (e) {} }   // build 24: her own ears learn from it
    if (perk && !called) faceCall("perk", false);
    if (called) wakeByName(c, w);
    else if (goesOn() && S.state === "idle" && !S.hunch && S.lastHeardText && /\p{L}/u.test(S.lastHeardText)) writeTalk(S.lastHeardText, false);   // 22.5: the written talk goes on without her name
    kick();
  }
  /** one window to whoever can hear it: her ears, or Google's check while they're really off. null = nothing came. */
  async function hearOnce(w, pcm) {
    if (earsOn()) {
      try { return await earsCheck(pcm, w); }
      catch (e) {
        if (earsFailed(e, w) !== "off" || !googleOk()) return null;
        log("ears off: this window goes to Google's check");
      }
    }
    if (!googleOk()) return null;
    const t = checkWait(Date.now(), w.near);
    if (t > 0) { requeue(w, t); return null; }
    try { const r = await googleCheck(pcm); S.netDown = false; return r; }
    catch (e) { googleFailed(e); return null; }
  }
  /** the answer: her name or not (her heartbeat's gok / gno / gnil, the median ms, `nm`) */
  function heard(r, ms, w) {
    const G = S.gate, text = String(r.text || ""), raw = String(r.raw || "");
    // build 22: the NAS's ears (hear v2) give their own verdict, after their no-speech / bare-name guards: only it wakes
    // her (a babble clip came back raw «فريدة», name false). raw stays for the log and the near-miss count only. An answer
    // without v (an older NAS, or Google's check) keeps the written words' test.
    let called = r.local && +r.v >= 2 ? r.name === true : r.name === true || nameIn(text);
    // build 22.1 (Dec 21 00:30: the ears said «unsure» in 97 of 173, nm 25 against 4 wakes: a call from across the room
    // was dropped with the TV's babble): her name in the raw words of an «unsure» answer wakes her only with a voice
    // right at her or a face in front (the TV's babble has neither), counted `nu`
    // 22.5 (Dec 21 at work: office chatter woke her 3 times with him in front): no rescue here any more: the NAS hears an
    // unsure name again without the hot word and says `name` itself. Only an older NAS (no v2) keeps the old test.
    if (!called && r.local && !(+r.v >= 2) && r.why === "unsure" && nameIn(raw) && w && w.face) { called = true; S.nu++; }
    if (called && r.oncall && w) {   // build 149 («طب ما اكون بكلم فريدة على الموبايل المفروض انت ما تتكلمش»): he is on the phone with her: the name is said to the phone. Said again within 20 s it is for her
      const gap = Date.now() - (S.phoneName || 0); if (gap > 20000) S.phoneName = Date.now(); if (gap > 20000 || gap < 3500) {   // (the same call is looked at twice within its own second)
        called = false; tl("oncall"); log("her name, while he talks to her on the phone: his phone answers"); } }
    if (called) S.wakeText = text || raw;   // build 22.4: «فريدة الساعة كام» is a real ask from its first words
    if (called && w) { w.doubt = !!(r.local && r.sure === false); w.hit = r.hit || ""; w.clear = w.doubt && !!r.clear; w.maybe = w.doubt && !!r.maybe; }   // Dec 22: heard once, quickly: the second hearing decides before she makes a sound
    S.lastHeardText = called || elsewhere(r) ? "" : text;   // 22.5: his words in a written talk (the kept words only: never a hum's guess)
    S.checkErr = ""; G.errRun = 0; G.st = "ok";
    G.ms.push(ms); if (G.ms.length > 21) G.ms.shift();
    if (called) G.ok++; else if (!text.trim() && !raw.trim()) G.nil++; else G.no++;
    if (!called && (nearMiss(raw) || nearMiss(text))) S.nm++;
    log("check: " + (called ? "her name" : text.trim() ? "not her" : "no words") + " (" + ms + " ms, " + (r.local ? "ears" : "google") + ")");
    return called;
  }
  const silentNow = () => !!(window.Shush && Shush.silent);
  /** her voice can't answer now: she answers in writing. 24.3: silent (his meeting), never a sound; 22.5: today's limit, or backing off (one try a minute) */
  const mustWrite = () => silentNow() || overQuota(why()) || (why() === "backoff" && Date.now() - S.backoffTry < 60000);
  /** her pen can write now: its own line and its own limit at Google, whatever her voice can do */
  const penOk = () => !!(pen && !pen.down && S.conf && S.conf.key && T() && T().scribeSetup && !S.netDown && !offLine());
  /** her name. Sure = the talk opens from just before it; heard once, quickly = a hunch first */
  function wakeByName(c, w) {
    if (S.state !== "idle" || window.FaridaAsleep || window.FaridaRec) return;
    if (S.test && !(w.from >= S.test.n0)) { if (S.cand === c) S.cand = null; return; }   // selftest.js: a sound of the room from before it
    const said = S.wakeText, from = Math.max(Ears.oldest(), c.from, w.up ? w.up - 20 : w.from - 50), how = { doubt: !!w.doubt, hit: w.hit || "", clear: !!(w.doubt && w.clear), maybe: !!(w.doubt && w.maybe), nameOnly: !moreThanName(said), nameBare: bareName(said), nameTo: w.to }; S.wakeText = "";
    if (S.hunch || mustWrite() || (how.doubt && (S.netDown || (penOk() && inWords(voices()[0]))))) return hunch(from, how, said);
    if (S.cand === c) S.cand = null;
    called(from, how, said);
  }

  // ---- a hunch (Dec 23 «بتتكلم من غير ماحد ينادي اسمها / ولما نناديها متردش»). The quick hearing knows which name to expect, so it also
  //      finds it in the TV's babble: 122 times of 124 in one morning, one every 20 s. A talk opened on each: the ready session was gone, she
  //      was busy for 2-7 s, and whoever really called her in those seconds wasn't heard at all. So now nothing opens: that moment goes to her
  //      pen (scribe.js) while her NAS hears it again without the hint. Her name in the words, or the NAS's yes: the talk opens with those words
  //      already written. Not there: nothing happened, and nobody saw anything. The room is heard on all the while
  //      Build 94 (Dec 24 «مش عايزه تصحي لما بنادي»): and when the two that could say yes can't (her pen's line broken, or not a word written for one short word, and the
  //      NAS without the hint writes something like it), a CLEAR first hearing counts (agent.py _ears_clear: only her name, and no doubt in it; not one in 1650 pieces of
  //      Egyptian talk): not when Google's words say something else, not in her silence. The second clear call within 12 s counts in any case but a whole other sentence: with nobody seen
  //      for 10 min too, or when Google wrote another short word for the first
  const HUNCH = { tellMs: 1300, slowMs: 2600, clearMs: 1500, twiceMs: 12000, talkMs: 4500, maxMs: 7500, calmMs: 30 * 60000, writeMs: 8000 };
  function hunch(from, how, said) {
    const now = Date.now(); let h = S.hunch; if (h && h.sure) return;
    if (!h) {
      // the same talk goes on and its beginning was looked at already, her name wasn't in it: only what is new of it (a second before that)
      if (S.looked > Ears.n) S.looked = 0;   // (her ears began again)
      if (how.doubt && S.looked > from) { if (how.nameTo <= S.looked + 10) { dbtUp("no"); return log("maybe her name: that moment was looked at already"); } from = Math.min(Ears.n, Math.max(from, S.looked - 50)); }
      h = S.hunch = { at: now, from, job: penOk() ? pen.begin(from) : null, how, said, hit: "", again: "", sure: "", wAt: 0, over: 0, shown: false, toN: how.nameTo || 0 }; S.hunches++; mark("hunch");
      S.wrongAt = S.wrongAt.filter((t) => now - t < HUNCH.calmMs);
      // Dec 28 («بنادي عليها كتير و مش بتسمع او بتطلع علامه الودان»): two wrong ones in half an hour hid her ear from the one who really called. The NAS says now how likely her name itself is
      // (agent.py name_score; mere copies of the hot word don't come here any more): likely = the ear at once, silent too
      if (how.maybe || ((S.wrongAt.length < 2 || how.clear) && !silentNow())) { h.shown = true; faceCall("heard"); if (!mustWrite() && (!how.clear || S.wrongAt.length < 2 || seenWithin(STRICT_MS))) warmUp(true); }   // a quiet home: her eyes answer at once; with a TV that says it all day long, once it is sure
      log("maybe her name: heard again before anything opens"); if (h.job) pen.push(Ears.n);
    } else { h.toN = Math.max(h.toN, how.nameTo || 0); if (!h.shown && (how.maybe || (how.clear && !silentNow()))) { h.shown = true; faceCall("heard"); } h.how = Object.assign(how, { nameTo: h.how.nameTo, clear: how.clear || h.how.clear }); h.said = said || h.said; }
    if (!how.doubt) return hunchSure(h, "first");
    if (how.hit) hunchAgain(h, how.hit);
  }
  /** (the self test's own list only: no talk is open yet) */
  const mark = (code) => { if (S.test) S.test.ev.push([Date.now() - S.test.t0, code]); };
  async function hunchAgain(h, id) {
    h.hit = id; h.again = ""; let r = null; try { r = await nasGet("farida/again?id=" + encodeURIComponent(id), 7000); } catch (e) {}
    if (S.hunch === h && h.hit === id && !h.sure) { h.again = r && r.name === true ? "yes" : r && r.name === false ? "no" : "?"; hunchNow(); }
  }
  /** what is known so far decides: each new word, the NAS's answer, every 200 ms */
  function hunchNow() {
    const h = S.hunch, now = Date.now(); if (!h) return;
    if (S.state !== "idle" || window.FaridaAsleep || window.FaridaRec || (window.Ears && Ears.muted)) return dropHunch("not now");
    const j = h.job, t = j ? j.text || j.hint : ""; if (h.sure) return hunchWrite(h, t);
    if (t && callsHer(t)) return hunchSure(h, "google");
    if (h.again === "yes") return hunchSure(h, "nas");
    // that moment is all at Google, and its words had the time to come back (a far voice's first ones took 2.9 s; a line that never wrote a word yet says nothing by its silence)
    if (Ears.speaking) h.lastN = Ears.n;   // the talk it was heard in still goes on: it is read to its end (4.5 s at most), who calls her right after it is in it too
    const gone = j && j.flowAt ? Math.max(j.flowAt, now - Math.max(0, Ears.n - (now - h.at < HUNCH.talkMs ? Math.max(h.toN, h.lastN || 0) : h.toN)) * 20) : 0;
    const twice = now - S.clearAt < HUNCH.twiceMs, clear = h.how.clear && !silentNow() && (!t || nearMiss(t) || (twice && words(t).length < 3)), told = !!(gone && now - gone > (t ? HUNCH.tellMs : clear ? HUNCH.clearMs : HUNCH.slowMs) && (t || pen.spoke || h.again === "no")), mute = (!j || S.netDown || !pen.ready) && faceNow(), late = now - h.at > (!mute ? HUNCH.maxMs : h.hit && !h.again ? HUNCH.talkMs : HUNCH.slowMs); if (!late && !(h.again && (told || !j))) return;   // (mute: Google's line can't tell now, the internet is off; who stands in front isn't left waiting for it)
    if (clear && (twice || (seenWithin(STRICT_MS) && !(DRIVER && S.wrongAt.length >= 2)))) return hunchSure(h, "clear");   // nobody could tell, and she had heard it clearly
    if (told || t || h.again === "no" || silentNow() || !faceNow()) return dropHunch(told || t ? "not in its words" : h.again === "no" ? "the second hearing" : "nobody can tell", true);
    hunchSure(h, "trust");   // no pen, no NAS, and somebody in front: the first hearing counts
  }
  function hunchSure(h, by) {
    const j = h.job, t = j ? j.text || j.hint : ""; h.sure = by; if (by !== "first") dbtUp(by === "trust" ? "trust" : "yes");
    log("her name is sure (" + by + ", " + (Date.now() - h.at) + " ms)"); mark("sure-" + by); S.cand = null;
    if (mustWrite()) {
      if (!silentNow() && capped()) return dropHunch("unanswered talks");
      if (silentNow()) { S.silw++; tellSilent(); } else S.oq++; h.wAt = Date.now(); if (!h.shown) faceCall("heard"); return hunchNow();
    }
    S.hunch = null; called(h.from, Object.assign(h.how, { doubt: false, sure: by, hunchMs: Date.now() - h.at, job: j, nameOnly: !moreThanName(nameRight(t || h.said)), nameBare: bareName(t || h.said), shown: h.shown }), t || h.said);
  }
  /** she is silent and somebody calls her: told so in writing, at once, again only after 20 min (Dec 22 he took it for a broken voice; Dec 23, 26 calls in a morning) */
  function tellSilent() {
    const at = Date.now(), k = window.Shush || {}; if (S.silTold && S.silTold.on === k.since && at - S.silTold.at < 20 * 60000) return;
    S.silTold = { on: k.since, at }; k.told = (k.told || 0) + 1; if (!writing()) WR.turns = [];
    showWritten("صوتي مقفول دلوقتي، فهكتبلكم. قولوا «فريدة انميوت» أو دوستين ورا بعض ويرجع.");
  }
  /** she answers in writing: his whole sentence first (he stopped, its words stand still), 8 s at most */
  function hunchWrite(h, t) {
    const now = Date.now(), j = h.job, still = j ? now - Math.max(j.newAt, h.wAt) : 0;
    if (j && now - h.wAt < HUNCH.writeMs) {
      if (!t && !pen.down && now - h.wAt < 2900) return;   // not a word of it yet: they come a second or two behind him (review: she answered the half the NAS had heard)
      if (!h.over) { if (still < (Ears.speaking ? 1600 : 700)) return; h.over = now; pen.end(Ears.n); }
      if (t && !j.text && now - h.over < 900) return;   // its final words, when they come soon
    }
    S.hunch = null; if (j) pen.drop(); log("her name, and no voice now: she answers in writing (" + S.silw + "." + S.oq + ")"); writeTalk(nameRight(t || h.said), true);
  }
  function dropHunch(why0, wrong) {
    const h = S.hunch; if (!h) { if (S.penJob && S.state === "idle") { S.penJob = null; pen.drop(); } return; }
    S.hunch = null; const j = h.job, t = j ? j.text || j.hint : ""; if (wrong && t && j.newN) S.looked = Math.max(S.looked, j.newN - Math.max(65, j.lagN));   // as far as its words surely reach: who calls her right after the TV isn't in them yet
    if (j) pen.drop();
    if (h.how.clear && words(t).length < 3) S.clearAt = Date.now();   // he may call again: that one counts
    if (wrong) { dbtUp("no"); S.wrongAt.push(Date.now()); if (words(t).length >= 3) S.talkAt = S.talkAt.concat(Date.now()).slice(-4); mark("not-her"); } log("nothing opened: " + why0);
  }
  /** build 22.4: 3 talks her name opened that nobody answered within the hour, and nobody in front: her name is not
   *  trusted until a face or a touch (a night's hum can't spend her day) */
  function capped() {
    S.nrAt = S.nrAt.filter((t) => Date.now() - t < (DRIVER ? 600000 : 3600000)); if (S.nrAt.length < NR_CAP) return false;   // (in the car ten minutes: he can't touch her while he drives)
    if (faceNow() || (!DRIVER && seenWithin(60000))) { S.nrAt = []; return false; }
    S.wc++; log("her name, but " + S.nrAt.length + " talks went unanswered this hour: a face or a touch first (" + S.wc + ")"); return true;
  }
  /** it is her name: her eyes say she heard (before the session is even asked for), the talk opens from just before it */
  function called(from, how, said) {
    const leave = () => { if (how.job) { pen.drop(); how.job = null; } };
    if (capped()) return leave(); if (singing()) singOff();
    // build 24 p3 (Dec 21 «كمّل الجزء التالت: تفهم وترد من غير نت»): no internet but her NAS hears her: a quick look
    // whether Google answers again; if not she answers from the house (houseAsk: the NAS + the Dynabook's model), in
    // her written lines AND aloud with the tablet's own offline voice when it has Arabic
    if (!how.shown) faceCall("heard");
    if (S.netDown && earsOn() && !placeAway()) {
      leave();
      netProbe().then(async (up) => {
        if (up) { S.netDown = false; mood(); S.called++; open(from, null, "her name", how); return; }
        S.ofl++; log("her name, no internet: she answers from the house (" + S.ofl + ")");
        let words = said;
        if (!words) {   // woken by her own ears (spot.js): his words once he stops, from her NAS's ears
          for (let i = 0; i < 40 && Ears.speaking; i++) await new Promise((r) => setTimeout(r, 200));
          try { const cut = trimWin(from, Ears.n), r = await earsCheck(cut.pcm, { from, to: Ears.n, near: true, at: Date.now() }); words = (r && (r.text || r.raw)) || ""; } catch (e) {}
        }
        writeTalk(words, true);
      });
      return;
    }
    if (why() === "backoff") { S.backoffTry = Date.now(); how.pastBackoff = true; }   // backing off: one try a minute (a failure keeps the backoff going; meanwhile she writes)
    S.called++;
    open(from, null, "her name", how); if (S.state === "idle") { leave(); noNetSaid(); }
  }


  // ---- build 24 (Dec 21, «local model عالتابلت … تتجاوب فجزء من الثانيه اول مايسمعوا اسمهم»): her own ears
  //      (spot.js) heard her name on the tablet: she wakes at once from the burst's start, says «نعم؟» in her own kept
  //      voice if he stops after her name, and her NAS still checks that burst (a «not her» is learnt, counted `spw`).
  function spotWake(hit) {
    const c = S.cand;
    if (!c || S.state !== "idle" || Math.abs(c.from - hit.burst) > 25 || (window.Shush && Shush.silent) || window.FaridaAsleep) return;
    if (S.tune.spot === false && hit.by !== "name") return;   // 24.7 (Dec 22: her name model has its own switch, namem)
    if (hit.by === "name" && !(S.tune.namem && !night())) return;   // Dec 22: only with his switch, never at night: his phone turned her own ears' wake off (they still learn; the NAS still hears her name)
    if (cutOff()) { if (faceNow() && Date.now() - (S.netSaid || 0) > NET_EAR_MS) noNetSaid(); return; }   // build 106: nobody else can hear her name now. Her own ears are wrong now and then: only with somebody in front of her, and once in three minutes
    const voice = (S.conf && S.conf.voice) || S.voice;
    S.spot++; S.spotC = { from: c.from, at: Date.now(), n: hit.n };
    S.spotYes = !!(window.Spot && Spot.hasYes(voice));
    S.wakeText = "";
    log("her name, heard on the tablet (" + Math.round((hit.n - c.from) * 20) + " ms into the burst)");
    wakeByName(c, { from: c.from, to: Ears.n, doubt: true });   // her NAS checks that burst too (spotVerify): no sound of hers before it says yes
    const said = S.spotYes;
    S.spotYes = false;
    if (!said || (S.state === "idle" && !S.hunch)) return;
    // «نعم؟» only when he stopped after her name (a whole ask goes straight to her answer)
    const t0 = Date.now(), look = () => {
      if ((S.state === "idle" && !S.hunch) || Date.now() - t0 > 2500) return;
      if (Ears.speaking || S.doubt || S.hunch) return void setTimeout(look, 100);   // Dec 22: not a sound before her name is sure
      if (Spot.yes()) { S.spotSaid++; S.aiAt = Date.now() + 700; }
    };
    setTimeout(look, 250);
  }
  /** the burst she woke on, to her NAS's ears anyway: her own ears learn either way */
  async function spotVerify(sc, to) {
    S.spotC = null;
    if (!earsOn() || !window.Spot) return;
    try {
      const cut = trimWin(Math.max(sc.from, Ears.oldest()), to), r = await earsCheck(cut.pcm, { from: sc.from, to, near: true, at: Date.now() });
      if (!r) return;
      if (r.name) { Spot.label(cut.from, to, true); if (S.hunch) { S.hunch.again = "yes"; hunchNow(); } else sure("nas"); }
      else { if (S.hunch) { S.hunch.again = "no"; hunchNow(); } S.again = "no"; S.spw++; Spot.wrongWake(cut.from, to); log("her own ears were wrong: the NAS heard «" + String(r.text || "").slice(0, 30) + "»"); }
    } catch (e) { /* the NAS couldn't: nothing learnt */ }
  }

  // ---- 22.5 (Dec 21, «لو الصوت بايظ تكتبلي الكلام تحت بنفس الطريقه دي ك نوع تاني من التواصل»): when her voice can't
  //      (today's minutes / talks used, Google's daily voice quota, Live backing off) she still hears him (her NAS ears'
  //      words) and answers in WRITTEN lines under her eyes, from a text model (the name check's flash-lite, the same key,
  //      no voice minutes), with the same tools. The lines come and go like talk; 45 s after her last line it is over, and
  //      her voice comes back by itself when why() is clear. The false-wake guards (strict ears, the cap) stay the same.
  const WR = { turns: [], at: 0, busy: false, n: 0, err: "", showing: false, q: [], fails: 0, loose: 0, rec: null };   // (loose: answers in a row to what was said without her name)
  const WR_KEEP_MS = 45000;
  const writing = () => !!WR.at && Date.now() - WR.at < WR_KEEP_MS;
  /** what is said without her name is for her only in a written talk. Silent (he is with people), only right after a question of hers:
   *  Dec 23, 52 written answers nobody had asked for. Build 107: with her voice only out of order it is nearly the same (Dec 25, 23:49: a child's homework words, 35 s apart, each got an
   *  answer): after a question of hers 15 s, after anything else 8 */
  const goesOn = () => writing() && WR.loose < (silentNow() ? 2 : 3) && (/[؟?]\s*$/.test(WR.last || "") ? Date.now() - WR.at < 15000 : !silentNow() && Date.now() - WR.at < 8000);
  /** what happened in a written talk, for the reader of `house farida talks`, like the voice's (Dec 23: 273 written answers in one morning, fed by the
   *  room and the TV, and not a line of it in the talks' list). Silent: when and what, never a word */
  function wrNote(code) { const r = WR.rec; if (r && r.tl.length < 240) r.tl.push(Math.max(0, Date.now() - r.t0) + " " + code); }
  function wrOver() {
    const r = WR.rec; if (!r || WR.busy || WR.showing || writing()) return;
    WR.rec = null; try { if (window.Mind) Mind.talked({ lines: r.quiet ? [] : r.tr, who: r.who, place: Mind.place(), mins: (WR.at - r.t0) / 60000, log: r.tl, t0: r.t0 }); } catch (e) { log("mind: " + e.message); }
  }
  function writeNote() {
    if (window.Shush && Shush.silent) return "\n\n(مهم: إنتي في وضع السكوت عشان هو في اجتماع أو مشغول: ممنوع أي صوت، فبتكلّميه كتابة بس: ردك بيتكتب سطور تحت عينيك على الشاشة. " +
      "اكتبي بالمصري، جملة أو اتنين قصيرين بس، من غير إيموجي ولا رموز. الأدوات شغالة عادي، بس ماتشغليش حاجة ليها صوت غير لو طلبها صراحة.)";
    return "\n\n(مهم: صوتك مش شغال دلوقتي، فبتكلّميه كتابة: ردك بيتكتب سطور تحت عينيك على الشاشة. اكتبي بالمصري، جملة أو اتنين قصيرين " +
      "بس، من غير إيموجي ولا رموز. الأدوات شغالة عادي. لو سألك عن صوتك قوليله إنه هيرجع لوحده.)";
  }
  async function writeTalk(said, fresh) {
    said = String(said || "").trim();
    if (window.FaridaAsleep) return false;
    const mt = window.FaridaMeet && !S.test ? FaridaMeet.asked(said) : ""; if (mt) { log("written: a meeting's " + mt); if (mt === "on") FaridaMeet.start("voice"); else FaridaMeet.show("voice"); return true; }   // build 85: nobody is asked: it begins, or its page is the answer
    if (!S.test && voiceSwitch(said) === "off") { log("written: her voice back"); voiceBack(); return true; }
    if (hushSaid(said)) { log("written: told to be quiet"); S.hushN = (S.hushN || 0) + 1; WR.turns = []; hushFor(); return true; }
    const sg = songIn(said); if (sg && !silentNow() && singNow(sg)) { log("written: a song"); WR.at = 0; return true; }   // build 91: her voice for a song needs no Google, and no internet
    const FS = window.FaridaSure, call = FS && FS.callOut ? FS.callOut(nameRight(said)) : "";   // build 86: «نادي على كريم», «اعملي أي صوت»: writing can't
    if (silentNow() && (call || sg || (FS && FS.aloud && FS.aloud(nameRight(said))))) { log("written: her voice was asked for"); WR.at = Date.now(); showWritten((call ? "مش هينفع أنادي وأنا على الصامت. " : "") + "قولوا «فريدة انميوت» أو المسوا وشي لمستين ورا بعض وصوتي يرجع"); return true; }
    const al = albumAsk(said); if (al) { log("written: her album"); WR.at = Date.now(); const l = FaridaAlbum.line(al), no = FaridaAlbum.go(al, "voice"); showWritten(no || l); return true; }
    if (call) { log("written: a call, with the tablet's own voice"); WR.at = Date.now(); showWritten(call); try { NAT && NAT.tts && NAT.tts(call) && S.oflSaid++; } catch (e) {} return true; }
    if (!S.conf || !S.conf.key) return false;   // 24.3: silent too (in writing)
    if (fresh && !writing()) WR.turns = [];
    WR.loose = fresh ? 0 : WR.loose + 1;
    if (!WR.rec) WR.rec = { t0: Date.now(), tr: [], tl: [silentNow() ? "0 open-written-silent" : "0 open-written"], who: window.Mind ? Mind.whoIds() : [], quiet: false };
    WR.rec.quiet = WR.rec.quiet || silentNow(); WR.at = Date.now();
    wrNote((fresh ? "named-" : "loose-") + words(said).length); if (said && window.MindCore) MindCore.addLine(WR.rec.tr, "he", said, Date.now());
    if (!said) { said = "(ناداك باسمك بس)"; }
    if (WR.busy) { WR.pend = said; return true; }
    WR.busy = true; WR.n++; try { NAT && NAT.stillTalking && NAT.stillTalking(); } catch (e) {}
    try { Face.set && Face.set("thinking", 4000); } catch (e) {}
    const ap = appAsk({ written: true }, said); if (ap) { wrNote("app"); FaridaApps.go(ap, "voice"); }
    WR.turns.push({ role: "user", parts: [{ text: (ap ? FaridaApps.line(ap) : lookAsked({}, said) || sureLine(said)) + said }] });
    if (WR.turns.length > 12) WR.turns.splice(0, WR.turns.length - 12);
    try {
      const t = T(), c = S.conf, voice = c.voice || S.voice;
      const sys = t.prompt(voice, c.lang, c.call) + here() + (window.Mind ? Mind.note() : "") + writeNote();
      const decl = ((t.tools("") || [])[0] || {}).functionDeclarations || [];
      for (let round = 0; round < 4; round++) {
        const j = await writeAsk(sys, decl);
        const cand = ((j.candidates || [])[0] || {}).content || { parts: [] }, parts = cand.parts || [];
        WR.turns.push({ role: "model", parts });
        const calls = parts.filter((p) => p.functionCall), text = parts.map((p) => p.text || "").join("").trim();
        if (text) { WR.last = text; dayTalk(WR.rec); showWritten(text); facesSaid(null, text); wrNote((WR.local ? "house-" : "wrote-") + words(text).length); if (WR.rec && window.MindCore) MindCore.addLine(WR.rec.tr, "she", text, Date.now()); }
        for (const p of calls) wrNote("tool-" + String(p.functionCall.name || "").slice(0, 24));
        if (text && WR.local && !window.FaridaAsleep && !(window.Shush && Shush.silent)) { try { NAT && NAT.tts && NAT.tts(text.replace(/[*_#`«»]/g, "")) && S.oflSaid++; } catch (e) {} }   // build 24 p3: aloud with the tablet's own voice
        if (WR.local && calls.length && calls.every((p) => LOCAL_TOOLS.includes(p.functionCall.name))) {   // night 1: a game with no internet
          const said = [];
          for (const p of calls) {
            let r; try { r = await tool({ id: uuid(), name: p.functionCall.name, args: p.functionCall.args || {} }); } catch (e) { r = null; }
            const say = r && r.say; if (say) { said.push(say); }
            if (window.FaridaAsleep || S.asleep) break;   // safety review: asleep meanwhile: nothing written or said
            if (say) { showWritten(say); if (!(window.Shush && Shush.silent)) { try { NAT && NAT.tts && NAT.tts(say) && S.oflSaid++; } catch (e) {} } }
          }
          // review: the history keeps a plain model line, never a call with no answer (Gemini would refuse the next ask)
          WR.turns.pop(); WR.turns.push({ role: "model", parts: [{ text: (said.join(" ") || "لعبنا") }] });
          S.oflGames = (S.oflGames || 0) + 1; break;
        }
        if (!calls.length || WR.local) break;
        const resp = [];
        for (const p of calls) {
          const fc = { id: p.functionCall.id || uuid(), name: p.functionCall.name, args: p.functionCall.args || {} };
          let r; try { r = await tool(fc); } catch (e) { r = { result: "حصلت مشكلة: " + String(e.message || e).slice(0, 80) }; }
          resp.push({ functionResponse: { name: fc.name, response: { result: (r && (r.result != null ? r.result : r.output)) != null ? String(r.result != null ? r.result : r.output) : "ok" } } });
        }
        WR.turns.push({ role: "user", parts: resp });
      }
      WR.fails = 0; WR.err = "";
    } catch (e) {
      WR.fails++; WR.err = String(e.code != null ? e.code : e.message || e).slice(0, 40);
      log("writing: " + WR.err); wrNote("fail-" + WR.err.replace(/[^A-Za-z0-9]+/g, "-").slice(0, 24));
      if (WR.fails <= 1) showWritten("مش قادرة أرد دلوقتي، جرب تاني كمان شوية");
    } finally {
      WR.busy = false; WR.at = Date.now();
      if (WR.pend) { const p = WR.pend; WR.pend = ""; writeTalk(p, false); }
    }
    return true;
  }
  /** build 24 p3: does Google answer at all now? (2.5 s) */
  async function netProbe() {
    const ac = new AbortController(), to = setTimeout(() => ac.abort(), DRIVER ? 9000 : 2500);
    try { await fetch("https://generativelanguage.googleapis.com/", { method: "HEAD", mode: "no-cors", cache: "no-store", signal: ac.signal }); return true; }
    catch (e) { return false; } finally { clearTimeout(to); }
  }
  // Dec 22 (seen on his tablet: one connection failed, and for 20 min she believed there was no internet: grey eyes, no ready
  // session, every written answer asked from the house): «no internet» is looked at again by itself, at once, 10 s, then a minute
  let netAt = 0, netN = 0;
  function netHeal() {
    if (!S.netDown) { netN = 0; return; }
    if (S.state !== "idle" || window.FaridaAsleep || Date.now() - netAt < (netN < 4 ? 10000 : 60000)) return;
    netAt = Date.now(); netN++;
    netProbe().then((up) => {
      if (!up) S.netGone = true;   // no internet at all (build 80): its waits go when it is back. Google there all along, and refusing: they stay
      else if (S.netDown && S.state === "idle") { S.netDown = false; log("the internet answers again"); if (S.netGone || (DRIVER && S.offNet)) netWaits(); S.netGone = false; mood(); }
    });
  }
  /** the waits a dead line left her go with it (build 80: opened with the Wi-Fi off on Dec 23, she kept them for minutes after it came back, and he
   *  closed and opened her to be heard). What Google itself refused (a quota, a day, a key) stays as it is */
  function netWaits() {
    if (S.offWhy === "backoff" && S.offNet) { S.offUntil = 0; S.offWhy = ""; S.fails = 0; } S.offNet = false; S.retryAt = 0; S.warmOff = 0; S.warmFails = 0;
    if (EARS.unreach || EARS.offNet) { EARS.offUntil = 0; EARS.unreach = 0; EARS.offNet = false; }   // (her NAS wasn't reached; what it refused itself stays too)
    if (S.checkErr === "0") { S.checkOff = 0; S.gate.errRun = 0; }
  }
  /** the tablet is on a network again (the page's own word, or the tablet's: Wifi.java) */
  let backT = 0, backAt = -1e9;
  function netBack(ms) {   // once for several words of it, and every 5 s at most while the line comes and goes
    clearTimeout(backT); backT = setTimeout(() => {
      backAt = Date.now(); netWaits(); if (window.FaridaAsleep) return;
      netAt = 0; netN = 0; netHeal(); clearTimeout(loadConf.t); loadConf.t = setTimeout(loadConf, 300); mood();
    }, Math.max(ms, backAt + 5000 - Date.now()));
  }
  if (window.addEventListener) window.addEventListener("online", () => netBack(500));
  /** Wifi.java (he said Dec 23 «لو برنامج فريده مفتوح لازم واي فاي»): "back" = it was off and she opened it; "stuck" = the tablet doesn't let her; "" = it is on again by itself */
  window.onWifi = (what) => {
    if (what !== "stuck") netBack(1500);
    if (!what || window.FaridaAsleep || (window.Lamp && Lamp.dark)) return;
    flashNote(what === "stuck" ? "الواي فاي مقفول ومش عارفة أفتحه: افتحوه من إعدادات التابلت" : "الواي فاي كان مقفول، فتحته تاني", what === "stuck" ? 20000 : 5000);
  };
  /** build 24 p3: an answer from the house when Google can't be reached: her NAS (farida/think) understands the words its
   *  ears wrote and answers from what it knows (time, the house, the line) or the Dynabook's model; the same shape as
   *  Gemini's answer (text only), so writeTalk goes on the same way */
  const LOCAL_TOOLS = ["rps", "count_fingers", "hide_seek", "make_faces"];
  /** cycle 30: what the tablet answers by itself, no internet and no NAS: the time, the date, the prayer times (prayer.js
   *  computes them here). Prayer questions never go to the house (it doesn't know them). {text, prayer} or null */
  function localAnswer(said) {
    const t = String(said || "").replace(/[\u064b-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه");
    const P = window.Prayer, now = new Date();
    // review: a prayer word alone, or with a time cue (امتى / الساعة / فاضل / أذان / صلاة / مواعيد); «عاصمة المغرب» or
    // «عملت العشا» are no prayer questions
    const PW = "(الفجر|الضهر|الظهر|العصر|المغرب|العشاء|العشا)", E = "(\\s|$|[؟?.،,!])";
    const word = new RegExp("(^|\\s)(ال|لل|عال|ع\\s*ال|لل)(فجر|ضهر|ظهر|عصر|مغرب|عشاء|عشا)" + E).test(t), alone = new RegExp("^\\s*(فريد[هة]\\s*)?" + PW + "\\s*[؟?]?\\s*$").test(t);
    const cue = /امتى|الساعه|فاضل|باقي|اذان|الاذان|صلا[ةه]|الصلوات|مواعيد/.test(t);
    if (P && P.answer && (/هجري/.test(t) || /مواعيد\s*الصلا|الصلا[ةه]\s*(الجايه|امتى)|اذان/.test(t) || (word && (cue || alone)))) {
      const nm0 = (t.match(/(فجر|ضهر|ظهر|عصر|مغرب|عشاء|عشا)/) || [])[1], nm = nm0 && "ال" + nm0;   // «للمغرب» = المغرب
      const which = /هجري/.test(t) ? "hijri" : /(^|\s)(كل|كلها|مواعيد)(\s|$)/.test(t) ? "all" : nm || "next";
      try { const a = P.answer({ which, day: /بكر[ةه]/.test(t) ? "tomorrow" : "today" }, now); if (a) return { text: a, prayer: true }; } catch (e) {}
    }
    if (/الساعه\s*(كام|كم)|كام\s*الساعه|الوقت\s*كام/.test(t)) {
      const h = now.getHours(), part = h < 12 ? "الصبح" : h < 15 ? "الضهر" : h < 18 ? "العصر" : "بالليل";
      return { text: "الساعة " + (h % 12 || 12) + ":" + String(now.getMinutes()).padStart(2, "0") + " " + part + "." };
    }
    if (P && P.gregorian && /النهارده\s*(ايه|كام|يوم)|التاريخ|انهي\s*يوم|يوم\s*ايه/.test(t)) {
      let h = ""; try { h = " و" + P.hijri(now).text + " هجري"; } catch (e) {}
      return { text: "النهارده " + P.gregorian(now) + h + "." };
    }
    return null;
  }
  async function houseAsk() {
    const turns = WR.turns.filter((t) => t.parts && t.parts.some((p) => p.text)).slice(-8)
      .map((t) => ({ r: t.role === "model" ? "m" : "u", t: t.parts.map((p) => p.text || "").join(" ").replace(/^(?:\([\s\S]*?\)\n\n)+/, "").slice(0, 400) }));   // (his words only: the note beside them is for Google)
    const said = (turns.filter((x) => x.r === "u").slice(-1)[0] || {}).t || "", loc = localAnswer(said);
    S.oflAsk = (S.oflAsk || 0) + 1;   // review: «asked» counted here, with every answer from the house or the tablet
    const mine = () => { WR.local = true; S.oflOk++; S.oflBy = "tablet"; S.oflMine = (S.oflMine || 0) + 1; return { candidates: [{ content: { role: "model", parts: [{ text: loc.text }] } }] }; };
    if (loc && loc.prayer) return mine();
    let r;
    try { r = await nasPost("farida/think", { turns, name: aiName(), call: window.FaridaKid && FaridaKid.on ? FaridaKid.call() : (S.conf && S.conf.call) || "", place: placeAway() ? "away" : "home" }, 30000); }
    catch (e) { if (loc) return mine(); throw e; }   // cycle 30: no house either: what she knows herself
    if ((!r || typeof r.text !== "string") && loc) return mine();
    if (!r || typeof r.text !== "string") throw Object.assign(new Error("the house gave no answer"), { code: 503 });
    WR.local = true; S.oflOk++; S.oflBy = String(r.by || "").replace(/[^a-z0-9]/gi, "").slice(0, 12);
    // night 1: her own games need no internet: the house names one, she plays it here (LOCAL_TOOLS)
    if (LOCAL_TOOLS.includes(r.tool)) return { candidates: [{ content: { role: "model", parts: [{ functionCall: { name: r.tool, args: { action: "play" } } }] } }] };
    return { candidates: [{ content: { role: "model", parts: [{ text: r.text }] } }] };
  }
  async function writeAsk(sys, decl) {
    WR.local = false;
    if (S.netDown && earsOn()) { if (!(await netProbe())) return houseAsk(); S.netDown = false; mood(); }
    try { return await writeAsk0(sys, decl); }
    catch (e) { if ((e.code === 0 || S.netDown) && earsOn()) { S.netDown = true; return houseAsk(); } throw e; }
  }
  /** no thinking before it answers. Dec 23: the newer models refuse a budget of 0 (400) and take a level instead */
  const noThink = (m) => (/2\.\d/.test(m) ? { thinkingBudget: 0 } : { thinkingLevel: "minimal" });
  async function writeAsk0(sys, decl) {
    const fails = [];
    for (const m of checkModels()) {
      const g = CHECK.plain[m] ? { temperature: .7, maxOutputTokens: 1024 } : { temperature: .7, maxOutputTokens: 300, thinkingConfig: noThink(m) };
      const body = { systemInstruction: { parts: [{ text: sys }] }, contents: WR.turns, generationConfig: g };
      if (decl.length) body.tools = [{ functionDeclarations: decl }];
      const ac = new AbortController(), to = setTimeout(() => ac.abort(), S.netSlowAt && Date.now() - S.netSlowAt < 5 * 60000 ? 8000 : 15000);   // night 1: a slow line goes to the house sooner
      let r;
      try { r = await gemPost(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(S.conf.key)}`, JSON.stringify(body), ac.signal); }
      catch (e) { throw Object.assign(new Error("no internet"), { code: 0 }); }
      finally { clearTimeout(to); }
      if (r.ok) return await r.json();
      fails.push(r.status);
      if (r.status === 400 && !CHECK.plain[m]) { CHECK.plain[m] = true; }   // a model that must think: plain next time
    }
    throw Object.assign(new Error("http " + fails.join(",")), { code: fails[fails.length - 1] || 0 });
  }
  /** her written words: a sentence at a time under her eyes, held for reading, then gone */
  function showWritten(text) {
    const parts = String(text).replace(/[*_#`]/g, "").split(/(?<=[.!؟?\n])\s+/).map((x) => x.trim()).filter(Boolean);
    for (const p of parts) for (let i = 0; i < p.length; i += 110) WR.q.push(p.slice(i, i + 110));
    if (!WR.showing) nextWritten();
  }
  function nextWritten() {
    const line = WR.q.shift();
    if (!line || window.FaridaAsleep) { WR.showing = false; WR.q.length = 0; note(""); return; }
    WR.showing = true; WR.lines = (WR.lines || 0) + 1;
    note(line); const el = $("note"); if (el) el.classList.add("say");
    try { Face.talk && Face.talk(.5); } catch (e) {}
    setTimeout(() => { const e2 = $("note"); if (e2) e2.classList.remove("say"); note(""); setTimeout(nextWritten, 450); }, Math.max(2500, Math.min(9000, 1500 + 70 * line.length)));
    WR.at = Date.now();
  }

  // ---- her ears on the NAS
  function b64(u) {
    let bin = "";
    for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function pcmB64(pcm) { return b64(new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.length * 2)); }
  /** G.711 mu-law (8 bits a sample: half of pcm16 on her line; the NAS's ears know it from hear v2) */
  function ulaw(pcm) {
    const u = new Uint8Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) {
      let s = pcm[i], sign = 0;
      if (s < 0) { s = -s; sign = 0x80; }
      if (s > 32635) s = 32635;
      s += 0x84;
      let exp = 7;
      for (let m = 0x4000; (s & m) === 0 && exp > 0; m >>= 1) exp--;
      u[i] = ~(sign | (exp << 4) | ((s >> (exp + 3)) & 0x0f)) & 0xff;
    }
    return u;
  }
  const useUlaw = () => !EARS.noUlaw && (EARS.v >= 2 || !!(S.conf && S.conf.hear && S.conf.hear.v >= 2));
  /** the window without its clear silence at both ends (0.3 s kept each side, never under 1.5 s): less to send and to write */
  function trimWin(from, to) {
    const pcm = window.Ears ? Ears.frames(from, to) : new Int16Array(0), n = Math.floor(pcm.length / 320);
    from = to - n;
    if (n <= 75) return { from, to, pcm };
    const fl = (window.Ears && isFinite(Ears.floorDb) ? Ears.floorDb : -60) + 3;
    const loud = (i) => { let sq = 0; for (let k = i * 320, e = k + 320; k < e; k++) { const v = pcm[k] / 32768; sq += v * v; } return 20 * Math.log10(Math.max(Math.sqrt(sq / 320), 1e-5)) >= fl; };
    let a = 0, b = n - 1;
    while (a < n && !loud(a)) a++;
    if (a >= n) return { from, to, pcm };
    while (b > a && !loud(b)) b--;
    let s = Math.max(0, a - 15), e = Math.min(n, b + 16);
    if (e - s < 75) { s = Math.max(0, Math.min(s - ((75 - (e - s)) >> 1), n - 75)); e = Math.min(n, s + 75); }
    return { from: from + s, to: from + e, pcm: pcm.subarray(s * 320, e * 320) };
  }
  async function earsCheck(pcm, w) {
    const M = window.Mind, keep = !!(M && M.keepHeard());   // build 20: at home her ears also feed her memory (the NAS keeps the words in memory only)
    const u = useUlaw();
    const body = u ? { ulaw: b64(ulaw(pcm)), fmt: "ulaw" } : { pcm: pcmB64(pcm instanceof Int16Array ? pcm : Int16Array.from(pcm)) };
    Object.assign(body, { v: 2, hot: aiName(), strict: !(faceNow() || seenWithin(STRICT_MS)), keep, who: keep ? M.whoIds() : [], wait: CHECK.hearMs });
    try { const d = window.Ears && Ears.rawDb ? Ears.rawDb(w.from, w.to) : null; if (d != null && Ears.rawFloor != null) body.near = Math.round(d - Ears.rawFloor); if (window.Ears && w.to > 0) body.ago = Math.max(0, Ears.n - w.to) * 20; } catch (e) {}   // Dec 31: how near he is to THIS device: with two of her in the room the nearest answers (farida_one.py)
    try { if (NAT && NAT.micNow && EARS.ok % 10 < 2) body.mic = String(NAT.micNow()).slice(0, 120); } catch (e) {}   // and which of the phone's mics Android gives her (his rule: the best mic, on every phone)
    w.ulaw = u;
    const t0 = Date.now();
    const r = await nasPost("farida/hear", body, CHECK.hearMs, { grace: 1500, late: (code) => { if (code > 0) EARS.last = Date.now(); } });
    EARS.last = Date.now(); EARS.run503 = 0; EARS.unreach = 0;
    S.emx.push(Date.now() - t0); if (S.emx.length > 20) S.emx.shift();
    if (r && +r.v >= 2) EARS.v = 2;
    else if (u) { EARS.noUlaw = true; EARS.v = 0; log("ears: mu-law not taken by this NAS, pcm16 from now on"); }
    if (r && r.stale) { Q.qd++; log("ears: the NAS took it too late (stale)"); return null; }
    // an answer with no written words in it (an older NAS that doesn't know farida/hear yet) is no hearing: Gemini's check
    if (!r || typeof r.text !== "string") throw Object.assign(new Error("the NAS's ears gave no words"), { code: 502 });
    EARS.ok++;
    // away her NAS is reached over the internet (Tailscale): its answer says the line works, so a «no internet» left by
    // Google's check is over (else her eyes stayed grey while she heard fine); at home the LAN says nothing about it
    if (S.netDown && placeAway()) { S.netDown = false; mood(); }
    return { text: r.text, raw: typeof r.raw === "string" ? r.raw : "", name: r.name === true, v: +r.v || 0, why: typeof r.why === "string" ? r.why : "", maybe: r.maybe === true, sure: typeof r.sure === "boolean" ? r.sure : undefined, hit: typeof r.id === "string" ? r.id : "", clear: r.clear === true, oncall: r.oncall === true, local: true };
  }
  /** what a failed farida/hear means: "busy" (the NAS is there, only slow: never deafness), "retry" (this window once
   *  more), "off" (her ears are off a while: Google's check may take this window) */
  function earsFailed(e, w) {
    const now = Date.now(), code = e && e.code;
    let out;
    EARS.fail++;
    if (code === -1 || code === 504) {   // no answer in time / the NAS says it's busy
      S.eto++;
      if (code === 504 || now - EARS.last < 120000) out = requeue(w, 0) ? "retry" : "busy";
      else { EARS.offUntil = now + 30000; out = "off"; }
    } else if (code === 0) {   // never reached: once more a second later, then off for 30 s
      S.eer++; EARS.unreach++;
      if (EARS.unreach < 2) out = requeue(w, 1000) ? "retry" : "busy";
      else { EARS.unreach = 0; EARS.offUntil = now + 30000; EARS.offNet = true; out = "off"; }
    } else if (code === 503) {   // her ears are down or starting: off for a minute the second time in a row
      S.eer++; EARS.run503++;
      if (EARS.run503 >= 2) { EARS.run503 = 0; EARS.offUntil = now + 60000; EARS.offNet = false; out = "off"; } else out = "busy";
    } else if (code === 400 && w.ulaw) {   // this NAS doesn't take mu-law after all: pcm16, the same window once more
      S.eer++; EARS.noUlaw = true; EARS.v = 0; out = requeue(w, 0) ? "retry" : "busy";
    } else {   // no such endpoint / no words / an error of the NAS: off for 2 min, Google's check meanwhile
      S.eer++; EARS.offUntil = now + 2 * 60000; EARS.offNet = false; out = "off";
    }
    log("ears on the NAS: " + String((e && e.message) || e).slice(0, 80) + " (" + code + "): " + out);
    return out;
  }

  // ---- Google's check (only while her ears are off)
  function wavB64(pcm) {
    const n = pcm.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const w = (o, str) => { for (let i = 0; i < str.length; i++) v.setUint8(o + i, str.charCodeAt(i)); };
    w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
    new Int16Array(buf, 44).set(pcm);
    return b64(new Uint8Array(buf));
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
      GEM.cb[id] = (code, text, err) => code > 0 ? ok(resp(code, text || "")) : no(Object.assign(new Error(err || "no answer"), { name: code === -1 ? "AbortError" : "native" }));
      if (signal) signal.addEventListener("abort", () => { if (GEM.cb[id]) { delete GEM.cb[id]; no(Object.assign(new Error("timeout"), { name: "AbortError" })); } });
      try { N.gemPost(id, url, body, CHECK.timeout); } catch (e) { delete GEM.cb[id]; no(e); }
    });
  }
  async function googleCheck(pcm) {
    const now = Date.now();
    S.lastCheck = now; S.checks++; S.checkTimes.push(now);
    { const b = budget(); b.checks++; saveBudget(b); }   // build 20: only Google's checks count to its daily share, the NAS's ears are free
    const nm = aiName(), lat = nm === "فريد" ? "Farid" : "Farida";
    const ask = `Recording from a room in an Egyptian home (Egyptian Arabic, maybe some English). The home assistant is called «${nm}» (${lat}). ` +
      `Write what is said, in the letters of its language, and whether someone says her name «${nm}» (calls her, e.g. «يا ${nm}» or «${nm} …»). ` +
      `Answer JSON only: {"text": "...", "called": true or false}. No clear words: {"text": "", "called": false}.`;
    const parts = [{ inlineData: { mimeType: "audio/wav", data: wavB64(pcm) } }, { text: ask }];
    const fast = { temperature: 0, maxOutputTokens: 200, responseMimeType: "application/json" };
    // build 9: a model that only works thinking refuses a budget of 0 with a 400: the same model once more without the
    // optional fields (room for its thoughts), remembered for the day; build 23: a 400 again = that model is skipped today
    const plain = { temperature: 0, maxOutputTokens: 2048, responseMimeType: "application/json" };
    const fails = []; let last429 = null;
    for (const m of checkModels()) {
      let r, g = CHECK.plain[m] ? plain : Object.assign({ thinkingConfig: noThink(m) }, fast), why = "";
      for (;;) {
        const ac = new AbortController(), to = setTimeout(() => ac.abort(), CHECK.timeout + 1500);   // Java's own timeout comes first
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(S.conf.key)}`;
        const body = JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: g });
        try { r = await gemPost(url, body, ac.signal); }
        catch (e) { throw Object.assign(new Error("no internet: " + String((e && (e.name + " " + e.message)) || e).slice(0, 120)), { code: 0, timeout: !!(e && e.name === "AbortError") }); }
        finally { clearTimeout(to); }
        if (r.status !== 400) break;
        why = ""; try { why = String(await r.clone().text()).replace(/\s+/g, " "); } catch (e) {}
        if (/api.?key/i.test(why)) break;   // a refused key, not the model
        if (g === plain) { skipModel(m, "400"); break; }
        CHECK.plain[m] = true; g = plain;
      }
      if (!r.ok) {
        // build 15: every model's refusal is kept (the 429 named only the last one, Dec 20), and a 429 on one model tries
        // the next (each model has its own free quota)
        if (r.status !== 400) { why = ""; try { why = String(await r.text()).replace(/\s+/g, " "); } catch (e) {} }
        fails.push(m.replace(/^gemini-/, "") + ":" + r.status + (r.status === 404 ? "" : " " + why.slice(0, 70)));
        if (r.status === 404) { skipModel(m, "404"); continue; }
        if (r.status === 429) { last429 = last429 || { daily: /per.?day|PerDay|daily/i.test(why) }; continue; }
        if (r.status === 400 && !/api.?key/i.test(why)) continue;   // skipped for today: the next one
        throw Object.assign(new Error("http " + fails.join(" | ")), { code: r.status, key: r.status === 403 || /api.?key/i.test(why) });
      }
      const j = await r.json(), txt = (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map((p) => p.text || "").join("");
      let o = {}; try { o = JSON.parse(txt.replace(/^```(?:json)?\s*|\s*```$/g, "")); } catch (e) { o = { text: txt, called: false }; }
      return { text: String(o.text || ""), raw: "", name: o.called === true, local: false };
    }
    if (last429) throw Object.assign(new Error("http " + fails.join(" | ")), { code: 429, daily: last429.daily });
    throw Object.assign(new Error("no model: " + fails.join(" | ")), { code: 404 });
  }
  function googleFailed(e) {
    const G = S.gate, now = Date.now(), away = placeAway();
    S.checkErr = String(e.code != null ? e.code : e.message);
    S.checkWhy = String(e.message || "").slice(0, 400);   // build 12: the real reason, for her report
    G.errRun++; G.st = "e" + S.checkErr;
    if (e.code === 0) {
      // build 23: the NAS answered in the last 2 min = the line works, only Google didn't: not «no internet»
      if (now - Math.max(S.nasSeen || 0, EARS.last || 0) > 120000 && !(DRIVER && e.timeout)) S.netDown = true;   // (his car: a slow answer is no cut line)
      S.checkOff = now + 30000;
      if (away && e.timeout) S.gOffUntil = now + 3600000;   // at work a slow Google costs his data for nothing: an hour
    } else if (e.code === 429) {
      S.checkOff = now + (e.daily ? 30 * 60000 : 60000);   // the minute's share: back in a minute
      if (away) S.gOffUntil = now + 3600000;
    } else S.checkOff = now + 30 * 60000;   // no model left today / a refused key
    if (G.errRun >= CHECK.errRunMax) S.checkOff = Math.max(S.checkOff, now + 10 * 60000);
    const path = hearPath();
    log("check failed (" + S.checkErr + "): now " + path);
    if (G.errRun === CHECK.errRunMax) {
      const next = { ears: "her ears on the NAS", google: "Google's check", live: "the gated Live fallback", deaf: "nothing (a tap still opens a talk)" }[path] || path;
      try { window.FaridaDiag && FaridaDiag.add("name check", "Google's check failed " + G.errRun + "x (" + S.checkErr + (S.checkWhy ? " " + S.checkWhy : "") + "): her name is heard now by " + next); } catch (x) {}
    }
    mood();
  }
  /** when Google's next check may run (ms from now): 1 s after the last one (6 s with nobody around and no voice at her),
   *  and ≤ 12 in any minute */
  function checkWait(now, near) {
    S.checkTimes = S.checkTimes.filter((t) => now - t < 60000);
    let w = Math.max(0, S.lastCheck + (!near && isLonely() ? CHECK.lonelyGapMs : CHECK.googleGapMs) - now);
    if (S.checkTimes.length >= CHECK.perMin) w = Math.max(w, S.checkTimes[0] + 60000 - now);
    return w;
  }
  /** tests / by hand: one window [from, to) of the ring offered as a burst's (the policy first, then the queue) */
  function check(from, to, o) {
    o = o || {};
    const c = { id: "t" + (++S.bursts), from, next: Infinity, lastTo: to, wins: 1, token: false, sent: false, ended: true };
    return offer({ c, from, to, at: Date.now(), near: o.near != null ? !!o.near : nearOf(from, to), face: faceNow() });
  }

  // a tap on her face: she wakes for him and says a short «أيوه؟»
  // 24.16 (Dec 21, he said: «لما ادوس علي اللي تحت الشمال … اللي فيه عدد الدقايق و المايك يعمل mute للميكروفون بحيث
  // فريده متسمعش حاجه … و كل ما ادوس تقفل او تفتح المايك»): a tap on the minutes chip closes her mic (her ears take
  // nothing: no name, no talk, nothing to Gemini or the NAS) and a tap opens it again; kept across a restart
  // (`faridaMicOff`); a talk open at that moment ends. Heartbeat `mut` = closed now (1/0) . taps today . minutes it has been closed.
  // Build 79 (Dec 23, he said: «فريده بتسمع اسمها كتير جدا و مش بتطلع علامه الودان / معني كده انها لسه مش بتميز اسمها او بتهنج او في مشكله»):
  // one touch of that little chip had closed it at 16:40, it stayed closed over an update, and for three hours nothing said so: she greeted
  // people, asked them questions and heard nobody. Now a closed mic can't be missed: a crossed-out ear beside her eyes and a big
  // button (ear.js), his phone knows it and opens it (`mic_on`), and she calls no child and asks no question she couldn't hear the answer of.
  const MUTE_KEY = "faridaMicOff", MUTE_AT = "faridaMicAt", MUTE_BY = "faridaMicBy";
  /** Dec 31 (his rule: a tap on a top-left button shows no other notice anywhere, its own light is the only sign): closed by that button, over a restart too. By his phone, his voice, his order: the ear and the big button say it as before */
  const micByBtn = () => { try { return micShut() && localStorage.getItem(MUTE_BY) === "b"; } catch (e) { return false; } };
  const micShut = () => !!(window.Ears && Ears.muted);
  function micFor() { let t = 0; try { t = +localStorage.getItem(MUTE_AT) || 0; } catch (e) {} return micShut() && t ? Math.max(0, Date.now() - t) : 0; }
  function micMute(off, quiet, by) {
    if (!window.Ears) return false; if (!off && window.FaridaKid && FaridaKid.no && FaridaKid.no("mic")) return false;   // (closed from his phone: opened there)
    Ears.muted = !!off; S.mutN = (S.mutN || 0) + (quiet ? 0 : 1); if (!quiet) S.mutTold = false;
    try {
      if (!quiet) { if (off && / button$/.test(by || "")) localStorage.setItem(MUTE_BY, "b"); else localStorage.removeItem(MUTE_BY); }
      if (!off) { localStorage.removeItem(MUTE_KEY); localStorage.removeItem(MUTE_AT); }
      else { localStorage.setItem(MUTE_KEY, "1"); if (!quiet) localStorage.setItem(MUTE_AT, String(Date.now())); }
    } catch (e) {}
    if (off) dropHunch("mic closed"); if (off && S.state !== "idle") close("mic closed");
    minutes();
    if (!quiet) { log("mic " + (off ? "closed" : "opened") + " by " + (by || "a tap")); flashNote(off || / button$/.test(by || "") ? "" : "فتحت المايك: رجعت أسمع", 4000); try { Face.set(off ? "sleepy" : "curious", 1500); } catch (e) {} }
    try { if (window.EarSign) EarSign.look(); } catch (e) {}
    return true;
  }
  /** a hello while her mic is closed: no question (she can't hear the answer), and once for each time it is closed (`ask`) she asks for it to be opened */
  function shutKick(kick, ask) {
    const extra = "\n(المايك بتاعك مقفول دلوقتي، فمش هتسمعي رد: ماتسأليش أي سؤال، تحية قصيرة بس." + (ask && !micByBtn() ? " وقولي في آخرها إن المايك مقفول ومش سامعة حد، ويلمسوا الودن اللي على الشاشة عشان يفتحوه." : "") + ")";
    const add = (t) => String(t || "") + extra; return kick && typeof kick === "object" ? Object.assign({}, kick, { text: add(kick.text), again: null }) : add(kick);
  }
  function muteHook() {
    const el = $("mins"); if (!el || el._mute) return; el._mute = 1;
    try {
      if (localStorage.getItem(MUTE_KEY) === "1") {
        // closed by a build before 79, when nothing on her screen said it: opened, once (he wants her to hear her name; from now on he sees it)
        if (!(+localStorage.getItem(MUTE_AT) > 0)) { localStorage.removeItem(MUTE_KEY); log("mic: closed since an older build, opened with this one"); }
        else micMute(true, true);
      }
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", muteHook); else setTimeout(muteHook, 0);
  // ---- build 94 (he said Dec 24: «فريده نايمه و مش عايزه تصحي لما بنادي او المس الشاشه»): asleep (after a goodbye, by herself with nobody there, half asleep, the lamp
  //      out), ANY touch anywhere wakes her at once, however it is made. Only a short, still tap opened a talk: a press of half a second, a stroke, a whole hand opened
  //      her eyes and nothing more (after a goodbye not even that), and two taps, the way one wakes somebody, put her into her silence. Now her eyes open under the
  //      finger, and she answers as it lifts, or after .6 s when it stays. Two fingers that stay are the meeting's (meet.js); silent = her eyes only, two taps give her her voice back
  //      (Fable:) and when nobody was seen for a minute (a night, a dark room) only what a finger does opens her voice, a short and narrow touch, twice an hour unanswered at the most: a sleeve,
  //      a cat, a touch the charger makes up opens her eyes and nothing more
  const WOKE = { stayMs: 600, farPx: 25, tapMs: 1500, seenMs: 60000, times: 2 }, tp = S.tp = { n: 0, open: 0, woke: 0, none: 0, why: "-" };   // (tp: touches . talks they opened . times they woke her . those that did nothing, and why the last one: heartbeat `tap`)
  let woke = null;
  const looksAsleep = () => !!(S.asleep || (window.Face && (Face.drowsy || Date.now() - (Face.wokeAt || 0) < 80)) || (window.Lamp && Lamp.dark));   // (app.js heard this finger first and her own sleep is over already)
  const tapNone = (w) => { tp.none++; tp.why = String(w || "no").replace(/[^a-z]/g, "").slice(0, 8) || "no"; };
  /** a touch that is for her: the talk opens. When it can't, she shows why, each time: a touch never does nothing */
  function touchOpens() {
    if (micShut()) { tapNone("mic"); try { EarSign.nudge(); } catch (e) {} return false; }   // build 79: never «أيوه؟» with nobody listening (the ear and the button say why)
    // 24.5: a tap right after a voice at her that the NAS called «not her»: he had called her (learnt, `miss`)
    try { if (window.Spot && Spot.missed && Spot.missed(8000)) S.miss = (S.miss || 0) + 1; } catch (e) {}
    if (offLine() && noNetSaid()) { tapNone("net"); lastMood = "?"; mood(); return false; }   // (no Wi-Fi at all: nothing to try)
    open(null, TAP, "tap"); if (S.state !== "idle") { tp.open++; return true; } noNetSaid();
    tapNone(why() || "no"); lastMood = "?"; mood(); return false;
  }
  // ---- build 106 (Dec 25, 22:20, he said «لما النور بيبقى قاطع … فريدة اللي ع التابلت ما بتعرفش [ترد]، إيه السبب؟»): with the power off the router is off too, and with it both of the ways she
  //      thinks by: Google (the internet) and the house (the same Wi-Fi). She has no mobile line of her own (his phone has). She was silent, with a small line under her eyes; now she SAYS it, in
  //      her own voice, kept on the tablet: that there is no internet, and that his phone's hotspot brings her back. Only to somebody who touched her or called her, never by herself
  const NET_SAY_MS = 15000, NET_EAR_MS = 3 * 60000;
  /** neither Google nor the house can be reached */
  const cutOff = () => (S.netDown || offLine()) && !(!offLine() && earsOn() && !placeAway());
  function noNetSaid() {
    const K = window.FaridaKept, now = Date.now(); if (!cutOff() || S.test || S.state !== "idle" || readyNo() || micShut() || singing() || solo() || now - (S.netSaid || 0) < NET_SAY_MS) return false;
    if (netByHouse()) { S.netSaid = now; log("Google doesn't answer, and the house does"); lastMood = "?"; mood(); return false; }   // (never her «no internet, maybe the power is off» then)
    const x = K && K.pick("net-out"); if (!x) return false; S.netSaid = now; S.netSays = (S.netSays || 0) + 1; log("no internet and no house: she says so");
    // (one connection that failed is no power cut: where the tablet has a network, Google is looked at first)
    (offLine() ? Promise.resolve(false) : netProbe()).then((up) => { if (!up) return K.pcm(x); S.netDown = false; S.netSaid = 0; S.netSays--; log("no: Google is there"); return null; }).then((p) => { if (!p || !cutOff() || S.state !== "idle" || readyNo()) return; K.said(x); return soloSay({ t: x.t, pcm: p, at: now, mine: () => true }); }).catch((e) => log("no net: " + e.message)); return true;
  }
  const someone = () => faceNow() || seenWithin(WOKE.seenMs);
  function wokeTalk() {
    const w = woke; if (!w || w.done) return; w.done = true; clearTimeout(w.t);
    if (S.state !== "idle" || window.FaridaAsleep || silentNow() || (window.FaridaMeet && FaridaMeet.on)) return;
    if (!someone()) { S.nrTap = S.nrTap.filter((t) => Date.now() - t < 3600000); if (w.wide || w.many || w.far || Date.now() - w.at > WOKE.tapMs || S.nrTap.length >= WOKE.times) return tapNone("eyes"); }
    touchOpens();
  }
  function wakeTouch(e) {
    const id = e.pointerId, el = e.target, F = window.FaridaSongs; if (e.isPrimary && woke) woke.ids.clear();   // (Fable: a lift that got lost never leaves her deaf to every tap after it)
    if (woke && woke.ids.size && !e.isPrimary) { woke.ids.set(id, [e.clientX, e.clientY]); woke.many = true; return; }
    if (S.state !== "idle" || window.FaridaAsleep || !window.Face || Face.stub || !looksAsleep() || (el && el.closest && el.closest("#ver"))) return;   // (his hidden kill switch wakes nobody: build 23)
    tp.woke++; Face.wokeAt = Date.now(); if (window.Shush && !silentNow()) Shush.wokeAt = Date.now();
    if (S.asleep) { S.asleep = false; S.sleepWhy = ""; S.byeFace = 0; log("awake (a touch)"); } else Face.seen("touch"); eyes();
    woke = { ids: new Map([[id, [e.clientX, e.clientY]]]), far: false, many: false, wide: (e.width || 0) > 70 && (e.height || 0) > 70, at: Date.now(), end: 0, t: 0,
      done: !!(F && (F.on || Date.now() < (F.till || 0))) || !Face.full || !(el && (el.id === "face" || el === document.body || el === document.documentElement)) };   // a button, a card, the minutes (they shut her mic), or the clock is up: her eyes open, and that thing does its own; the finger that ends a song is the song's
    woke.t = setTimeout(() => { if (woke && woke.ids.size === 1 && !woke.many && !woke.far && someone()) wokeTalk(); }, WOKE.stayMs);
  }
  function wakeMove(e) { const p = woke && woke.ids.get(e.pointerId); if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) > WOKE.farPx) woke.far = true; }
  function wakeLift(e) { if (!woke || !woke.ids.delete(e.pointerId) || woke.ids.size) return; woke.end = Date.now(); if (e.type === "pointercancel") { if (!woke.done) { woke.done = true; clearTimeout(woke.t); tapNone("eyes"); } return; } wokeTalk(); }
  addEventListener("pointerdown", (e) => { try { wakeTouch(e); } catch (x) { log("a touch: " + x.message); } }, true);
  addEventListener("pointermove", wakeMove, true); for (const k of ["pointerup", "pointercancel"]) addEventListener(k, wakeLift, true);
  /** her eyes shut for long while she is awake: nothing of hers does that for more than a few seconds (her games and a meeting apart). Opened, and the house is told what held them */
  setInterval(() => {
    if (!window.Face || !Face.shutFor || Face.shutFor() < 12000 || S.asleep || Face.sleeping || Face.dozing || Face.meeting || window.FaridaAsleep || (window.FaridaGames && FaridaGames.busy) || (window.Rps && Rps.busy)) return;
    const f = Face.touches ? Face.touches() : {}; if (window.FaridaDiag) FaridaDiag.add("eyes", "shut for 12 s while awake (" + (f.peek ? "a hand" : Face.shut ? "held" : Face.expression) + ", " + S.state + ")"); if (Face.unshut) Face.unshut(); Face.seen("touch");
  }, 4000);

  let tapAt = null;
  function tapHook() {
    const cv = $("face"); if (!cv) return;
    cv.addEventListener("pointerdown", (e) => { tapAt = { x: e.clientX, y: e.clientY, t: Date.now() }; });
    // build 90: a small quick ring ends where it began: a line he drew (a wheel, an eye), never a tap that opens a talk in the middle of his drawing
    cv.addEventListener("pointermove", (e) => { if (tapAt && Math.hypot(e.clientX - tapAt.x, e.clientY - tapAt.y) > 25) tapAt.far = true; });
    cv.addEventListener("pointerup", (e) => {
      const d = tapAt; tapAt = null; tp.n++;
      if (woke && ((woke.ids.size && Date.now() - woke.at < 20000) || Date.now() - woke.end < 900)) return;   // build 94: the touch that woke her
      if (!d || d.far || !Face.full || Date.now() - d.t > 700 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 25) return tapNone(d && !d.far && Face.full ? "long" : "moved");   // (build 94: .7 s, where her hearts begin (face.js); it was .5 s, and a press between the two did nothing at all)
      // a double tap = silent (shush.js): the single tap waits 330 ms to be sure it was only one
      clearTimeout(tapHook.t);
      tapHook.t = setTimeout(() => {
        if (window.Shush && (Shush.silent || Shush.justResumed() || Shush.doubleSoon())) return tapNone(Shush.silent ? "silent" : "double");
        if (Face.gestureAt && Date.now() - Face.gestureAt < 1500) return tapNone("game");   // night 1 (review): a palm / two fingers / a drawing never opens a talk
        if (S.state === "idle") touchOpens();
      }, 330);
    });
  }

  // ---- the house's answers to her commands (and its reports while she listens)
  function pendingCmd() { const now = Date.now(); for (const k in S.pending) if (now - S.pending[k] > 10 * 60000) { delete S.pending[k]; if (S.hisCmd) delete S.hisCmd[k]; } return Object.keys(S.pending).length > 0; }
  async function poll() {
    clearTimeout(poll.t);
    const want = S.state === "open" || pendingCmd();
    if (!want) return;
    if (!S.outSince) S.outSince = Date.now() / 1000 - 5;
    try {
      const items = await nasGet("farida/out?since=" + S.outSince, 8000);
      for (const it of Array.isArray(items) ? items : []) {
        if (!(it.t > S.outSince)) continue;   // build 149: its time was sent rounded and «as late as the last one» counted as new: the last thing the house said came back every 3 s, she said it 14 times, and the talk never ended
        S.outSince = Math.max(S.outSince, +it.t || 0);
        if (it.id && S.pending[it.id]) delete S.pending[it.id];
        deliver(it);
      }
    } catch (e) { /* the next round */ }
    poll.t = setTimeout(poll, S.state === "open" ? 3000 : 10000);
  }
  function deliver(it) {
    const text = String(it.text || "").trim(); if (!text) return;
    if (it.kind === "oncall") { if (Date.now() / 1000 - it.t > 30) return; tl("oncall"); if (S.state === "open" && S.openWhy === "her name" && Date.now() - S.openedAt < 20000 && !gameOn()) close("he is on the phone with her"); return; }   // build 149
    if (it.kind !== "answer") { const k = plain(text), now = Date.now(); S.newsAt = (S.newsAt || []).filter((x) => now - x.at < 20000); if (S.newsAt.some((x) => x.k === k)) return tl("news-again"); S.newsAt.push({ k, at: now }); }   // … and the same words twice in a moment are told once
    log("house " + it.kind + (it.id ? " " + it.id : ""));
    const say = it.kind === "answer"
      ? `(البيت رد على طلبه: «${text}». قوله الرد ده بالمصري في جملة أو اتنين، من غير ما تقول إنك قريته من رسالة.)`
      : `(البيت بيقول: «${text}». لو ده يهمه قوله في جملة قصيرة بالمصري.)`;
    // build 9 (office.js): at work the one talking to her may be a colleague: the house's news waits for his face
    // build 141 (he said Dec 27: she told his little girl of the network in the middle of a game): the house's own news to him alone; an answer that speaks of the network to him alone too (his.js)
    const H = His(), mine = it.id && S.hisCmd ? S.hisCmd[it.id] : undefined; if (it.id && S.hisCmd) delete S.hisCmd[it.id];
    const his = !H ? "" : it.kind !== "answer" ? "news" : H.priv(text) ? (mine === false ? "news" : "ans") : "", on = S.state === "open" && S.awake && S.live && houseOk();
    if (his) {
      if (on && hisOk(his)) { tell(say, "", null, { his }); if (it.kind === "answer") S.lastAct = Date.now(); return; }
      H.S.held++; tl("his-held"); S.unsaid.push({ kick: say, at: Date.now(), his }); if (S.unsaid.length > 5) S.unsaid.shift();
      if (on && mine === false) tell("(البيت رد على الطلب، بس الرد معلومات لصاحب البيت بس. قولي في جملة قصيرة إن الرد ده لصاحب البيت، وكمّلي اللي كنتوا فيه.)", "");
      return;
    }
    if (on) { tell(say, it.kind === "answer" ? "" : "house"); if (it.kind === "answer") S.lastAct = Date.now(); return; }
    // she speaks only when called by her name: kept for her next talk, her eyes show something came
    S.unsaid.push(say); if (S.unsaid.length > 5) S.unsaid.shift();
    Face.set("curious", 2500);
  }

  // ---- her tools
  const MOOD_ALIAS = { kiss: "shy", blush: "shy", heart: "love", hearts: "love", laugh: "joy", angry: "angry", mad: "angry" };
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "t-" + Date.now() + "-" + Math.random().toString(36).slice(2));

  /** a gated session runs no tool until her name was heard (a moment for the transcript first) */
  async function tool(fc) {
    if (S.test) { S.test.tools.push(fc.name + " " + JSON.stringify(fc.args || {}).slice(0, 160)); if (fc.name !== "stay_quiet") return "ok"; }   // selftest.js: nothing really moves
    for (let i = 0; i < 40 && S.doubt; i++) await new Promise((ok) => setTimeout(ok, 100));   // Dec 22: nothing moves on a name nobody confirmed (the talk closes by itself then)
    if (S.gated) {
      for (let i = 0; i < 15 && S.gated; i++) await new Promise((ok) => setTimeout(ok, 100));
      if (S.gated) { log("tool while not called: " + fc.name); return { result: "(محدش ناداكي باسمك: ماتعمليش حاجة وماتقوليش ولا كلمة، وكمّلي سماع بس)", scheduling: "SILENT" }; }
    }
    S.toolN++;
    if (!S.gated && fc.name !== "stay_quiet") S.real = true;   // build 22.4: something was asked of her: a real talk
    try { return await runTool(fc); } finally { S.toolN--; S.lastAct = S.lastTool = Date.now(); }
  }
  /** Dec 22: his last words as Google wrote them: words of ours, or noise / another language («¿Qué ha…», «<noise>»)? In the
   *  measurements a sentence nobody understood moved the desk and put the cameras on: the house does nothing on such words.
   *  true / false, null = not written yet */
  function clearWords() {
    const u = S.cur; if (!u) return true;   // a text of ours (a tap, the house's news): nothing was heard
    const t = u.words.replace(/<[^>]*>/g, " "); if (!t.trim()) return null;
    return /[\u0600-\u06FF]{2}/.test(t) || /\b(the|you|your|open|close|turn|play|stop|show|what|how|can|up|down|on|off|please|tv|desk|table|lights?|volume|music|youtube|netflix|camera|cameras|movie|time|weather|farida|yes|no|ok|okay)\b/i.test(t);
  }
  const DESKISH = /مكتب|ديسك|desk|table|نزل|انزل|ارفع|رفع|طلع|اطلع|اعلي|عالي|اوطي|واطي|سنتي|وقف|استوب|stop|فوق|تحت|شويه|كمان|اقف|قعد|اقعد|up|down/i;
  const NOT_CLEAR = "كلامه وصل ملخبط، فمفيش حاجة اتعملت. قوليله بس «معلش مسمعتش، قول تاني؟».";
  async function unclear(fc) {
    for (let i = 0; i < 8 && clearWords() === null; i++) await new Promise((ok) => setTimeout(ok, 100));
    if (clearWords() === false) return true;
    const u = S.cur; return !!(fc.name === "desk" && u && u.words.trim() && (fc.args || {}).action !== "status" && !DESKISH.test(norm(S.ownerSaid + " " + u.words)));
  }
  /** a «command» that is the tablet's own to do: the tool's name as she knows it now (voice-tablet.js) */
  const OWN = { tictactoe: "play بـ game tictactoe", rps: "play بـ game rps", count_fingers: "play بـ game count_fingers", hide_seek: "play بـ game hide_seek" };
  /** 24.9: what a «command» asks of the tablet itself (her face, screen, games, drawings, photo) → her tool's name, or "" */
  function tabletAsk(c) {
    const t = String(c || "");
    if (/اكس ?او|إكس ?أو|x ?o\b|tic.?tac/i.test(t)) return "tictactoe";
    if (/حجر[ةه]\s*ورق[ةه]|ورق[ةه]\s*مقص|rock.?paper/i.test(t)) return "rps";
    if (/كام\s*صباع|كام\s*صوابع|عدّ?ي\s*صوابع/.test(t)) return "count_fingers";
    if (/استغماي[ةه]|استخبى|نستخبى/.test(t)) return "hide_seek";
    if (/كرتون|كارتون|cartoon/i.test(t)) return "cartoon";   // 24.11: Plex through her own tool (posters on her screen)
    if (/كاميرا|كاميرات|البث/.test(t) && /تلفزيون|التي ?في|tv/i.test(t)) return "tv_cameras";
    if (/ارسم|رسمة|ترسم|نرسم/.test(t)) return "draw";
    if (window.FaridaReport ? FaridaReport.photo(t) : /صوّ?ر(ني|ي|ينا|نا)|خدي صورة|selfie|سيلفي/.test(t)) return "take_photo";
    if (/وش|وشوش|تعبير|عين(ي|ك|يكي)|ضحك|تضحك|اضحك|هزار|تهزر|اطفال|أطفال|العيال|تفاعل|اتفاعل|حرك(ة|ات)|ترقص|ارقص|بوسة|غمز/.test(t) && !/تلفزيون|التي ?في|tv/i.test(t)) return "make_faces";
    if (/الساعة|الطقس|الجو\b|التاريخ/.test(t) && !/تلفزيون|tv/i.test(t)) return "show_screen";
    if (window.FaridaApps && FaridaApps.here(t)) return "open_app";   // build 84: an app, named as the tablet's own
    return "";
  }
  /** build 84: an app of the tablet in his words («افتحي بليكس», «عايز أتفرج على فيلم هنا») → {id, find} or null. «… على التلفزيون», or the TV they are
   *  speaking of, is the house's as before; and like the house's, only his first words after her name, or words with her name in them (the rest: her tool) */
  function appAsk(u, txt) {
    const A = window.FaridaApps; if (!A || S.doubt) return null;
    const t = nameRight(txt), tv = A.tv((S.asks || []).filter((x) => x !== txt).slice(-4).concat((S.sentCmds || []).slice(-1)).join(" "));
    if (S.openWhy === "tap" && !S.tapU) S.tapU = u; const alone = (u.first && S.openWhy === "her name") || (S.openWhy === "tap" && S.tapU === u && Date.now() - S.openedAt < 15000 && !gameOn()); return alone || nameIn(t) || u.written ? A.asked(t, tv, alone) : null;   // (Dec 30, 21:37: a tap, then «بليكس», got «مش قادرة أفتح»: his first words after a tap are his ask, as after her name)   // (Fable: the same ask as it grows «بليك» → «بليكس», not the array's length; never in a game, nor long after the tap)
  }
  /** build 86: «وريني الصور», «امسحي الصورة دي», «أيوه» to her «أمسحها؟»: her own album (album.js) → what is asked of it, or null. In a game «فين الصورة» is the game's */
  function albumAsk(txt, u) {
    const A = window.FaridaAlbum, P = window.FaridaPlug; if (!A || !A.asked || S.gated || S.test || (P && P.screenSpec && !P.screenSpec("album"))) return null;
    const t = nameRight(txt), q = A.asked(t); if (!q || !(A.asking || !playing() || nameIn(t))) return null;
    return q.bare && u && !u.own && othersTalk() && loudAs(u) <= 0 && !faceNow() ? { more: true } : q;   // (others talk here and nobody is in front: a bare «أيوه» may be theirs)
  }
  /** … and it is done as soon as his last word is written, never while her name isn't sure; a photo goes only as she says «حاضر» (now): he had the time to say «لا». no = it couldn't be done: she says so */
  function albumDo(u, now) {
    if (!u || !u.toAlbum || u.album || !u.toHouseOk || S.doubt || S.cur !== u || S.turn || (u.toAlbum.yes && !now)) return;
    u.album = true; tl("album"); const no = FaridaAlbum.go(u.toAlbum, "voice"); if (no) tell(exactly(no), "album", null, { exact: no });
  }
  const FACES = {
    funny: [["wink", "wink"], ["dizzy", "dizzy"], ["happy", "giggle"], ["surprised", "peek"], ["joy", "bounce"]],
    cute: [["shy", "sparkle"], ["love", "love"], ["pleased", "bounce"], ["wink", "stars"], ["happy", "sparkle"]],
    surprised: [["surprised", "surprised"], ["scared", "shiver"], ["surprised", "peek"], ["joy", "giggle"]],
    scary: [["suspicious", "look_around"], ["angry", "shiver"], ["scared", "peek"], ["surprised", "surprised"], ["joy", "giggle"]],
    crazy: [["dizzy", "dizzy"], ["excited", "confetti"], ["wink", "sneeze"], ["surprised", "stars"], ["dizzy", "giggle"], ["joy", "bounce"]],
    copy: [["curious", "look_around"], ["listening", "peek"], ["wink", "wink"], ["happy", "giggle"]],
    silly: [["wink", "tongue"], ["dizzy", "dizzy"], ["joy", "tongue"], ["happy", "giggle"]],
    party: [["excited", "balloons"], ["joy", "fireworks"], ["happy", "confetti"], ["pleased", "rainbow"]],
    peekaboo: [["curious", "peekaboo"], ["", ""], ["", ""], ["joy", "giggle"], ["happy", "bubbles"]],
  };
  /** one look: her mood for a few seconds, with its little move (fx.js) */
  function oneLook(mood) {
    const m = MOOD_ALIAS[mood] || mood;
    if (window.Face && Face.moods().includes(m)) { Face.set(m, m === "love" || m === "shy" ? 4500 : 3000); if (m === "love" || m === "joy" || m === "happy") Face.bounce(); }
    if ((m === "love" || m === "heart") && window.Fx) Fx.play("love", { why: "«بحبك»" });   // build 8: hearts float up
    else if (window.Fx && Fx.names && Fx.names.includes(m)) Fx.play(m, { tool: true });   // Dec 22: her little moves (tongue, balloons …) are in the same tool
    return { result: "ok", scheduling: "SILENT" };
  }
  /** Dec 23: what his words ask of her face is done by the tablet at once (looks.js says why); Google is only told so. Once for the
   *  same words (they are asked twice: early, and when they are whole) → the line for Google, or "" */
  /** build 100: «وريني النوتي بورد»: the board comes by itself, with her sentence */
  function howShow(u) { if (!u || !u.howShow || u.howDone || S.doubt || S.gated) return; u.howDone = true; try { const F = window.FaridaUI; if (F && F.mode !== "board") Promise.resolve(F.show("board")).catch(() => {}); } catch (e) { log("board: " + e.message); } }
  function lookAsked(u, txt, part) {
    if (u.wear) { u.sayIt = ""; return u.wear; } if (window.FaridaWardrobe && !S.doubt && !S.gated) { try { const w = FaridaWardrobe.ask(txt, part); if (w && part) return ""; if (w) { u.sayIt = ""; return (u.wear = w + "\n\n"); } } catch (e) { log("wardrobe: " + e.message); } }   // build 128 (only his whole sentence: «إحنا في الشغل ولا…»): what she wears, and «إحنا مش في الشغل»
    u.sayIt = ""; if (!("lookWas" in u)) u.lookWas = S.lookLast && Date.now() - S.lookLast.at < 60000 ? S.lookLast.style : "";   // (what he asked just before it: «كمان واحدة»)
    const l = window.FaridaLooks ? FaridaLooks.of(txt, u.lookWas, !!(window.FaridaPals && FaridaPals.friend()), Date.now() - (S.faceAt || 0) < 90000) : null;
    const t0 = window.FaridaLooks ? FaridaLooks.flat(txt) : ""; if ((l && l.ask) || / (?:بوشك|وشوش|(?:ال)?حركات|بعينيكي|بعنيكي) /.test(t0)) S.faceAt = Date.now(); if (l && /^(?:party|m:disco)$/.test(l.style) && window.Beat && Beat.ask) Beat.ask();   // they speak of her face («نفس العينين» is about it then)
    if (S.show) {   // several of them are playing: «كفاية» stops them now, another wish after the one that plays; «حلوة أوي» leaves them
      if (/ (?:خلاص|كفايه|بطلي|وقفي|بس بقي) /.test(t0)) showEnd(true); else if (l ? l.ask && l.style !== "m:show" : words(txt).length > 3) showEnd(); else if (l && !l.ask) return "";
    }
    if (l && l.topic) { if (!u.look && !S.doubt && moveOk(l.style)) { u.look = l.style; if (moveNow(l, "topic")) S.topics = (S.topics || 0) + 1; } return ""; }   // he only spoke of it: her answer is his answer, the picture comes with it
    S.lookLast = l && l.ask ? { style: l.style, at: Date.now() } : null; if (!l) { if (!part) feelHis(u, txt); return ""; }
    if (u.look !== l.style && !S.doubt) { u.look = l.style; S.lookAt = Date.now(); S.looks = (S.looks || 0) + 1; tl("look"); u.move = l.style === "m:show" ? moveShow(SHAPES, l.names, l.sorry, l.line) : l.names || l.style === "m:any" ? moveNow(l, "asked") : ""; if (u.move && l.ask) S.movesN = (S.movesN || 0) + 1; else if (!u.move && l.style.slice(0, 2) !== "m:") oldLook(l.style, l.ask); }
    if (!u.move && !S.doubt && l.style.slice(0, 2) === "m:") { S.lookLast = null; return ""; }   // not now (a drawing, the posters, a game): nobody is told that it plays
    const m = u.move && u.move[0] !== "@" ? u.move : ""; u.sayIt = m && l.ask && window.FaridaMovesSay && FaridaMovesSay.bare(txt) ? m : "";   // that is all he asked: only her line goes (ask())
    return FaridaLooks.note(l, m) + "\n\n";
  }
  const oldLook = (style, asked) => (asked && /^(?:funny|silly|crazy)$/.test(style) && window.FaridaMovesSay && moveShow(3, FaridaMovesSay.FUNNY) ? { result: "ok", scheduling: "SILENT" } : asked && FACES[style] && style !== "surprised" ? makeFaces(style) : oneLook(style));
  /** build 81 (his talk with her, Dec 23 at 21:08: «اعملي حركات بوشك»، «هي هي، ما فيش أي حاجة، نفس العينين، انا باقول لك اعملي وشوش على الشاشة»; she answered
   *  that she did, and all there was were five little looks of a second each, over before her voice came): several of her big moves, one after the other, each to
   *  its end: nobody can miss it. Three, never all at once (build 82), the next time three others. → the name of her line with it, "" = not now */
  const moving = () => !!(window.Fx && window.FaridaMoves && (Fx.playing || []).some((o) => FaridaMoves.list[o.name]));
  const SHAPES = 3;
  function moveShow(n, names, sorry, line) {
    const M = window.FaridaMovesSay; if (!M || !M.FACEY) return ""; const key = sorry ? "showsorry" : line || "show"; if (S.show && !sorry && S.show.left > 1) return key;
    const l = { style: "m:show", names: names || M.FACEY }; S.show = null; if (!moveNow(l, "asked")) return "";
    const me = S.show = { left: n - 1, l }; S.shows = (S.shows || 0) + 1; M.shown(key); tl("show"); setTimeout(() => showNext(me), 1500); return key;
  }
  function showNext(me) {
    if (S.show !== me) return; if (moving()) { setTimeout(() => showNext(me), 200); return; }
    if (me.left <= 0 || window.FaridaAsleep || S.asleep || !moveNow(me.l, "show")) { S.show = null; return; }
    me.left--; setTimeout(() => showNext(me), 1500);
  }
  /** something else is asked, or enough of it (off: the one that plays too) */
  function showEnd(off) { S.show = null; if (off) try { Fx.stop(); } catch (e) {} }
  /** she says her face is doing it («أعملك وشوش»، «بصوا على وشي») and nothing on it moves: his words came wrong, or what he asked was over before her voice came. It
   *  does it then, as she says it (live: her voice; none: written) */
  let facing = 0, faceSaid = "";
  function facesSaid(live, said) {
    const M = window.FaridaMovesSay; if (facing || !M || !M.hersay || S.show || gameOn() || (live && (live.old || S.gated || S.doubt || S.test)) || (faceSaid && said.startsWith(faceSaid)) || !M.hersay(said)) return;
    facing = setTimeout(() => {
      facing = 0; const now = Date.now(), t = live ? S.aiTurn || S.herLast : said; if (live && (S.live !== live || live.closed || !M.hersay(t))) return;   // («أعملك وشوش؟»: only an offer)
      faceSaid = t; if (window.FaridaAsleep || S.asleep || S.show || moving() || now - (S.lookAt || 0) < 4000 || now - (S.moveAt || 0) < 4000 || !moveShow(SHAPES)) return;   // (a look he asked for is on it, or was a moment ago)
      S.faceAt = now; S.showSaid = (S.showSaid || 0) + 1; tl("said-face"); log("she said her face does it: it does");
    }, live ? Math.max(0, live.remainingMs - 400) : 0);
  }
  /** build 78 (moves.js, moves-say.js): one of her moves now, the one of these shown longest ago; → its name, "" = not now */
  function moveNow(l, why) {
    const M = window.FaridaMovesSay, X = window.Fx, ui = window.FaridaUI; if (!M || !X || !window.Face || Face.stub) return "";
    if (gameOn() || (window.Draw && Draw.busy) || (window.Kids && Kids.open) || (window.Rps && (Rps.busy || Rps.hiding))) return "";   // a drawing, the posters, a game: hers stay
    const name = l.names ? M.pick(l.names) : M.any(l.not); if (!name) return "";
    if (ui && ui.mode !== "face") { if (why !== "asked" || !/^(?:clock|weather)$/.test(ui.mode)) return ""; ui.show("face"); }
    if (name[0] === "@") oldLook(name.slice(1), true); else if (!X.play(name, { tool: true, why: why })) return "";
    M.shown(name); S.moveAt = Date.now(); S.talkMoves = (S.talkMoves || 0) + 1; (S.moveWas || (S.moveWas = {}))[l.style] = Date.now(); return name;
  }
  /** a picture nobody asked for: one in 12 s at most, the same not twice in 4 minutes */
  const moveOk = (style) => { const now = Date.now(); return now - (S.moveAt || 0) > 12000 && now - (S.lookAt || 0) > 6000 && now - ((S.moveWas || {})[style] || 0) > 240000; };
  const anyMove = (why) => moveNow({ style: "m:any", names: null }, why || "asked");
  /** build 83 (moves-daily.js): her three new shapes of today, one after the other; a new day brings three others */
  const newShapes = () => { const M = window.FaridaMovesSay, l = M && M.dayNames ? M.dayNames() : []; return l.length ? moveShow(l.length, l, false, "shownew") : anyMove("asked"); };
  setInterval(() => { const M = window.FaridaMovesSay; if (M && M.today && S.state === "idle" && !moving()) try { if (M.today()) log("a new day: her three new shapes are " + M.dayNames().map((n) => FaridaMoves.list[n].title).join("، ")); } catch (e) { log("daily shapes " + e); } }, 300000);
  /** a story of hers: the lion she speaks of shows when its word is heard (her words come before their sound: they wait for it) */
  function taleMove(live) {
    const M = window.FaridaMovesSay; if (!M || !live || live.old || S.gated || S.doubt || S.test || (window.Shush && Shush.silent)) return;
    const said = S.aiTurn, kid = !!(window.FaridaPals && FaridaPals.friend()); if (words(said).length < (kid ? 5 : 14)) return;   // (an answer to a grown-up in one line stays plain)
    if (kid && (S.talkMoves || 0) >= SHAPES && words(said).length < 14) return;   // (build 82: three in a chat with a child; a story keeps its pictures)
    const l = M.topic(FaridaLooks.flat(said.slice(-42)), kid); if (!l || S.taleOf === l.style || !moveOk(l.style)) return; S.taleOf = l.style; if (S.cur) S.cur.tale = true;
    setTimeout(() => { if (S.live === live && !live.closed && !S.turn && (live.speaking || live.remainingMs > 0) && moveOk(l.style) && moveNow(l, "tale")) S.tales = (S.tales || 0) + 1; else if (S.taleOf === l.style) S.taleOf = ""; }, Math.max(0, live.remainingMs - 250));
  }
  /** page 50 (feel.js, he said Dec 31 «مشاعر اكتر»): the feeling in what she says shows as that word is heard; two in one answer at most, never over a picture that plays or one he asked for */
  function feelOk(u) { const P = window.FaridaPals; return !!(window.FaridaFeel && !gameOn() && !(window.Draw && Draw.busy) && !(window.Kids && Kids.open) && !S.show && !moving() && !S.gated && !S.doubt && !S.test && !silentNow() && !window.FaridaAsleep && !(u && (u.look || u.tale || u.shaped)) && !(P && P.friend && P.friend() && S.cur && P.hurt && P.hurt(hisOf(S.cur)))); }
  function feelSaid(live) {
    const F = window.FaridaFeel, u = S.cur; if (!F || !live || live.old) return; if (S.aiTurn.length < (live.feelAt || 0) || live.feelSeq !== S.herSeq) { live.feelAt = 0; live.feelN = 0; live.feelSeq = S.herSeq; }
    if ((live.feelN || 0) >= 2 || !feelOk(u)) return; const from = Math.max(0, live.feelAt - 24), l = F.hers(S.aiTurn.slice(from)); if (!l || !F.may(l.n)) return;
    live.feelAt = S.aiTurn.length + 24; live.feelN = (live.feelN || 0) + 1;   // (the same word isn't found again)
    setTimeout(() => { if (S.live === live && !live.closed && !S.turn && feelOk(u) && F.play(l.n, "feel")) tl("feel-" + l.n); }, Math.max(0, live.remainingMs - 200));
  }
  /** … and what he said to her («إنتي غبية»: she goes red; «إنتي قمر»: shy), when his words asked nothing of her face */
  function feelHis(u, txt) { const F = window.FaridaFeel; if (!F || !u || u.feel || !feelOk(u)) return; const l = F.his(txt); if (l && F.play(l.n, "feel")) { u.feel = l.n; tl("feel-" + l.n); } }
  /** build 82 (he said of her new faces, Dec 23 at 22:20, the girls in front of her: «جميل اوي بس متعرضهمش كلهم مره واحده، ممكن ٣ اشكال كل مره … يكلموكي»): in a talk with
   *  a child three come by themselves, one with an answer of hers, never two; the one shown longest ago, a new one first. Not with an answer that has its own picture, tool or
   *  game, nor when the child is hurt or going. She says her words as always: nobody is told of it */
  function kidShape(live) {
    clearTimeout(S.shapeT); const M = window.FaridaMovesSay, P = window.FaridaPals, u = S.cur, no = () => !u || S.cur !== u || u.shaped || u.look || u.tale || u.tools || (S.talkMoves || 0) >= SHAPES;
    if (!M || !M.merry || !P || !P.friend || !live || live.old || S.gated || S.doubt || S.test || no() || !P.friend()) return;
    S.shapeT = setTimeout(() => {   // her words are whole (they come well before their sound)
      if (S.live !== live || live.closed || no() || S.turn || S.show || moving() || playing() || window.FaridaAsleep || (window.Shush && Shush.silent) || Date.now() - (S.moveAt || 0) < 8000 || (P.calm && P.calm(hisOf(u)))) return;
      const n = M.merry(); if (n && moveNow({ style: "m:kid", names: [n] }, "kid")) { u.shaped = true; S.kidShapes = (S.kidShapes || 0) + 1; }
    }, 450);
  }
  /** what the tablet knows for certain about his question, or the one line of what to do for it (sure.js), before his words */
  /** build 149: … and it goes to the house now (report.js) */
  function gripeSent(g, txt) { try { if (window.FaridaReport && FaridaReport.send(g, nameRight(txt), S.tr, S.tl)) tl("report-" + g); } catch (e) { log("report: " + e.message); } }
  const sureLine = (txt) => { const F = window.FaridaSure, l = F ? F.of(txt) : ""; if (l) S.sures = (S.sures || 0) + 1; const g = l && F.gripe ? F.gripe(txt) : "", now = Date.now();
    if (g) gripeSent(g, txt); if (g && now - (S.gripeAt || 0) > 8000) { S.gripeAt = now; tl("gripe-" + g + (/^(?:cut|odd|say|late)$/.test(g) ? "." + modelCode((S.live && S.live.model) || "") + "." + ((S.live && S.live.gaps) || 0) + "." + (S.stallMax || 0) + "." + Math.round(((S.live && S.live.cushion) || 0) * 1000) : "")); log("he says something of her is wrong: " + g); } return l ? l + "\n\n" : ""; };   // (a mark in the talk's line: `house farida talks`, read and repaired)
  /** her own loudness, asked for by voice: the tablet turns it just before she is heard, and she says so in the new one */
  const loudNow = (n) => { try { const N = window.FaridaNative; return N && N.loud ? String(N.loud(n | 0)) : ""; } catch (e) { return ""; } };
  const NAP_KEY = "faridaNap", napAt = () => { try { return +localStorage.getItem(NAP_KEY) || 0; } catch (e) { return 0; } };
  function loudAsk(u, txt) {
    const now = !S.doubt && window.FaridaSure && FaridaSure.loud ? loudNow(0) : ""; if (!now) return 0; const t = nameRight(txt), d = FaridaSure.loud(t, S.loudWas && Date.now() - S.loudWas.at < 60000 ? S.loudWas.d : 0); if (d) { S.loudWas = { d: d > 0 ? 1 : -1, at: Date.now() }; return d; }
    if (FaridaSure.naps && FaridaSure.naps(t) && !napAt() && parseInt(now, 10) > 25) { u.nap = true; return -1; } return 0;   // «بابا نايم»: a step lower for two hours
  }
  setInterval(() => { const at = napAt(); if (at && S.state === "idle" && Date.now() - at > 2 * 3600e3) { try { localStorage.removeItem(NAP_KEY); } catch (e) {} log("her loudness, back after the nap: " + loudNow(1)); } }, 60000);
  function loudLine(d) {
    const p = parseInt(loudNow(0), 10); if (window.Shush && Shush.silent) return "(إنتي على الصامت دلوقتي: قوليلهم يقولوا «فريدة انميوت» أو يلمسوا وشك مرتين وصوتك يرجع.)\n\n";
    if (d > 0 && p >= 97) return "(صوتك على آخره خلاص ومفيش أعلى من كده: قوليلهم كده في جملة واضحة، من غير أدوات.)\n\n";
    if (d < 0 && p <= 12) return "(صوتك على أوطى حاجة خلاص: قوليلهم كده في جملة قصيرة، من غير أدوات.)\n\n";
    return "(صوتك " + (d > 0 ? "بيعلى" : "بيوطى") + " دلوقتي لوحده وهتردّي بيه: قوليلهم في جملة كاملة إنك " + (d > 0 ? "علّيتي" : "وطّيتي") + " صوتك، من غير أدوات ومن غير سؤال.)\n\n";
  }
  /** a plain request to the house, said to her by name: the tablet sends it itself (sure.js house: why), with his final words, once */
  function plainAsk(u, txt) {
    const F = window.FaridaSure; if (!F || !F.house || S.tune.house === false || S.doubt) return "";
    const t = nameRight(txt); let c = F.house(t); if (c && !(u.first && S.openWhy === "her name") && !nameIn(t)) return "";
    // «وطيه شوية» / «كمان» in the same talk, her name not said again: what it was about is in his last asks, or in what was just sent
    if (!c) c = F.house(t, (S.asks || []).filter((x) => x !== txt).slice(-4).reverse().map((x) => F.item(x)).find(Boolean) || "", (S.sentCmds || []).slice(-1)[0] || "");
    const mine = c && tabletAsk(c); return mine && mine !== "cartoon" ? "" : c;
  }
  /** sent when her answer begins to be heard (he had the time to go on: «شغلي التلفزيون… على قناة سي بي سي»، «لا خلاص»), a second and a half after his words at the latest */
  function houseSoon(u) { albumDo(u); tickDo(u); if (u.toHouse || u.toLoud || u.toApp || u.toSum || u.toAlbum) S.orderAt = Date.now(); if (!u.toCarry && !(u.toHouse && !u.house) && !(u.toLoud && !u.loud) && !(u.toApp && !u.app) && !(u.toSum && !u.sum) && !(u.toAlbum && !u.album)) return; clearTimeout(u.houseT); u.houseT = setTimeout(() => { if (S.live && S.state === "open") houseDo(u); }, 1500); }
  function houseDo(u) {
    if (u.toCarry && u.toHouseOk && S.cur === u && !S.doubt && !S.gated && window.FaridaCarry) { const c = u.toCarry; u.carryKey = u.carryKey || "k" + Date.now(); if (c !== u.carryDid) { u.carryDid = c; try { const h = heardHere(); if (c.drop) FaridaCarry.drop(c.drop, c.self, c.at); else FaridaCarry.put(u.carryKey, c.put || [], h.length ? h : window.Faces ? Faces.presentIds() : []); } catch (e) { log("carry: " + e.message); } } }   // build 110
    if (u.toLoud && !u.loud && u.toHouseOk && S.cur === u && !S.turn) { u.loud = loudNow(u.toLoud) || "-"; S.louder = u.loud; try { if (u.nap) localStorage.setItem(NAP_KEY, String(Date.now())); else localStorage.removeItem(NAP_KEY); } catch (e) {} tl("loud"); log("her loudness: " + u.loud); }
    if (u.toApp && !u.app && u.toHouseOk && S.cur === u && !S.turn) { u.app = u.toApp.id; tl("app"); log("an app of the tablet: " + u.app); FaridaApps.go(u.toApp, "voice"); }
    if (u.toSum && !u.sum && u.toHouseOk && S.cur === u && !S.turn) { u.sum = true; tl("sum"); FaridaMeet.show("voice"); }   // build 85
    albumDo(u, true); tickDo(u);   // build 86
    const c = u.toHouse; if (!c || u.house || !u.toHouseOk || S.cur !== u || S.turn) return; u.house = c; S.housed = (S.housed || 0) + 1; tl("house"); log("a request to the house, sent by the tablet");
    tool({ name: "send_command", args: { command: c } }).then((r) => { const t = String((r && r.result) || r || ""); if (!/^اتبعت/.test(t) && t !== (window.FaridaVoice || {}).CMD_DUP) tell("(الطلب اللي قلتي إنك بعتيه ماوصلش للبيت: " + t.slice(0, 200) + " قوليله كده في جملة.)", "house"); }).catch(() => {});
  }
  /** build 94 (Dec 24, 13:39: a fish and a hen were asked for, on the screen and moving; the tablet played its aquarium and her voice refused the hen for a minute and a half): what he
   *  asks her to draw by its name («ارسميلي قطة وكلب»: living-ask.js) her own pen draws, on the tablet, at once; her voice only talks about it. His words come twice, early and whole:
   *  what the whole ones add is drawn too. In doubt it waits with the rest (sure()). → the line before his words, or "" */
  const DRAWN_MS = 60000, OFFERS = / (?:ارسملك|ارسم لك|ارسملكم|نرسم|ارسم لكم) /;
  function drawAsked(u, txt) {
    const A = window.FaridaAdds, I = window.Ink, F = window.FaridaLooks; if (!A || !A.asked || !I || !I.wish || S.gated || S.test) return ""; const t = nameRight(txt), d = S.drawn, now = Date.now(), her = " " + plain(S.herLast || "") + " ";
    let q = null; try { q = A.asked(t, { there: I.there(), moves: !!(F && ((l) => l && l.ask)(F.of(txt, "", false, false))), last: d && d.u !== u && now - d.at < DRAWN_MS ? d : null, offer: OFFERS.test(her) && /[؟?]/.test(S.herLast || "") }); } catch (e) { log("draw me: " + (e && e.stack || e)); }
    if (q && window.FaridaKid && FaridaKid.shut && FaridaKid.shut("draw")) { u.toDraw = null; return FaridaKid.closed("draw") + "\n\n"; }   // a person's phone: closed from his
    if (!q || !drawReady(S.doubt)) { u.toDraw = null; return ""; } u.toDraw = q; if (!S.doubt) { clearTimeout(u.drawT); u.drawT = setTimeout(() => drawDo(u), 500); } return A.askNote(q) + "\n\n";
  }
  /** 1 = her face is there to draw on and nothing else plays on it; 2 = a clock or the weather is up: it gives way, in half a second (never while it isn't sure that she was called:
   *  «ask»); 0 = no */
  function drawReady(ask) { const ui = window.FaridaUI; if (gameOn()) return 0; if (ui && ui.mode !== "face") { if (!/^(?:clock|weather)$/.test(ui.mode)) return 0; if (!ask) ui.show("face"); return 2; } return Ink.can() ? 1 : 0; }
  function drawDo(u) {
    const q = u.toDraw, did = u.drew || (u.drew = []); if (!q || S.doubt || !S.live || (S.cur !== u && did.length)) return; const l = q.names.slice(); for (const k of did) { const i = l.indexOf(k); if (i >= 0) l.splice(i, 1); } if (q.free ? did.length : !l.length) return;
    const r = drawReady(); if (r === 2 && (u.drawN = (u.drawN || 0) + 1) < 16) { clearTimeout(u.drawT); u.drawT = setTimeout(() => drawDo(u), 200); return; }
    if (r === 1 && Ink.wish(Object.assign({}, q, { names: l }))) { did.push(...(q.free ? ["free"] : l)); S.drawn = { u, names: q.names, free: q.free || "", at: Date.now() }; S.drawnN = (S.drawnN || 0) + 1; S.lastAct = Date.now(); tl("draw"); log((q.free ? "she is to go on with his drawing: her pen does (" : "asked for by name: her pen draws it (") + (q.free || l.join(" ")) + ")"); return; }
    if (!did.length) { u.toDraw = null; tell("(اللي طلبه مالهوش مكان على الشاشة دلوقتي ومارسمتيهوش: قوليله كده في جملة قصيرة.)", "draw"); }
  }
  /** the one line that goes before his words: only her name was said; a look he asked for; what she has to say or do for it; a feeling her face shows by itself */
  const ALIEN = /[\u0590-\u05FF\u0400-\u04FF\u0370-\u03FF\u0900-\u097F\u0E00-\u0E7F\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/;   // Hebrew, Cyrillic, Greek, Devanagari, Thai, Japanese, Chinese, Korean: nobody in the house speaks them
  function beside(u, txt) {
    u.sayIt = u.news = u.toHouse = u.offer = ""; u.toApp = u.toAlbum = u.tick = null;
    if (bareName(txt)) return "(نادوا عليكي باسمك بس: «أيوه، أنا معاك أهو».)\n\n";
    if (!(ALIEN.test(txt) && !/[\u0600-\u06FF]/.test(txt))) S.aliens = 0;
    if (ALIEN.test(txt) && !/[\u0600-\u06FF]/.test(txt) && !gameOn()) { tl("alien"); u.toLoud = 0; u.exact = u.tone = ""; u.toSum = false; if ((S.aliens = (S.aliens || 0) + 1) > 2) return "(حروف غريبة تاني، غالبًا تلفزيون أو أغنية مش ليكي: ماتقوليش ولا كلمة، نادي stay_quiet.)\n\n"; return "(اللي اتسمع ده حروف غريبة مش مفهومة، يعني الصوت ماوصلش كويس: ماتخمّنيش معناه ولا تردي عليه، قولي بس «ماسمعتش كويس، تاني؟».)\n\n"; }   // (Dec 30, 15:38: «כל כבוד וכן» was a child's Arabic, and she answered about «سعر البلينك»)
    if ((u.toSum = !S.doubt && !!window.FaridaMeet && FaridaMeet.asked(txt) === "sum")) return FaridaMeet.line();   // build 85: the summary's page comes on her screen; its words stay in the house, she only says that it is there
    u.toLoud = 0; u.exact = u.tone = ""; const FS = !S.gated && window.FaridaSure, call = FS && FS.callOut ? FS.callOut(nameRight(txt)) : "", mine = !call && FS && FS.voice ? FS.voice(nameRight(txt)) : ""; if (call || mine) { if (call && !u.shout) { u.shout = true; S.shouts = (S.shouts || 0) + 1; } u.exact = call || mine; return exactly(u.exact) + "\n\n"; }   // build 86: «نادي على كريم بصوت عالي», «اعملي أي صوت» (only words: in doubt they wait unheard with the rest)
    if (u.voice) { u.exact = u.voice; return exactly(u.exact) + "\n\n"; } if (u.voxNote) return u.voxNote + "\n\n";   // build 98: «أنا ماما» in somebody else's voice, «أنا مين؟»; she learns a voice
    if (u.songs) { u.exact = songsLine(); return exactly(u.exact) + "\n\n"; }   // build 91
    const tk = tickAsk(u, txt); if (tk) return tk;   // build 150
    if ((u.toAlbum = albumAsk(txt, u))) { u.exact = FaridaAlbum.line(u.toAlbum); return exactly(u.exact) + "\n\n"; }   // build 86: her photo album
    if ((u.toLoud = loudAsk(u, txt)) && !u.nap) return loudLine(u.toLoud);
    const A = window.FaridaApps; if (A) A.heard(txt);   // (his «لا» while one is about to open)
    if ((u.toApp = appAsk(u, txt))) return A.line(u.toApp);
    if ((u.toHouse = (A && A.other(nameRight(txt))) || plainAsk(u, txt)) && !(S.loudWas = null)) return "(الطلب ده التابلت بعته للبيت دلوقتي لوحده، والبيت هينفّذه ويرد بعدين: ماتناديش أداة. قوليله في جملة كاملة إنك بعتيه، ومعاها طلبه.)\n\n";
    const g = gameLine(u, txt); if (g) return g; const dr = drawAsked(u, txt); if (dr) return dr;   // build 94
    const cy = carryAsk(u, txt); if (cy) return cy;   // build 110: «قولي لماما لما تيجي …»
    const hw = window.FaridaHow && !S.gated ? FaridaHow.line(nameRight(txt)) : null; if (hw) { if (u.how !== hw.k) { u.how = hw.k; tl("how-" + hw.k); } u.howShow = !!hw.show; howShow(u); u.exact = hw.say; return exactly(u.exact) + "\n\n"; }   // build 99: how her stars board is used, and how many are on it
    const l = lookAsked(u, txt), asked = l && !/^\(وشك حاسس/.test(l), P = window.FaridaPals; const rp = window.FaridaReport && !S.gated ? FaridaReport.told(txt) : ""; if (rp) { u.exact = rp; return exactly(rp) + "\n\n"; }
    return asked ? l : whatsLine(u, txt) || newsLine(u, txt) || sureLine(txt) || (P && P.line(txt)) || l || voxLine(u, txt);   // (a child she is chatting with: pals.js; last of all: she asks for his voice)
  }
  /** build 150 (tickets.js): «ارجعي على الشاشة الرئيسية», «وريني البلاغات», «البلاغ رقم 3 وصل لفين»: the tablet does it by itself, once his last word is written and her name is sure */
  function tickAsk(u, txt) {
    const T = window.FaridaTickets; u.tick = null; if (!T || S.gated || S.test) return ""; const q = T.asked(nameRight(txt)); if (!q) return "";
    u.tick = q; u.exact = T.line(q); return exactly(u.exact) + "\n\n";
  }
  function tickDo(u) { const q = u && u.tick; if (!q || u.ticked || !u.toHouseOk || S.doubt || S.gated || S.cur !== u) return; u.ticked = true; tl("tick-" + q.k); try { Promise.resolve(FaridaTickets.act(q)).catch((e) => log("tickets: " + e.message)); } catch (e) { log("tickets: " + e.message); } }
  /** build 110: a message for somebody who isn't here, left with her (carry.js) */
  function carryAsk(u, txt) {
    const C = window.FaridaCarry; if (!C || S.gated || S.test || S.trPlace === "office") return ""; let c = null; try { c = C.line(nameRight(txt), { front: window.Faces ? Faces.presentIds() : [], last: S.herLast, me: (heardHere().length === 1 && heardHere()[0]) || "" }); } catch (e) { log("carry: " + (e && e.stack || e)); }
    if (c || u.toCarry) u.toCarry = c || {}; if (!c) return ""; if (u.how !== c.k) { u.how = c.k; tl(c.k); } if (c.tell) { C.sent = { ids: c.ids, at: Date.now(), u }; return c.tell + "\n\n"; } u.exact = c.say; return exactly(u.exact) + "\n\n";
  }
  /** build 104 (Dec 25, the review): the line that asks for his voice, when nothing else of hers goes before his words: an order, an app, a song, a game, a drawing, her stars always win.
   *  beside() runs for every put of a turn: `u.offer` says whether the LAST one carried it. It is said only once she answers that put with his final words (voxTold) */
  function voxLine(u, txt) {
    const V = VX(); if (!V || u.own || S.gated || words(txt).length < 2) return ""; let x = null; try { x = V.asking(u); } catch (e) { log("voices: " + e.message); }
    if (!x || !offerOk(u, txt)) return ""; u.offer = x.id; u.voxSeq = S.herSeq || 0; return x.note + "\n\n";   // (voxSeq: her answers before this put. Only what she says after it can have said the line, voxHeard())
  }
  /** … he hears it now; or he went on, and what she answers doesn't carry it any more: then it was never said */
  function voxTold(u) { const V = VX(); if (!V) return; try { if (u.offer) V.offered(u.offer, u); else V.unsaid(u); } catch (e) { log("voices: " + e.message); } }   // (his words over her voice are a new turn: they never come here for the turn that asked, engine_test «an order over her voice»)
  /** build 86 (Dec 23: «اتعلمت حاجات جديدة…» in the middle of an order at 15:52, and to a child at 22:53): what is new in her is told with her answer to a plain hello of a
   *  grown-up («إزيك يا فريدة»، «صباح الخير»), one line of it, once; the gift on her screen shows all of it. (What else waited for her name goes first) */
  const HI = / (?:ازيك|ازايك|اخبارك|عامله ايه|صباح (?:الخير|النور|الفل|الورد)|مساء (?:الخير|النور|الفل|الورد)|السلام عليكم|سلام عليكم|اهلا|اهلين|هاي|هالو|وحشتيني|وحشتينا) /, HIW = /^(?:و?(?:يا|فريده|ازيك|ازايك|اخبارك|عامله|ايه|صباح|مساء|الخير|النور|الفل|الورد|السلام|سلام|عليكم|اهلا|اهلين|بيكي|هاي|هالو|وحشتيني|وحشتينا|اوي|قوي|انتي|انت|النهارده|يومك|دلوقتي|حبيبتي|قلبي|قمر|جميله|حلوه|بقي|كده|طيب|طب))$/;
  /** build 149 (he said «لمّا أسألها إيه الجديد، تبعت لي إيه آخر حاجات اتعلمتها»): the card of this version comes up and stays, and she says all of it */
  function whatsLine(u, txt) {
    const N = window.FaridaWhatsNew; if (S.gated || S.test || !N || !N.asked || gameOn() || !N.asked(nameRight(txt))) return "";
    if (!u.whats && !S.doubt) { u.whats = true; tl("whatsnew"); N.show(); } else if (S.doubt) u.whatsLate = true; return N.toolText() + "\n\n";
  }
  function newsLine(u, txt) {
    const N = window.FaridaWhatsNew, P = window.FaridaPals, M = window.FaridaMeet; if (M && M.grown && !M.grown(60000)) return "";   // (a grown-up she knows was in front of her: a child in the dark hears no news)
    if (!N || !N.line || S.doubt || S.gated || S.test || u.own || playing() || (P && P.friend && P.friend()) || S.tells.some((x) => x.key === "later")) return "";
    const t = " " + plain(nameRight(txt)) + " ", w = t.trim().split(" "); if (w.length > 7 || !HI.test(t) || !w.every((x) => HIW.test(x))) return "";
    const l = String(N.line() || "").replace(/[«»]/g, ""); if (!l) return ""; u.news = l; return "(ردّي على سلامه الأول في كام كلمة، وبعدها على طول قوليله بفرحة، في جملة واحدة قصيرة، إنك اتعلمتي حاجة جديدة: «" + l + "». من غير أدوات.)\n\n";
  }
  /** she was asked with it, and with his final words: he hears it now */
  function newsTold(u) { if (!u.news) return; u.news = ""; S.newsN = (S.newsN || 0) + 1; tl("news"); try { FaridaWhatsNew.heard("after a hello"); } catch (e) {} }
  // ---- build 83: the games (games.js, he said Dec 23 «و دايما غيري الالعاب … اختلافات … فزوره … تستخبي و انتي تخمني مكانها»): the tablet chooses, shows, judges and hints;
  //      her voice says its lines word for word. What the child says goes to the game first (after her bare name, her loudness and a request to the house)
  function gameLine(u, txt) {
    const F = window.FaridaGames; u.exact = ""; if (!F || S.gated || S.test || S.tune.games === false || (window.Kids && Kids.open && !F.busy)) return "";
    const r = F.hear(nameRight(txt), u); if (!r) return ""; S.lookLast = null; S.tells = S.tells.filter((x) => x.key !== "game"); if (r.line) return r.line;
    u.exact = r.say; S.plays = (S.plays || 0) + 1; u.tone = r.how || ""; return exactly(r.say, u.tone) + "\n\n";
  }
  /** a game's line that nobody's words asked for: a hint, «عشرة! فتّحت عينيا», what came out of a round */
  const tellGame = (line, o) => tell(exactly(line), "game", null, { exact: line, under: !!(o && o.under) });
  if (window.FaridaGames) FaridaGames.talk = {
    tell: tellGame, live: () => S.live, open: () => (S.state !== "idle" || (/^again/.test(S.lastEnd || "") && Date.now() - S.endAt < 8000)) && !window.FaridaAsleep && !(window.Shush && Shush.silent), doubt: () => !!(S.doubt || S.gated),
    /** build 97: her kept sentences in a row (her count) · it stops · is somebody speaking to her, or are his words on their way? */
    say: sayRow, off: rowOff, his: () => !!(S.turn || S.waitAt || (window.Ears && Ears.speaking && !herVoice())),
    /** her voice: heard for the first time since then / over and played out since then (0 = not yet) */
    onAt: (from) => ((S.herAt1 || 0) >= from ? S.herAt1 : 0), overAt: (from) => ((S.herDoneAt || 0) >= from && !S.waitAt && !herVoice() ? S.herDoneAt : 0),
    /** how long nobody has said a word (0 = somebody does, or is about to) */
    quiet: () => (S.state !== "open" || S.turn || S.waitAt || S.toolBusy || S.tells.length || S.hunch || herVoice() || (S.live && S.live.busy) || (window.Ears && Ears.speaking) ? 0 : Date.now() - Math.max(S.herDoneAt || 0, S.lastAct || 0, S.readyAt || 0)),
    /** is it something the house is to do («اقفلي النور»)? Said in the middle of a game's question it is no answer to it (game-read.js) */
    ordered: (t) => ordered(t),
  };
  /** a game from his phone: she says its first line at once; nobody talks with her = a short talk of her own */
  function phoneGame(id) {
    const F = window.FaridaGames; if (!F || window.FaridaAsleep || S.asleep || micShut() || (window.Shush && Shush.silent) || (S.state !== "idle" && !(S.state === "open" && S.live))) return false;
    const l = F.start(id === "next" ? "" : id); if (!l) return false; if (S.state === "open") return tellGame(l);
    open(null, { text: exactly(l), exact: l, again: [exactAgain(l)] }, "phone").then((ok) => { if (ok === false) F.end("no talk"); }, () => F.end("no talk")); return true;
  }
  function makeFaces(style) {
    const seq = FACES[style] || FACES.funny, F = window.Face;
    if (!F) return { result: "وشك مش جاهز دلوقتي." };
    const moods = F.moods ? F.moods() : [];
    seq.forEach(([m, fx], i) => setTimeout(() => {
      try { if (moods.includes(m)) F.set(m, 1100); if (F.bounce && i % 2) F.bounce(); } catch (e) {}
      try { if (fx && window.Fx) Fx.play(fx, { tool: true }); } catch (e) {}
    }, i * 950));
    S.faces = (S.faces || 0) + 1;
    return { result: "ok", scheduling: "SILENT" };
  }
  // ---- 24.11: children's films from the house's Plex (the NAS), posters and pictures on her screen (kids.js)
  S.kidsList = [];
  if (window.Kids) Kids.onPick = (x) => kidPlay(x).then((r) => {   // a child tapped a poster: it plays, and she hears which one
    if (S.state === "open" && S.live) tell("(الطفل داس بإيده على «" + x.title + "» من البوسترات، والتلفزيون قال: " + r + ". اتفاعلي معاه بخفة.)", "kids-pick"); return r;
  });
  /** one order to the TV at a time (Dec 23: 27 at once, none played): the same film again = the same answer; another one = after the first
   *  has landed, and only the last one chosen */
  let kidGo = null, kidN = 0;
  async function kidPlay(x) {
    const k = String(x.key), me = ++kidN;
    while (kidGo) { if (kidGo.key === k) return kidGo.p; await kidGo.p; if (me !== kidN) return "اختاروا غيره"; }
    const go = kidGo = { key: k, p: null };
    go.p = (async () => {
      try { const b = await nasDevices({ op: "farida_kid_play", key: x.key }); S.kidsPlayed = (S.kidsPlayed || 0) + 1; return String(b.result || b.error || "").slice(0, 160); }
      catch (e) { return "الـ NAS مارَدّش"; }
      finally { if (kidGo === go) kidGo = null; }
    })();
    return go.p;
  }
  async function cartoon(a) {
    const act = a.action || "list";
    const pick = () => {
      const l = S.kidsList;
      if (a.key) return l.find((x) => String(x.key) === String(a.key)) || { key: String(a.key), title: "" };
      if (a.number && l[a.number - 1]) return l[a.number - 1];
      return null;
    };
    try {
      if (act === "list") {
        const b = await nasDevices({ op: "farida_kids", q: String(a.query || ""), random: !!a.random || !a.query, n: 8 });
        const l = Array.isArray(b.farida_kids) ? b.farida_kids : [];
        if (b.error) return { result: "مش قادرة أوصل لـ Plex: " + b.error };
        if (!l.length) return { result: a.query ? "مفيش حاجة بالاسم ده في الكرتون اللي عندنا. جرّبي اسم تاني أو من غير اسم." : "مش لاقية كرتون في Plex بتاع البيت." };
        S.kidsList = l; if (window.Kids) Kids.posters(l);
        return { result: "اتعرضوا على الشاشة بالأرقام: " + l.map((x, i) => (i + 1) + ") " + x.title + (x.year ? " (" + x.year + ")" : "") + " [key " + x.key + "]").join("، ") + ". قوليلهم يقولوا الرقم أو يدوسوا على اللي عايزينه." };
      }
      if (act === "play") {
        let x = pick();
        if (!x && a.random) {
          if (!S.kidsList.length) { const b = await nasDevices({ op: "farida_kids", random: true, n: 8 }); S.kidsList = Array.isArray(b.farida_kids) ? b.farida_kids : []; }
          x = S.kidsList[Math.floor(Math.random() * S.kidsList.length)];
        }
        if (!x) return { result: "مين فيهم؟ قولي رقمه أو اسمه (اعرضيهم الأول لو لسه: tv بـ cartoon_list)." };
        const p = kidPlay(x), r = await (window.Kids ? Kids.go(x.key, p) : p);
        return { result: (x.title ? "«" + x.title + "»: " : "") + r };
      }
      if (act === "pictures") {
        const x = pick() || S.kidsList[0];
        if (!x) return { result: "أي فيلم؟ اعرضيهم الأول: tv بـ cartoon_list." };
        const b = await nasDevices({ op: "farida_kid_pics", key: x.key });
        const p = b.farida_kid_pics;
        if (!p || !p.pics || !p.pics.length) return { result: "مالقيتش صور للفيلم ده." };
        if (window.Kids) Kids.pictures(p);
        return { result: "بتتعرض " + p.pics.length + " صور من «" + p.title + "» على الشاشة دلوقتي. علّقي عليهم معاهم.", scheduling: "WHEN_IDLE" };
      }
    } catch (e) { return FV().nasError(e); }
    return { result: "action: list أو play أو pictures" };
  }
  const GAMES = ["play", "make_faces", "rps", "hide_seek", "count_fingers", "tictactoe", "draw_with_me", "cartoon"];
  async function runTool(fc) {
    if (fc.name === "stay_quiet" && S.cur && S.cur.exact && !S.cur.at1 && !S.cur.noQuiet) { S.cur.noQuiet = true; tl("noquiet"); return { result: exactAgain(S.cur.exact).replace(/\n\n.*$/, "") }; }   // (a game's line, a call, what he typed for her: nothing there to keep quiet for)
    // «يا فريدة بابا نايم»: called by her name she always answers something (Dec 23: she kept quiet on it), told so once
    if (fc.name === "stay_quiet" && S.cur && !S.cur.noQuiet && (toHer(S.cur.asked) || nextOrder(S.cur.asked)) && !/اسكت|سكوت|سكات|هشش?|هسس?|ششش?|بطلي|كلميش|كفايه|خلاص| بس | وقفي /.test(" " + norm(S.cur.asked) + " ")) { S.cur.noQuiet = true; tl("noquiet"); return { result: "لأ، ده ليكي: " + (/ يا فريده /.test(" " + norm(S.cur.asked) + " ") ? "نادوا عليكي باسمك" : "بيكلموكي إنتي") + ". ردّي عليهم دلوقتي بصوتك في جملة واحدة كاملة." }; }
    if (fc.name === "stay_quiet" || fc.name === "end_call" || fc.name === "reply_house") { if (fc.name === "stay_quiet") { quiet("stay"); if (S.cur && S.cur.askN != null && S.live && S.live.spoke) { S.cur.hushed = S.cur.askN; endHere(S.live); } } return { result: "ok، وماتقوليش حاجة.", scheduling: "SILENT", mute: true }; }   // the code ends a talk, not the model (Dec 22: no goodbyes nobody asked for)
    // «اعملي وش زعلان»: her face does it already. Once in ten she opened a screen or drew a picture over it (Dec 23)
    if (["draw", "show_screen", "show", "play", "tv", "send_command", "take_photo"].includes(fc.name) && S.cur && S.cur.look && S.lookLast && Date.now() - S.lookLast.at < 15000 && !/ و?(?:ار?سم\S*|رسمه|صوريني|صورني|صوره|وريني|ورينا|افتحي\S*|شغلي\S*|هاتي\S*|العبي|نلعب|ابعتي\S*|اطفي\S*|اقفلي\S*|طفي\S*|ولعي\S*|وقفي\S*|قولي\S*) /.test(" " + norm(S.cur.asked) + " ")) { tl("noextra"); return S.live && S.live.spoke ? { result: "ok", scheduling: "SILENT" } : { result: "وشك بيعملها خلاص ومفيش حاجة تانية تتعمل. قوليها بصوتك في جملة واحدة عن نفسك." }; }
    if (fc.name === "draw" && S.cur && S.cur.toDraw && !(fc.args || {}).clear) { tl("noextra"); return S.live && S.live.spoke ? { result: "ok", scheduling: "SILENT" } : { result: "قلمك بيرسمها خلاص قدامه: " + FaridaAdds.say(S.cur.toDraw.names) + ". قوليله عنها جملة صغيرة وبس." }; }   // build 94: her pen draws it already
    if (GAMES.includes(fc.name)) S.playAt = Date.now();   // a game: he gets more time to answer
    const said = fc.name; fc = T() && T().unfold ? T().unfold(fc) : fc;   // her 13 short tools → the handlers they stand for
    if (fc.name === "hide_seek" && window.FaridaGames) fc = Object.assign({}, fc, { name: "game", args: { id: "hide" } });   // build 97: the one with her camera (games.js, seek.js)
    const a = fc.args || {};
    S.lastAct = Date.now();
    log("tool " + said + (said === fc.name ? "" : " → " + fc.name));
    const plug = window.FaridaPlug;   // build 9 (plug.js): the parts' tools; the parts' guards before any of her own
    if (plug && plug.has(fc.name)) return await plug.run(fc);
    try { const K = window.FaridaCamKey; if (K && K.wants && K.wants(fc)) await K.fresh(); } catch (e) { log("cam key: " + e.message); }   // build 105 («وريني الكاميرات», he said «لازم وشي برضه»): her eyes take one fresh look at who asks (2.4 s at most) before the key answers
    const blocked = plug ? plug.check(fc) : null;
    if (blocked) return blocked;
    if (["send_command", "desk", "device_internet"].includes(fc.name) && await unclear(fc)) { S.garbled = (S.garbled || 0) + 1; tl("garbled"); log(fc.name + " not done: his words came garbled"); return { result: NOT_CLEAR }; }
    if (fc.name === "face" || (fc.name === "make_faces" && a.style && !FACES[a.style])) return Date.now() - (S.lookAt || 0) < 6000 ? { result: "ok", scheduling: "SILENT" } : oneLook(a.mood || a.style);
    if (fc.name === "show_screen" || fc.name === "show") {
      const n = a.name || a.what;
      if (n === "face" && window.Draw && Draw.tool && Draw.busy) { try { await Draw.tool("clear_drawing", {}, S.live); } catch (e) {} }
      const ok = window.FaridaUI ? await FaridaUI.show(n) : false;
      if (!ok && window.FaridaCamKey && FaridaCamKey.wants && FaridaCamKey.wants(fc)) return FaridaCamKey.guard(fc) || { result: "(الكاميرات ماتفتحتش دلوقتي. ماتقوليش إنك فتحتيها: قولي في جملة قصيرة إنها ماتفتحتش ويطلبها تاني.)" };   // build 105: the key ran out on the way to the door (never «مش موجودة»)
      if (ok && n === "prayer" && window.Prayer && Prayer.answer) { try { return { result: "ok: الشاشة قدامه. " + Prayer.answer({ which: "all" }) }; } catch (e) {} }
      if (ok && n === "board" && window.FaridaHow && window.FaridaBoard && FaridaBoard.v) return { result: "ok: لوحة النجوم قدامه دلوقتي. " + FaridaHow.count(FaridaBoard.v) + " لو هتقولي عدد، ده هو بالظبط." };   // (build 100: she had said five, the board held two)
      return { result: ok ? "ok: الشاشة قدامه دلوقتي" : "الشاشة دي مش موجودة. الموجود: " + ["clock", "weather", "cameras", "face"].filter((m) => !(window.FaridaKid && FaridaKid.off && FaridaKid.off(m))).concat(window.FaridaPlug ? FaridaPlug.screens() : []).join(", ") + ".", scheduling: "SILENT" };
    }
    if (fc.name === "sing") {   // build 91: his words asked for it in a way songs.js doesn't know («تعرفي تغني؟ طب ورينا»)
      const F = window.FaridaSongs; if (!F || !F.ready) return { result: "لسه مفيش أغاني بمزيكا: غنّي إنتي سطرين صغيرين بصوتك." };
      const l = F.list(), id = (l.find((x) => x.id === a.id) || {}).id || ""; if (!F.start(id, "tool")) return { result: "المزيكا مش هتنفع دلوقتي: غنّي إنتي سطرين صغيرين بصوتك بهدوء." };
      S.toSing = { id, at: Date.now(), said: hisOf(S.cur) || S.songAsk }; return { result: "ok: الأغنية هتبدأ لوحدها أول ما تخلصي جملتك. قولي بس «يلا نغني سوا!»." };
    }
    if (fc.name === "take_photo") {
      const no = window.FaridaReport && !(window.Photo && Photo.busy) ? FaridaReport.photoTool(hisOf(S.cur), S.herLast) && FaridaReport.photoTool((S.cur && S.cur.words) || hisOf(S.cur), S.herLast) : "";   // (his words may have grown since she was asked)
      if (no) { tl("no-photo"); return { result: no }; }   // build 149: not one nobody asked for, and never «صورتها» of the television
      const words = String((S.cur && S.cur.words) || hisOf(S.cur) || "").trim(), pu = S.cur, busy = !!(window.Photo && Photo.busy);
      if (!busy && pu && pu.photoed) { tl("photo-again"); return { result: pu.photoed === "ok" ? "(الصورة اللي طلبها اتصورت خلاص واتحفظت، ومفيش صورة تانية اتصورت دلوقتي. صورة واحدة لكل «صوريني»: ماتناديش take_photo تاني غير لما يطلب صورة تانية بنفسه.)" : "(ماتصورتش ولا صورة دلوقتي. ماتجربيش تاني غير لما يطلب بنفسه، وماتقوليش إنك صورتي.)" }; }   // (Dec 30, 17:13: «صوريني» twice, ten photos: her own turns called it again and again)
      if (!busy && !words && (!pu || pu.own)) { tl("photo-again"); return { result: "(ماتصورتش أي صورة: محدش طلب صورة. ماتقوليش إنك صورتي.)" }; }   // (her own turn, no words of his: never; a fresh ask of his whose words are still on their way is his)
      if (pu) pu.photoed = "tried"; tl("photo-tool"); S.photoAt = Date.now();
      const r = window.Photo ? await Photo.take(a.seconds) : { ok: false, say: "الكاميرا مش جاهزة" }; if (pu && r && r.ok) pu.photoed = "ok";
      return { result: (r.ok ? "ok: " : "ماتصورتش: ") + r.say + ". قوليله ده في كلمة صغيرة." };
    }
    // build 8 (Dec 20): her little animations (fx.js), drawing on her screen like Skydive, his drawings, a game (draw.js)
    if (fc.name === "make_faces") return Date.now() - (S.lookAt || 0) < 6000 ? { result: "ok", scheduling: "SILENT" } : makeFaces(a.style);   // (his words did it already)
    if (fc.name === "tv_cameras") {   // 24.11: the cameras live on the TV (his ask), or off
      try { const b = await nasDevices({ op: "act", what: a.on === false ? "live_off" : "live_on" }); S.tvCams = (S.tvCams || 0) + 1; return { result: String(b.result || b.error || "ok").slice(0, 160) + ". قوليله ده في كلمة." }; }
      catch (e) { return FV().nasError(e); }
    }
    if (fc.name === "cartoon") return await cartoon(a);
    if (fc.name === "animate") {
      const r = window.Fx ? Fx.play(a.name, { tool: true }) : false;
      return { result: r ? "ok" : "مش موجودة. الموجود: " + (window.Fx ? Fx.names.join(", ") : "-"), scheduling: "SILENT" };
    }
    if (fc.name === "no_game") return { result: "دي مش من ألعابك ومابدأتش حاجة. لو طلبوا حدوتة أو نكتة احكيها إنتي بصوتك دلوقتي؛ ولو طلبوا حاجة تانية ليها أداة، ناديها؛ ولو عايزين لعبة قوليلهم اسمين من اللي عندك." };   // build 107 (voice-tablet.js gameOf)
    if (fc.name === "game") {   // build 83: Google asked for one of the games (his words were none the tablet knows): the tablet plays it, she says its line
      const F = window.FaridaGames, off = { result: "اللعبة دي مش شغالة دلوقتي. قوليله كده في جملة." }; if (!F || (window.Shush && Shush.silent)) return off;
      if (a.id === "end") { F.end("tool"); return { result: "خلصت اللعبة", scheduling: "SILENT" }; }
      if (F.on && F.on === a.id && F.age && F.age() < 15000) return { result: "اللعبة دي بدأت خلاص وجملتها اتقالت. ماتقوليش حاجة دلوقتي.", scheduling: "SILENT" };   // build 97: his words had begun it already, and her opening line was said twice (Dec 24, 10:39)
      const l = F.start(a.id === "next" ? "" : a.id, S.cur ? S.cur.words : ""); if (!l) return off; if (S.cur) { S.cur.exact = l; S.cur.owed = ""; } return { result: "اللعبة على شاشتك، والتابلت هو اللي بيحكم فيها. قولي بصوتك الجملة دي زي ما هي وبس: «" + l + "»" };
    }
    if (fc.name === "rps") return window.Rps ? await Rps.tool(a) : { result: "اللعبة مش شغالة على التابلت دلوقتي." };   // night 1
    if (fc.name === "count_fingers") return window.Rps ? await Rps.count() : { result: "عينيا مش شغالة دلوقتي." };   // night 1
    if (fc.name === "hide_seek") return window.Rps ? await Rps.hide() : { result: "اللعبة مش شغالة دلوقتي." };   // night 1
    if (["draw", "clear_drawing", "point_camera", "draw_with_me", "tictactoe"].includes(fc.name)) {
      if (!window.Draw) return { result: "الرسم مش شغال على التابلت دلوقتي." };
      return await Draw.tool(fc.name, a, S.live);
    }
    if (["meet", "remember", "forget", "who_is_here"].includes(fc.name)) {
      const r = window.Faces ? await Faces.tool(fc.name, Object.assign({ said: S.cur && S.cur.asked }, a)) : null;
      return r || { result: "عينيك مش شغالة دلوقتي." };
    }
    const fv = FV();
    const His1 = His();   // build 141: his to know, nobody else's
    if (fc.name === "house_status") {
      if (His1 && !(await His1.asked(S.cur))) { log("house_status: not him"); return His1.no(); }
      const quick = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("slow")), ms))]);
      // build 23: fresh (≤ 90 s) = at once; else the NAS for ≤ 1.5 s (3 s with nothing held), then what she holds
      if (!(S.hb && Date.now() - (S.hbAt || 0) < 90000)) {
        try { S.hb = await quick(nasGet("farida/hb", 3000), S.hb ? 1500 : 3000); S.hbAt = Date.now(); cacheSave(); } catch (e) { /* what she last knew */ }
      }
      S.hisTold = true; const h = S.hb, age = h && h.t ? Date.now() / 1000 - h.t : Infinity;
      return fv.houseStatusText(h, h ? h.u : null, { quiet: Math.min(age, (Date.now() - (S.nasSeen || 0)) / 1000), age: age }) + fv.HOUSE_SAY + (His1 ? His1.ONLY : "");
    }
    if (fc.name === "send_command") {
      const c = String(a.command || "").trim();
      // 24.9: something on her own face / screen: hers to do, never sent to the house. 24.12: the TV (a film, cartoons, the
      // cameras on it) goes to the house like from his phone («شغلي زوتوبيا» failed on her and worked on the phone)
      if (/عيد\s*ميلاد/.test(c) && /(?:سجل|احفظ|افتكر|اكتب)/.test(c) && window.Faces) { const b = await Faces.tool("bday", { fact: c }); if (b) { log("send_command kept: a birthday"); return b; } }   // build 124
      const car = window.FaridaCar && FaridaCar.on, yes = car ? FaridaCar.yes(c, S.cur, hisOf(S.cur)) : null;   // build 129: from his car (car.js)
      const mine = car ? "" : tabletAsk(c);
      if (mine === "make_faces") { S.notSent = (S.notSent || 0) + 1; log("send_command kept: her face"); if (Date.now() - (S.lookAt || 0) > 6000 && !lookAsked({}, c)) makeFaces("funny"); return { result: "وشك بيعملها دلوقتي. قولي معاها جملة صغيرة وبس، وماتقوليش «بعته»." }; }
      if (mine === "open_app") { S.notSent = (S.notSent || 0) + 1; log("send_command kept: the tablet's app"); const ap = FaridaApps.here(c); FaridaApps.go(ap, "tool"); return { result: FaridaApps.line(ap).trim() }; }
      if (mine && mine !== "cartoon" && mine !== "tv_cameras") { S.notSent = (S.notSent || 0) + 1; log("send_command kept: " + mine); return { result: "ماتبعتيش ده للبيت: ده على التابلت وإنتي اللي بتعمليه. نادي " + (OWN[mine] || mine) + " دلوقتي على طول، وماتقوليش «بعته»." }; }
      if (window.FaridaSure && FaridaSure.told(c) && S.cur && FaridaSure.told(S.cur.asked)) { S.notSent = (S.notSent || 0) + 1; log("send_command kept: hers to say"); return { result: "ده مش للبيت ومااتبعتش: قوليه إنتي بصوتك دلوقتي للي بيقصدوه، كأنه واقف قدامك." }; }
      if (fv.sameRequest(S.sentCmds, c)) return fv.CMD_DUP;
      const me = !His1 || car || await His1.asked(S.cur);
      if (!me && (His1.asksPriv(c) || (S.cur && His1.asksPriv(hisOf(S.cur))))) { S.notSent = (S.notSent || 0) + 1; log("send_command kept: his to know"); return His1.no(); }
      if (!me && (His1.netOrder(c) || (S.cur && His1.netOrder(hisOf(S.cur))))) { S.notSent = (S.notSent || 0) + 1; log("send_command kept: the internet's orders are his"); return His1.noOrder(); }
      const id = uuid(), said = (car ? hisOf(S.cur) || S.ownerSaid : S.ownerSaid).trim().replace(/\s+/g, " ");   // (the car: this order's own words; an older sentence about the cameras never refuses a new one)
      try { await nasPost("farida/cmd", yes ? { id: id, text: yes.v, said: "", sure: true } : { id: id, text: c, said: said }, 15000); }
      catch (e) { if (car && e.code === 409) { S.ownerSaid = ""; return FaridaCar.ask(c, c, S.cur, said); } if (car && e.code === 403) return "ماتعملتش: " + e.message + ". قوليله كده في جملة قصيرة."; return fv.nasError(e); }
      S.sentCmds.push(c); S.orderAt = Date.now(); S.ownerSaid = ""; S.pending[id] = Date.now(); (S.hisCmd = S.hisCmd || {})[id] = me; poll();
      return "اتبعت للبيت، ولسه هينفّذه ويرد. قولي «بعته» ومعاها الطلب في كلمتين بس (لو لسه ماقلتيهاش)، وماتقوليش إنه اتعمل ولا تسأليه حاجة تانية.";
    }
    if (fc.name === "desk") {
      const d = fv.deskArgs(a);
      if (d.say) return d.say;
      S.sentCmds.push(d.note); S.orderAt = Date.now();
      S.pending.desk = Date.now();   // the talk stays open while it moves
      const cmd = { op: "act", what: "desk", args: d.args };
      try { return fv.deskResult(await carOrder("desk", cmd)); }
      catch (e) { return e.say || fv.deskError(e); }
      finally { delete S.pending.desk; }
    }
    if (fc.name === "device_internet") {
      // build 107: no field is «required» any more, and with no action netPick CUTS: «رجّعي النت» without it would have cut it for good
      if (!/^(?:pause|resume|status|schedule|unschedule)$/.test(String(a.action || "").trim().toLowerCase())) return "ماعملتش حاجة: نادي device_internet تاني ومعاها action (pause = اقطعي، resume = رجّعي، status = شوفي، schedule، unschedule) والجهاز.";
      if (His1 && !(await His1.asked(S.cur))) { log("device_internet: not him"); return String(a.action).trim().toLowerCase() === "status" ? His1.no() : His1.noOrder(); }   // build 142: the internet's orders are his too
      // the device list from the NAS's «على الشبكة» (the tablet keeps no usage cache of its own)
      if (!S.devs || Date.now() - S.devsAt > 3 * 60000) {
        try { const b = await nasDevices({ op: "net" }); if (Array.isArray(b.net)) { S.devs = b.net; S.devsAt = Date.now(); cacheSave(); } } catch (e) {}
      }
      const r = fv.netPick(fv.netList(S.devs || [], null, false), a, { now: new Date(), loc: "ar-EG" });
      if (r.say) return r.say;
      S.sentCmds.push(r.note); S.orderAt = Date.now();
      try {
        const b = await carOrder(r.cmd.what + " " + r.cmd.mac, r.cmd);
        if (/^✓/.test(b.result || "")) (S.devs || []).forEach((x) => { if (x.mac === r.cmd.mac) { if (r.cmd.what === "pause") x.paused = r.min ? Date.now() / 1000 + r.min * 60 : 0; else if (r.cmd.what === "resume") delete x.paused; } });
        return fv.netResult(b);
      } catch (e) { return e.say || fv.nasError(e); }
    }
    return "unknown";
  }

  const talkBusy = () => herVoice() || S.toolN > 0 || S.toolBusy > 0 || !!S.turn || !!(S.live && S.live.busy);
  /** he waits for her: is it too long? The newer voice says nothing at all to what isn't for her (measured), so 4.5 s of
   *  nothing means that (3 s when her name was sure: told once more); the older ones may take 7 s */
  function overdue() {
    if (S.state !== "open" || !S.waitAt || !S.live || talkBusy()) return false;
    const w = Date.now() - S.waitAt, u = S.cur, first = !!(u && u.first && !u.at1), mute = S.live.words && u && u.askAt ? !(S.live.got >= u.askAt) : (S.live.msgs || 0) === S.msgs0;
    if (S.live.words && u) {   // asked in writing: nothing at all in 6.5 s is a dead line, never an answer (an empty one comes in half a second): the same words on a new one, once
      if (w <= (!u.asked ? 4000 : DRAWS.test(hisOf(u)) ? 10000 : u.own && !hisOf(u) ? OWN_MS : MUTE_MS)) return false;
      if (!u.asked && w <= 9000 && u.parts.some((p) => !p.fin && pen.jobs.includes(p))) return false;   // his words are still on their way (her pen's line came late): never thrown away for a «ردّي عليا»
      if (u.asked && mute && !u.redone) { u.redone = true; S.handle = ""; S.retryAt = 0; log("not a word from Google: asked again on a new line"); failed(1006, "not a word from Google", false, true); return true; }
      S.noAns++; if (first) S.hangs++; quiet("none"); return true;
    }
    if (w > NAME_MS && first && S.ready && mute && (S.nudged || S.sureBy === "trust")) { S.ready = false; S.handle = ""; S.retryAt = 0; log("the ready session was dead"); failed(1006, "not a word from Google", false, true); return true; }
    if (w <= (!anytime(S.live) ? ANSWER_MS : first && !S.nudged && S.openWhy === "her name" ? NAME_MS : NUDGE_MS)) return false;
    S.noAns++; if (first || !u) S.hangs++; quiet("none"); return true;
  }

  // ---- the clock of a talk (Dec 22: only her answers keep it open, never the room's talk): so long after her last word with
  //      nothing from him it closes: his phone's «idle» (15 s) with a face in front, 10 s with nobody seen, 45 s in a game,
  //      7 s after a hello of hers nobody answered. A turn of his she didn't answer in 8 s is counted (`hng`)
  setInterval(() => {
    wrOver();   // (a written talk that is over is told)
    if (S.state === "open") {
      countOpen();
      if (overdue()) return;
      const now = Date.now(), busy = talkBusy();
      const last = Math.max(S.readyAt || now, S.herDoneAt || 0, S.aiAt || 0, S.lastTool || 0, S.lastAct || 0);
      const game = playing();
      const lim = game && !S.gated ? Math.max(GAME_MS, gameWaits()) : (S.openWhy === "greet" || S.openWhy === "song") && !S.real ? (S.openO && S.openO.wait) || S.noReplyMs : faceNow() ? S.idleMs : Math.min(S.idleMs, ALONE_MS);
      if (!busy && !S.waitAt && !S.tells.length && now - last > lim) close(S.gated ? "nobody called her" : S.real ? "quiet" : "no reply");
      else if (now - S.openedAt > CAP_MS * (gameOn() ? (gameWaits() ? 6 : 2) : 1) && !busy && !S.waitAt) close("10 min");   // (ten questions of the reading game are on: they are not ended at their twentieth minute, build 103)
      else if (S.gated && now - S.openedAt > GATED_CAP_MS) close("gated 3 min");
    }
    if (S.offUntil && S.offUntil <= Date.now()) { S.offUntil = 0; S.offWhy = ""; }
    netHeal(); mood(); minutes();
    // build 23: deaf (nothing can hear her name) shows on her face; how she hears it goes to her log / the NAS on a change
    // (no internet hides it in health(): away with the NAS unreachable too she hears nothing, the sign shows it)
    const hh = health(), deaf = hh === "deaf" || (hh === "net" && deafNow());
    if (deaf !== S.deaf) {
      S.deaf = deaf; faceCall("deaf", deaf);
      log(deaf ? "deaf: nothing can hear her name (a tap still works)" : "hearing again");
      // only deafness is a failure for the NAS's report (her errors); a change of the way she hears is in her log
      if (deaf) { try { window.FaridaDiag && FaridaDiag.add("hearing", "deaf: her ears on the NAS are off, Google's check can't run, the gated fallback is refused (a tap still works)"); } catch (x) {} }
    }
    const path = hearPath();
    if (path !== S.path) { const was = S.path; S.path = path; if (was && was !== "-") log("her name is heard by: " + path + " (was " + was + ")"); }
  }, 1000);
  let plugSpeaking = false;   // build 9 (plug.js): "speaking" {on} on each change of her voice in a talk opened by her name
  setInterval(() => {
    eyes();
    if (S.doubt) doubtNow();
    if (S.hunch) hunchNow(); else if (pen && (pen.cur || S.penJob) && S.state === "idle" && !penKept()) pen.drop();   // (nobody's any more)
    if (S.held.length && S.state === "open" && S.live && S.live.words && !hisNow(S.live) && Date.now() - S.turnAt > 400) { heardHer(); letOut(S.live); }   // her answer was here before his turn ended, and his final words take their time
    if (S.state === "open" && S.live && S.live.words && S.waitAt && !S.turn && !S.doubt && S.cur && Date.now() - S.turnAt > SLOW_MS) stoodWords(S.cur);
    if (S.paused) standsStill();
    if (pen) pen.tick(S.state === "idle" ? !!S.hunch || S.penWant || Date.now() - (S.endAt || 0) < 5000 : !!(S.live && (S.live.words || (S.state === "opening" && inWords(voices()[0])))));
    overdue();
    if (S.tells.length) tellNow();
    if (S.toSing && S.state === "open" && ((!talkBusy() && !S.waitAt && Date.now() - S.toSing.at > 700) || Date.now() - S.toSing.at > (herVoice() || S.held.length ? 9000 : 3500))) singNow(S.toSing, S.toSing.said);   // build 91: her tool: her sentence first (none in 3.5 s: the song)
    // build 23: a window a policy refused (nobody around at work) is checked after all when a face comes within 5 s
    const rf = S.refused;
    if (rf && (Date.now() - rf.refusedAt > 5000 || rf.again)) S.refused = null;
    else if (rf && faceNow() && S.state === "idle") { S.refused = null; rf.again = true; rf.face = true; offer(rf); }
    const sp = !!(S.live && S.awake && !S.gated && (S.live.speaking || S.live.remainingMs > 0));
    if (sp !== plugSpeaking) { plugSpeaking = sp; if (window.FaridaPlug) FaridaPlug.emit("speaking", { on: sp }); }
  }, 200);

  /** her heartbeat to the NAS (home.json `tk=`): the talk side, no words, no names. Build 8: the name check's health
   *  (gst ok | e<code> | -, its answers: her name / not her / no words, the median ms), her ears, where her settings
   *  came from (nas | cache | none) and whether the NAS answered lately */
  function hb() {
    const m = minutes(), G = S.gate, ms = G.ms.slice().sort((x, y) => x - y);
    const ears = !window.Ears ? "none" : Ears.state === "on" ? "on-" + (Ears.tap || "?") + (Ears.why ? "-warn" : "") : String(Ears.state).replace(/[^A-Za-z]+/g, "-").slice(0, 20);
    return { wake: eyeMode(), why: health() || "-", day: dayBeat(), min: m.min, of: m.of == null ? "-" : m.of, ses: m.sessions, gq: gqBeat(), lsn: window.Listen ? Listen.beat() : "-", gses: budget().gated, chk: m.checks, call: S.called, drop: S.drops, rty: S.retries || 0, cut: S.cuts, cutw: [S.cutWhy.w, S.cutWhy.b, S.cutWhy.n].join("."),
      gate: hearPath(), cerr: S.checkErr || "-", gst: G.st, gok: G.ok, gno: G.no, gnil: G.nil, gms: ms.length ? ms[ms.length >> 1] : -1, hear: EARS.ok + "/" + EARS.fail + (earsOn() ? "" : "off"),
      mind: window.Mind ? ((m) => m.f + "/" + m.h + "/" + m.s + (m.q ? "-q" + m.q : "") + (m.err ? "-e" : ""))(Mind.status()) : "-",
      ears: ears, conf: S.conf ? S.confSrc + (S.conf.key ? "" : "-nokey") : "none", nas: S.nasSeen ? (Date.now() - S.nasSeen < 6 * 60000 ? "ok" : "old") : "none",
      // build 23: the office's refusals (nf: nobody around, nt: no token), windows dropped, her ears' timeouts / errors,
      // their slowest answer of the last 20 (ms), the page's age (s), her ears' room floor (dB, contract F; -999 = none
      // yet), the sound format she sends (`hf`: u mu-law, p pcm16), silent, ف-ر-د misses
      pol: polText(), qd: Q.qd, eto: S.eto, eer: S.eer, emx: S.emx.length ? Math.max.apply(null, S.emx) : -1, pup: Math.round((Date.now() - S.startAt) / 1000),
      vf: window.Ears && isFinite(Ears.floorDb) ? Math.round(Ears.floorDb) : -999, hf: useUlaw() ? "u" : "p", sil: window.Shush && Shush.silent ? 1 : 0, silw: S.silw, shu: window.Shush && Shush.beat ? Shush.beat() : "-", act: S.actDone, nsc: S.notSent || 0, grd: [S.tails || 0, S.unasked || 0, S.enough || 0, S.housed || 0, S.wrote || 0, S.mum || 0, S.thin || 0, S.hums].join("."), mwd: [S.earsT || 0, S.earsW || 0].join("."), mfc: S.faces || 0, gam: window.FaridaGames ? FaridaGames.hb() : "-", kid: [S.kidsPlayed || 0, window.Kids ? Kids.shown + "." + Kids.taps : "-", S.tvCams || 0].join("."), wrm: [S.warmN, S.warmUsed, S.warmDrop, S.warm && S.warm.ok ? 1 : 0, S.warmWhy || "ok"].join("."), mut: (micShut() ? 1 : 0) + "." + (S.mutN || 0) + (micShut() ? "." + Math.min(99999, Math.round(micFor() / 60000)) : ""), ear: window.EarSign ? EarSign.S.shown + "." + (EarSign.S.crossed || 0) : "-", cnx: [med(S.lat.o), pen ? pen.upMs() : -1, Math.max(S.slowLine || 0, pen ? pen.upMax : 0)].join("."), cus: Math.round(cushion0() * 100) + "." + (S.gaps || 0), lat: [med(S.lat.c), med(S.lat.a), med(S.lat.r), Math.round(med(S.lat.k) / 10), Math.round(med(S.lat.g) / 10)].join("."), prm: [S.owed || 0, S.empty || 0, S.blankN || 0, S.falseN || 0, Math.round(quieter() * 10), S.blankOk || 0, S.looks || 0, S.sures || 0].join("."), hgk: [S.noAns, 0, S.nudgeN || 0, S.nudgeOk || 0, S.stalls || 0, S.stallMax || 0].join("."), tn: [S.turns, S.answers, S.quiets, S.noAns, S.caps, S.byes, S.garbled || 0].join("."), dbt: [S.dbt.yes, S.dbt.no, S.dbt.trust].join("."), bt: window.Beat ? Beat.n + "." + (Beat.bpm || 0) + "." + Beat.top + "." + String(Beat.why).replace(/ /g, "") : "-", rp: (window.Rps ? Rps.n + "." + (Rps.hides || 0) : "0.0") + "." + (S.oflGames || 0), hng: S.hangs + "." + String((S.live && S.live.model) || S.lastModel || "-").replace(/^gemini-|native-audio-/g, "").slice(0, 30), nm: S.nm, oq: S.oq, nu: S.nu, nr: S.nr, wc: S.wc, wr: WR.n, wrl: WR.lines || 0, wre: WR.err || "-", off: window.FaridaAsleep ? 1 : 0, offn: S.offN,
      tap: [tp.n, tp.open, tp.woke, tp.none, tp.why].join("."),   // build 94: touches on her face . talks they opened . times they woke her . those that did nothing . why the last one
      sw: ((w) => ["n", "t", "g", "o", "h"].map((k) => k + (w[k] || 0)).join("."))(budget().sw || {}), oall: Math.ceil((budget().openAll || 0) / 60000), hc: S.hbAt ? Math.round((Date.now() - S.hbAt) / 1000) : -1, hcn: HC.n,
      // build 24: her own ears: bursts learnt (her name / not), templates, armed, her «نعم؟» kept; the line, the share of
      // hers it catches, ms a step; hits, wakes, wrong wakes, «نعم؟» said
      // build 24 p3: talks with no internet (woken, answered by the house, said aloud), who answered, her offline voice
      ofl: (S.oflAsk || 0) + "." + S.oflOk + "." + S.oflSaid + "." + (S.oflMine || 0), oby: S.oflBy || "-", tts: (() => { try { return NAT && NAT.ttsState ? String(NAT.ttsState()).slice(0, 24) : "-"; } catch (e) { return "-"; } })(),
      ...((s) => s ? { sp: [s.p, s.n, s.t, s.armed ? 1 : 0, s.yes ? 1 : 0].join("."), spl: [s.line, s.rec, s.ms, s.nt == null ? "-" : s.nt, s.pm == null ? "-" : s.pm].join("/"), spd: s.dw ? [s.dw.pm, s.dw.nt, s.dw.n90].join("/") : "-", spn: [s.hits, S.spot, S.spw, S.spotSaid, s.miss || 0].join(".") } : { sp: "-" })(window.Spot ? Spot.stats() : null),
      nmd: window.FaridaName ? FaridaName.beat() : "-",   // Dec 22: her name model's shadow
      meet: (window.FaridaMeet && FaridaMeet.hb()) || "-",   // build 85: in a meeting now . meetings today . minutes . pieces still on the tablet . how the last one ended
      alb: (window.FaridaAlbum && FaridaAlbum.hb()) || "-",   // build 86: her photo album: opened . by voice . taken away . brought back
      app: (window.FaridaApps && FaridaApps.hb()) || "-",   // build 84: apps opened . ready . on the list . opened by voice
      pen: pen ? pen.beat() : "-" };   // his words in writing: sessions.broken.late.ms to the final words
  }
  function polText() {
    try { const p = window.Office && typeof Office.pol === "function" ? String(Office.pol()) : "-"; return p.replace(/[^A-Za-z0-9._/-]/g, "").slice(0, 24) || "-"; } catch (e) { return "-"; }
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

  // 24.9: asleep after a talk (or her name not heard for long) and someone comes in front: her eyes open (no sound)
  setInterval(() => {
    if (!S.asleep || S.sleepWhy !== "talk over" || S.state !== "idle" || (window.Shush && Shush.silent) || window.FaridaAsleep) return;
    if (S.byeFace > 0) { S.byeFace = faceNow() ? 3 : S.byeFace - 1; return; }   // who said goodbye is still there (gone = not seen for 6 s)
    if (faceNow()) { S.asleep = false; S.sleepWhy = ""; log("awake (someone in front)"); eyes(); }
  }, 2000);

  /** build 9 (office.js): at work the house's news wait for his face in front; a broken office.js never stops her voice */
  function houseOk() { try { return !window.Office || Office.houseOk() !== false; } catch (e) { return true; } }

  // build 9 (plug.js): FaridaPlug.say(text) inside a talk opened by her name goes to her now; false = not now (plug keeps it
  // for his next «فريدة»). Never opens a session.
  if (window.FaridaPlug) FaridaPlug.sayHook = (text, key) => {
    if (S.state !== "open" || !S.awake || S.gated || !S.live) return false;
    tell(text, key ? "plug-" + key : ""); S.lastAct = Date.now(); return true;
  };
  window.Talk = { tl, hisVoice, HIS, toThem, touchOpens, noNetSaid, seenWithin, air, sayReady, soloOff, near, READY, drawAsked, gameLine, phoneGame, newShapes, moveShow, facesSaid, micMute, micShut, micByBtn, micFor, S, WR, EARS, speakerChain, lineOpts, _wake: (c, w) => wakeByName(c, w), writeTalk, writing, open, close, hush, unhush, tool, failed, loadConf, tabletAsk, localAnswer, makeFaces, anyMove, cartoon, warmUp, warmTick, warmNo, dropWarm, WARM, voices, tell, know, sure, doubtNow, hunchNow, beginTurn, applyTune, runActs, doAct, mood, why, health, pump, dayKey, localDay, nextReset, BACKOFF, nasPost, nasGet, night,
    social, hello, wake, nameIn, eyeMode, minutes, hb, budget, CHECK, BUDGET, gqGet, get CAP() { return CAP; }, sleep, wakeUp, check, checkWait,
    // build 23: the wake pipeline, for tests and her report
    Q, EARS, nearMiss, nearOf, callsHer, nameRight, hearPath, deafNow, googleOk, useChecks, ulaw, trimWin, skipped, applyModels,
    get state() { return S.state; }, get awake() { return S.awake; }, get asleep() { return S.asleep; } };

  // ---- start (a reload in the middle of a talk leaves no call audio mode behind)
  try { NAT && NAT.audioMode && NAT.audioMode(false); } catch (e) {}
  { const c = confCached(); if (c) { S.conf = c; S.confSrc = "cache"; } }   // she can talk at once, the NAS refreshes it
  loadConfig().then(loadConf, loadConf);
  if (window.Ears) { Ears.on("start", onStart); Ears.on("end", onEnd); Ears.on("frame", onFrame); }
  if (window.Spot) {   // build 24: her own ears
    Spot.when = () => S.state === "idle";
    Spot.onHit(spotWake);
    setTimeout(function yes() {   // her «نعم؟» once, in her call voice (kept on the tablet after that)
      const c = S.conf;
      if (c && c.key && !(window.Shush && Shush.silent)) Spot.makeYes(c.key, c.voice || S.voice, ["gemini-2.5-flash-preview-tts", "gemini-2.5-pro-preview-tts"]);
      if (!Spot.hasYes((c && c.voice) || S.voice)) setTimeout(yes, 30 * 60000);
    }, 90000);
  }
  minutes();
  tapHook();
})();
