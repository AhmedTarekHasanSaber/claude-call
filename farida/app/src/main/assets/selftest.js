// selftest.js: she tests herself in silence (Dec 22 «عايز حل نهائي لمشكلة التواصل … اسهر عليها»). The house sends made-up
// sentences (`house farida selftest <branch>/<job>`, home-agent/self_test.py); her ears hear them instead of the mic and the
// whole way runs for real on this very tablet: her name at the NAS, the session, his words, her answer. Her speaker is at zero,
// no tool really runs, nothing goes to her memory or her notes, the screen is covered. What happened when goes back to the house
// (POST farida/selftest). While it runs nothing of the room is heard at all. Only while nobody is there and nobody talks to her.
//   job: {name, steps: [{name, clip: base64 mu-law 16 kHz, wait: ms for her answer, gap: ms before the next one,
//        barge: ms after her last answer began (the next sentence cuts in) }], force: true = also with somebody in front}
(function () {
  "use strict";
  const MAX_MS = 110000, NOISE = .0007;
  const T = () => window.Talk, E = () => window.Ears, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const log = (m) => console.log("selftest " + m);
  /** mu-law bytes (base64) → samples −1..1 */
  function ulaw(b64) {
    const s = atob(b64), out = new Float32Array(s.length);
    for (let i = 0; i < s.length; i++) { const u = ~s.charCodeAt(i) & 255, e = (u >> 4) & 7, v = ((((u & 15) << 3) + 132) << e) - 132; out[i] = (u & 128 ? -v : v) / 32768; }
    return out;
  }
  /** the mic's place: the sentence that plays now, then a very quiet hiss */
  function source() {
    const o = { x: null, at: 0, endAt: 0, last: 0 };
    o.play = (x) => { let l = x.length - 1; while (l > 0 && Math.abs(x[l]) < .02) l--; o.x = x; o.at = 0; o.last = l; o.endAt = 0; };
    o.frame = (n) => {
      const f = new Float32Array(n);
      for (let i = 0; i < n; i++) f[i] = (Math.random() * 2 - 1) * NOISE;
      if (o.x) { for (let i = 0; i < n && o.at < o.x.length; i++) f[i] += o.x[o.at++]; if (!o.endAt && o.at > o.last) o.endAt = Date.now(); if (o.at >= o.x.length) o.x = null; }
      return f;
    };
    return o;
  }
  function cover(show) {
    let el = document.getElementById("selftest"); if (!show) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement("div"); el.id = "selftest"; el.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:#000;color:#2c2c30;display:flex;align-items:center;justify-content:center;font:16px sans-serif"; el.textContent = "بجرّب نفسي ثواني…"; document.body.appendChild(el); }
  }
  /** why it can't run now, or "" */
  function why(job) {
    const t = T(), S = t && t.S, e = E(); if (!S || !e) return "no parts";
    if (window.FaridaAsleep) return "power"; if (window.Shush && Shush.silent) return "silent"; if (e.muted) return "muted"; if (e.state !== "on") return "ears " + e.state;
    if (S.state !== "idle" || S.hunch) return "talking"; if (window.FaridaRec) return "recording";
    if (!job.force && (e.speaking || (window.Faces && Faces.presentIds && (Faces.presentIds().length || (Faces.here || 0) > 0)))) return "somebody is there";
    return "";
  }
  // ---- her line (Dec 23): her first sound came 3.5-4.7 s after an ask that takes 1-2.5 s from the house's own box, and nobody could say where the rest
  //      went. `house farida net`: the way to the house, to Google, a session with nothing in it and one like hers, the writing one, and how long the
  //      page stood still meanwhile. Nothing is heard, said or shown, so she may be silent and he may be there; only never while she talks
  const TD = new TextDecoder(), ASKS = ["عاصمة فرنسا إيه؟", "قولي اسم لون من الألوان في جملة.", "السما لونها إيه بالنهار؟"];
  const wifi = (on) => { try { return window.FaridaNative && FaridaNative.wifiAwake ? String(FaridaNative.wifiAwake(!!on)) : "-"; } catch (e) { return "err"; } };
  /** how the page itself does: → a function that ends it: {still: [times it stood still for more than 0.1 s, the longest, ms of standing still in all, out of ms],
   *  eyes: [frames a second, ms each], looks, busy (busy.js: who took the time)} */
  function meter() {
    const now = () => performance.now(), t0 = now(), F = window.Faces ? Faces.S : null, X = window.Face && Face.cost, c0 = F ? F.checks : 0, h0 = F ? F.hand.checks : 0, x0 = X ? [X.n, X.ms] : [0, 0], still = [0, 0, 0, 0];
    let last = t0, on = true, fr = 0; if (F) for (const k of ["read", "pic", "got"]) F.grab[k] = [0, 0, 0];
    const beat = setInterval(() => { const d = Math.round(now() - last) - 50; last = now(); if (d > 20) still[2] += d; if (d > 100) { still[0]++; still[1] = Math.max(still[1], d); } }, 50);
    (function f() { fr++; if (on) requestAnimationFrame(f); })();
    if (window.Busy) Busy.start([[window.Ears && Ears.port, "onmessage", "ears"]]);
    return () => {
      const s = still[3] = Math.round(now() - t0); on = false; clearInterval(beat);
      return { still, eyes: [Math.round(fr / s * 1000), X && X.n > x0[0] ? Math.round((X.ms - x0[1]) / (X.n - x0[0]) * 10) / 10 : -1], busy: window.Busy ? Busy.stop() : null,
        looks: F ? { ort: F.ort, pics: F.pics, grab: JSON.parse(JSON.stringify(F.grab)), faces: F.checks - c0, ms: F.ms, hands: F.hand.checks - h0, hms: F.hand.ms, here: F.tracks.length, err: F.lineErr || "" } : null };
    };
  }
  async function line(job) {
    const t = T(), S = t.S, out = { lan: [], web: [], voice: [], pen: [] }, now = () => performance.now(), since = (a) => Math.round(now() - a);
    const page = meter();
    const ms = async (f) => { const a = now(); try { await f(); return since(a); } catch (e) { return -1; } }, talking = () => S.state !== "idle";
    try {
      if (job.still) {   // only that: as she is, then with no looks at faces and hands
        const n = Math.min(60, job.still) * 1000, F = window.Faces && Faces.S; await sleep(n); Object.assign(out, page()); if (!F) return out;
        F.holdTill = Date.now() + n + 1500; await sleep(1000); const e = meter(); await sleep(n - 1000); out.none = e(); F.holdTill = 0; return out;
      }
      if (job.room) {   // build 97 (hide and seek): the map of her room: how long one look at it takes here, what the page does meanwhile, and which things she knows in it (their names and how much of the picture they fill; no picture of it goes anywhere)
        const F = window.Faces, K = (window.FaridaSeek && FaridaSeek.KIND) || {}, o = out.room = { load: -1, ms: [], things: {}, people: 0, err: "" }; let r = null;
        for (let i = 0; i < Math.min(8, job.room); i++) { const a = now(); try { r = F && F.room ? await F.room() : null; } catch (e) { o.err = String((e && e.message) || e).slice(0, 80); break; } if (!r) { o.err = "no camera"; break; } if (o.load < 0) o.load = Math.round(r.load || 0); o.ms.push([Math.round(r.ms), since(a)]); await sleep(900); }
        if (r && r.label) for (let i = 0; i < r.label.length; i++) { if (r.person[i] > .5) o.people++; const k = K[r.label[i]]; if (k) o.things[k] = (o.things[k] || 0) + 1; }
        if (F && F.roomFree) F.roomFree(); return Object.assign(out, page());
      }
      const ways = async (a, b) => {
        for (let i = 0; i < 8; i++) { a.push(await ms(() => t.nasGet("farida/hb", 8000))); await sleep(150); }
        for (let i = 0; i < 6; i++) { b.push(await ms(() => fetch("https://generativelanguage.googleapis.com/", { method: "HEAD", mode: "no-cors", cache: "no-store" }))); await sleep(150); }
      };
      await ways(out.lan, out.web); out.lan2 = []; out.web2 = [];
      if ((out.awake = wifi(true)) === "on") { await sleep(700); await ways(out.lan2, out.web2); } wifi(false);
      const o = t.lineOpts(); if (!o) return Object.assign(out, { err: "no key" });
      for (const kind of (job.kinds || ["bare", "hers", "awake", "blob"]).slice(0, 6)) {   // bare = nothing in it · hers = what a talk has · awake = hers, the Wi-Fi's radio never sleeping · blob = hers, its messages read the old way (build 73)
        if (talking()) { out.err = "talking"; break; }
        wifi(kind === "awake"); const r = { kind, open: -1, ready: -1, asks: [] }, live = new GeminiLive(kind === "bare" ? Object.assign({}, o, { system: "ردي بالمصري في جملة قصيرة واحدة.", tools: [] }) : o), a = now(); out.voice.push(r);
        let q = null; const up = live._connect(o.models[0]), ws = live.ws, h1 = ws.onopen, h2 = ws.onmessage; if (kind !== "blob") ws.binaryType = "arraybuffer";
        ws.onopen = (e) => { r.open = since(a); h1(e); };
        ws.onmessage = async (ev) => {
          const d = typeof ev.data === "string" ? ev.data : ev.data.byteLength != null ? TD.decode(ev.data) : await ev.data.text(); if (!q) return h2({ data: d });
          const n = since(q.a), m = JSON.parse(d), sc = m.serverContent || {}, set = (k) => { if (q.ms[k] == null) q.ms[k] = n; };
          set("ack"); if (sc.outputTranscription) set("text"); if (((sc.modelTurn || {}).parts || []).some((x) => x.inlineData)) { set("first"); q.ms.kb = (q.ms.kb || 0) + d.length / 1024; q.ms.last = n; } if (sc.generationComplete) set("whole"); if (sc.turnComplete || m.toolCall) { set("done"); q.over(); }
        };
        if (!await up) { r.err = String(live.lastError || "no session").slice(0, 80); continue; } r.ready = since(a);
        for (const text of ASKS.slice(0, job.asks || 3)) {
          if (ws.readyState !== 1 || talking()) break;
          q = { a: now(), ms: {} }; const over = new Promise((ok) => { q.over = ok; }); ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text }] }], turnComplete: true } }));
          await Promise.race([over, sleep(12000)]); if (q.ms.kb) q.ms.kb = Math.round(q.ms.kb); r.asks.push(q.ms); await sleep(400);
        }
        live.closed = true; try { ws.onclose = null; ws.close(); } catch (e) {}
      }
      for (let i = 0; i < 2 && window.FaridaScribe && !talking(); i++) {
        const p = new FaridaScribe({ key: () => o.key, setup: o.scribe, frames: () => [], oldest: () => 0, now: () => 0 }), a = now(), r = [-1, -1]; p.open(); if (!p.ws) break;
        const h = p.ws.onopen; p.ws.onopen = (e) => { r[0] = since(a); h(e); }; while (!p.ready && p.ws && since(a) < 12000) await sleep(10); if (p.ready) r[1] = since(a); p.shut(); out.pen.push(r);
      }
    } catch (e) { out.err = String((e && e.message) || e).slice(0, 80); } finally { wifi(false); if (!out.still) Object.assign(out, page()); }
    return out;
  }
  const build = () => { try { return String(window.FaridaNative ? FaridaNative.version() : "web"); } catch (e) { return ""; } };
  let busy = false;
  /** started by the house's order (talk.js doAct): the job is fetched, run, and its numbers sent back */
  function run() { if (busy) return false; busy = true; go().catch((e) => log("failed: " + (e && e.message))).then(() => { busy = false; }); return true; }
  async function go() {
    const t = T(), S = t.S, job = await t.nasGet("farida/selftest", 30000);
    if (job && job.net) {
      const o = { id: job.id, name: String(job.name || ""), v: build(), at: Date.now(), why: window.FaridaAsleep ? "power" : S.state !== "idle" ? "talking" : "", steps: [] };
      if (!o.why) o.net = await line(job.net === 1 ? {} : job.net); await t.nasPost("farida/selftest", o, 20000); log("her line: " + (o.why || JSON.stringify(o.net).slice(0, 700))); return;
    }
    if (!job || !Array.isArray(job.steps) || !job.steps.length) { log("no job"); return; }
    const out = { id: job.id, name: String(job.name || ""), v: build(), at: Date.now(), why: why(job), steps: [] };
    if (!out.why) { try { await steps(job, out); } catch (e) { out.why = "error " + String((e && e.message) || e).slice(0, 80); } }
    await t.nasPost("farida/selftest", out, 20000); log("done: " + (out.why || out.steps.length + " steps"));
  }
  async function steps(job, out) {
    const t = T(), S = t.S, e = E(), src = source(), t0 = Date.now(), over = () => Date.now() - t0 > MAX_MS;
    const X = S.test = { t0, ev: [], words: [], tools: [], ready: !!job.ready, n0: e.n }; e.test = src.frame; cover(true);
    out.model = ""; out.cushion = 0;
    try {
      await sleep(1500);   // her ears settle on the quiet
      if (job.ready) { if (!S.warm) t.warmUp(); for (let i = 0; i < 60 && !(S.warm && S.warm.ok); i++) await sleep(100); }   // as with a face in front: the session waits for her name
      out.ready = !!(S.warm && S.warm.ok);
      for (const st of job.steps.slice(0, 8)) {
        if (over()) break;
        const from = X.ev.length, w0 = X.words.length, k0 = X.tools.length, at = Date.now(); src.play(ulaw(st.clip));
        const mine = () => X.ev.slice(from), has = (re) => mine().find((x) => re.test(x[1]));
        while (!src.endAt && Date.now() - at < 20000) await sleep(20);
        const end = src.endAt || Date.now(), wait = Math.min(30000, st.wait || 14000);
        while (Date.now() - end < wait && !over()) {
          const a = has(/^aloud$/); if (a && st.barge && Date.now() - X.t0 - a[0] >= st.barge) break;
          if (!(a && st.barge) && a && mine().some((x) => x[1] === "done" && x[0] > a[0]) && !(S.live && (S.live.speaking || S.live.remainingMs > 0 || S.live.busy))) break;
          if (has(/^(close|quiet|not-her)/) && S.state === "idle" && !S.hunch) break;
          await sleep(30);
        }
        const rel = (re) => { const x = has(re); return x ? x[0] + X.t0 - end : null; };
        out.steps.push({ name: String(st.name || ""), said_s: +((end - at) / 1000).toFixed(1), ms: { hit: rel(/^(hunch|open)/), sure: rel(/^sure/), up: rel(/^up-/), soon: rel(/^soon$/), ask: rel(/^ask$/), first: rel(/^her$/), aloud: rel(/^aloud$/), done: rel(/^done$/) },
          words: X.words.slice(w0).reduce((l, x) => { const p = l[l.length - 1]; if (p && p[0] === x[0]) p[1] += x[1]; else l.push(x.slice()); return l; }, []).map((x) => x[0] + ": " + x[1].slice(0, 400)), tools: X.tools.slice(k0), ev: mine().slice(0, 60).map((x) => (x[0] + X.t0 - end) + " " + x[1]) });
        out.model = S.lastModel || out.model; out.cushion = S.live && S.live.cushion || out.cushion;
        if (!st.barge) await sleep(Math.min(20000, st.gap || 1200));
      }
      out.end = S.state + " " + (S.lastEnd || "");
    } finally { if (S.state !== "idle") t.close("selftest"); await sleep(300); e.test = null; S.test = null; cover(false); }
  }
  window.SelfTest = { run, why, line, get busy() { return busy; }, _ulaw: ulaw, _source: source };
})();
