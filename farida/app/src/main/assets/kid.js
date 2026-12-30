// Her on a young one's own phone (he asked Dec 30: «المايك يكون شغال على طول … الشاشة تكون بالعرض … نفس الإمكانيات اللي موجودة على التابلت من حيث التفاعل مع الأطفال
// والأكسسوارز والألعاب … متشال منها الطقس والأخبار والكاميرا … مسموح لها زرار واحد بس اللي هو لوحة النجوم تتفرج عليه»). The same app as the tablet's, built with -Pkid:
// Java says role "kid", keeps out the parts of the house (Car.java KID_OUT) and asks for no camera at all; the house answers it hers alone (farida_kidphone.py).
// Here: the one who is always in front (her), who Farida is there, the one button, the mic open while the app is on the screen, and the link with home.
// Loaded right after car.js. On the tablet and in the car it only says «not here». ES5.
(function () {
  "use strict";
  var W = window, D = document, NAT = W.FaridaNative || null, K = W.Kid || null, on = false;
  try { on = !!(NAT && NAT.role && NAT.role() === "kid"); } catch (e) { /* the tablet */ }
  var X = W.FaridaKid = { on: on, me: null, start: function () {} }; if (!on) return;
  var ME = "kidMe", str = function (x) { return String(x == null ? "" : x); };
  D.documentElement.className += " kid";
  try { var m0 = JSON.parse(localStorage.getItem(ME) || "null"); if (m0 && m0.name) X.me = m0; } catch (e) { /* the house says it again */ }
  var g = function () { return X.me && X.me.g === 0 ? 0 : 1; }, name = function () { return X.me ? str(X.me.name) : ""; }, pid = function () { return X.me ? str(X.me.id) : ""; };

  /** who the house says this phone is (conf.json `me`); her name and what she is called stay on her own phone, the Google key never does (talk.js) */
  X.conf = function (c) {
    if (!c || !c.me || !c.me.name) return; var was = JSON.stringify(X.me); X.me = { id: str(c.me.id), name: str(c.me.name).slice(0, 40), g: c.me.g === 0 ? 0 : c.me.g === 1 ? 1 : null };
    if (was !== JSON.stringify(X.me)) { F.people = folk(); try { localStorage.setItem(ME, JSON.stringify(X.me)); } catch (e) { /* asked again */ } }
  };

  // ---- somebody is there: a touch, or a talk that is going on. The screen is held on for a quarter of an hour after the last of them (left open on a table it goes dark by itself, and her ears with it)
  var HOLD = 15 * 60000, last = Date.now(), held = true; X.near = function (ms) { return Date.now() - last < ms; };
  ["pointerdown", "touchstart"].forEach(function (e) { D.addEventListener(e, function () { last = Date.now(); tick(); }, true); });
  function tick() { var S = W.Talk && Talk.S; if (S && S.state === "open" && S.real) last = Math.max(last, S.lastAct || 0); var h = X.near(HOLD); if (h !== held) { held = h; try { NAT.hold(h); } catch (e) { /* an older app */ } } }
  X.tick = tick; setInterval(tick, 5000); D.addEventListener("visibilitychange", function () { if (!D.hidden) { last = Date.now(); tick(); } });

  // ---- no camera here: the one this phone belongs to is always who is in front (the tablet's faces.js as the other parts ask it)
  function folk() { return pid() ? [{ id: pid(), name: name(), role: "family", notes: [] }] : []; }
  function keep(what, a) {
    var f = str(a && (a.fact || a.text)).trim(), M = W.Mind; if (!f) return "say what, in a few words"; if (!pid() || !M || !M[what]) return "it did NOT happen: you can't keep it now, say so in three words";
    M[what](pid(), f); return what === "forget" ? "done: forgotten" : "kept";
  }
  var F = W.Faces = {
    stub: true, S: { tracks: [], greetQ: [], ownerSeenAt: 0 }, C: null, get here() { return X.near(2 * 60000) ? 1 : 0; }, people: [], on: function () {}, onConf: function () {}, status: function () { return null; },
    presentIds: function () { return pid() ? [pid()] : []; }, nameOf: function (id) { return id && id === pid() ? name() : ""; }, context: function () {   // (no eyes here: whose phone it is and what her memory at home knows of her, as the tablet tells it of a face it knows)
      var M = W.Mind, p = F.people[0], l = [], a = []; if (!p) return ""; try { l = M.about(p, name()) || []; a = M.asks(pid()) || []; } catch (e) { /* the name alone */ }
      return ["قدامك دلوقتي: " + name() + " (الموبايل ده بتاع" + (g() ? "ها" : "ه") + ")"].concat(l, a.length ? ["كنتي عايزة تسألي" + (g() ? "ها" : "ه") + ": " + a[0]] : []).join("\n"); }, greetText: function () { return ""; },
    greetTry: function () { return false; }, sync: function () {}, dropNote: function () { return false; }, again: function () { return false; },
    tool: function (n, a) {
      a = a || {}; if (n === "people") n = { remember: "remember", forget: "forget" }[a.do] || "who";
      if (n === "remember" || n === "forget") return Promise.resolve(keep(n, a)); if (n === "bday") return Promise.resolve(a.fact ? keep("remember", a) : null);
      return Promise.resolve(n === "who" ? "you see nobody here (no camera): it is " + (name() || "the one whose phone this is") + " you talk with" : null);
    }
  };
  F.people = folk();

  // ---- who she is here: the tablet's own ways of talking, with the house, the cameras and the others taken out (not argued with)
  X.rules = function (sys) {
    var she = g() === 1, n = name() || (she ? "بنت العيلة" : "ابن العيلة"), her = she ? "her" : "him", hers = she ? "her" : "his", sub = she ? "she" : "he", i = sys.indexOf("WHAT YOU DO YOURSELF, on the tablet");
    var s = i > 0 ? sys.slice(0, i) : sys + "\n\n";
    s = s.replace("who lives with this family inside a tablet at home: your face is two eyes on its screen, your ears are open, and you talk with them face to face (the owner, his family, the kids).",
      "who lives with this family; now you are on the phone of «" + n + "», " + (she ? "a girl" : "a boy") + " of the family: your face is two eyes on its screen, your ears are open, and you talk and play with " + her + ".");
    s = s.replace(/جوه التابلت ده/g, "معاك" + (she ? "ي" : "") + " على الموبايل ده").replace(/3\. A thing to do, show, play, draw or photograph:/, "3. A thing to do, show, play or draw:");
    s = s.replace(/\nThe owner likes «[^\n]*?not in each sentence\. /, "\n").replace("The time, date, weather, prayers and who is in front of you are in the brackets", "The time and date are in the brackets").replace(" Never send it to the house.", "");
    s = s.replace("and never through the house. What you can't know is today's news, prices, scores and what happened in the house", "always. What you can't know is today's news, the weather, prices, scores and what happens at home now");
    return s + "WHAT YOU DO HERE, on " + hers + " phone: games (play), singing a children's song (play, game song), drawing (draw), the clock and " + hers + " own stars board to look at (show_screen; the stars are given and taken by " + hers + " father alone, never by you).\n" +
      "WHAT YOU DON'T HAVE HERE: a camera (you never see " + her + " or what " + sub + " holds up), the house, the TV, the internet, the cameras, the news, the weather, apps, photos, messages or calls to anybody. Asked for one: say in one short merry sentence that it isn't from here, never «حاضر» or «بعته» about it. You don't know where " + sub + " is: never say it or guess it.\n" +
      "MEMORY. Something worth knowing next time (what " + sub + " likes, a friend, a dream, an exam): remember, in this same answer, with no word about it. Asked to forget something: forget. Asked whether you remember or who can see it: the truth: what you talk about is kept in the family's memory at home, the same as on the tablet, and " + hers + " father runs it. Never promise to keep a secret from " + hers + " parents.\n" +
      "SAFETY. Hurt, in danger, scared of somebody, or speaking of harming " + (she ? "herself" : "himself") + ": calm and warm, and tell " + her + " to go to father or mother, or a grown-up nearby, right now. Nothing romantic or sexual, ever. Never ask where " + sub + " is, for a picture, a password or a number.";
  };
  X.LAST = "\n\nBEFORE EACH ANSWER, whatever is written above: one short whole Egyptian sentence that answers what was just said, never one bare word, with no question, no offer and no goodbye at its end. A thing to show, play or draw = its tool now, in this same answer, never asking which or how. People talking to each other = stay_quiet alone.";
  /** her tools there: play, draw, a screen, what she keeps; nothing of the house's */
  X.tools = function (all) {
    var L = "فزورة، لعبة الحروف، الاختلافات، إيه اللي اختفى، ضل مين، مين الغريب، كام واحدة، صوت مين، نرسم سوا، الجنية اللي بتعرف الشخصية، حكاية، أغاني أطفال";
    return all.filter(function (d) { return /^(?:play|draw|show_screen|remember|forget|stay_quiet)$/.test(d.name); }).map(function (d) {
      if (d.name === "play") return Object.assign({}, d, { description: d.description.replace(/What you have:.*$/, "What you have: " + L + ".") });
      if (d.name === "show_screen") return { name: "show_screen", description: "A screen: clock, board = her own stars, face = back to your face, clearing the screen.", parameters: { type: "OBJECT", properties: { name: { type: "STRING", enum: ["clock", "board", "face"] } } } };
      return d; });
  };
  /** the screens there are here (app.js show) */
  X.screen = function (n) { return !/^(?:weather|cameras|news|apps|album|meet)$/.test(n); };

  // ---- away from home each burst asked of the house for her name is mobile data: a small bucket (20 at once, 200 in an hour: some 9 MB at the very most); at home as on the tablet
  var B = { n: 20, at: 0, held: {}, ids: [], no: 0 }; X.bucket = B;
  function check(i) {
    i = i || {}; var O = W.Office; if (!(O && O.conn && O.conn() && O.conn() !== "home")) return true;
    var id = i.burst != null ? str(i.burst) : "", t = Date.now(); if (id && i.first === false && B.held[id]) return true;
    if (B.at && t > B.at) B.n = Math.min(20, B.n + (t - B.at) * 200 / 3600000); B.at = t; if (B.n < 1) { B.no++; return false; } B.n = Math.max(0, B.n - 1);
    if (id) { B.held[id] = 1; B.ids.push(id); while (B.ids.length > 40) delete B.held[B.ids.shift()]; } return true;
  }

  // ---- the link with home, her place's one yes, the version: the same words and the same bridge (window.Kid) as her app had till now
  var seq = 0, waits = {}, later = false, el = {};
  W.__nas = function (id, code, text) { var w = waits[id]; if (!w) return; delete waits[id]; var j = null; try { j = JSON.parse(text || "null"); } catch (e) { /* not json */ } w({ code: code, j: j }); };
  function nas(method, path, body) {
    return new Promise(function (ok) { if (!K) return ok({ code: 0, j: null }); var id = "k" + (++seq); waits[id] = ok; K.req(id, method, path, body ? JSON.stringify(body) : ""); setTimeout(function () { if (waits[id]) { delete waits[id]; ok({ code: 0, j: null }); } }, 45000); });
  }
  X.linked = function () { try { return !!(K && K.paired && K.paired()); } catch (e) { return false; } };
  function toast(t) { try { W.FaridaUI && FaridaUI.toast ? FaridaUI.toast(t) : 0; } catch (e) { /* only words */ } }
  function card(id, html) { var b = D.createElement("div"); b.id = id; b.className = "kidcard"; b.dir = "rtl"; b.setAttribute("data-nodbl", "1"); b.innerHTML = '<div class="in">' + html + "</div>"; ["pointerdown", "touchstart", "click"].forEach(function (e) { b.addEventListener(e, function (x) { x.stopPropagation(); }); }); D.body.appendChild(b); return b; }
  function up(b, yes) { if (b.classList.contains("on") !== !!yes) b.classList.toggle("on", !!yes); D.body.classList.toggle("kidask", !!D.querySelector(".kidcard.on")); }
  function build() {
    if (el.link || !D.body) return;
    var st = D.createElement("style"); st.textContent =
      ".kid #faceWx,.kid #faceApps,.kid #faceCams,.kid #faceClock,.kid #wnow,.kid #hours{display:none!important}.kid #faceBoard{right:12px;bottom:10px}" +
      ".kidcard{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;background:rgba(6,8,12,.86);opacity:0;visibility:hidden;transition:opacity .32s cubic-bezier(.5,0,.75,0),visibility 0s .32s}.kidcard.on{opacity:1;visibility:visible;transition:opacity .42s cubic-bezier(.22,1,.36,1)}" +
      ".kidcard .in{width:min(560px,88vw);max-height:92vh;overflow:auto;padding:18px 24px;border-radius:24px;background:#151a22;color:#eaf1f7;font:500 17px/1.55 system-ui;text-align:center;box-sizing:border-box}.kidcard h2{margin:0 0 4px;font-size:22px}.kidcard p{margin:0 0 12px;color:#b9c6d2}" +
      ".kidcard input{width:220px;height:54px;font:700 28px system-ui;letter-spacing:8px;text-align:center;direction:ltr;border-radius:16px;border:1px solid #3a4655;background:#0c1016;color:#fff}.kidcard button{height:54px;min-width:120px;margin:6px;border:0;border-radius:16px;background:#2ba49d;color:#fff;font:700 18px system-ui}.kidcard button.no{background:#2a323d;color:#cfdae4}.kidcard button:disabled{opacity:.5}" +
      ".kidcard .st{min-height:26px;margin:8px 0 0;font-size:15px}.kidcard .st.warn{color:#ffb84d}";
    D.head.appendChild(st);
    el.link = card("kidLink", "<h2>فريدة</h2><p>اكتب هنا الكود اللي هيظهر على موبايل طارق في «أماكني»، في صفّها. لازم الموبايل يكون على واي فاي البيت.</p><input inputmode=numeric maxlength=6 autocomplete=off aria-label=الكود><button class=go>اربط</button><div class=st></div>");
    el.place = card("kidPlace", "<h2>المكان</h2><p>الموبايل ده هيبعت مكانه للبيت: البيت يعلن لما توصل أو تمشي من أماكن البيت، وطارق يشوف آخر مكان على خريطته في برنامجه. بيتحفظ آخر مكان بس، في البيت، ويومين بالكتير. وطول ما هو شغال فيه إشعار ظاهر، والإذن بيتقفل من إعدادات أندرويد.</p><button class=yes>موافقة</button><button class=perm>اسمح بالإذن</button><button class=no>مش دلوقتي</button>");
    var q = function (b, s) { return b.querySelector(s); }, inp = q(el.link, "input"), go = q(el.link, ".go");
    var say = function (t, warn) { var s = q(el.link, ".st"); s.textContent = t || ""; s.className = "st" + (warn ? " warn" : ""); };
    inp.oninput = function () { inp.value = inp.value.replace(/[٠-٩]/g, function (c) { return "٠١٢٣٤٥٦٧٨٩".indexOf(c); }).replace(/\D/g, "").slice(0, 6); };
    go.onclick = function () {
      if (inp.value.length !== 6) return say("الكود 6 أرقام", 1); go.disabled = true; say("بدوّر على البيت…");
      nas("POST", "/board/pair", { code: inp.value, kid: 1 }).then(function (r) {
        go.disabled = false; var ok = r.code === 200 && r.j && r.j.ok;
        if (ok && r.j.only !== "place") { K.newKey(); return say("ده كود لوحة النجوم. الكود الصح من «أماكني» على موبايل طارق، في صفّها", 1); }   // (that code would make it a board phone)
        if (!ok) return say(r.code ? (r.j && r.j.error) || "حصلت مشكلة" : "مش لاقي البيت: لازم واي فاي البيت", 1);
        K.setPaired(true); inp.value = ""; toast("✓ اتربط مع البيت"); setTimeout(function () { location.reload(); }, 900);   // the page again, with her key
      });
    };
    q(el.place, ".yes").onclick = function () { K.mapSet(true); K.agree(); setTimeout(draw, 400); }; q(el.place, ".perm").onclick = function () { K.agree(); setTimeout(draw, 400); }; q(el.place, ".no").onclick = function () { later = true; draw(); };
    draw();
  }
  function draw() {
    if (!el.link) return; var l = X.linked(), p = ""; try { p = l && K.place ? K.place() : ""; } catch (e) { /* no card */ }
    up(el.link, !l); up(el.place, l && !later && (p === "ask" || p === "perm")); el.place.querySelector(".yes").style.display = p === "ask" ? "" : "none"; el.place.querySelector(".perm").style.display = p === "perm" ? "" : "none";
  }
  X.draw = draw; W.onPlace = draw;
  // a tap on the version looks for a newer build and takes it (his rule 8); her own app does it
  var upAt = 0;
  X.update = function () { if (!K || !K.upNow) return; if (Date.now() - upAt < 20000) return; upAt = Date.now(); toast("بشوف فيه نسخة أحدث…"); K.upNow(); };
  W.onUp = function (r) { upAt = 0; r = str(r); var v = +r.slice(4) || 0;
    if (r === "same") toast("دي آخر نسخة"); else if (r.indexOf("new ") === 0) toast("بنزّل نسخة " + v + "، هتتركّب دلوقتي");
    else toast(r === "busy" ? "التحديث شغال دلوقتي، استني شوية" : "مقدرتش أشوف التحديثات، جرّبي تاني"); };

  X.start = function () {
    var P = W.FaridaPlug; if (!P || P.stub) return;
    P.policy("namecheck", check); P.policy("greet", function () { return false; }); P.policy("police", function () { return false; });
  };
  W.addEventListener("load", function () {
    build(); var A = W.FaridaPals;
    if (A && A.friend) {   // the child she chats with is always the same one, with nobody seen
      var big = function () { try { var k = W.Mind && W.Mind.kid ? W.Mind.kid(pid()) : null; return !!(k && k.big); } catch (e) { return false; } };
      A.friend = function () { return pid() && W.Talk && Talk.S && Talk.S.state !== "idle" ? { name: name(), nick: "", g: g(), many: false, big: big() } : null; };
      A.near = function () { return !!pid(); };
    }
    var look = function () { if (D.hidden) return; draw(); };
    setTimeout(look, 4000); setInterval(look, 30 * 60000); D.addEventListener("visibilitychange", look);
  });
})();
