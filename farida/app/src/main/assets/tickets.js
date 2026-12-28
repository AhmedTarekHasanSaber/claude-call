// tickets.js (build 150, Dec 28; he said «أي حاجة أقول لها نفّذيها بعد كده تاخد serial … أنا أبلّغها هي وهي تبعت على طول … يبقى في زي جدول … إيه اللي خلص وما خلصش»). The house keeps the list and gives the
// numbers (home-agent/farida_tickets.py); here:
//   · her tool my_tickets: what he wants put right or new in her goes to the house at once, and she says its number: only one the house gave (none = it waits here and goes by itself, report.js)
//   · «وريني البلاغات» = the table on her screen (open ones first); «البلاغ رقم 3 وصل لفين» = its line; «البلاغ رقم 3 لسه ما اتصلحش» = open again
//   · one that is over is told to him once, when his face is there («لما يخلص قوليلي»), and only when the version that has it runs
//   · «ارجعي على الشاشة الرئيسية» (number 1 of the list): whatever is open closes, her eyes are back
(function (W) {
  "use strict";
  if (W.FaridaCar && W.FaridaCar.on) { W.FaridaTickets = { off: true, asked: () => null, got: () => {}, taken: () => {} }; return; }   // (what is said in the car isn't kept)
  const D = W.document, P = W.FaridaPlug, KEY = "faridaTickets", IN = "cubic-bezier(.22,1,.36,1)", NAMED = /^(?:photo|deaf|again|cut|late|odd|say)$/;
  const ST = { new: ["ticket", "#7cc4ff", "وصل"], doing: ["wrench", "#ffb648", "بيتصلّح"], done: ["seal-check", "#66d99a", "خلص"], no: ["x-circle", "#97a1b3", "مش هيتعمل"], back: ["arrow-counter-clockwise", "#ff8f8f", "رجع تاني"] };
  const S = { v: null, at: 0, bad: 0, said: 0, homes: 0, adding: 0, toolN: 0, saidN: 0 }; let el = null, box = null, M = null;
  const diag = (e, w) => { try { if (P && P.err) P.err(e, w); } catch (x) { /* fine */ } }, svg = (n) => '<svg viewBox="0 0 256 256" aria-hidden="true">' + ((W.PH || {})[n] || "") + "</svg>";
  const mem = () => { if (!M) { try { M = JSON.parse(W.localStorage.getItem(KEY) || "{}") || {}; } catch (e) { M = {}; } } return M; }, save = () => { try { W.localStorage.setItem(KEY, JSON.stringify(mem())); } catch (e) { /* fine */ } };
  const flat = (t) => (W.FaridaLooks ? W.FaridaLooks.flat(t) : " " + String(t || "") + " "), ver = () => { try { return +(P.ver && P.ver()) || 0; } catch (e) { return 0; } };

  // ---- the list, as the house has it
  let going = null;
  function load() {
    return going || (going = (async () => {
      const ac = new AbortController(), k = setTimeout(() => ac.abort(), 8000);
      try { const r = await fetch("nas/farida/tickets.json", { cache: "no-store", signal: ac.signal }); if (!r.ok) throw new Error("NAS " + r.status); const v = await r.json(); if (v && Array.isArray(v.l)) { S.v = v; S.at = Date.now(); S.bad = 0; if (box && P.shown() === "tickets") draw(); } }
      catch (e) { S.bad++; } finally { clearTimeout(k); going = null; } return S.v;
    })());
  }
  const of = (n) => ((S.v && S.v.l) || []).find((x) => x.n === n), isOver = (x) => x.st === "done" || x.st === "no", face = (x) => (x.st === "new" && x.back ? "back" : ST[x.st] ? x.st : "new");
  /** its state in a sentence */
  const state = (x) => (x.st === "done" ? "خلص" + (x.v ? " في نسخة " + x.v : "") : x.st === "no" ? "مش هيتعمل" + (x.how ? ": " + x.how : "") : x.st === "doing" ? "بيتصلّح دلوقتي" : x.back ? "رجع اتفتح تاني ولسه ما خلصش" : "وصل ولسه ما اتبدأش فيه") + ".";
  const some = (n, one, two, few) => (n === 1 ? one : n === 2 ? two : n + " " + (n <= 10 ? few : one));
  const sum = () => { const c = (S.v && S.v.n) || {}, o = (c.new || 0) + (c.doing || 0); return (o ? some(o, "بلاغ لسه ما خلصش", "بلاغين لسه ما خلصوش", "بلاغات لسه ما خلصتش") : "مفيش حاجة مستنية") + (c.done ? "، و" + some(c.done, "بلاغ خلص", "بلاغين خلصوا", "بلاغات خلصت") : ""); };

  // ---- the page
  const day = (t) => { const d = new Date(t * 1000), n = new Date(); return d.toDateString() === n.toDateString() ? "النهارده " + d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0") : d.getDate() + "/" + (d.getMonth() + 1); };
  const CSS = `#screen-tickets{background:#0a0f1c;direction:rtl;overflow:hidden;font-family:Manrope,system-ui,sans-serif;color:#fff}
#screen-tickets .eyespot{position:absolute;margin:0;top:3vh;left:4vw;right:auto;width:22vw;height:14vh}
#screen-tickets .th{position:absolute;top:3.4vh;right:12vw;display:flex;align-items:center;gap:1.8vh;font-weight:800;font-size:5.6vh;line-height:1.2}#screen-tickets .th svg{width:6.4vh;height:6.4vh;fill:#7cc4ff}
#screen-tickets .tc{position:absolute;top:11.4vh;right:12vw;font-size:3.2vh;font-weight:600;color:#b9c4d8}
#screen-tickets .tl{position:absolute;top:19.5vh;bottom:0;left:4vw;right:4vw;overflow-y:auto;overscroll-behavior:contain;padding:0 0 9vh;scrollbar-width:none}#screen-tickets .tl::-webkit-scrollbar{display:none}
#screen-tickets .tr{display:grid;grid-template-columns:9vw 1fr 21vw;align-items:center;gap:2vw;min-height:13vh;padding:1.6vh 2vw;margin-bottom:1.4vh;border-radius:2.6vh;background:#141b2c;opacity:0;transform:translateY(2.4vh)}
#screen-tickets.on .tr{opacity:1;transform:none;transition:opacity .42s ${IN},transform .42s ${IN};transition-delay:calc(var(--i)*35ms)}#screen-tickets .tr.over{background:#0f1523}
#screen-tickets .tn{font-size:6.4vh;font-weight:800;text-align:center;color:var(--c)}
#screen-tickets .tt{font-size:3.5vh;font-weight:600;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}#screen-tickets .over .tt{color:#b9c4d8}
#screen-tickets .td{margin-top:.4vh;font-size:2.6vh;font-weight:500;color:#93a0b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#screen-tickets .ts{display:flex;align-items:center;gap:1.2vh;color:var(--c);font-size:3.3vh;font-weight:700;line-height:1.25}#screen-tickets .ts svg{flex:none;width:4.8vh;height:4.8vh;fill:currentColor}#screen-tickets .ts small{display:block;font-size:2.5vh;font-weight:600;color:#93a0b8}
#screen-tickets .none{text-align:center;margin-top:16vh;font-size:4vh;font-weight:600;color:#93a0b8;line-height:1.6}`;
  const mk = (c, t) => { const e = D.createElement("div"); e.className = c; if (t != null) e.textContent = t; return e; };
  function draw() {
    if (!box) return; const l = (S.v && S.v.l) || []; box.count.textContent = S.v ? sum() : ""; box.list.textContent = "";
    if (!l.length) { box.list.appendChild(mk("none", S.v ? "لسه مفيش بلاغات. قولّي «ده بلاغ» على أي حاجة عايزها تتصلح أو تتعمل، وهتاخد رقم." : S.bad ? "البيت مش بيرد دلوقتي. البلاغات محفوظة عنده، وهتظهر هنا أول ما يرد." : "ثانية واحدة…")); return; }
    l.forEach((x, i) => {
      const f = ST[face(x)], r = mk("tr" + (isOver(x) ? " over" : "")), m = mk("tm"), s = mk("ts"); r.style.setProperty("--c", f[1]); r.style.setProperty("--i", Math.min(i, 8));
      r.appendChild(mk("tn", x.n)); m.appendChild(mk("tt", x.t)); m.appendChild(mk("td", [x.k === "new" ? "حاجة جديدة" : "تصليح", day(x.at), x.times > 1 ? "اتقال " + x.times + " مرات" : "", x.by ? "من حد في البيت" : ""].filter(Boolean).join(" · "))); r.appendChild(m);
      s.innerHTML = svg(f[0]); const w = D.createElement("span"); w.textContent = f[2]; if (x.st === "done" && x.v) { const v = D.createElement("small"); v.textContent = "نسخة " + x.v; w.appendChild(v); } s.appendChild(w); r.appendChild(s); box.list.appendChild(r);
    });
  }
  function build() {
    const st = D.createElement("style"); st.textContent = CSS; (D.head || D.documentElement).appendChild(st); el = D.createElement("section"); el.setAttribute("aria-label", "Reports");
    el.innerHTML = '<div class="eyespot"></div><div class="th">' + svg("ticket") + '<span>البلاغات</span></div><div class="tc"></div><div class="tl"></div>'; box = { count: el.querySelector(".tc"), list: el.querySelector(".tl") };
    box.list.addEventListener("scroll", () => { if (W.FaridaUI && W.FaridaUI.stay) W.FaridaUI.stay(180000); }, { passive: true });
    P.screen("tickets", { el, from: [.7, -.2], hold: 180000, label: "جدول البلاغات والطلبات اللي قالها وأرقامها (بـ my_tickets)", onShow: () => { box.list.scrollTop = 0; draw(); load(); } });
  }
  const show = () => { load(); try { return Promise.resolve(W.FaridaUI ? W.FaridaUI.show("tickets", { hold: 180000 }) : P.showScreen("tickets")).catch(() => false); } catch (e) { diag(e, "tickets show"); return Promise.resolve(false); } };

  // ---- his words
  const ONES = ["صفر", "واحد", "اتنين", "تلاته", "اربعه", "خمسه", "سته", "سبعه", "تمانيه", "تسعه", "عشره", "حداشر", "اتناشر", "تلتاشر", "اربعتاشر", "خمستاشر", "ستاشر", "سبعتاشر", "تمنتاشر", "تسعتاشر"], TENS = { عشرين: 20, تلاتين: 30, اربعين: 40, خمسين: 50, ستين: 60, سبعين: 70, تمانين: 80, تسعين: 90 };
  /** «3», «تلاتة», «خمسة وعشرين» → a number, 0 = none */
  function num(a, b) { a = String(a || ""); if (/^\d{1,4}$/.test(a)) return +a; const i = ONES.indexOf(a), j = b ? TENS[String(b).replace(/^و/, "")] : 0; return i > 0 ? i + (i < 10 && /^و/.test(b || "") && j ? j : 0) : TENS[a] || 0; }
  const ELSE = / \S*(?:تلفزيون|تليفزيون|موبايل|تليفون|عربيه|ياسمينا|كمبيوتر|لابتوب|شاشه توقف|tv) /, HOME = / (?:ارجعي|ارجع|رجعي|روحي|اطلعي|هاتي|هاتيلي|وريني|وديني|رجعينا|رجعيني) (?:تاني )?(?:(?:علي|عل|ع|الي|ل) ?)?(?:ال|لل|عال)?(?:شاشه|شاشتك) (?:ال|لل)?رئيسيه |^ ?(?:يا )?(?:فريده )?(?:ال|لل|عال)?شاشه (?:ال|لل)?رئيسيه ?$| (?:ارجعي|ارجع|رجعي|روحي|اطلعي) (?:(?:علي|ع|الي|تاني) )?(?:ال|لل|عال)رئيسيه | (?:home screen|main screen) /,
    EYES = / (?:ارجعي|رجعي|ارجع) (?:تاني )?(?:(?:ل|الي|علي) ?)?(?:وشك|لوشك|عينيكي|لعينيكي|عينيك|لعينيك|عيونك|لعيونك) /, LIST = / (?:ال)?بلاغات(?:ي|ك)? | جدول (?:ال)?(?:بلاغات|طلبات) /, ONE = / (?:ال)?بلاغ (?:(?:رقم |نمره )(\S+)(?: (و\S+))?|(\d{1,4})) /, OPEN = / (?:مش|ما) (?:متصلح\S*|اتصلح\S*|اتعمل\S*|معمول\S*|شغال\S*|راضي\S*|بيشتغل\S*) | (?:ما|م)(?:اتصلحش|تصلحش|اتعملش|تعملش|بيشتغلش) /;
  function asked(text) {
    const t = flat(text), n = t.trim().split(" ").length; if (/ بلاغ/.test(t) && Date.now() - S.at > 60000) load(); if (!t.trim() || n > 12 || ELSE.test(t)) return null;
    if (HOME.test(t) && n <= 8 && !/ (?:لما|لو|اقولك|اقول|ليه|ايه|امتي|ازاي|بتاعه|بتاعت|يعني|مش|ما) /.test(t)) return { k: "home" };
    if (EYES.test(t) && n <= 6 && !/ (?:لما|لو|ليه|مش|ما) /.test(t) && open()) return { k: "home" };
    const m = ONE.exec(t), x = m && (num(m[1], m[2]) || +m[3] || 0); if (x) return OPEN.test(t) && !/ (?:هو|هل|ليه|ولا) /.test(t) ? { k: "back", n: x } : { k: "one", n: x };
    if (LIST.test(t) && (/ (?:وريني|ورينا|هاتي\S*|افتحي\S*|اعرضي\S*|طلعي\S*|عايز|عاوز|اشوف|فين|ايه|كام|جدول|خلص\S*|اخبار) /.test(t) || n <= 3)) return { k: "list" };
    return null;
  }
  const open = () => { try { return !!(W.FaridaDoor && W.FaridaDoor.top()) || (W.FaridaUI && W.FaridaUI.mode !== "face"); } catch (e) { return false; } };
  /** what she says to it, word for word */
  function line(q) {
    if (q.k === "home") return "حاضر، رجعت."; if (q.k === "list") return S.v ? "البلاغات قدامك: " + sum() + "." : "بفتحلك جدول البلاغات حالًا.";
    const x = of(q.n); if (!x) return S.v ? "مفيش عندي بلاغ برقم " + q.n + "، بفتحلك الجدول تشوفه." : "بفتحلك الجدول حالًا، وحالة البلاغ رقم " + q.n + " فيه.";
    return q.k === "back" && isOver(x) ? "حاضر، بفتح البلاغ رقم " + q.n + " تاني." : "البلاغ رقم " + x.n + ": " + String(x.t).replace(/[.؟!\s]+$/, "") + ". " + state(x);
  }
  async function act(q) {
    if (q.k === "home") return home(); if (q.k === "list" || !of(q.n)) return void show(); if (q.k !== "back" || !isOver(of(q.n))) return;
    if (!(await reopen(q.n)) && P.open()) P.say("(البيت ما ردش، والبلاغ رقم " + q.n + " ما اتفتحش تاني. قوليله كده في جملة قصيرة، ويقولها تاني بعد شوية.)", "ticket");
  }
  async function reopen(n) { try { const r = await W.Talk.nasPost("farida/report", { k: "back", n }, 5000); await load(); return !!(r && r.ok === true); } catch (e) { return false; } }
  /** everything over her face closes, the top one first, and her eyes are back */
  function home() {
    S.homes++; const O = W.FaridaDoor; try { if (O) O.shutAll(); } catch (e) { diag(e, "home"); }
    try { if (W.FaridaUI && W.FaridaUI.mode !== "face") W.FaridaUI.show("face", { his: true }); if (W.Face && W.Face.set) W.Face.set("happy", 1400); } catch (e) { diag(e, "home face"); }
  }

  // ---- the number, said and shown (report.js calls this when the house has it)
  function got(x, t, heard) {   // heard: her tool still waits for it, and says it itself
    if (!t || !(t.n > 0)) return; load(); if (heard || x.k === "butt" || (!x.tool && !t.new && !t.back) || Date.now() - x.at * 1000 > 60000) return;
    setTimeout(() => { try { if (Date.now() - S.adding > 6000 && S.toolN !== t.n && S.saidN !== t.n && P.open && P.open() && !(P.silent && P.silent())) { S.said++; S.saidN = t.n; P.say("(البلاغ وصل البيت واتسجل. قوليله دلوقتي زي ما هي وبس: «ده بلاغ رقم " + t.n + ".»)", "ticket"); } } catch (e) { diag(e, "ticket said"); } }, 1200);
  }
  async function add(a) {
    const T = W.Talk, u = T && T.S && T.S.cur; let by = ""; try { by = W.FaridaHis && !W.FaridaHis.asks(u) ? "other" : ""; } catch (e) { by = ""; }
    const text = String(a.text || "").trim(); if (text.length < 4) return "(مش واضح البلاغ عن إيه: اسأليه في جملة قصيرة.)";
    S.adding = Date.now(); const his = (u && u.words) || "", r = await W.FaridaReport.add({ k: a.kind === "new" ? "new" : "fix", text, said: his, by, lines: T && T.S && T.S.tr, marks: T && T.S && T.S.tl }, 4500);
    S.adding = r ? Date.now() : 0; if (!r) return "(البيت مش بيرد دلوقتي: البلاغ محفوظ عندك وهيتبعت لوحده أول ما يرد، وساعتها ياخد رقم. ماتقوليش أي رقم دلوقتي.)";
    S.toolN = r.n; if (S.saidN === r.n) return "ok: وصل البيت، ورقمه " + r.n + " إنتي قلتيه له خلاص: ماتكرريهوش."; return "ok: " + (r.new ? "اتسجل برقم " + r.n : "ده متسجل قبل كده برقم " + r.n) + " ووصل البيت. قوليله رقمه، وإنه يقدر يتابعه في جدول البلاغات. ماتقوليش إنه اتصلّح ولا امتى هيخلص.";
  }

  // ---- one that is over: told to him once («لما يخلص قوليلي»)
  const key = (x) => x.n + "." + (x.back || 0); let wait = null;
  function over() {
    if (!S.v) return; const m = mem(), now = Date.now(), run = ver(); if (!m.told) { m.told = {}; m.since = m.since || Math.round(now / 1000) - 86400; }
    if (P.peekLater(true).some((x) => x.k === "ticket-over")) return;
    const ks = Object.keys(m.told); if (ks.length > 300) { for (const k of ks.slice(0, ks.length - 200)) delete m.told[k]; }
    const l = S.v.l.filter((x) => x.st === "done" && x.upd > m.since && !m.told[key(x)] && !(x.v && run && x.v > run)).slice(0, 4); if (!l.length) return;
    const t = "(خبر ليه هو: " + (l.length > 1 ? "البلاغات دي خلصت: " : "البلاغ ده خلص: ") + l.map((x) => "رقم " + x.n + " «" + String(x.t).slice(0, 70) + "»").join("، ") + ". قوليله الأرقام في جملة واحدة، وإنه يجرّب.)"; if (P.later("ticket-over", t, 10 * 60000)) wait = l.map(key);
  }
  /** talk.js: it was given to her, in a talk of his */
  function taken() { if (!wait) return; const m = mem(); for (const k of wait) m.told[k] = 1; wait = null; save(); }

  W.FaridaTickets = Object.assign(S, { load, show, asked, line, act, home, got, add, over, taken, num, state });
  try {
    if (!P || !P.screen) throw new Error("no FaridaPlug");
    P.tool({ name: "my_tickets", description: "His numbered list of what he wants repaired or new IN YOU (your voice, screen, ears, games, abilities). add = he says something of yours is wrong or should be different, asks for a new ability, or says «ده بلاغ»، «سجلي ده»، «بلّغي»: do it at once, every single thing its own add, then tell him its number. NOT for house orders, reminders or messages. list = «وريني البلاغات»، «إيه اللي خلص؟»: the table on your screen. Never make up a number.",
      parameters: { type: "OBJECT", properties: { do: { type: "STRING", enum: ["add", "list"] }, kind: { type: "STRING", enum: ["fix", "new"], description: "add: fix = something wrong, new = something he wants added" }, text: { type: "STRING", description: "add: what he wants, whole and clear, one sentence in Egyptian Arabic, without names of people" } }, required: ["do"] } }, async (a) => {
      if (a.do === "add") return { result: await add(a) }; await load(); show(); if (!S.v) return { result: "البيت مش بيرد دلوقتي، والجدول هيظهر أول ما يرد." };
      return { result: "ok: الجدول قدامه. " + sum() + ". " + S.v.l.slice(0, 8).map((x) => "رقم " + x.n + ": " + String(x.t).slice(0, 80) + " (" + state(x) + ")").join(" ") + " قوليله الملخص في جملتين." };
    });
    P.ui(() => { try { build(); } catch (e) { diag(e, "tickets build"); } }); P.on("seen", (d) => { if (d && d.who === "owner") { try { over(); } catch (e) { diag(e, "tickets over"); } } });
    setTimeout(load, 15000); setInterval(load, 5 * 60000);
  } catch (e) { diag(e, "tickets"); }
})(window);
