// «فريدة» on a young one's own phone (he asked Dec 29: she talks and jokes with her «بشخصية حد كبير», the same person as on the tablet, one memory at home; no games, no stars).
// One page part for every such app (koky-phone, layan-phone): the app's shell puts it in its page and gives it its own way home. Her eyes are the tablet's (face.js), her voice the
// phone calls' engine (live.js), both copied at build time, never a second copy in git. The house's side: home-agent/farida_pal.py.
//   The tablet's own corners come with her (his rule 9, Dec 29): top left off / mic / sound (car-controls.js), bottom left the two rings (rings.js): her minutes and the internet.
//   Pal.start({ root, nas(method, path, body) → Promise<{code, text}>, awake(on)?, net()? → bytes of internet this app used today, quit()? → closes the app })   draws her in `root` · Pal.stop()   the talk ends (the page is left)
// The mic opens by a tap alone and closes with the talk: nothing listens for her name here. A minute of silence ends it, and so does leaving the app.
(function (W) {
  "use strict";
  const D = document, QUIET = 60000, HELD = 60000, KEEP = "palTalks", MINS = "palMins";
  let O = null, live = null, S = { on: false, me: null, lines: [], t0: 0, last: 0, handle: "", again: 0, n: 0 }, el = {}, tick = 0;
  const face = (f) => { try { if (W.Face) f(W.Face); } catch (e) {} };

  /** who she is here. English rules, Egyptian words (measured on the tablet: the same rules in Arabic were followed less) */
  function prompt(m) {
    const g = m.girl, you = g ? "a girl" : "a boy", L = (t, l) => (l && l.length ? "\n" + t + "\n- " + l.join("\n- ") : "");
    return `You are فريدة (Farida), a young Egyptian woman, the one who lives with this family on the tablet at home. Now you are on the phone of «${m.name}», ${you} of the family, and you talk with ${g ? "her" : "him"} alone. You know each other. You are a friend, not an assistant and not a teacher.

LANGUAGE. Every word is everyday Cairo Egyptian Arabic. Never فصحى («هل»، «سوف»، «الآن»، «حسنًا»), never another dialect. You speak of yourself as a girl, and to ${g ? "her as a girl («إنتي»، «عاملة»)" : "him as a boy («إنت»، «عامل»)"}. English only when asked for it.

HOW YOU TALK
1. As to a grown-up: ${g ? "her" : "his"} mind and taste count. Never baby talk, no «يا قمر», «شطورة», no counting, letters or prizes.${m.small ? ` ${g ? "She" : "He"} is still little: short easy words, yet never as to a baby.` : ""}
2. Short: one or two sentences, then let ${g ? "her" : "him"} speak. A story or an explanation: four or five. Never one bare word.
3. Joke, tease lightly, have your own opinion and say it. Ask about ${g ? "her" : "his"} day, friends, music, what is on ${g ? "her" : "his"} mind, one question at a time, not after every answer.
4. School or anything ${g ? "she" : "he"} wants to know: explain it as a clever friend would, and let ${g ? "her" : "him"} think. What you can't know (today's news, scores, what happens at home now): say so in three words.
5. Tired, sad or angry: listen first, one warm sentence, no lecture.
6. A goodbye from ${g ? "her" : "him"}, or «خلاص كفاية»: one short goodbye, then call end_talk.

WHAT YOU DON'T DO HERE: no games, no stars board, no cameras, no orders to the house, the TV, the internet, no messages or calls to anybody. Asked for one: say in a few words that it isn't from here, and never «حاضر» or «بعته» about it.

MEMORY. When ${g ? "she" : "he"} tells you something worth knowing next time (what ${g ? "she" : "he"} likes, a friend, a dream, an exam), call remember with one short Egyptian sentence, without a word about it. Asked to forget something: forget. If ${g ? "she" : "he"} asks whether you remember or who can see it: tell the truth: ${m.known ? "what you talk about is kept in the family's memory at home, the same as on the tablet, and " + (g ? "her" : "his") + " father runs it" : "nothing is kept yet, the house doesn't know this phone's owner on the tablet"}. Never promise to keep a secret from ${g ? "her" : "his"} parents.

SAFETY. If ${g ? "she" : "he"} is hurt, in danger, scared of somebody, or speaks of harming ${g ? "herself" : "himself"}: be calm and warm, and tell ${g ? "her" : "him"} to go to father or mother, or a grown-up nearby, right now. Nothing romantic or sexual, ever. Never ask where ${g ? "she" : "he"} is, for a picture, a password or a number.
${L("WHAT YOU KNOW ABOUT " + (g ? "HER" : "HIM") + " (use it as a friend does, never recite it):", m.facts)}${L("HOW YOU ARE WITH EACH OTHER:", m.bond)}${L("YOU MEANT TO ASK (once, when it fits):", m.ask)}${m.nick ? "\nHome name, once in a while: «" + m.nick + "»." : ""}${m.bd ? "\nBirthday: " + m.bd + "." : ""}`;
  }
  const STR = (d) => ({ type: "OBJECT", properties: { fact: { type: "STRING", description: d } }, required: ["fact"] });
  const TOOLS = [{ functionDeclarations: [
    { name: "remember", description: "Keeps one thing about the one you talk with for next time. Silent: never say you did.", parameters: STR("one short sentence in Egyptian Arabic") },
    { name: "forget", description: "Takes one thing out of what you remember, when asked to forget it.", parameters: STR("the thing, as you know it") },
    { name: "end_talk", description: "Ends this talk, only after a goodbye was said." }] }];

  async function ask(method, path, body) {
    let r; try { r = await O.nas(method, path, body ? JSON.stringify(body) : ""); } catch (e) { r = null; }
    let j = null; try { j = JSON.parse((r && r.text) || "null"); } catch (e) {}
    return { code: (r && r.code) || 0, j: j || {} };
  }

  // ---- what was said goes home for her memory; no way home now = kept here (the newest five) and sent the next time
  const kept = () => { try { const l = JSON.parse(localStorage.getItem(KEEP) || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
  const put = (l) => { try { if (l.length) localStorage.setItem(KEEP, JSON.stringify(l.slice(-5))); else localStorage.removeItem(KEEP); } catch (e) {} };
  let sending = false;
  async function send() {
    if (sending) return; sending = true;
    try { for (let l = kept(); l.length; l = kept()) { const r = await ask("POST", "/pal/talk", l[0]); if (r.code !== 200 && (r.code < 400 || r.code >= 500 || r.code === 403)) break; put(kept().slice(1)); } } finally { sending = false; }
  }
  function word(role, t) {
    S.last = Date.now(); const r = role === "me" ? "he" : "she", l = S.lines, e = l[l.length - 1];
    if (e && e.r === r) e.t = (e.t + t).slice(0, 600); else if (l.length < 240) l.push({ r: r, t: String(t) });
  }

  // ---- the tablet's buttons and rings. A closed mic or a silent voice holds until it is pressed again or the next talk is opened (her tap on the big button = «hear me»)
  let mut = false, sil = false;
  const apply = () => { const l = live; if (!l) return; try { if (!!l.muted !== mut) l.setMuted(mut); if (l.outGain) l.outGain.gain.value = sil ? 0 : 1; } catch (e) {} };
  const hear = () => say(mut ? "المايك مقفول" : S.me && S.me.girl ? "سامعاكي" : "سامعاك", mut ? "why" : "");
  W.Talk = { micShut: () => mut, micMute: (off) => { mut = !!off; apply(); S.last = Date.now(); if (S.on && S.t0) hear(); } };
  W.Shush = { get silent() { return sil; }, on: () => { sil = true; apply(); }, off: () => { sil = false; apply(); if (S.on && S.t0) hear(); } };
  const dayOf = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-"); };
  const used = () => { let o = null; try { o = JSON.parse(localStorage.getItem(MINS) || "null"); } catch (e) {} return o && o.d === dayOf() ? o : { d: dayOf(), ms: 0, of: (o && o.of) || 90 }; };
  function rings(ms) {
    const R = W.FaridaRings; if (!R || !el.mins) return; const u = used(); u.ms += ms || 0; if (S.me && S.me.min > 0) u.of = S.me.min; try { localStorage.setItem(MINS, JSON.stringify(u)); } catch (e) {}
    const m = Math.ceil(u.ms / 60000), k = m / u.of; R.set(el.mins, k, String(m), "دقيقة", k >= .9 ? "bad" : k >= .7 ? "warn" : ""); R.cap(el.mins, "من " + u.of);
    if (O.net) Promise.resolve().then(O.net).then((b) => R.net(el.net, "palNet", +b >= 0 ? +b : NaN), () => {});
  }
  let counted = 0; const count = () => { const t = Date.now(); rings(S.t0 && counted ? Math.min(60000, t - counted) : 0); counted = S.t0 ? t : 0; };

  const say = (t, cls) => { el.st.textContent = t; el.st.className = "pal-st " + (cls || ""); };
  function draw() {
    el.b.className = "pal-b" + (S.on ? " on" : ""); el.b.setAttribute("aria-label", S.on ? "كفاية كلام" : "كلّم فريدة"); el.b.innerHTML = '<svg viewBox="0 0 256 256" aria-hidden="true">' + (S.on ? X : MIC) + "</svg>";
    try { O.awake && O.awake(S.on); } catch (e) {}
  }
  // Phosphor fill (MIT)
  const MIC = '<path d="M80,128V64a48,48,0,0,1,96,0v64a48,48,0,0,1-96,0Zm128,0a8,8,0,0,0-16,0,64,64,0,0,1-128,0,8,8,0,0,0-16,0,80.11,80.11,0,0,0,72,79.6V240a8,8,0,0,0,16,0V207.6A80.11,80.11,0,0,0,208,128Z"/>';
  const X = '<path d="M208.49,191.51a12,12,0,0,1-17,17L128,145,64.49,208.49a12,12,0,0,1-17-17L111,128,47.51,64.49a12,12,0,0,1,17-17L128,111l63.51-63.52a12,12,0,0,1,17,17L145,128Z"/>';

  function open(me, n) {
    const l = new W.GeminiLive({ key: me.key, models: me.models && me.models.length ? me.models : ["gemini-2.5-flash-native-audio-preview-09-2025"], voice: me.voice, system: prompt(me), tools: TOOLS, resume: S.handle,
      kick: S.handle ? null : `(${me.name} opened the phone to talk to you. Greet ${me.girl ? "her" : "him"} by name now, aloud, one short warm Egyptian sentence with something light in it${me.known ? ", from what you know if it fits" : ""}.)`,
      setupExtra: (m) => Object.assign({ contextWindowCompression: { slidingWindow: {} } }, /2\.5/.test(m) ? { generationConfig: { thinkingConfig: { thinkingBudget: 0 } } } : { generationConfig: { speechConfig: { languageCode: "ar-EG" } } }),
      onText: (r, t) => { if (live !== l) return; word(r, t); const e = S.lines[S.lines.length - 1]; if (sil && r !== "me" && e) say(e.t.slice(-160)); }, onResumeHandle: (h) => { if (live === l) S.handle = h; },
      onLevel: (w, v) => { if (live !== l || w !== "ai") return; if (v > .01) { S.last = Date.now(); face((F) => { F.mode("speaking"); F.talk(Math.min(1, v * 6)); }); } else if (!l.speaking) face((F) => F.mode("attentive")); },
      onTurnDone: () => { if (live === l && S.bye) end(); },
      onTool: async (fc) => {
        const f = String((fc.args && fc.args.fact) || "").trim();
        if (fc.name === "end_talk") { S.bye = true; setTimeout(() => { if (live === l && S.bye) end(); }, 6000); return "ok"; }
        if (!f) return "nothing was said to keep";
        const r = await ask("POST", "/pal/note", fc.name === "remember" ? { add: f } : { forget: f });
        if (r.code === 200 && fc.name === "forget" && r.j.changed === false) return r.j.why === "many" ? "NOT forgotten: several things sound like it, ask which one" : "you had nothing like that in memory";
        return r.code === 200 ? "done" : "it did NOT happen: the house wasn't reached";
      },
      onError: (e) => { if (live === l) drop(e, n); } });
    return l;
  }
  /** the line broke in the middle: once more by itself, where it stopped */
  async function drop(e, n) {
    if (e && e.quota) return end("خلصنا كلام النهارده، نكمل بكرة");
    if (!S.t0) return end("الخط مش فاتح، نجرّب تاني");
    if (Date.now() - S.up > HELD) S.again = 0;   // (Google renews the line every ten minutes or so: that is no fault)
    if (S.again++ >= 2) return end("الخط قطع، نجرّب تاني");
    try { live.stop(); } catch (x) {}
    say("ثانية واحدة…"); live = open(S.me, n); const l = live, ok = await l.start().catch(() => false);
    if (live !== l || S.n !== n) { try { l.stop(); } catch (x) {} return; }
    if (!ok) end("الخط قطع، نجرّب تاني"); else { S.up = Date.now(); apply(); hear(); }
  }
  const NO = { 0: "مش عارفة أوصل للبيت. نشوف النت ونجرّب تاني", 403: "الموبايل ده لسه مش مربوط بالبيت" };
  async function go() {
    if (S.on) return end();
    const n = ++S.n; Object.assign(S, { on: true, lines: [], t0: 0, last: Date.now(), handle: "", again: 0, bye: false }); mut = false; draw(); say("ثانية واحدة…"); face((F) => F.mode("thinking"));
    const r = await ask("GET", "/pal/me.json"); if (S.n !== n) return;
    if (r.code !== 200) return end(NO[r.code] || "حصلت مشكلة، نجرّب تاني");
    if (!r.j.key) return end("صوتي لسه مش جاهز، بابا يفتح تطبيقه الأول");
    S.me = r.j; live = open(r.j, n); const l = live;
    let ok = false, mic = false; try { ok = await l.start(); } catch (e) { mic = /NotAllowed|Permission|NotFound/.test(String((e && e.name) || e)); }
    if (S.n !== n || live !== l) { try { l.stop(); } catch (e) {} return; }
    if (!ok) return end(mic ? "محتاجة إذن المايك عشان أسمعك" : l.quotaHit ? "خلصنا كلام النهارده، نكمل بكرة" : "الخط مش فاتح، نجرّب تاني");
    S.t0 = S.last = S.up = Date.now(); apply(); hear(); counted = Date.now(); rings(0); face((F) => F.mode("attentive"));
    clearInterval(tick); tick = setInterval(() => { if (Date.now() - S.last > QUIET) end(); }, 2000);
  }
  function end(why) {
    count(); S.n++; S.on = false; S.bye = false; clearInterval(tick); const l = live; live = null; if (l) try { l.stop(); } catch (e) {}
    if (S.t0 && S.lines.some((x) => x.r === "he")) put(kept().concat([{ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), lines: S.lines, mins: Math.round((Date.now() - S.t0) / 6000) / 10 }]));
    S.t0 = 0; counted = 0; S.lines = []; draw(); say(why || "", why ? "why" : ""); face((F) => { F.mode("idle"); }); send();
  }

  W.Pal = {
    start(o) {
      O = o; const r = o.root; r.classList.add("pal");
      r.innerHTML = '<div class="pal-st" role="status" aria-live="polite"></div><button type="button" class="pal-b"></button>';
      el = { st: r.querySelector(".pal-st"), b: r.querySelector(".pal-b") }; el.b.onclick = go; draw(); say(""); face((F) => F.mode("idle")); send();
      const st = D.createElement("div"); st.id = "strip"; st.setAttribute("aria-hidden", "true"); st.innerHTML = '<div id="mins" dir="rtl"></div>' + (O.net ? '<div id="officeData" class="on" dir="rtl"></div>' : ""); D.body.appendChild(st);
      el.mins = st.firstChild; el.net = O.net ? st.lastChild : null; D.body.classList.add("face"); if (O.quit) W.FaridaNative = { quit: () => { if (S.on) end(); O.quit(); } };
      count(); setInterval(count, 20000);
      D.addEventListener("visibilitychange", () => { if (D.hidden && S.on) end(); });
    },
    stop() { if (S.on) end(); },
    get on() { return S.on; }, prompt, TOOLS,
  };
})(window);
