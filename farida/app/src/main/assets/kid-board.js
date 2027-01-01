// kid-board.js: the stars board's control on a person's own phone (Dec 31, he said of its switch in «أماكني»: «مقفولة» = no board at all; «يتفرج» = the tablet's board, to look at;
// «يتحكم» = the same board and the control Heba's app had: give a star or an X with its reason, take one away, change a reason). Only a phone whose switch is 2 has it, the moment it is
// turned (no new page); the tablet never does (no FaridaKid there). The house decides again at every write (farida_kidapp.gate). It goes as «farida/star» with the board's own op: the one
// path of the board's that every installed app already carries, so no new APK.
// Privacy: a reason is never in a log; the last reasons written here stay on this phone alone.
(function (W) {
  "use strict";
  const X = W.FaridaKid, D = W.document, B = W.FaridaBoard, el = D && D.getElementById("screen-board");
  if (!X || !X.on || !B || !el) return;
  const STAR = '<path d="M234.29,114.85l-45,38.83L203,211.75a16.4,16.4,0,0,1-24.5,17.82L128,198.49,77.47,229.57A16.4,16.4,0,0,1,53,211.75l13.76-58.07-45-38.83A16.46,16.46,0,0,1,31.08,86l59-4.76,22.76-55.08a16.36,16.36,0,0,1,30.27,0l22.75,55.08,59,4.76a16.46,16.46,0,0,1,9.37,28.86Z"/>';
  const XS = '<path d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"/>';
  const DOTS = '<path d="M224,80H32A16,16,0,0,0,16,96v64a16,16,0,0,0,16,16H224a16,16,0,0,0,16-16V96A16,16,0,0,0,224,80ZM76,140a12,12,0,1,1,12-12A12,12,0,0,1,76,140Zm52,0a12,12,0,1,1,12-12A12,12,0,0,1,128,140Zm52,0a12,12,0,1,1,12-12A12,12,0,0,1,180,140Z"/>';   // (Phosphor fill: dots-three-outline)
  const svg = (p) => '<svg viewBox="0 0 256 256" aria-hidden="true">' + p + "</svg>", EIN = "cubic-bezier(.22,1,.36,1)", RK = "boardReasons";
  const st = D.createElement("style"); st.textContent = `
#screen-board .bctl,#screen-board .bone{display:none}
#screen-board.ctl .bgrid{max-height:40vh;margin-top:0;padding:2vh 1vw;overflow-y:auto}#screen-board.ctl .bwhy{display:none}
#screen-board.ctl .bctl{position:absolute;left:18vw;right:4vw;bottom:3vh;display:flex;gap:10px;align-items:center;z-index:3;direction:rtl}
#screen-board .bctl input{flex:1;min-width:0;height:48px;box-sizing:border-box;border-radius:24px;border:1px solid #3a4146;background:#14181a;color:#fff;font:600 18px Manrope,system-ui,sans-serif;padding:0 18px;outline:none;user-select:text;-webkit-user-select:text}
#screen-board .bctl input:focus{border-color:#8fd9ce}
#screen-board .bctl button,#screen-board .bone button{height:48px;min-width:48px;border-radius:24px;border:1px solid #2c3134;background:#1b2023;color:#fff;font:700 17px Manrope,system-ui,sans-serif;padding:0 18px;display:flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap;transition:transform .22s ${EIN}}
#screen-board .bctl button:active,#screen-board .bone button:active{transform:scale(.94)}#screen-board .bctl button:disabled{opacity:.45}
#screen-board .bctl svg{width:24px;height:24px}#screen-board .bctl .g{color:#ffc940;border-color:#7a5f1c}#screen-board .bctl .g svg{fill:#ffc940}#screen-board .bctl .r{color:#ff8a7a;border-color:#6b3a33}#screen-board .bctl .r svg{fill:#ff8a7a}
#screen-board .bctl .mo{padding:0}#screen-board .bctl .mo svg{fill:#9aa4a8}#screen-board .bctl.edit .mo{display:none}#screen-board .bctl .ed{display:none}#screen-board .bctl.edit .ed{display:flex}#screen-board .bctl.edit .g,#screen-board .bctl.edit .r{display:none}
#screen-board.ctl .bone.on{position:absolute;left:18vw;right:4vw;bottom:calc(3vh + 58px);display:flex;gap:10px;align-items:center;direction:rtl;z-index:3;background:#14181a;border:1px solid #2c3134;border-radius:28px;padding:6px 16px 6px 6px;box-sizing:border-box;color:#fff;font:700 18px/1.3 Manrope,system-ui,sans-serif;animation:bone .42s ${EIN}}
@keyframes bone{from{opacity:0;transform:translateY(24px)}}#screen-board .bone span{flex:1;min-width:0;max-height:48px;overflow:hidden}
#screen-board.ctl.typing .bctl{top:66px;bottom:auto;left:4vw;right:4vw}#screen-board.ctl.typing .bhead,#screen-board.ctl.typing .bgrid{opacity:.12}#screen-board.ctl.typing .bone{display:none}`;
  (D.head || D.documentElement).appendChild(st);
  const bar = D.createElement("div"), one = D.createElement("div"); bar.className = "bctl"; one.className = "bone";
  bar.innerHTML = '<input maxlength="120" dir="auto" autocomplete="off" list="bwhys" placeholder="السبب: حصل إيه؟"><datalist id="bwhys"></datalist><button class="g">' + svg(STAR) + 'نجمة</button><button class="r">' + svg(XS) + 'X</button><button class="ed sv">احفظ</button><button class="ed no">إلغاء</button><button class="mo" aria-label="اللوحة">' + svg(DOTS) + '</button>';
  el.appendChild(one); el.appendChild(bar);
  const inp = bar.querySelector("input"), can = () => !!X.f && X.f.board === 2, stay = () => { try { if (W.FaridaUI && W.FaridaUI.stay) W.FaridaUI.stay(90000); } catch (e) { /* its own hold */ } };
  let busy = false, edit = "", oneT = 0;
  const C = W.FaridaBoardCtl = { can: can, n: 0, fails: 0 };
  function say(t, btns, ms) {   // one line over the bar, with what can be done
    clearTimeout(oneT); one.textContent = ""; const s = D.createElement("span"); s.textContent = t; one.appendChild(s);
    (btns || []).forEach(([name, f]) => { const b = D.createElement("button"); b.textContent = name; b.addEventListener("click", (e) => { e.stopPropagation(); f(); }); one.appendChild(b); });
    one.classList.remove("on"); void one.offsetWidth; one.classList.add("on"); oneT = setTimeout(() => one.classList.remove("on"), ms || 4000);
  }
  function whys(add) {
    let l = []; try { l = JSON.parse(localStorage.getItem(RK) || "[]"); if (add) { l = [add].concat(l.filter((x) => x !== add)).slice(0, 12); localStorage.setItem(RK, JSON.stringify(l)); } } catch (e) { /* no memory here */ }
    const d = bar.querySelector("datalist"); d.textContent = ""; l.forEach((x) => { const o = D.createElement("option"); o.value = x; d.appendChild(o); });
  }
  /** one write: the house's answer is the board as it is now. What was given here is not «new» to this phone: no cheer for one's own star */
  async function run(o) {
    if (busy || !can()) return null; busy = true; bar.querySelectorAll("button").forEach((b) => { b.disabled = true; }); stay();
    try {
      const r = await W.Talk.nasPost("farida/star", o, 12000), v = r && r.farida_board; if (!v || !Array.isArray(v.items)) throw new Error("no board");
      try { localStorage.setItem("boardSeen", JSON.stringify(v.items.map((x) => x.id).slice(-80))); } catch (e) { /* fine */ }
      C.n++; await B.poll(); return v;
    } catch (e) {
      C.fails++; say(e && e.code === 403 ? "التحكم في اللوحة اتقفل من «أماكني»" : e && e.code === 400 && e.message ? String(e.message) : "ماوصلتش للبيت. بص على اللوحة قبل ما تجرب تاني"); try { B.poll(); } catch (x) { /* later */ } return null;
    } finally { busy = false; bar.querySelectorAll("button").forEach((b) => { b.disabled = false; }); }
  }
  /** the board's own things, as her app of before had them: last week's, its name, all of it wiped now (asked once more) */
  function more() {
    const l = B.v && B.v.last; stay();
    say(l ? "الأسبوع اللي فات: النجوم " + l.star + "، والـ X " + l.x : "لسه مفيش أسبوع فات", [["غيّر الاسم", () => { one.classList.remove("on"); mode({ id: NAME, why: (B.v && B.v.name) || "" }); }],
      ["امسح الكل", () => say("تمسح كل النجوم والـ X اللي على اللوحة؟", [["امسحهم", async () => { if (await run({ op: "farida_board_clear" })) say("اللوحة فضيت"); }]], 8000)]], 12000);
  }
  /** when it was given: «السبت 5:20 م» */
  const when = (at) => { try { return at ? new Date(at * 1000).toLocaleString("ar-EG", { weekday: "long", hour: "numeric", minute: "2-digit" }) : ""; } catch (e) { return ""; } };
  function mode(x) { inp.placeholder = x && x.id === "-name" ? "اسم صاحب اللوحة" : "السبب: حصل إيه؟"; edit = x ? x.id : ""; bar.classList.toggle("edit", !!x); inp.value = x ? x.why || "" : ""; if (x) inp.focus(); else inp.blur(); }
  async function give(k) {
    const why = inp.value.trim(); if (!why) { say("اكتب السبب الأول"); inp.focus(); return; }
    if (await run({ op: "farida_board_add", k: k, why: why })) { whys(why); mode(null); say(k === "star" ? "النجمة اتحطت" : "الـ X اتحط"); }
  }
  const NAME = "-name";   // (the field holds the board's name, not a reason)
  async function save() { const why = inp.value.trim(); if (!why) { say(edit === NAME ? "اكتب الاسم الأول" : "اكتب السبب الأول"); return; } if (edit === NAME) { if (await run({ op: "farida_board_name", name: why })) { mode(null); say("الاسم اتغير"); } return; } if (await run({ op: "farida_board_edit", iid: edit, why: why })) { mode(null); say("السبب اتغير"); } }
  async function del(x) { if (await run({ op: "farida_board_del", iid: x.id })) say(x.k === "star" ? "النجمة اتمسحت" : "الـ X اتمسح", [["رجّعها", async () => { if (await run({ op: "farida_board_add", k: x.k, why: x.why })) say("رجعت"); }]], 8000); }
  bar.querySelector(".g").addEventListener("click", () => give("star")); bar.querySelector(".r").addEventListener("click", () => give("x"));
  bar.querySelector(".mo").addEventListener("click", more); bar.querySelector(".sv").addEventListener("click", save); bar.querySelector(".no").addEventListener("click", () => mode(null));
  inp.addEventListener("focus", () => { el.classList.add("typing"); stay(); }); inp.addEventListener("input", stay);   // (at the top while the phone's keyboard is up: it covers the bottom half)
  inp.addEventListener("blur", () => setTimeout(() => { if (D.activeElement !== inp) el.classList.remove("typing"); }, 250));   // (a tap on a button beside it lands first)
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { if (edit) save(); else inp.blur(); } });
  el.addEventListener("click", (e) => {   // a star touched: its reason (she says it as on the tablet), and what can be done with it
    const t = can() && e.target.closest && e.target.closest(".bt"), x = t && B.v && B.v.items.find((i) => i.id === t.dataset.id); if (!x) return; stay();
    say((x.why || "من غير سبب") + (when(x.at) ? " · " + when(x.at) : ""), [["غيّر السبب", () => { one.classList.remove("on"); mode(x); }], ["امسح", () => del(x)]], 12000);
  }, true);
  /** kid.js: his switch as it is now. 0 = the board leaves the screen at once; 2 = the control comes, else it goes */
  C.follow = function () {
    const none = !!X.f && X.f.board === 0; el.classList.toggle("ctl", can()); if (!can()) { mode(null); one.classList.remove("on"); el.classList.remove("typing"); }
    D.documentElement.classList.toggle("noboard", none);
    if (none) { B.pending = []; try { const P = W.FaridaPlug; if (P.shown && P.shown() === "board") P.hide(); } catch (e) { /* the new page has none */ } }
  };
  st.textContent += "html.noboard #faceBoard{display:none!important}"; whys(); C.follow();
})(window);
