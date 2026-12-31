// apps.js: the tablet's other apps (Dec 23, he said «نزل plex علي التابلت عشان لو العيال عايزه تتفرج علي فيلم عليه و شوف البرامج
// المهمه نزلها برضو»). Apps.java takes them from their makers and installs them by itself; this is how they are opened:
//  - «البرامج», a screen of hers with their own icons (six big tiles, easy for a child), from the little chip above the weather, by voice
//    («وريني البرامج») or from his phone; one still on its way shows how far it is;
//  - by voice: «افتحي بليكس», «عايز أتفرج على فيلم على التابلت». A plain request is done by the tablet itself (talk.js plainAsk), the
//    others through her tool open_app. «… على التلفزيون» stays the TV's, the way it always was;
//  - she says her word first, then the app opens; while it is in front she rests (Away.java), and she is back by the home button,
//    from his phone, or by herself when nobody is there any more.
(function () {
  "use strict";
  const W = window, P = W.FaridaPlug, NAT = W.FaridaNative || null, D = document;
  if (W.FaridaApps) return;
  const $ = (id) => D.getElementById(id), ph = (n) => `<svg viewBox="0 0 256 256">${(W.PH || {})[n] || ""}</svg>`;
  const S = { v: "", apps: [], why: "", soon: null, opened: 0, voice: 0, last: "", failed: 0 };
  const AR = (n) => String(n).replace(/\d/g, (c) => "٠١٢٣٤٥٦٧٨٩"[+c]);
  const say = (t) => { try { W.toast && W.toast(t); } catch (e) {} };
  const err = (e, w) => { try { P && P.err ? P.err(e, w) : W.FaridaDiag && FaridaDiag.add("apps", e, w); } catch (x) {} };

  // ---------------- what is on the tablet, and what is on its way (Apps.state)
  function took(o) {
    if (typeof o === "string") { try { o = JSON.parse(o); } catch (e) { return; } }
    if (!o || !Array.isArray(o.apps)) return;
    S.v = String(o.v || ""); S.why = String(o.why || ""); S.apps = o.apps.filter((a) => a && a.id && a.state !== "gone" && (!KID || !KID.app || KID.app(a.id)));
    draw();
  }
  W.onApps = took;
  // Dec 31: a person's phone never had the list (the app reads it only where it may install): the page asks for it there. Nothing is installed on a phone: one that isn't there says so when it is touched
  const KID = W.FaridaKid && FaridaKid.on ? FaridaKid : null; let list = null, lv = "", miss = {};
  const read = () => { try { const o = NAT && NAT.apps ? JSON.parse(NAT.apps()) : null; if (KID && list && !(o && o.apps && o.apps.length)) took({ v: list.v, apps: (list.apps || []).map((a) => ({ id: a.id, name: a.name, state: miss[a.id] ? "no" : "on" })) }); else if (o) took(o); } catch (e) { err(e, "apps read"); } };
  const ask = (v) => { if (v === lv) return; lv = v; fetch("nas/farida/apps.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((o) => { if (o && Array.isArray(o.apps)) { list = o; read(); } else lv = ""; }).catch(() => { lv = ""; }); };
  const of = (id) => S.apps.find((a) => a.id === id) || null;
  /** how an app that isn't there yet is doing, in his words */
  function how(a) {
    if (!a) return "مش على التابلت"; if (a.state === "on") return ""; if (KID) return "مش متسطّب هنا";
    if (a.state === "get") return "بينزل " + AR(a.pct || 0) + "٪"; if (a.state === "inst") return "بيتسطّب…"; if (a.state === "ask") return "التابلت مستني موافقتك";
    if (a.state === "err") return "هيجرّب تاني لوحده";
    if (a.state === "wait") return /talking/.test(S.why) ? "هيكمل بعد الكلام" : /Wi-Fi/.test(S.why) ? "مستني واي فاي البيت" : "مستني دوره";
    return "في الطابور";
  }

  // ---------------- the screen
  let el = null;
  const CSS = `
#screen-apps { background: #000; direction: rtl; }
#screen-apps .grid { position: absolute; left: 7vw; right: 7vw; top: 20vh; bottom: 7vh; display: grid; grid-template-columns: repeat(3, 1fr); grid-auto-rows: 1fr; gap: 2.6vh 2.4vw; }
#screen-apps .grid.few { grid-template-columns: repeat(2, 1fr); } #screen-apps .grid.many { grid-template-columns: repeat(4, 1fr); gap: 2.6vh 1.6vw; }
.apt { position: relative; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1.5vh; border-radius: 3.4vh; background: #101112; border: 1px solid #1e2022;
  color: #ededed; font: 700 3.6vh/1.2 Manrope, system-ui, sans-serif; opacity: 0; transform: translateY(3vh) scale(.94); }
#screen-apps.go .apt { opacity: 1; transform: none; transition: opacity .42s cubic-bezier(.22,1,.36,1), transform .42s cubic-bezier(.22,1,.36,1); transition-delay: calc(var(--i) * 45ms); }
#screen-apps.go .apt.press { transform: scale(.95); transition-delay: 0s; transition-duration: .12s; }
.apt .ic { position: relative; width: 17vh; height: 17vh; display: grid; place-items: center; }
.apt .ic img { width: 100%; height: 100%; object-fit: contain; border-radius: 3.6vh; }
.apt .ic > svg.g { width: 58%; height: 58%; fill: #7f8a92; }
.apt .ic.yt { background: #fff; border-radius: 3.6vh; } .apt .ic.yt > svg.g { width: 74%; height: 74%; fill: #f03; }
.apt .ic.al { background: #0f3a38; border-radius: 3.6vh; } .apt .ic.al > svg.g { width: 60%; height: 60%; fill: #3cf2e6; }
.apt .ring { position: absolute; inset: 0; width: 100%; height: 100%; transform: rotate(-90deg); fill: none; stroke-width: 9; stroke-linecap: round; }
.apt .ring .b { stroke: #22282b; } .apt .ring .f { stroke: #3cf2e6; stroke-dasharray: 100; transition: stroke-dashoffset .6s linear; }
.apt small { font: 600 2.3vh/1.2 Manrope, system-ui, sans-serif; color: #9aa4ab; min-height: 2.8vh; }
.apt.off { color: #a9b1b6; } .apt.err small { color: #f0aa3c; }
/* Dec 31 (he asked, of the grid: «ضيفلي ايكون فيه كل العاب فريده … بس صغر الايكونات شويه بحيث الالعاب و البرامج كلها تبقي فشاشه واحده»): her own games beside the apps, all on one screen */
#screen-apps .grid.all { grid-template-columns: repeat(7, 1fr); left: 3vw; right: 3vw; top: 19vh; bottom: 3vh; gap: 1.5vh .9vw; }
.grid.all .apt { gap: .9vh; border-radius: 2.4vh; font-size: 2.25vh; padding: 0 .3vw; } .grid.all .apt b { max-width: 100%; white-space: nowrap; }
.grid.all .apt .ic { width: 9.6vh; height: 9.6vh; } .grid.all .apt .ic img, .grid.all .apt .ic.yt, .grid.all .apt .ic.al, .apt .ic.gm, .apt .ic.sh { border-radius: 2.2vh; }
.grid.all .apt small { font-size: 1.8vh; min-height: 0; } .grid.all .apt small:empty { display: none; }
#screen-apps.go .grid.all .apt { transition-delay: calc(var(--i) * 14ms); }
.apt .ic.gm { background: var(--b); } .apt .ic.gm > svg.g { width: 62%; height: 62%; fill: var(--c); }
.apt .ic.sh { background: #14343c; color: #fff; font: 800 3vh/1 Manrope, system-ui, sans-serif; }
@media (max-height: 520px) { .grid.all .apt { font-size: 3.1vh; } .grid.all .apt small { font-size: 2.6vh; } .grid.all .apt .ic { width: 8.8vh; height: 8.8vh; } }
#screen-apps .none { grid-column: 1 / -1; align-self: center; text-align: center; font: 600 3.4vh/1.6 Manrope, system-ui, sans-serif; color: #9aa4ab; }
#faceApps { left: auto; right: 12px; bottom: calc(10px + 13.2vh); transform: translateY(2vh); display: none; align-items: center; }
#faceApps.on { display: flex; } body.face #faceApps { transform: none; }
#faceApps svg { width: 3.6vh; height: 3.6vh; margin: -.6vh 0; fill: currentColor; }
#faceWx:empty + #faceApps { bottom: calc(10px + 6.6vh); }
html.kid #screen-apps .grid.all { box-sizing: border-box; padding-left: 56px; }`;
  // her games (games.js), the ones he named first; X-O only here, by a finger: she never offers it herself
  const GI = [["rps", "scissors"], ["genie", "magic-wand"], ["spot", "magnifying-glass"], ["read", "book-open-text"], ["riddle", "question"], ["hide", "person-simple-run"], ["feel", "mask-happy"], ["fingers", "hand-palm"], ["draw", "paint-brush"],
    ["gone", "ghost"], ["shadow", "cat"], ["odd", "detective"], ["count", "stack"], ["cry", "speaker-high"], ["hunt", "palette"], ["saga", "book-open"], ["try", "flask"], ["ttt", "hash"]], HUE = [["#3cf2e6", "#0f3a38"], ["#7cc4ff", "#12304a"], ["#b79bff", "#2a2150"], ["#ff9ecb", "#46203a"]];
  /** the games there are now: what his switches shut on a person's phone isn't there (kid.js) */
  function games() {
    const G = W.FaridaGames && W.FaridaGames.GAMES, K = W.FaridaKid; if (!G) return [];
    return GI.filter(([id]) => (id === "ttt" ? !!W.Draw : !!G[id]) && !(K && K.shut && K.gameOf && K.shut(K.gameOf(id)))).map(([id, ic]) => ({ id, ic, name: id === "ttt" ? "إكس أو" : G[id].title }));
  }
  const gtile = (g, i) => { const h = HUE[i % HUE.length]; return `<button class="apt" data-game="${g.id}" style="--i:${i};--c:${h[0]};--b:${h[1]}"><span class="ic gm">${ph(g.ic).replace("<svg", '<svg class="g"')}</span><b>${g.name}</b><small></small></button>`; };
  /** a finger on a game: her face, and she begins it; what keeps it from beginning is said */
  let gameT = 0;
  function game(id) {
    cancel(); clearTimeout(gameT); const T = W.Talk, s = T && T.S, G = W.FaridaGames, Q = W.Shush && W.Shush.silent, mic = !!(W.Ears && W.Ears.muted), t0 = Date.now(); if (!T || !s || !G) return;
    const face = () => { if (W.FaridaUI && FaridaUI.mode !== "face") FaridaUI.go("face"); }, log = (r) => { try { console.log("apps: game " + id + ": " + r); } catch (e) {} };
    if (id === "ttt" || (id === "draw" && (Q || mic))) { if (G.busy) G.end("another game"); face(); W.Draw.tool(id === "ttt" ? "tictactoe" : "draw_with_me", id === "ttt" ? { action: "start" } : {}, s.live); log("ok"); return; }   // (a finger's games: no voice needed)
    if (Q || mic) { log(Q ? "silent" : "mic"); say(Q ? "فريدة ساكتة دلوقتي: رجّعوا صوتها الأول وبعدين العبوا" : "مايك فريدة مقفول: افتحوه الأول وبعدين العبوا"); return; }
    if (!G.GAMES[id].can()) { log("can't"); say("اللعبة دي مش هتنفع دلوقتي، جرّبوا واحدة تانية"); return; }
    face();
    const go = () => { let ok = false; try { ok = T.phoneGame(id); } catch (e) { err(e, "game"); } if (ok) { S.games = (S.games || 0) + 1; return log("ok"); } if (Date.now() - t0 < 4000) { gameT = setTimeout(go, 250); return; } log("no: " + s.state); say("اللعبة مابدأتش، دوسوا عليها تاني"); };   // (a talk that is opening or closing: a moment)
    go();
  }
  function tile(a, i) {
    const on = a.state === "on", yt = a.id === "youtube", sh = on && a.id === "shahid", busy = a.state === "get" || a.state === "inst";
    const ic = sh ? "شاهد" : yt ? ph("youtube-logo").replace("<svg", '<svg class="g"') : on ? `<img alt="" src="app-icon/${a.id}.png">` : ph("download-simple").replace("<svg", '<svg class="g"');
    const ring = busy ? `<svg class="ring" viewBox="0 0 120 120"><circle class="b" cx="60" cy="60" r="54" pathLength="100"/><circle class="f" cx="60" cy="60" r="54" pathLength="100" style="stroke-dashoffset:${100 - (a.state === "inst" ? 100 : a.pct || 0)}"/></svg>` : "";
    return `<button class="apt${on ? "" : " off"}${a.state === "err" ? " err" : ""}" data-id="${a.id}" style="--i:${i}"><span class="ic${yt ? " yt" : sh ? " sh" : ""}">${ic}${ring}</span><b></b><small></small></button>`;
  }
  let drawn = "";
  /** the same tiles: only their words and rings move (a download says so once a second) */
  function draw() {
    const chip = $("faceApps"); if (chip) chip.classList.toggle("on", S.apps.length > 0 || !!KID && !KID.off("apps") && games().length > 0);   // (a person's phone: her games are in the box too)
    if (!el) return;
    const g = el.querySelector(".grid"), gm = games(), shape = gm.map((x) => x.id).join() + "|" + S.apps.map((a) => a.id + ":" + (a.state === "get" || a.state === "inst" ? "busy" : a.state)).join(",");
    if (shape !== drawn) {
      const al = W.FaridaAlbum ? 1 : 0, n = S.apps.length + al; drawn = shape; const all = gm.length > 0; g.classList.toggle("all", all); g.classList.toggle("few", !all && S.apps.length > 0 && n <= 4); g.classList.toggle("many", !all && n > 6);
      g.innerHTML = S.apps.length || all ? S.apps.map(tile).join("") + (al ? `<button class="apt" data-id="album" style="--i:${n - 1}"><span class="ic al">${ph("images").replace("<svg", '<svg class="g"')}</span><b>صورنا</b><small></small></button>` : "") + gm.map((x, i) => gtile(x, n + i)).join("") : `<div class="none">البرامج لسه بتوصل من البيت…</div>`;
    }
    S.apps.forEach((a) => {
      const t = g.querySelector(`[data-id="${a.id}"]`); if (!t) return;
      t.querySelector("b").textContent = a.name || a.id; t.querySelector("small").textContent = how(a);
      const f = t.querySelector(".ring .f"); if (f) f.style.strokeDashoffset = String(100 - (a.state === "inst" ? 100 : a.pct || 0));
    });
  }
  function build() {
    const st = D.createElement("style"); st.textContent = CSS; (D.head || D.documentElement).appendChild(st);
    el = D.createElement("section"); el.setAttribute("aria-label", "Apps");
    el.innerHTML = '<div class="grid"></div>';   // (her eyes: plug.js puts them top centre)
    if (KID) el.addEventListener("error", (e) => { const m = e.target && e.target.tagName === "IMG" && /app-icon\/(\w+)\.png/.exec(e.target.src); if (m && !miss[m[1]]) { miss[m[1]] = 1; read(); } }, true);   // (no icon = it isn't on this phone)
    el.addEventListener("click", (e) => { const t = e.target.closest && e.target.closest(".apt"); if (!t) return; t.classList.add("press"); setTimeout(() => t.classList.remove("press"), 160); setTimeout(() => (t.dataset.game ? game(t.dataset.game) : t.dataset.id === "album" ? W.FaridaUI && FaridaUI.show("album") : open(t.dataset.id, "tap")), 130); });
    P.screen("apps", { el, from: [.8, .7], hold: 60000, label: "البرامج والتطبيقات اللي على التابلت",
      onShow: () => { read(); draw(); el.classList.remove("go"); void el.offsetWidth; el.classList.add("go"); }, onHide: () => el.classList.remove("go") });
    const chip = $("faceApps");
    if (chip) { chip.innerHTML = ph("squares-four"); chip.addEventListener("click", () => W.FaridaUI && (FaridaUI.chip || FaridaUI.show)("apps")); }
  }

  // ---------------- opening one
  /** now → "ok", or why not */
  function open(id, by, find) {
    cancel();
    const a = of(id); if (!a) return "bad";
    if (a.state !== "on" && !KID) { say((a.name || "البرنامج") + ": " + how(a)); if (by !== "tap" && W.FaridaUI) FaridaUI.show("apps"); return "not yet"; }
    let r = "bad"; try { r = NAT && NAT.appOpen ? String(NAT.appOpen(id, String(find || ""))) : "bad"; } catch (e) { err(e, "app open"); }
    if (r === "ok") { S.opened++; if (by === "voice" || by === "tool") S.voice++; S.last = id; delete miss[id]; } else if (KID && r === "not yet") { miss[id] = 1; a.state = "no"; draw(); say((a.name || "البرنامج") + " مش متسطّب على الموبايل ده"); } else { S.failed++; if (r !== "asleep") say((a.name || "البرنامج") + " مافتحش، جرّبوا تاني"); }
    try { console.log("apps: " + id + " (" + by + "): " + r); } catch (e) {}
    return r;
  }
  /** after her own word about it: when her voice has ended (or what she wrote was there to read); 3.5 s when she says nothing, 9 s at the very most. While he
   *  speaks, or his next words are being answered, it waits for that too (15 s): it never opens over «لا خلاص» */
  function soon(id, by, find) {
    cancel(); const t0 = Date.now(), T0 = W.Talk && W.Talk.S, u0 = T0 && T0.cur; let heard = 0, quiet = 0;
    const tick = () => {
      const T = W.Talk, s = T && T.S, l = s && s.live, wr = !!(T && T.WR && T.WR.busy), his = !!(s && (s.turn || s.waitAt)), on = wr || his || !!(l && !l.closed && (l.speaking || l.remainingMs > 0)), now = Date.now();
      if (on) { heard = now; quiet = 0; if (wr) S.soon.wrote = true; } else if (heard && !quiet) quiet = now;
      if ((heard && quiet && now - quiet > (S.soon.wrote ? 1600 : 350)) || (!heard && now - t0 > 3500) || now - t0 > (his || (s && s.cur !== u0) ? 15000 : 9000)) return open(id, by, find);
      S.soon.t = setTimeout(tick, 120);
    };
    S.soon = { id, t: setTimeout(tick, 120) };
  }
  function cancel() { if (S.soon) clearTimeout(S.soon.t); S.soon = null; }
  /** his next words while one is about to open: a no, or the TV, and it doesn't («شكرًا» changes nothing) */
  function heard(txt) { const t = flat(txt); if (S.soon && (NOPE.test(t) || (tvIn(t) && !HERE.test(t)))) { cancel(); try { console.log("apps: called off"); } catch (e) {} } }

  // ---------------- by voice
  const flat = (t) => " " + String(t || "").toLowerCase().replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";
  const NAMES = [["plex", "بليكس|بلكس|بيلكس|plex"], ["youtube", "يوتيوب|اليوتيوب|يوتوب|youtube"], ["shahid", "شاهد|shahid"], ["prime", "برايم|برايم فيديو|امازون برايم|prime|prime video"], ["vlc", "vlc|في ال سي"],
    ["games", "جيكومبري|gcompris|(?:ال)?العاب|(?:ال)?العاب التعليميه|برنامج (?:ال)?العاب|لعبه تعليميه"]].map(([id, w]) => { const n = "(?:ب|ل|ع|عال|بال|ال)?(?:" + w + ") "; return [id, new RegExp(" " + n), n]; });
  // «افتحي / شغلي …» asks for it by itself. «عايز / هاتي …» only right before the app's name, or with «أتفرج / أفتح … على»: «عايز أعرف إيه الجديد على شاهد» and
  // «هاتي الريموت بتاع بليكس» opened them (Fable's look at it, Dec 23)
  const OPEN = / (?:و)?(?:افتحي|افتحيلي|افتحيلنا|افتحلي|افتح|افتحيه|تفتحي|تفتحيلي|تفتحيلنا|شغلي|شغليلي|شغليلنا|شغللي|شغل|شغليه|تشغلي|تشغليلي|تشغليلنا|دخليني|دخلينا|ادخلي|وديني|ودينا) /,
    WANT = "(?:عايز|عايزه|عايزين|عاوز|عاوزه|عاوزين|نفسي|نفسنا|هاتي|هاتيلي|هاتيلنا|حطي|حطيلي|حطيلنا)", SEE = / (?:اتفرج|نتفرج|يتفرجوا|يتفرج|اشوف|نشوف|اسمع|نسمع|افتح|نفتح|اشغل|نشغل|ادخل|ندخل) /, AT = "(?:علي |من |في |ع |عال|ع)",
    TVW = "(?:تلفز|تليفز|تلفيز|تليفيز|تلفاز|تليفاز)\\S*|تي في|تيفي|tv|television", TV = new RegExp(" (?:ال|لل|عال|بال|ع|ل|ب)?(?:" + TVW + ") | (?:(?:علي|في|ع) (?:ال)?|عال)شاشه (?!(?:ال)?(?:برامج|تطبيقات|تابلت|تابليت|تاب ))"), NOTTV = new RegExp(" (?:مش|بدل|مو) (?:علي |في )?(?:ال|لل|عال|بال|ع)?(?:" + TVW + ") "),
    HERE = / (?:عال|بال|ال|لل|علي ال|ع)?(?:تابلت|تابليت|طابلت|تاب|tablet) | (?:هنا|عندك|عليكي) /, FILM = / (?:فيلم|فلم|افلام|الافلام|كرتون|كارتون|اتفرج|نتفرج|يتفرجوا|اتفرجي) /,
    ALL = / (?:ال)?(?:برامج|تطبيقات|ابلكيشنات|ابليكيشنز|apps) (?!(?:ال|لل|ل)?(?:اطفال|عيال|ولاد|كرتون|كارتون|طبخ|تلفز|تليفز|راديو|كوره|ديني|مسابقات|توك))/,
    NO = / (?:مش|ما|بلاش|متفتحيش|ماتفتحيش|متشغليش|ماتشغليش|اقفلي|قفلي|سيبي|امسحي|شيلي|نزلي|ليه|ازاي|ايه هو|يعني ايه|مين|كام|اعرف|نعرف|تعرفي) /,
    NOPE = / (?:لا|لاء|بلاش|خلاص|استني|كفايه|سيبك|سيبيه|سيبيها|اقفليه|اقفليها|متفتحيش|ماتفتحيش|متفتحهوش|مش عايز\S*|مش عاوز\S*) /;
  const tvIn = (t) => TV.test(t.replace(NOTTV, " "));
  /**
   * his words: which app of the tablet he asks to open → {id, find}, {id: "apps"} = the screen with all of them, or null. tv = the TV was what they spoke
   * of just now. With the TV named it is never the tablet's; a film with no app named only when he says «here / on the tablet», and a film asked for by its
   * name on Plex, Shahid or Prime («شغلي زوتوبيا على بليكس») is the house's TV too, as it always was: the tablet only opens the app
   */
  function asked(txt, tv, alone) {
    const t = flat(txt).replace(NOTTV, " "); if (!S.apps.length || t.length > 110 || NO.test(t) || TV.test(t)) return null;
    if (alone && !tv) { const w = t.replace(/ (?:يا )?فريده /g, " ").replace(/ (?:افتحي|افتحيلي|افتحيلنا|شغلي|شغليلي|ال|برنامج|تطبيق)(?= )/g, "").trim(); const h = w && NAMES.find(([id, re]) => of(id) && new RegExp("^" + re.source + "$").test(" " + w + " ")); if (h && h[0] !== "games") return { id: h[0], find: "" }; }   // (Dec 30, 21:37: a tap, then «بليكس» alone: the app's name is all of his ask)
    const here = HERE.test(t); if (tv && !here) return null;
    const open = OPEN.test(t), want = new RegExp(" (?:و)?" + WANT + " ").test(t); if (ALL.test(t) && (open || / (?:وريني|وريهالي|فين|اعرضي|ورينا) /.test(t))) return { id: "apps" };
    if (!open && !want) return null;
    const hit = NAMES.find(([id, re]) => re.test(t) && of(id)), n = hit && hit[2];
    if (hit && !open && !here && !new RegExp(" " + WANT + " (?:(?:ال)?(?:برنامج|تطبيق|ابلكيشن) )?" + n).test(t) && !(SEE.test(t) && new RegExp("(?: " + AT + "| (?:افتح|نفتح|اشغل|نشغل|ادخل|ندخل) )" + n).test(t))
      && !(hit[0] === "youtube" && / (?:هاتي|هاتيلي|هاتيلنا|حطي|حطيلي|حطيلنا) /.test(t) && new RegExp(" " + AT + n).test(t))) return null;
    if (hit && !here && /^(?:plex|shahid|prime)$/.test(hit[0]) && more(txt, hit[1])) return null;
    if (hit) return hit[0] === "games" && !here && !/ (?:برنامج|(?:ال)?تعليم\S*|جيكومبري|gcompris) /.test(t) ? null : { id: hit[0], find: hit[0] === "youtube" ? finds(txt) : "" };   // («عايز ألعاب» alone is her own games')
    return here && FILM.test(t) && of("plex") ? { id: "plex", find: "" } : null;
  }
  /** «شغليلي أغنية البطة على يوتيوب» → «أغنية البطة»; «افتحي يوتيوب وهاتي توم وجيري» → «توم وجيري»; nothing special → "" */
  const YT = /^(?:ع|عال|ب|بال|ال)?(?:يوتيوب|يوتوب|youtube)$/, FILL = /^(?:و?(?:شغلي|شغليلي|شغليلنا|شغل|افتحي|افتحيلي|افتحيلنا|افتح|هاتي|هاتيلي|هاتيلنا|دوري|دوريلي)|لي|لنا|علي|في|من|عن|ع|عايز|عايزه|عايزين|عاوز|عاوزه|عاوزين|مش|نفسي|اتفرج|نتفرج|يتفرجوا|اشوف|نشوف|اسمع|نسمع|حاجه|يا|فريده|ممكن|لو|سمحتي|سمحت|بقي|كده|طب|طيب|يلا|هنا|عندك|عليكي|دلوقتي|التابلت|التابليت|تابلت|عالتابلت|عالتاب|التاب|بتاع|بتاعي|من|فضلك|بليز|تفتحي|تفتحيلي|تشغلي|تشغليلي|برنامج|تطبيق|ال)$/;
  /** is there more in his words than «open it, please»: a film's name, «كارتون», «مسلسل كذا» */
  const PLUS = /^(?:و?(?:للعيال|للولاد|للاولاد|للبنات|لينا|ليا|العيال|الولاد|الاولاد|بسرعه|تاني|كمان|شويه|بتاعنا|عشان|علشان|حالا|الاول|دلوقت|عاوز|عاوزه|عاوزين|حطي|حطيلي|حطيلنا|دخليني|دخلينا|ادخلي|وديني|ودينا|شغللي|افتحلي|افتحيه|شغليه|تفتحيلنا|تشغليلنا|افتح|نفتح|ادخل|ندخل|فيديو|video|بابا|ماما|حبيبتي|قمر))$/;
  const more = (txt, name) => (flat(txt).replace(name, " ").replace(name, " ").trim().split(/\s+/)).some((x) => x && !FILL.test(x) && !PLUS.test(x));
  /** «لا، على التلفزيون» just after one was asked for: the same, on the TV → what the house is told, or "" */
  const SMALL = /^(?:لا|لاء|قصدي|اقصد|مش|هنا|علي|ع|في|يا|فريده|عايزه|عايزينه|عاوزه|شغليه|افتحيه|حطيه|هاتيه|خليه|خليها|بقي|طب|طيب|اه|ايوه|كده|لو|سمحتي)$/;
  function other(txt) {
    const l = S.lastAsk, w = flat(txt).trim().split(" "); if (!l || Date.now() - l.t > 15000 || !w.some((x) => TV.test(" " + x + " ")) || !w.every((x) => SMALL.test(x) || TV.test(" " + x + " "))) return "";
    S.lastAsk = null; const a = of(l.id); return "افتح " + ((a && a.name) || l.id) + " على التلفزيون" + (l.find ? " وشغل " + l.find : "");
  }
  function finds(txt) {
    const w = String(txt).replace(/[^\p{L}\p{N}\s]+/gu, " ").split(/\s+/).filter(Boolean), f = w.map((x) => flat(x).trim()), y = f.findIndex((x) => YT.test(x)); if (y < 0) return "";
    const no = (x) => FILL.test(x) || TV.test(" " + x + " "), part = (a, b) => { while (a < b && no(f[a])) a++; while (b > a && no(f[b - 1])) b--; return w.slice(a, Math.min(b, a + 8)).join(" "); };
    return part(0, y) || part(y + 1, w.length);
  }
  /** a request Google was sending to the house though it is said to be for the tablet («على التابلت», «هنا») */
  const here = (c) => asked(c, true);
  /** the line for her voice, before his words: what is happening, and what to say with it */
  function line(ap) {
    const id = ap && ap.id;
    if (id === "apps") return "(شاشة البرامج بتظهر على التابلت دلوقتي لوحدها: قوليله في جملة قصيرة يختار منها باللمس، من غير أدوات.)\n\n";
    const a = of(id), n = (a && a.name) || "البرنامج", h = how(a);
    return h ? `(${n} لسه ماجهزش على التابلت: ${h}. قوليله كده في جملة قصيرة وإنه هيفتح من شاشة البرامج أول ما يخلص، من غير أدوات.)\n\n`
      : `(${n} بيفتح هنا على التابلت لوحده أول ما تخلصي كلامك${ap.find ? "، على اللي طلبه" : ""}: قوليله في جملة واحدة قصيرة كاملة إنك بتفتحيه هنا، من غير أدوات ومن غير سؤال.)\n\n`;
  }
  /** what line() promised is done now */
  function go(ap, by) {
    const id = ap && ap.id; if (!id) return;
    S.lastAsk = id === "apps" ? null : { id, find: ap.find || "", t: Date.now() };
    if (id === "apps" || (of(id) || {}).state !== "on") { if (W.FaridaUI) FaridaUI.show("apps"); return; }
    soon(id, by, ap.find);
  }

  // ---------------- under another app she rests for real (senses.js and ears.js close the camera and the mic by themselves); an order of his phone brings her back first
  let after = null, afterT = 0;
  function rest(id) {
    if (id) {
      cancel();
      try { if (W.Face && Face.restSound) Face.restSound(); } catch (e) { err(e, "apps sound"); }
      try { if (W.FaridaUI && FaridaUI.mode !== "face") FaridaUI.go("face"); } catch (e) { err(e, "apps away"); }   // her face is what waits under it
      return;
    }
    miss = {}; read();
    if (after) { const f = after; after = null; clearTimeout(afterT); setTimeout(() => { try { f(); } catch (e) { err(e, "apps after"); } }, 700); }
  }
  /** she comes in front again, then fn → was it asked (it is forgotten after 15 s) */
  function back(fn) {
    if (!NAT || !NAT.comeBack) return false;
    after = fn; clearTimeout(afterT); afterT = setTimeout(() => { after = null; }, 15000);
    try { NAT.comeBack("his phone"); } catch (e) { err(e, "apps back"); return false; }
    return true;
  }

  // ---------------- the tablet's part
  W.FaridaApps = {
    S, asked, here, finds, line, go, open, game, games, soon, cancel, back, how, took, flat, heard, other, tv: (t) => tvIn(flat(t)),
    /** the list's version came with her settings (every 20 s): the tablet looks at it when it changed (Apps.look) */
    conf(v) { try { if (v && NAT && NAT.appsLook) NAT.appsLook(String(v)); if (v && KID) ask(String(v)); } catch (e) { err(e, "apps conf"); } },
    /** for her heartbeat: opened . by voice . how many are ready . of how many */
    hb() { return S.apps.length ? [S.opened, S.voice, S.apps.filter((a) => a.state === "on").length, S.apps.length].join(".") : null; },
  };
  try {
    if (!P || P.stub) return;
    build(); read();
    P.tool({ name: "open_app", description: "Open an app ON THE TABLET itself, to watch or play right here: plex = the house's films and cartoons, youtube, shahid, prime, games = learning games for children, vlc; list = the screen with all of them. «افتحي بليكس»، «عايز أتفرج على فيلم على التابلت»، «وريني البرامج». When he says «على التلفزيون» it is not this: that is tv or send_command.",
      parameters: { type: "OBJECT", properties: { app: { type: "STRING", enum: ["plex", "youtube", "shahid", "prime", "games", "vlc", "list"] }, find: { type: "STRING", description: "youtube only: what to look for" } }, required: ["app"] } },
    (a) => {
      const id = String((a && a.app) || "list"), x = of(id), s = W.Talk && W.Talk.S, said = flat((s && s.cur && s.cur.asked) || "");
      if (tvIn(said) && !HERE.test(said)) return { result: "هو قال على التلفزيون، مش على التابلت: نادي send_command بطلبه زي ما قاله، ومافيش حاجة اتفتحت هنا." };
      // build 100: nobody in sight and only the app's name in the air («يوتيوب», Dec 24, 22:26; he: «ما طلبتش منك تفتحي يوتيوب»): she asks first; the yes after it opens it
      const bare = said.trim() && said.replace(/ (?:يا|فريده) /g, " ").trim().split(" ").length <= 3 && !OPEN.test(said) && !SEE.test(said) && !HERE.test(said) && !new RegExp(" (?:و)?" + WANT + " ").test(said);
      const seen = !!(W.Faces && W.Faces.here > 0) || !!(W.Talk && W.Talk.seenWithin && W.Talk.seenWithin(20000)), was = S.offer; S.offer = null;
      if (bare && !seen && !(was && was.id === id && Date.now() - was.t < 45000)) { S.offer = { id, t: Date.now() }; return { result: "مافيش حاجة اتفتحت: ده اسم اتقال بس، ومحدش باين قدامك. اسأليه في جملة قصيرة: «تحب أفتحلك " + (x ? x.name : "شاشة البرامج") + "؟»، ولو قال أيوه نادي open_app تاني." }; }
      if (id === "list" || !x || x.state !== "on") { go({ id: "apps" }, "tool"); return { result: id === "list" ? "شاشة البرامج ظهرت: قوليله يختار باللمس، في جملة قصيرة." : (x ? x.name + ": " + how(x) : "البرنامج ده مش على التابلت") + ". شاشة البرامج ظهرت قدامه: قوليله كده في جملة قصيرة." }; }
      soon(id, "tool", id === "youtube" ? String((a && a.find) || "").slice(0, 80) : ""); return { result: x.name + " هيفتح أول ما تخلصي جملتك: قوليها قصيرة (زي «حاضر، بفتحه أهو»)." };
    });
    if (W.FaridaScreen && FaridaScreen.app) { FaridaScreen.app(rest); if (FaridaScreen.away || FaridaScreen.meet) rest(FaridaScreen.away || "meet"); }   // (her page loaded again under an app, or in a meeting: resting from the start)
  } catch (e) { err(e, "apps start"); }
})();
