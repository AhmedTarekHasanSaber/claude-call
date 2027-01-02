// Dec 30, Layan's phone (he asked: «المايك يكون شغال على طول … الشاشة تكون بالعرض … نفس الإمكانيات اللي موجودة على التابلت … متشال منها بس … الطقس
// والأخبار والكاميرا … لوحة النجوم تتفرج عليه»; the apps' chip stays; then: her eyes see and know faces like the tablet's, the front camera). The tablet's very page; the native side says «kid» (Kid.java),
// the house answers her as «kid» (farida_kidapp.py). Loaded right after car.js. ES5. On the tablet and in the car it does nothing.
(function () {
  "use strict";
  var W = window, D = document, NAT = W.FaridaNative || null, on = false, car = false;
  try { var ro = NAT && NAT.role ? NAT.role() : ""; on = ro === "kid"; car = ro === "car"; } catch (e) { /* the tablet */ }
  // whose phone: "phone" = the one Farida, anybody's (Dec 30): what it has is his switches' alone. The apps of before: "layan" or "koky" (the build's own name, Kid.java). Neither has the weather nor the house's cameras; Koky's has no stars board at all, not even to look at, and no clock (he asked Dec 30:
  // «عامل زي التابلت بالضبط … ولا اللوحة بتاعة النجوم والإكس … ولا الطقس ولا الساعة»); everything else is the same for both
  var who = ""; try { who = on && NAT.kidWho ? String(NAT.kidWho()) : ""; } catch (e) { /* an older build: Layan's */ }
  var ONE = who === "phone";
  var OFF = !on ? [] : who === "koky" || ONE ? ["weather", "cameras", "board.js", "clock"] : ["weather", "cameras", "clock"];   // (Layan's: no clock either, he said Dec 30 «مش عايزين الساعة»)
  // Dec 30, one Farida for every person (CLAUDE.md rule 5): what this phone has is switched from «أماكني» on his phone and comes in her settings as `f` {board: 0 none | 1 to look | 2 to change,
  // clock, mic, spk, face, …}. Kept here, so a start with no house has the same; a house that sends none = what the phone had before. A closed mic / camera closes at once, on the spot;
  // the rest of a change is a page loaded again, when she isn't talking.
  var FK = "faridaF", f = null, live = [], no = function (k) { return !!f && !f[k]; };
  // Jan 1 («التحكم فامكانيتها من جهاز ال admin»): the home's tablet has switches too, once he shut something of it: what is shut goes, and nothing else of it changes (`on` stays false there)
  try { f = car ? null : JSON.parse(localStorage.getItem(FK) || "null"); if (!f || typeof f !== "object") f = null; } catch (e) { f = null; }
  if (f) { OFF = on ? ["weather"] : []; if (no("cams")) OFF.push("cameras"); if (no("clock")) OFF.push("clock"); if (no("board")) OFF.push("board.js"); if (f.apps === 0 && f.games === 0) OFF.push("apps"); if (f.pray === 0) OFF.push("prayer"); }
  function tell() { try { if (f && NAT.kidF) NAT.kidF(JSON.stringify(f)); } catch (e) { /* an older build */ } }
  var X = W.FaridaKid = { on: on, who: who, f: f, off: function (x) { return OFF.indexOf(x) >= 0; }, no: function (k) { return no(k); }, placed: function () { } };
  var carNew = false; try { carNew = car && !!NAT.carNew && !!NAT.carNew(); } catch (e) { /* an older build */ }   // (Jan 2, 2027: a box he has just made a car: the same first start as every device, the QR and the code)
  if (car && !carNew) return;
  X.carNew = carNew;
  // Jan 2, 2027 (he said «كل خصائصهم ووظايفهم يتم التحكم فيها من الموبايل الرئيسي بعد ربطهم»): his «حدّث دلوقتي» from this phone's row: the same look as a tap on her number. What came of it goes back with the next
  // ask for her settings (?did=<the order>.<word>), ten minutes long: a page or a build that begins again meanwhile still says it
  var DK = "kidDid";
  X.his = function (id, meet) {
    function did(w) { try { localStorage.setItem(DK, JSON.stringify({ w: id + "." + w, t: Date.now() })); } catch (e) { /* the row says «no word» */ } }
    if (!on || !(+id > 0) || !(W.FaridaUI && W.FaridaUI.checkUpdate)) return false; if (meet) { did("meet"); return true; }
    W.FaridaUI.checkUpdate().then(function (w) { did(w || "again"); }, function () { did("none"); }); return true;
  };
  X.q = function () { var o = null; if (!on) return ""; try { o = JSON.parse(localStorage.getItem(DK) || "null"); if (o && !(Math.abs(Date.now() - o.t) < 600000)) { localStorage.removeItem(DK); o = null; } } catch (e) { /* nothing to say */ } return o && /^\d+\.[a-z0-9]+$/.test(o.w) ? "?did=" + o.w : ""; };
  /** a switch of his that closes one of hers: the page's own memory of «closed» / «silent» is set before those parts read it, and taken away when he opens it again (never her own closing of it) */
  function hold(k, keys) {
    try {
      var by = "faridaBy_" + k, mine = localStorage.getItem(by) === "1", t = String(Date.now());
      if (no(k)) { if (!localStorage.getItem(keys[0])) { keys.forEach(function (x, i) { localStorage.setItem(x, keys.length > 1 && !i ? "1" : t); }); localStorage.setItem(by, "1"); } }
      else if (mine) { keys.concat(by).forEach(function (x) { localStorage.removeItem(x); }); }
    } catch (e) { /* no memory here: closed below all the same */ }
  }
  hold("mic", ["faridaMicOff", "faridaMicAt"]); hold("spk", ["shushSince"]);
  var again = 0, gone = false, born = Date.now();
  /** talk.js: each settings of hers from the house */
  // Dec 31 (he linked a girl's phone with her code, held it, and the card said good evening to HIM: «المفروض … تكلمها هيا … و النسخه تفهم انها نسختها»): whose copy this is. The
  // house says it in her settings (`me` {n, nick, g}), an older house's memory names her alone. In memory only, never kept here
  var me = null;
  X.hers = function (o) { me = o && typeof o === "object" && typeof o.n === "string" && o.n.trim() ? { n: o.n.trim().slice(0, 40), nick: String(o.nick || "").trim().slice(0, 24), g: o.g === 1 || o.g === 0 ? o.g : null, own: o.own === 1 } : null; };   // (own, Jan 1: a device of his own)
  X.me = function () { if (me) return me; try { return W.Mind && W.Mind.mine ? W.Mind.mine() : null; } catch (e) { return null; } };
  X.call = function () { var m = X.me(); return m ? m.nick || m.n : ""; };
  X.follow = function (n) {
    if (!on && f && n === undefined) { try { localStorage.removeItem(FK); } catch (e) { /* no memory */ } f = null; X.reload(); return true; }   // (the tablet, and a house that knows no switch of it: all of it again)
    if (!n || typeof n !== "object") return false; if (!on && !f && !Object.keys(n).some(function (k) { return n[k] === 0; })) return false;   // (the tablet, all of it open: as it ever was)
    var s = JSON.stringify(n); if (f && s === JSON.stringify(f)) return false;
    try { localStorage.setItem(FK, s); } catch (e) { /* asked again at the next start */ }
    f = X.f = n; tell(); if (n.board === 0 && OFF.indexOf("board") < 0) OFF.push("board"); if (!n.cams) { if (OFF.indexOf("cameras") < 0) OFF.push("cameras"); try { if (NAT.camsUp && NAT.camsUp()) NAT.camsClose(); } catch (e) { /* none up */ } } try { if (W.FaridaBoardCtl) W.FaridaBoardCtl.follow(); } catch (e) { /* the new page has it right */ }   // (Dec 31: the board goes, and its control comes or goes, at once)
    live = live.filter(function (t) { if (t.readyState === "ended") return false; if (no(t.kind === "audio" ? "mic" : "face")) { try { t.stop(); } catch (e) { } return false; } return true; });
    if (!again) again = setInterval(function () { if (!(W.Talk && W.Talk.S && W.Talk.S.state !== "idle")) { clearInterval(again); again = 0; X.reload(); } }, 1500);
    return true;
  };
  // Dec 30, 23:20 (he asked: drawing on the screen, riddles, jokes, stories, the 20 questions with the star and the other games, each a switch under the person's name). An older house sends
  // none of them: open, as before. Shut = her tools, her own doors for his words (games.js, sure.js, ink.js, talk.js) and what she offers by herself (pals.js), and she is told so
  var MORE = { draw: "الرسم على الشاشة", riddle: "الفوازير", joke: "النكت", story: "الحواديت", q20: "لعبة الأسئلة اللي بنجمة (الحروف والكلمات والأرقام)", games: "بقية الألعاب",
    song: "الأغاني", photo: "التصوير", apps: "البرامج (Plex وغيره)", pray: "مواعيد الصلاة", sfx: "المؤثرات الصوتية", dress: "اللبس والأكسسوارات", count: "العد التنازلي", quip: "الإفيهات والقفشات (الرد بقافية على كلمة زي «آه» و«إيه»، وجمل الأفلام)" };   // (the second line: Dec 31, his goal: every option of a person's Farida has its own switch; a house that sends none = open)
  var GAME = { riddle: "riddle", saga: "story", read: "q20", draw: "draw" }, TOOL = { draw: "draw", ink_answer: "draw", draw_with_me: "draw", tictactoe: "games", rps: "games", hide_seek: "games", count_fingers: "games", sing: "song", take_photo: "photo", open_app: "apps", prayer_times: "pray", countdown: "count" };
  // Dec 31 (he asked for the four that said «قريب»): the bulletin, the meetings, the cameras. Shut unless his switch says open (an older house sends none of them)
  var NEW = { news: "نشرة الأخبار", meet: "وضع الاجتماع", cams: "كاميرات البيت" }; Object.keys(NEW).forEach(function (k) { MORE[k] = NEW[k]; }); TOOL.news_bulletin = "news";
  if (on || f || carNew) X.shut = function (k) { return NEW[k] ? !(f && f[k]) : !!f && !!MORE[k] && f[k] === 0; };
  /** Dec 31 («اقدر اتحكم انهي برنامج يظهر»): is this app one he put in her box? (an older house: all of them or none) */
  X.app = function (id) { return !f || ("app:" + id in f ? !!f["app:" + id] : f.apps !== 0); };
  X.gameOf = function (id) { return GAME[id] || "games"; };
  var HERE = on ? "الموبايل ده" : "التابلت";
  X.closed = function (k) { return "(«" + MORE[k] + "» مقفولة على " + HERE + " دلوقتي: ماتعمليهاش بنفسك ولا بأي طريقة تانية. قوليله ده بلطف في جملة قصيرة، واقترحي حاجة تانية تعملوها.)"; };
  D.addEventListener("DOMContentLoaded", function () {
    if (!X.shut) return;   // (the tablet with nothing shut)
    var P = W.FaridaPlug, G = W.FaridaGames && W.FaridaGames.GAMES;
    if (G) Object.keys(G).forEach(function (id) { var can = G[id].can; G[id].can = function () { return !X.shut(X.gameOf(id)) && can.apply(G[id], arguments); }; });
    // the parts' own doors, for what comes to them by another way than her tools
    var M = W.FaridaSongs, C = W.Photo, B = W.FaridaApps, Y = W.Prayer, none = function () { return null; };
    if (M && X.shut("song")) Object.defineProperty(M, "ready", { value: false, configurable: true }), M.start = none, M.play = function () { return Promise.resolve(false); }, M.asked = none;
    if (C && X.shut("photo")) C.take = function () { return Promise.resolve({ ok: false, say: X.closed("photo") }); };
    if (B && X.shut("apps")) B.asked = B.here = none, B.go = B.open = function () { return false; };
    if (Y && X.shut("pray")) Y.answer = function () { return X.closed("pray"); };
    if (!P || P.stub) return;
    if (P.guard) P.guard(function (fc, i) {
      var a = i.args, k = i.name === "game" ? (a.id === "end" || a.id === "next" ? "" : X.gameOf(a.id)) : TOOL[i.name];
      if (i.name === "draw" && a.clear || i.name === "draw_with_me" && a.on === false) return null;   // (taking one away is always allowed)
      if (i.name === "open_app" && !X.shut("apps") && a.app && a.app !== "list" && !X.app(a.app)) return { result: "(البرنامج ده مقفول على " + HERE + " دلوقتي، ومافيش حاجة اتفتحت. قوليله ده بلطف في جملة قصيرة، واقترحي حاجة تانية.)" };
      return k && X.shut(k) ? { result: X.closed(k) } : null;
    });
    if (P.context && on) P.context("mine", function () {
      var m = X.me(); if (m && m.own) return "الجهاز ده بتاع " + m.n + " صاحب البيت، وممكن يكون في الشغل أو في أي مكان: اللي بيكلمك هو غالبًا، بس اللي يخصه هو بس (أخبار البيت والنت والكاميرات) بعد ما تشوفي وشه أو تعرفي صوته، زي التابلت بالظبط"; if (!m) return "الموبايل ده بتاع حد من أهل البيت، مش بتاع طارق: ماتناديش اللي بيكلمك «طارق» إلا لو شايفة وشه هو"; var g = m.g === 1 ? 1 : 0, y = function (a, b) { return g ? a : b; };
      return "إنتي هنا على موبايل " + m.n + (m.nick && m.nick !== m.n ? " (دلع" + y("ها", "ه") + " «" + m.nick + "»)" : "") + ": النسخة دي من فريدة بتاع" + y("تها هي", "ته هو") + "، واللي بيكلمك هو " + m.n + " إلا لو شايفة وش حد تاني أو قالك إنه حد تاني. نادي" + y("ها", "ه") + " باسم" + y("ها أو دلعها، وكلميها", "ه أو دلعه، وكلميه") + " على قد سن" + y("ها", "ه") + "، ومش طارق اللي بيكلمك هنا";
    }, 0);
    if (P.context) P.context("closed", function () { var l = Object.keys(MORE).filter(function (k) { return !NEW[k] && X.shut(k); }).map(function (k) { return MORE[k]; }); return l.length ? "مقفول على " + HERE + "، ماتعمليهوش ولا تعرضيه ولو طلبوه قولي بلطف إنه مقفول: " + l.join("، ") : ""; }, 1);
  });
  tell();
  X.reload = function () { location.reload(); };
  D.documentElement.className += on ? " kid sw" : f ? " sw" : "";
  if (!on && !f && !carNew) return;   // (the tablet with nothing shut)
  // her eyes are the phone's FRONT camera, as the tablet's (he said Dec 30: «الديتكشن بتاع العيون … التعرف على الاشخاص … معظم الشخصيات … هو ليان
  // نفسها»); her mic on the phone's loudspeaker keeps its echo
  // canceller and level, never Chromium's noise suppression or voice isolation (they cut her words while Farida speaks: he said the mic «بيعلق»
  // on the speaker, fine at the ear)
  var md = navigator.mediaDevices;
  if (md && md.getUserMedia) {
    var real = md.getUserMedia.bind(md);
    md.getUserMedia = function (c) {
      if (carNew) return Promise.reject(new DOMException("not linked yet", "NotAllowedError"));
      if (gone) return Promise.reject(new DOMException("the new one is here", "NotAllowedError"));
      if (c && ((c.audio && no("mic")) || (c.video && no("face")))) return Promise.reject(new DOMException("closed from his phone", "NotAllowedError"));   // (the one door both go through)
      // Jan 1, 2027, 23:43 (his order: the kind, the QR, a person, and only then «ياخد صلاحيات»): a device nobody is linked to asks for nothing, and a new one waits for his switches first (20 s at most: a house that says none)
      if (ONE && on && !X.f) {
        var linked = false; try { linked = !!NAT.kidPaired(); } catch (e) { } if (!linked) return Promise.reject(new DOMException("not linked yet", "NotAllowedError"));
        if (Date.now() - born < 20000) return new Promise(function (ok, bad) { var t = setInterval(function () { if (!X.f && Date.now() - born < 20000) return; clearInterval(t); md.getUserMedia(c).then(ok, bad); }, 300); });
      }
      // Jan 2, 2027: her camera is never asked for out of sight (the home button, another app, the screen off): Android refuses it there, and the engine of Android 14's pages (113) falls at that refusal, her whole
      // app with it (one time in two on the test phone: a first start left within those 20 s, and the camera asked for only then). senses.js asks again when she is in sight
      if (c && c.video && on && D.hidden) return Promise.reject(new DOMException("out of sight", "NotAllowedError"));
      if (c && c.audio && on) {
        var a = typeof c.audio === "object" ? Object.assign({}, c.audio) : {};
        a.echoCancellation = true; a.autoGainControl = true; a.noiseSuppression = false; a.voiceIsolation = false;
        c = Object.assign({}, c, { audio: a });
      }
      return real(c).then(function (s) { try { s.getTracks().forEach(function (t) { live.push(t); }); if ((c.audio && no("mic")) || (c.video && no("face"))) { s.getTracks().forEach(function (t) { t.stop(); }); throw new DOMException("closed from his phone", "NotAllowedError"); } } catch (e) { if (e && e.name === "NotAllowedError") throw e; } return s; });
    };
  }
  var css = D.createElement("style");
  css.textContent = "html.kid #faceWx,html.kid #screen-news .nlike{display:none!important}" + (X.off("cameras") ? "html.sw #faceCams,html.sw #camKey,html.sw #camSeek{display:none!important}" : "") + (X.off("board.js") ? "html.sw #faceBoard{display:none!important}" : "") + (X.off("clock") ? "html.sw #faceClock{display:none!important}" : "") + (X.off("apps") ? "html.sw #faceApps{display:none!important}" : "") + (X.shut("pray") ? "html.sw #prayLine{display:none!important}" : "") + (no("mic") ? "html.sw #micoff,html.sw #ear.shut{display:none!important}" : "") +
    (on ? "html.kid{--kh:44px;--kh:max(44px,6.6vh)}html.kid .kcol{height:var(--kh);min-width:var(--kh);box-sizing:border-box;padding:0 calc(var(--kh)*.36);font-size:calc(var(--kh)*.44);align-items:center;justify-content:center}html.kid .kcol svg,html.kid .kcol svg+svg{width:calc(var(--kh)*.54)!important;height:calc(var(--kh)*.54)!important;margin:0!important}" : "") +
    "#kidLink{position:fixed;top:0;left:0;right:0;bottom:0;z-index:99990;background:#06080c;color:#eef2f6;display:flex;align-items:center;justify-content:center;direction:rtl;font:600 4.4vh/1.4 Manrope,system-ui,sans-serif}" +
    "#kidLink .bx{width:84vw;width:min(84vw,120vh);text-align:center}#kidLink h1{font-size:6vh;margin:0 0 2vh}#kidLink p{margin:0 0 3vh;color:#aeb8c4;font-size:3.6vh}" +
    "#kidLink input{direction:ltr;width:60%;font:700 7vh/1.2 Manrope,system-ui,sans-serif;text-align:center;letter-spacing:1.4vh;background:#11161e;color:#fff;border:1px solid #2a3442;border-radius:2.4vh;padding:1.6vh}" +
    "#kidLink button{display:block;margin:3vh auto 0;min-width:40%;font:700 4.4vh/1 Manrope,system-ui,sans-serif;padding:2.2vh 4vh;border:0;border-radius:2.4vh;background:#3cf2e8;color:#04211f}" +
    "#kidLink .jn{display:flex;align-items:center;justify-content:center;gap:4vw}#kidLink .bx.wd{width:94vw}#kidLink .jn .qr{flex:none;width:min(74vh,46vw);height:min(74vh,46vw);background:#fff;border-radius:2.4vh;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#06080c;font-size:3.4vh;padding:0 1vh;box-sizing:border-box}#kidLink .jn .qr.in{padding:0}#kidLink .jn .qr svg{display:block;width:100%;height:100%}#kidLink .jn .tx{flex:1;min-width:0}" +
    "@media (orientation:portrait){#kidLink .jn{flex-direction:column;gap:3vh}#kidLink .jn .qr{width:min(80vw,52vh);height:min(80vw,52vh)}#kidLink .jn .tx{flex:none;max-width:88vw}#kidLink h1{font-size:4vh}#kidLink p,#kidLink .why,#kidLink button{font-size:2.5vh}#kidLink input{font-size:5vh;width:80%}}" +
    "#kidLink button.no{background:#1c232d;color:#cfd6de}#kidLink .why{min-height:5vh;margin-top:2vh;color:#f5a524;font-size:3.4vh}";
  (D.head || D.documentElement).appendChild(css);
  if (!on && !carNew) return;   // (the rest is a person's own device: its link, its place, its updates)
  // Jan 2, 2027, he (a photo of a girl's phone): «نفس ترتيب الأيقونات اللي على التابلت: أول حاجة تحت التاريخ ومعاه الطقس، فوقيه الساعة، فوقيه خالص البرامج. وكبّر الأيقونات شوية، تدوس عليها صعب»:
  // one column at the bottom right, from the bottom up, each a finger's size (44 px at the least); one that isn't there leaves no hole
  var COL = X.COL = ["faceCal", "faceClock", "faceBoard", "faceCount", "faceApps", "faceCams"];
  X.col = function () {
    var b = 10; COL.forEach(function (i) { var e = D.getElementById(i); if (!e) return; e.classList.add("kcol"); if (!e.offsetHeight || getComputedStyle(e).display === "none") return; var v = Math.round(b) + "px"; if (e.style.bottom !== v) e.style.bottom = v; b += e.offsetHeight + 6; });
  };
  if (on) { setInterval(X.col, 1000); W.addEventListener("resize", X.col); W.addEventListener("load", X.col); }
  var AR = function (s) { return String(s).replace(/[0-9]/g, function (c) { return "٠١٢٣٤٥٦٧٨٩".charAt(+c); }); };
  var EN = function (s) { return String(s).replace(/[٠-٩]/g, function (c) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(c)); }); };
  function card(html) {
    var el = D.getElementById("kidLink"); if (!el) { el = D.createElement("div"); el.id = "kidLink"; (D.body || D.documentElement).appendChild(el); }
    el.innerHTML = '<div class="bx">' + html + "</div>"; return el;
  }
  function shut() { var el = D.getElementById("kidLink"); if (el) el.remove(); }
  // Jan 1, 2027, 22:44 (he tried a new phone and it said «مش لاقية البيت»; he asked: «المفروض يطلع QR code كبير الاول يربطه ب tailscale عشان يشتغل حتي لو بره البيت»): the one Farida, before the code: a big QR of her
  // own Tailscale's login page, scanned with his phone. Once she is in, the code by itself, and the house is found from anywhere. On the home's Wi-Fi the code works without it too: one button
  var jt = 0;
  function ts() { try { var s = JSON.parse(NAT.tsState()); return s && typeof s === "object" ? s : {}; } catch (e) { return {}; } }
  function join() {
    var el = card('<div class="jn"><div class="qr" id="joinQr">لحظة…</div><div class="tx"><h1>امسح الكود ده بموبايلك</h1><p>افتح الكاميرا على موبايل صاحب البيت، وجّهها على المربع، وسجّل دخول بحساب Tailscale بتاعك. بعدها فريدة توصل للبيت من أي مكان</p>' +
      '<div class="why" id="joinWhy">بجهّز الكود…</div><button class="no" id="joinSkip">الجهاز على واي فاي البيت؟ كمّل من غيره</button></div></div>'); el.firstChild.className = "bx wd";
    var was = "", t0 = Date.now(), q = el.querySelector("#joinQr"), why = el.querySelector("#joinWhy");
    function say(t) { if (why.textContent !== t) why.textContent = t; }
    function end() { clearInterval(jt); jt = 0; }
    el.querySelector("#joinSkip").addEventListener("click", function () { end(); link(); });
    end(); jt = setInterval(step, 1000); step();
    function step() {
      if (!D.getElementById("joinQr")) { end(); return; }
      var s = ts(), u = String(s.url || "");
      if (s.state === "Running") { end(); try { localStorage.setItem("tsOk", "1"); } catch (e) { /* asked again at the next start */ } link(true); return; }
      if (s.state === "NeedsLogin" && /^https:\/\/[^\s"<>]{6,300}$/.test(u) && W.TsLogin && TsLogin.svg) {
        if (u !== was) { try { q.innerHTML = TsLogin.svg(u); q.className = "qr in"; was = u; } catch (e) { return; } }
        say("مستنية تمسحه وتسجّل دخول…"); return;
      }
      if (s.state === "NeedsMachineAuth") { say("اتسجّل، ومستنية موافقتك عليه في Tailscale"); return; }
      if (was && s.state !== "Broken") { say("لحظة، بيدخل…"); return; }
      if (s.state === "Broken" || Date.now() - t0 > 40000) { q.textContent = "الكود ماطلعش"; q.className = "qr"; say(s.state === "Broken" ? "Tailscale مش شغال على الجهاز ده. كمّل بالكود على واي فاي البيت" : "الكود محتاج نت: اتأكد إن الجهاز عليه واي فاي أو بيانات"); }
    }
  }
  // her link to the house: the code of HER row in «أماكني» (on his phone); once. in_ = she has just joined his tailnet
  function link(in_) {
    var el = card('<h1>' + (in_ ? 'اتوصلت بـ Tailscale، فاضل الكود' : ONE || carNew ? 'أهلًا' : 'أهلًا بيكي') + '</h1><p>' + (carNew ? 'الكود من موبايلك: «الإعدادات»، «الأشخاص وأجهزتهم»، اسمك، «اربط العربية»' : ONE ? 'الكود من موبايل صاحب البيت: «الإعدادات»، «الأشخاص وأجهزتهم»، الاسم، «ضيف جهاز»' : 'بابا يطلع لك الكود من «الإعدادات» على موبايله: «الأشخاص وأجهزتهم»، اسمك، «ضيف جهاز»') + '</p>' +
      '<input id="kidCode" inputmode="numeric" maxlength="8" autocomplete="off"><button id="kidGo">اربطيني</button><div class="why" id="kidWhy"></div>' + ((ONE || carNew) && !in_ && ts().state !== "Running" ? '<button class="no" id="joinAgain">الجهاز برا البيت؟ اربطه بـ Tailscale الأول</button>' : '') + (NAT.kindAgain ? '<button class="no" id="kindAgain">نوع الجهاز غلط؟</button>' : ''));
    var kg = el.querySelector("#kindAgain"); if (kg) kg.addEventListener("click", function () { try { NAT.kindAgain(); } catch (e) { } });
    var ja = el.querySelector("#joinAgain"); if (ja) ja.addEventListener("click", join);
    var inp = el.querySelector("#kidCode"), why = el.querySelector("#kidWhy"), go = el.querySelector("#kidGo");
    inp.addEventListener("input", function () { inp.value = AR(EN(inp.value).replace(/[^0-9]/g, "")); });
    go.addEventListener("click", function () {
      var code = EN(inp.value).replace(/[^0-9]/g, ""); if (code.length < 4) { why.textContent = "اكتبي الكود كله"; return; }
      go.disabled = true; why.textContent = "ثانية…";
      function said(r) {
        X.linked = null; go.disabled = false;
        if (r === "" && carNew) { location.reload(); return; }   // (her leaves are asked for now: MainActivity.carIn)
        if (r === "") { place(true); return; }
        if (r === "tablet") { card("<h1>ده تابلت البيت دلوقتي</h1><p>ثانية وهرجع</p>"); return; }   // (Jan 1: his code for it; the app begins again)
        why.textContent = r;
      }
      if (NAT.kidPairGo) { X.linked = function (r) { said(String(r)); }; try { NAT.kidPairGo(code); } catch (e) { said("no"); } return; }
      setTimeout(function () { var r = "no"; try { r = String(NAT.kidPair(code)); } catch (e) { } said(r); }, 30);
    });
  }
  // her ONE yes (163's): the house knows her places, she is on her father's map
  function place(first) {
    var w = ""; try { w = String(NAT.kidPlace()); } catch (e) { }
    if (w === "perm" && !X.permAsked) {   // (the yes is there, Android's isn't: said once a start, with the way to it)
      X.permAsked = true;
      var q = card("<h1>مكانك</h1><p>أندرويد لسه مش سامح لفريدة تعرف المكان</p><button id='kidYes'>اسمح</button><button class='no' id='kidLater'>بعدين</button>"), end = function () { shut(); if (first) location.reload(); else mayUp(); };
      q.querySelector("#kidYes").addEventListener("click", function () { try { NAT.kidAgree(); } catch (e) { } end(); }); q.querySelector("#kidLater").addEventListener("click", end);
      return;
    }
    if (w !== "ask") { shut(); if (first) location.reload(); else mayUp(); return; }
    var el = card("<h1>مكانك</h1><p>البيت يعرف إنتي فين، وتبقي على خريطة " + (ONE ? "طارق" : "بابا") + "؟</p><button id='kidYes'>آه</button><button class='no' id='kidLater'>بعدين</button>");
    el.querySelector("#kidYes").addEventListener("click", function () { try { NAT.kidAgree(); } catch (e) { } shut(); if (first) location.reload(); else mayUp(); });
    el.querySelector("#kidLater").addEventListener("click", function () { shut(); if (first) location.reload(); else mayUp(); });
  }
  X.placed = function () { };
  // the one Farida updates itself only when Android lets it put apps on: asked once a start, till she opens it
  function mayUp() {
    if (!ONE) { move(); return; }
    var ok = true; try { ok = !NAT.kidMayInstall || !!NAT.kidMayInstall(); } catch (e) { }
    if (ok) return;
    var el = card("<h1>التحديثات</h1><p>عشان فريدة تتحدّث لوحدها، افتحي «السماح من هذا المصدر» مرة واحدة</p><button id='kidYes'>افتحي الإعداد</button><button class='no' id='kidLater'>بعدين</button>");
    el.querySelector("#kidYes").addEventListener("click", function () { try { NAT.kidLeave(); } catch (e) { } shut(); });
    el.querySelector("#kidLater").addEventListener("click", shut);
  }
  // the app of before (Layan's, Koky's): the one Farida that was asked for is coming / is in → this app says how far it is, then offers to go (Kid.move, Kid.bye); it offers nothing by itself any more
  var was = "", mt = 0;
  function move() {
    if (!NAT.kidOne || mt) return;
    var step = function () {
      var s = ""; try { s = String(NAT.kidOne()); } catch (e) { }
      if (s === was && s !== "new") return;
      if (s === "in") {
        was = s; gone = true; live.forEach(function (t) { try { t.stop(); } catch (e) { } });
        card("<h1>فريدة الجديدة نزلت</h1><p>امسحي القديمة دي، وافتحي الجديدة من نفس الأيقونة</p><button id='oneBye'>امسحي القديمة</button>").querySelector("#oneBye").addEventListener("click", function () { try { NAT.kidBye(); } catch (e) { } });
        return;
      }
      if (s === "new") return;   // (Jan 1, 2027: what the app of before would bring is the Farida before this one, dist/farida-phone.*, which takes no more updates: that phone moves by hand, notes/devices/one-apk-built.md)
      if (s === "") return;
      was = s;
      if (s.charAt(0) === "%") { var b = D.getElementById("onePc"); if (b) { b.textContent = s.slice(1) + "%"; return; } card("<h1>فريدة الجديدة بتنزل</h1><p id='onePc' dir='ltr'>" + s.slice(1) + "%</p>"); return; }
      var el = card(s === "perm" ? "<h1>إذن واحد</h1><p>افتحي «السماح من هذا المصدر»، وارجعي هنا</p><button id='oneGo'>كمّلي</button><button class='no' id='kidLater'>بعدين</button>"
        : s === "ask" ? "<h1>خلاص</h1><p>دوسي «تثبيت» لما الموبايل يسأل</p><button id='oneGo'>ما سألش؟ جربي تاني</button><button class='no' id='kidLater'>بعدين</button>"
        : "<h1>ما نزلتش</h1><p>خليكي على واي فاي البيت وجربي تاني</p><button id='oneGo'>جربي تاني</button><button class='no' id='kidLater'>بعدين</button>");
      el.querySelector("#oneGo").addEventListener("click", function () { was = ""; try { NAT.kidMove(); } catch (e) { } });
      el.querySelector("#kidLater").addEventListener("click", shut);
    };
    mt = setInterval(step, 1000); step();
  }
  // his car's box: the house may know it already (the place he opened on his phone lets in the first box that asks), so it is asked before the card and while it waits
  function carAsk() {
    fetch("nas/farida/home.json?v=" + (NAT.version ? NAT.version() : 0), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && j.role === "car" && carNew) { carNew = X.carNew = false; try { NAT.carIn(); } catch (e) { } location.reload(); } }).catch(function () { });
  }
  function begin() {
    if (carNew) { setInterval(carAsk, 6000); carAsk(); if (NAT.tsState && ts().state !== "Running") join(); else link(true); return; }
    var paired = false; try { paired = !!NAT.kidPaired(); } catch (e) { }
    if (!paired) { if (ONE && NAT.tsState && ts().state !== "Running") join(); else link(ONE && ts().state === "Running"); } else place(false);
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", begin); else begin();
})();
