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
  const build = () => { try { return String(window.FaridaNative ? FaridaNative.version() : "web"); } catch (e) { return ""; } };
  let busy = false;
  /** started by the house's order (talk.js doAct): the job is fetched, run, and its numbers sent back */
  function run() { if (busy) return false; busy = true; go().catch((e) => log("failed: " + (e && e.message))).then(() => { busy = false; }); return true; }
  async function go() {
    const t = T(), S = t.S, job = await t.nasGet("farida/selftest", 30000); if (!job || !Array.isArray(job.steps) || !job.steps.length) { log("no job"); return; }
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
  window.SelfTest = { run, why, get busy() { return busy; }, _ulaw: ulaw, _source: source };
})();
