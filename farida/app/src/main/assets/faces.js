// Farida 2, phase 2: she knows people (he said Dec 19: «اول ماتشوفني تعرف اني انا … ال owner بتاعها و تناديني بالاسم اللي
// احبه و تفتكر الكلام … و لو شافت حد جديد تساله انت مين … لو حد غريب تعمل نفسها بوليس و في سارينه … لحد ماتعرف اسمه و بعد كده
// لما تشوفه تسلم عليه هوا كمان»). Faces are recognized here on the tablet (faces-worker.js: YuNet + SFace), only while the
// camera sees motion or someone (≤ 3 checks a second, one embedding a second at most, slower at night, none in the dark
// or when nobody is there). People and what she remembers about them live in IndexedDB, backed up to the NAS
// (nas/farida/people, GET through the page's NAS proxy, PUT through FaridaNative.nasPost); his 128 numbers go to the NAS
// backup, and (build 23, Dec 21: «صور اللي بتعرفهم … ك ايكون») one small face picture per person (96 px JPEG ≤ 8 KB,
// `icon`) for his phone's list: only to the NAS and his phone app, never git or a log. Real names never go to the log.
//  - the OWNER is set only from his phone (conf.enroll): the next clear single face held ≥ 1.5 s within 3 min.
//  - a known face after ≥ 30 min away: greeted by name (once per 30 min; at night only a happy look).
//  - an unknown face held ≥ 2 s: the police act (red/blue eyes, a cap, a soft siren, not at night), then «انت مين؟»;
//    meet(name) makes them a guest; with the owner in front she asks him who his guest is instead.
(function () {
  "use strict";
  const C = window.FacesCore;
  const NAT = window.FaridaNative || null;
  const Q = location.search;
  // the owner's looks of his face. Build 22 (he said «مش بتعرفني» after a new enrollment wiped what she had learned): a
  // new «عرّفها عليّا» ADDS looks, she keeps up to 24 (the least used and oldest go first), and she learns a new one when
  // she's sure (≥ .45) or when she named him twice running and this look still scores ≥ .40 (never looser, owner only)
  // build 22.1 (Dec 20 «لما بتشوف حد غريب مش بتميزه»): a stranger near the .363 line was named twice running and his look
  // learned into the owner at .40, so he matched the owner ever more easily: naming twice running now needs ≥ .40, and
  // the owner learns only when she is sure (≥ .45, the twice path no looser)
  const OWNER_MAX = 300,   // Dec 22: his ceiling of 300 (was 24)
    OWNER_LEARN = .45, OWNER_LEARN_TWICE = .45, KEEP_NEW = 4, TWICE_MIN = .40;
  const NAS_EMB = 300;   // Dec 22: all of them (300, his safety ceiling)
  // (24 until Dec 22 evening, 12 before that: his newest looks and their pictures never reached his phone)
  const GREET_MS = 30 * 60000, HOLD_OWNER = 2500, HOLD_STRANGER = 2000, TRACK_LOST = 1500, POLICE_MAX = 60000;
  const ROLE = { owner: "صاحب البيت", family: "من العيلة", guest: "ضيف" };
  const subs = { here: [], change: [], face: [], gone: [] };
  const S = {
    state: "off", people: [], tracks: [], seq: 0, enroll: null, police: null, strangers: [], lastCheck: 0, lastEmbed: 0,
    busy: false, dirty: false, dirtySeen: false, pushT: 0, pushedAt: 0, synced: [], greet: {}, here: "", ms: null, checks: 0, embeds: 0,
    worker: null, wait: {}, logs: [], seenSaved: 0, restored: false,
    lastFace: null, scores: [], ownScore: -1, fw: 640, fh: 480, peekAt: 0, preview: null, prevShown: false, prevSince: 0,
    hand: { busy: false, last: 0, near: 0, holder: null, checks: 0, ms: 0, why: "", ready: false, off: false },
  };
  const log = (line) => {
    const s = new Date().toISOString().slice(11, 19) + " " + line;
    S.logs.push(s); if (S.logs.length > 200) S.logs.shift();
    try { NAT && NAT.log && NAT.log("faces: " + line); } catch (e) {}
  };
  const night = () => /[?&]night\b/.test(Q) ? true : /[?&]day\b/.test(Q) ? false : ((h) => h >= 23 || h < 6)(new Date().getHours());
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "p-" + Date.now() + "-" + Math.random().toString(36).slice(2));
  const conf = () => (window.Talk && Talk.S.conf) || {};
  const display = (p) => (p.role === "owner" && conf().call) || p.name;
  const byId = (id) => S.people.find((p) => p.id === id) || null;
  function emit(evt, a) { for (const f of subs[evt] || []) { try { f(a); } catch (e) { console.warn("faces " + evt, e); } } }
  try { S.greet = JSON.parse(localStorage.getItem("facesGreet") || "{}") || {}; } catch (e) {}
  try { S.synced = JSON.parse(localStorage.getItem("facesSynced") || "[]") || []; } catch (e) {}
  const saveGreet = () => { try { localStorage.setItem("facesGreet", JSON.stringify(S.greet)); } catch (e) {} };

  // ---- the store: IndexedDB on the tablet
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise((ok, no) => {
      const r = indexedDB.open("farida-faces", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("people", { keyPath: "id" });
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
    return dbp;
  }
  async function idb(mode, fn) {
    const d = await db();
    return new Promise((ok, no) => { const tx = d.transaction("people", mode), st = tx.objectStore("people"); const r = fn(st); tx.oncomplete = () => ok(r && r.result); tx.onerror = () => no(tx.error); });
  }
  // build 23: his phone's round icon of each person, cut from her own camera (the sharpest clear, frontal, sure look)
  const ICON_PX = 96, ICON_MAX = 11500, ICON_MS = 6 * 3600000;
  function iconOf(t) {
    const v = window.Senses && Senses.video;
    if (!v || !v.videoWidth || !t.box || !S.fw) return "";
    const sx = v.videoWidth / S.fw, sy = v.videoHeight / S.fh, b = t.box;
    const side = Math.min(v.videoWidth, v.videoHeight, Math.max(b.w * sx, b.h * sy) * 1.4);
    const cx = (b.x + b.w / 2) * sx, cy = (b.y + b.h * .45) * sy;
    const x0 = Math.max(0, Math.min(v.videoWidth - side, cx - side / 2)), y0 = Math.max(0, Math.min(v.videoHeight - side, cy - side / 2));
    try {
      const c = document.createElement("canvas"); c.width = c.height = ICON_PX;
      const g = c.getContext("2d"); g.translate(ICON_PX, 0); g.scale(-1, 1);   // as he sees himself in her (a mirror)
      g.drawImage(v, x0, y0, side, side, 0, 0, ICON_PX, ICON_PX);
      for (const q of [.72, .55, .4]) { const u = c.toDataURL("image/jpeg", q), d = u.slice(u.indexOf(",") + 1); if (d.length <= ICON_MAX) return d; }
    } catch (e) {}
    return "";
  }
  /** a new icon: none yet, older than 6 h, or a clearly better look (10 min apart at least) */
  function iconCheck(t, p, score, now) {
    if (!t.clear || score < .5) return;
    const at = (+p.icon_at || 0) * 1000;
    if (p.icon && now - at < ICON_MS && !(score > (+p.icon_sc || 0) + .06 && now - at > 600000)) return;
    const ic = iconOf(t); if (!ic) return;
    p.icon = ic; p.icon_at = Math.floor(now / 1000); p.icon_sc = Math.round(score * 100) / 100; S.icons = (S.icons || 0) + 1;
    changed(p, true);
  }
  // build 23 (Dec 20 «لما تتعرف علي وش حد جديد تقفل و تفتح عنيها و تضرب فلاش كانها بتصوره و تاخد صورته فعلا و تخليها ايكون
  // … و تكتب جنبه الاسم لو عرفته او غير معروف لحد ماتعرف هوا مين … او انا اغيره م ال app»): a NEW clear face held ≥ 2 s
  // is kept as a person with no name (`unk`, «غير معروف») and its icon; her eyes shut and open and a white flash (a look
  // only, no sound; none at night / silent / asleep). meet(name) or his phone names them later. At most UNK_MAX such
  // people: the one not seen for longest goes first.
  const UNK_NAME = "غير معروف", UNK_MAX = 30;   // Dec 22 (he said «لو شافت وشوش جديده تعملهم شخصيات لحد مازودها بمعلومات عنهم»): 30 (was 12)
  /** build 24.1: the face in front is most likely him at an angle: he alone in front, named in the last 30 s, or this
   *  very track once came near him */
  function ownerAngle(t, now) {
    const o = S.people.find((x) => x.role === "owner");
    if (!o) return false;
    if (t.everOwner) return true;   // this very face was him (build 127: «came near him» is the middle's work now, C.match `close`: against 300 looks everybody came near)
    // a new face right after his went (he turned away / looked down and the box jumped) that still looks a bit like him
    return (t.ownMid || -1) >= ((o.emb || []).length < C.FEW ? .19 : .3) && Math.abs(t.first - (S.ownerLostAt || 0)) < 6000 && now - Math.max(t.first, S.ownerLostAt || 0) < 8000;   // (build 127: for 8 s, then whoever still stands there far from him is somebody else)
  }
  /** build 127: this face is nobody she knows: enough looks far from everybody, and hardly one near (over a long stay the best of all its looks always came near somebody) */
  const farOff = (t, n) => (t.farN || 0) >= n && (t.nearN || 0) * 3 <= t.farN;
  function newOk(t, now) { return farOff(t, 3) && t.unknownN >= 3 && now - t.first >= 2500 && !ownerAngle(t, now); }   // 24.8: 3 looks / 2.5 s (was 4 / 4 s)
  function snapLook() {
    if (night() || (window.Shush && Shush.silent) || window.FaridaAsleep || (window.Face && Face.dozing)) return false;
    try { Face.holdShut(380); } catch (e) {}
    setTimeout(() => {
      try { Face.blink(); Face.set("surprised", 700); } catch (e) {}
      let fl = document.getElementById("flash");
      if (!fl) { fl = document.createElement("div"); fl.id = "flash"; document.body.appendChild(fl); }
      fl.className = "on"; setTimeout(() => { fl.className = ""; }, 380);
    }, 420);
    return true;
  }
  // Dec 22 (he said «خليها باستمرار تلقط صور للي بيعدي»): someone who only walked past (clear ≥ 1.2 s, three looks of
  // nobody she knows, not him at an angle) is kept too when they go, quietly (no flash: they are gone)
  function passerOk(t, now) {
    return !t.pid && !t.snapped && t.embs.length >= 2 && farOff(t, 2) && t.unknownN >= 2 && t.last - t.first >= 900 && !ownerAngle(t, now);
  }
  function newFace(t, now, quiet) {
    if (t.pid || t.snapped || !t.embs.length) return null;
    t.snapped = true;
    const p = { id: uid(), name: UNK_NAME, unk: 1, role: "guest", emb: [], met_at: Math.floor(now / 1000), seen_at: Math.floor(now / 1000), notes: [] };
    for (const e of t.embs) C.addEmb(p, e);
    lookPics(p, p.emb.length, t);   // 24.10
    const ic = (quiet && t.shot && t.shot.icon) || iconOf(t);
    if (ic) { p.icon = ic; p.icon_at = Math.floor(now / 1000); p.icon_sc = 0; S.icons = (S.icons || 0) + 1; }   // a better look replaces it later
    S.people.push(p); t.pid = p.id; t.cand = p.id; t.greeted = true; S.greet[p.id] = now; saveGreet();
    const unk = S.people.filter((x) => x.unk && x.role !== "owner").sort((a, b) => (a.seen_at || 0) - (b.seen_at || 0));
    while (unk.length > UNK_MAX) { const o = unk.shift(); S.people = S.people.filter((x) => x !== o); drop(o.id); for (const x of S.tracks) if (x.pid === o.id) x.pid = null; }
    S.snaps = (S.snaps || 0) + 1;
    changed(p);
    if (mergeUnknowns() && !byId(p.id)) return null;   // it was someone she knows after all
    if (quiet) S.passers = (S.passers || 0) + 1;
    log((quiet ? "someone walked past: kept without a name (" : "a new face: kept without a name (") + S.people.filter((x) => x.unk).length + " unnamed)" + (!quiet && snapLook() ? ", the flash" : ", quietly"));
    return p;
  }
  // build 24.1 (Dec 21, his screenshot: «اتعرفت عليا ك ٣ اشخاص مختلفين»): his face at an angle (looking down, turned)
  // scored under the line twice and was kept as «غير معروف». Now (1) one unnamed person = one named person when any of
  // their looks is ≥ SAME to the other's (checked at start, after each new face and every 10 min; the owner too: his
  // own looks taken in), (2) his phone naming an unnamed one with a name she knows (his own too) joins them, (3) no new
  // face while the face in front came near someone she knows (≥ .28 once on that track), or he alone was named in the
  // last 30 s, and only after ≥ 4 s and 4 unsure looks.
  function mergeInto(u, p) {
    if (!u || !p || u === p) return;
    if (p.role === "owner") ownerAdd(p, (u.emb || []).slice(0, 4)); else for (const e of u.emb || []) C.addEmb(p, e);
    for (const f of u.notes || []) p.notes = C.addFact(p.notes || [], f).notes;
    if (u.icon && !p.icon) { p.icon = u.icon; p.icon_at = u.icon_at; p.icon_sc = u.icon_sc; }
    p.seen_at = Math.max(+p.seen_at || 0, +u.seen_at || 0);
    S.people = S.people.filter((x) => x !== u); drop(u.id);
    for (const x of S.tracks) { if (x.pid === u.id) x.pid = p.id; if (x.cand === u.id) x.cand = p.id; }
    S.merged = (S.merged || 0) + 1; (S.joined || (S.joined = new Set())).add(u.id);
    changed(p);
  }
  function samePerson(a, b) {
    return C.onePerson(a, b);   // build 127: their middles, not one look of hundreds (a new guest was joined to somebody of the house the moment they were kept, and their looks went in with that one's)
  }
  /** unnamed people that are really someone she knows: joined (→ how many) */
  function mergeUnknowns() {
    let n = 0;
    for (const u of S.people.filter((x) => x.unk && x.role !== "owner")) {
      const named = S.people.filter((x) => x !== u && !x.unk);
      const p = named.find((x) => x.role === "owner" && samePerson(u, x)) || named.find((x) => samePerson(u, x));
      if (p) { mergeInto(u, p); n++; }
    }
    // night 1 (Dec 21 «دمج المكرر»): two unnamed people who are one guest (the same face kept twice, on two visits)
    // become one, the older kept; stricter than for a known name: two looks agree, or one agrees strongly (≥ .45)
    const unk = S.people.filter((x) => x.unk && x.role !== "owner").sort((a, b) => (a.met_at || 0) - (b.met_at || 0));
    for (let i = 0; i < unk.length; i++) for (let j = unk.length - 1; j > i; j--) {
      const a = unk[i], b = unk[j];
      if (!a || !b || !byId(a.id) || !byId(b.id) || !sameGuest(a, b)) continue;
      mergeInto(b, a); unk.splice(j, 1); n++; S.dupes = (S.dupes || 0) + 1;
    }
    if (n) log("joined " + n + " unnamed face(s) to people she knows / to each other");
    return n;
  }
  function sameGuest(a, b) {
    // review: two DIFFERENT looks on each side must agree (one look against two near-copies of the other is not two),
    // and two people in front of her at the same moment are never one
    if (S.tracks.some((t) => t.pid === a.id) && S.tracks.some((t) => t.pid === b.id)) return false;
    const ia = new Set(), ib = new Set(); let top = -1;
    (a.emb || []).forEach((x, i) => (b.emb || []).forEach((y, j) => { const c = C.cosine(x, y); if (c >= C.SAME) { ia.add(i); ib.add(j); } if (c > top) top = c; }));
    return ((ia.size >= 2 && ib.size >= 2) || top >= .45) && C.cosine(C.middle(a), C.middle(b)) >= .4;
  }
  function clean(p) {
    const own = p.role === "owner", max = own ? OWNER_MAX : C.MAX_EMB, use = Array.isArray(p.use) ? p.use : [];
    let emb = [], u = [];
    (p.emb || []).forEach((e, i) => { if (Array.isArray(e) && e.length === 128) { emb.push(C.round4(e)); u.push(+use[i] || 0); } });
    emb = emb.slice(-max); u = u.slice(-max);
    const o = { id: String(p.id), name: String(p.name || "").slice(0, 40), role: ROLE[p.role] ? p.role : "guest", emb: emb,
      seen_at: +p.seen_at || 0, met_at: +p.met_at || 0, notes: (p.notes || []).map(String).slice(-C.MAX_NOTES),
      // build 16: what HE wrote about them on his phone («مين ده», «تتعامل معاه ازاي»), and when (his newer words win)
      who: String(p.who || "").slice(0, 200), how: String(p.how || "").slice(0, 300), info_at: +p.info_at || 0 };
    if (p.unk && p.role !== "owner") o.unk = 1;   // build 23: a face she met without a name («غير معروف» on his phone)
    if (+p.name_at) o.name_at = +p.name_at;     // when the name was last given (meet here, or his phone): the newer wins
    if (typeof p.icon === "string" && p.icon.length <= ICON_MAX && /^[A-Za-z0-9+/=]+$/.test(p.icon)) { o.icon = p.icon; o.icon_at = +p.icon_at || 0; o.icon_sc = +p.icon_sc || 0; }
    o.use = u;   // build 22: how often each look named them (kept on the tablet only); Dec 22: everyone's, for their phone icon
    return o;
  }
  // ---- the owner's looks (build 22): each with a use count, kept side by side with emb
  function useOf(o) { o.use = Array.isArray(o.use) ? o.use : []; while (o.use.length < o.emb.length) o.use.push(0); o.use.length = o.emb.length; return o.use; }
  /** add looks to the owner (near copies skipped); over OWNER_MAX the least used goes, the oldest of a tie, never his
   *  first look nor the ones just added. → how many were added */
  function ownerAdd(o, embs, max) {
    max = max || OWNER_MAX;
    o.emb = o.emb || []; useOf(o);
    let n = 0;
    for (const e of embs) {
      if (!Array.isArray(e) || e.length !== 128 || o.emb.some((x) => C.cosine(x, e) > .97)) continue;
      o.emb.push(C.round4(C.unit(e))); o.use.push(0); n++;
    }
    const keep = Math.max(n, KEEP_NEW);
    while (o.emb.length > max) {
      let bi = -1;
      for (let i = 1; i < o.emb.length - keep; i++) if (bi < 0 || o.use[i] < o.use[bi]) bi = i;
      if (bi < 0) bi = 1;
      o.emb.splice(bi, 1); o.use.splice(bi, 1);
    }
    return n;
  }
  /** he was named: the look closest to this face gets a use (the counts halve now and then, so old habits fade) */
  function ownerUse(o, emb) {
    const u = useOf(o); let bi = -1, bs = -2;
    o.emb.forEach((e, i) => { const c = C.cosine(e, emb); if (c > bs) { bs = c; bi = i; } });
    if (bi < 0) return;
    u[bi]++;
    if (u[bi] > 5000) for (let i = 0; i < u.length; i++) u[i] = Math.floor(u[i] / 2);
  }
  /** what the NAS keeps of a person: no use counts; the owner's first look + his 11 most used (the newest of a tie) */
  function nasCopy(p) {
    const o = Object.assign({}, p); delete o.use; delete o.drop; delete o.got; delete o.bk;
    if (p.role === "owner" && p.emb.length > NAS_EMB) {
      // a look whose picture is on the NAS first (his phone shows it), then the most used, then the newest
      const u = p.use || [], pic = (i) => (picHas(C.lookKey(p.emb[i])) ? 1 : 0);
      const idx = p.emb.map((e, i) => i).slice(1).sort((a, b) => pic(b) - pic(a) || (u[b] || 0) - (u[a] || 0) || b - a).slice(0, NAS_EMB - 1);
      o.emb = [0].concat(idx.sort((a, b) => a - b)).map((i) => p.emb[i]);
    }
    o.lk = (o.emb || []).map(C.lookKey);   // 24.10: each look's key (its picture on the NAS)
    // Dec 22 («اكتر صوره واخده match للشخصيه … تبقي هيا صوره بروفايل الشخص ده»): their most used looks, the most first:
    // the NAS makes the phone's icon from the first of them that has its picture
    if (Array.isArray(p.use) && p.use.length === (p.emb || []).length) {
      const sent = new Set(o.lk);
      o.bk = p.emb.map((e, i) => i).filter((i) => p.use[i] > 0).sort((a, b) => p.use[b] - p.use[a]).map((i) => C.lookKey(p.emb[i])).filter((k) => sent.has(k)).slice(0, 5);
    }
    return o;
  }
  // ---- 24.10 (Dec 21, «لما ادوس علي صوره حد يفتحلي الصور اللي اخدها للشخص ده … و يسمحلي امسح منهم»): a picture with each
  //      look she keeps (192 px JPEG, ≤ 30 KB) goes to her NAS once (POST farida/pic, filed by the look's key); a look he
  //      removed on his phone comes back in the NAS's list as the person's `drop` keys: off here too (never learnt again)
  const PIC_PX = 192, PIC_MAX = 30000;
  S.picQ = []; S.picsSent = 0; S.picsDropped = 0; S.nasPk = {};
  function picOf(t) {
    const v = window.Senses && Senses.video;
    if (!v || !v.videoWidth || !t || !t.box || !S.fw) return "";
    const sx = v.videoWidth / S.fw, sy = v.videoHeight / S.fh, b = t.box;
    const side = Math.min(v.videoWidth, v.videoHeight, Math.max(b.w * sx, b.h * sy) * 1.6);
    const cx = (b.x + b.w / 2) * sx, cy = (b.y + b.h * .45) * sy;
    const x0 = Math.max(0, Math.min(v.videoWidth - side, cx - side / 2)), y0 = Math.max(0, Math.min(v.videoHeight - side, cy - side / 2));
    try {
      const c = document.createElement("canvas"); c.width = c.height = PIC_PX;
      const g = c.getContext("2d"); g.translate(PIC_PX, 0); g.scale(-1, 1);
      g.drawImage(v, x0, y0, side, side, 0, 0, PIC_PX, PIC_PX);
      for (const q of [.75, .6, .45]) { const u = c.toDataURL("image/jpeg", q), d = u.slice(u.indexOf(",") + 1); if (d.length <= PIC_MAX) return d; }
    } catch (e) {}
    return "";
  }
  /** the last n looks of p were just added from track t: their picture to the NAS */
  function lookPics(p, n, t) {
    if (!p || !n || !t || !p.emb || !p.emb.length) return;
    const img = (t.gone && t.shot && t.shot.img) || picOf(t); if (!img) return;
    const at = Math.floor(Date.now() / 1000);
    for (const e of p.emb.slice(-n)) S.picQ.push({ id: p.id, k: C.lookKey(e), at, img });
    if (S.picQ.length > 40) S.picQ.splice(0, S.picQ.length - 40);
    picSave(); picFlush();
  }
  // build 148 (Dec 28, his phone showed «من غير صورة» on all four of a new face: «سعات الصور مش بتبقي ظاهره»): the ones that wait to go home are kept over a restart too (an update, away from home), 12 at the most,
  // and a refusal that isn't about the picture itself (not paired this minute, the house busy) no longer throws it away
  const PICW = "faridaPicW";
  function picSave() { const l = S.picQ.slice(-12); try { if (l.length) localStorage.setItem(PICW, JSON.stringify(l)); else localStorage.removeItem(PICW); } catch (e) { try { localStorage.removeItem(PICW); } catch (e2) {} } }
  function picWait() {
    let l = []; try { l = JSON.parse(localStorage.getItem(PICW) || "[]"); } catch (e) {}
    if (!Array.isArray(l) || !l.length) return;
    S.picQ = l.filter((x) => x && x.id && x.k && x.img && !S.picQ.some((y) => y.k === x.k)).concat(S.picQ).slice(-40); picFlush();
  }
  setTimeout(picWait, 20000);
  async function picFlush() {
    if (S.picBusy || !S.picQ.length || !(window.Talk && Talk.nasPost)) return;
    S.picBusy = true;
    try {
      while (S.picQ.length) {
        const x = S.picQ[0];
        try { await Talk.nasPost("farida/pic", x, 20000); S.picsSent++; picHas(x.k, true); }
        catch (e) { if (!(e && (e.code === 400 || e.code === 413))) { setTimeout(picFlush, 120000); return; } }   // a refused one is dropped
        S.picQ.shift(); picSave();
      }
    } finally { S.picBusy = false; }
  }
  // 24.13 (Dec 21, his phone showed «من غير صورة» on every look of a child's and of his): the looks learned before build 40 had
  // no picture. When she knows someone again (a sure, clear look), the stored look nearest to this face (≥ .6) that has
  // no picture yet gets this one, one every 20 s per person, until each has its picture. The keys with a picture on the
  // NAS are remembered on the tablet (`faridaPicK`, ≤ 800 keys; the NAS writes each once anyway).
  const PICK = "faridaPicK";
  let picK = null;
  function picHas(k, add) {
    if (!picK) { try { picK = new Set(JSON.parse(localStorage.getItem(PICK) || "[]")); } catch (e) { picK = new Set(); } }
    if (!add) return picK.has(k);
    if (add === "forget") { if (picK.delete(k)) { try { localStorage.setItem(PICK, JSON.stringify([...picK].slice(-800))); } catch (e) {} } return false; }
    if (picK.has(k)) return true;
    picK.add(k);
    try { localStorage.setItem(PICK, JSON.stringify([...picK].slice(-800))); } catch (e) {}
    return true;
  }
  /** Dec 22: before a new look joins a full set, the look to give up is one whose picture is NOT on the NAS (the oldest
   *  such, never the first); with every look pictured, as before (the owner: the least used; others: the oldest) */
  function keepPics(p, own) {
    const max = own ? OWNER_MAX : C.MAX_EMB, e = p.emb || [];
    if (e.length < max) return;
    let bi = -1;
    for (let i = 1; i < e.length; i++) if (!picHas(C.lookKey(e[i]))) { bi = i; break; }
    if (bi < 0) return;
    e.splice(bi, 1); if (Array.isArray(p.use)) p.use.splice(bi, 1);
    S.letGo = (S.letGo || 0) + 1;
  }
  function picFill(p, emb, t) {
    if (!p || !p.emb || !emb || !t) return false;
    const fa = S.fillAt || (S.fillAt = {}), now = Date.now();
    if (now - (fa[p.id] || 0) < 20000) return false;
    const queued = new Set(S.picQ.map((x) => x.k));
    let best = null, bs = p.role === "owner" ? .45 : .55;   // Dec 22 (was .6): a sure him from another angle still pictures an old look
    for (const e of p.emb) {
      const k = C.lookKey(e); if (picHas(k) || queued.has(k)) continue;
      const sc = C.cosine(e, emb); if (sc >= bs) { bs = sc; best = k; }
    }
    if (!best) return false;
    const img = picOf(t); if (!img) return false;
    fa[p.id] = now; S.picsFilled = (S.picsFilled || 0) + 1;
    S.picQ.push({ id: p.id, k: best, at: Math.floor(now / 1000), img });
    if (S.picQ.length > 40) S.picQ.splice(0, S.picQ.length - 40);
    picSave(); picFlush();
    return true;
  }
  /** 24.17 (Dec 21 «اعمل move لصوره من شخص لشخص تاني صح»): looks his phone moved to the right person (`got` [{k, e}])
   *  join them here (the wrong one drops it through `drop`); her match for that face is the right one from then on */
  function applyGot(remote) {
    let n = 0;
    for (const r of remote || []) {
      const g = r && Array.isArray(r.got) ? r.got : [];
      const p = g.length && S.people.find((x) => x.id === r.id);
      if (!p) continue;
      const have = new Set((p.emb || []).map(C.lookKey)); let m = 0;
      for (const x of g) {
        if (!x || !Array.isArray(x.e) || have.has(x.k)) continue;
        p.emb = p.emb || []; p.emb.push(x.e); if (p.use) p.use.push(0); have.add(x.k); m++;
        picHas(x.k, true);   // its picture is on the NAS already
      }
      if (m) { n += m; S.moved = (S.moved || 0) + m; changed(p); log("a look moved here from his phone"); }
    }
    return n;
  }
  /** the NAS's list: the looks his phone removed (`drop` keys) go here too */
  function applyDrops(remote) {
    let n = 0;
    for (const r of remote || []) {
      const d = r && Array.isArray(r.drop) ? r.drop : [];
      const p = d.length && S.people.find((x) => x.id === r.id);
      if (!p || !p.emb) continue;
      let m = 0;
      for (let i = p.emb.length - 1; i >= 0; i--) if (p.emb.length > 1 && d.includes(C.lookKey(p.emb[i]))) { p.emb.splice(i, 1); if (p.use) p.use.splice(i, 1); m++; }
      if (m) { n += m; changed(p); }
    }
    if (n) { S.picsDropped += n; log("looks removed from his phone: " + n); }
    return n;
  }
  /** his phone's newer «مين ده / دوره / تتعامل معاه ازاي» onto the tablet's own copy → changed */
  function takeInfo(remote) {
    let n = 0;
    for (const r of remote) { const p = S.people.find((x) => x.id === r.id);
      if (!p || !(+r.info_at > (+p.info_at || 0))) continue;
      p.who = r.who || ""; p.how = r.how || ""; p.info_at = +r.info_at; if (r.role && r.role !== "owner" && p.role !== "owner") p.role = r.role;
      save(p); n++; }
    for (const r of remote) { const p = S.people.find((x) => x.id === r.id);   // build 23: the name he gave on his phone
      if (!p || p.role === "owner" || !(+r.name_at > (+p.name_at || 0)) || !r.name) continue;
      if (p.unk && !r.unk) {   // build 24.1: an unnamed face given a name she already knows (his own too): one person
        const o = S.people.find((x) => x.role === "owner");
        const k = S.people.find((x) => x !== p && !x.unk && x.role !== "owner" && C.sameName(x.name, r.name)) ||
          (o && (C.sameName(r.name, o.name) || C.sameName(r.name, conf().call)) ? o : null);
        if (k) { mergeInto(p, k); n++; log("a name from his phone: joined to someone she knows"); continue; }
      }
      p.name = r.name; p.name_at = +r.name_at; if (r.unk) p.unk = 1; else delete p.unk;
      save(p); n++; log("a name from his phone"); }
    return n;
  }
  async function save(p) { try { await idb("readwrite", (st) => st.put(clean(p))); } catch (e) { log("store: " + e); } }
  async function drop(id) { try { await idb("readwrite", (st) => st.delete(id)); } catch (e) {} }
  async function loadStore() {
    try { S.people = ((await idb("readonly", (st) => st.getAll())) || []).map(clean); } catch (e) { S.people = []; log("store: " + e); }
    for (const p of S.people) if (!p.unk && p.role !== "owner" && !C.realName(p.name)) {   // a word taken for a name: their looks stay, the name goes (she asks again, or he writes it on his phone)
      p.name = UNK_NAME; p.unk = 1; p.name_at = Math.floor(Date.now() / 1000); changed(p); log("not a name: a person without one again");
    }
  }
  /** something about the people changed: the store now, the NAS backup in 5 s (new looks / seen times: every 10 min; the
   *  NAS keeps those in its memory and writes them to its disk at most every 30 min) */
  function changed(p, seenOnly) {
    if (p) save(p);
    if (seenOnly) S.dirtySeen = true; else S.dirty = true;
    clearTimeout(S.pushT);
    if (S.dirty) S.pushT = setTimeout(push, 5000);
    emit("change");
  }

  // ---- the NAS backup: GET nas/farida/people (the page's proxy adds her key), PUT through the bridge
  function nasPut(arr) {
    if (window.Talk && Talk.nasPost) return Talk.nasPost("farida/people", arr, 30000).then(() => 200, (e) => (e && e.code) || 0);
    return fetch("nas/farida/people", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(arr) }).then((r) => r.status, () => 0);
  }
  async function nasGet() {
    const r = await fetch("nas/farida/people", { cache: "no-store" });
    if (!r.ok) throw new Error("NAS " + r.status);
    const b = await r.json();
    const arr = Array.isArray(b) ? b : b && Array.isArray(b.people) ? b.people : null;
    if (!arr) throw new Error("bad");
    // Dec 22: which looks have their picture on the NAS (`pk`): a look without one gets a picture again (picFill); a key
    // she thought was sent but the NAS doesn't have is forgotten here
    try {
      for (const p of arr) if (p && p.id && Array.isArray(p.pk) && Array.isArray(p.lk)) {
        const has = new Set(p.pk); S.nasPk[p.id] = has;
        for (const k of p.lk) picHas(k, has.has(k) ? true : "forget");
      }
    } catch (e) {}
    // Dec 22: clean() keeps only her own fields: the NAS's `drop` (looks he removed on his phone) and `got` (looks he moved
    // to someone) were lost here, so applyDrops / applyGot never saw them (11 of his 24 looks stayed out on the NAS: his
    // phone showed 13). They ride along now.
    return arr.filter((p) => p && p.id).map((p) => {
      const o = clean(p);
      if (Array.isArray(p.drop)) o.drop = p.drop.filter((k) => typeof k === "string");
      if (Array.isArray(p.got)) o.got = p.got.filter((g) => g && typeof g.k === "string" && Array.isArray(g.e));
      return o;
    });
  }
  function backupList() {
    let list = S.people.map((p) => nasCopy(clean(p)));
    // ≤ 1.4 MB (build 23: with their icons): the guests not seen for longest go first
    while (JSON.stringify(list).length > 7000000 &&   // Dec 22: 300 looks a person (was 1.4 MB)
           list.some((p) => p.role === "guest")) {
      const g = list.filter((p) => p.role === "guest").sort((a, b) => a.seen_at - b.seen_at)[0];
      list = list.filter((p) => p !== g);
    }
    return list;
  }
  async function push() {
    clearTimeout(S.pushT);
    if (!S.dirty && !S.dirtySeen) return;
    try { const rm = await nasGet(); dropRemoved(rm); applyDrops(rm); applyGot(rm); takeInfo(rm); } catch (e) { /* the NAS answers the PUT or not */ }   // never bring back whom his phone removed
    const list = backupList();
    S.dirty = S.dirtySeen = false;
    const code = await nasPut(list);
    if (code >= 200 && code < 300) {
      S.pushedAt = Date.now(); S.synced = list.map((p) => p.id);
      try { localStorage.setItem("facesSynced", JSON.stringify(S.synced)); } catch (e) {}
      log("backup: " + list.length + " people");
    } else { S.dirty = true; S.pushT = setTimeout(push, 120000); log("backup failed " + code); }
  }
  /** people backed up before and now missing on the NAS were removed by his phone (farida_forget): off here too */
  function dropRemoved(remote) {
    const ids = new Set(remote.map((p) => p.id)); let n = 0;
    for (const p of S.people.slice()) if (S.synced.includes(p.id) && !ids.has(p.id)) {
      S.people = S.people.filter((x) => x !== p); drop(p.id); n++;
      for (const t of S.tracks) if (t.pid === p.id) t.pid = null;
    }
    return n;
  }
  /** the NAS's copy: fills an empty store (a new tablet / a wiped app), takes the people his phone removed off here too */
  async function sync() {
    clearTimeout(sync.t); sync.t = setTimeout(sync, 5 * 60000);
    let remote;
    try { remote = await nasGet(); } catch (e) { return; }
    let n = 0;
    if (!S.people.length && remote.length) {
      S.people = remote; for (const p of remote) save(p);
      S.synced = remote.map((p) => p.id); try { localStorage.setItem("facesSynced", JSON.stringify(S.synced)); } catch (e) {}
      log("restored " + remote.length + " people from the NAS"); emit("change"); return;
    }
    n += dropRemoved(remote); n += applyDrops(remote); n += applyGot(remote);   // 24.10, 24.17
    n += takeInfo(remote);
    for (const p of remote) if (!byId(p.id) && !(S.joined && S.joined.has(p.id))) { S.people.push(p); save(p); n++; }   // 24.1: one she joined stays joined
    if (n) { log("sync: " + n + " changed from the NAS"); emit("change"); }
    S.synced = remote.map((p) => p.id); try { localStorage.setItem("facesSynced", JSON.stringify(S.synced)); } catch (e) {}
    if (S.dirty || (S.dirtySeen && Date.now() - S.pushedAt > 10 * 60000)) { S.dirty = true; push(); }
  }

  // ---- what she sees: tracks of faces across checks (by overlap), each with who it is once she's sure
  function process(faces, now) {
    now = now || Date.now();
    const used = new Set();
    for (const f of faces) {
      let best = null, bi = .25;
      for (const t of S.tracks) { if (used.has(t)) continue; const v = C.iou(t.box, f); if (v > bi) { bi = v; best = t; } }
      if (!best) { best = { tid: ++S.seq, first: now, pid: null, cand: null, embs: [], unknownN: 0, embAt: 0, greeted: false, policed: false, asked: false }; S.tracks.push(best); }
      used.add(best);
      best.box = { x: f.x, y: f.y, w: f.w, h: f.h }; best.last = now;
      if (f.lm) { best.lm = f.lm; best.lmAt = now; if (!S.lastFace || f.w >= S.lastFace.w * .6 || now - S.lastFace.at > 2000) S.lastFace = { lm: f.lm, w: f.w, at: now }; }
      best.clear = f.clear != null ? !!f.clear : (f.lm ? C.clear(f, 40) : true);
      best.maxW = Math.max(best.maxW || 0, f.w || 0);
      if (f.emb) best.clear ? identify(best, f.emb, now) : farLook(best, f.emb, now);
      if (f.lm && subs.face.length) { const p = best.pid && byId(best.pid); emit("face", { tid: best.tid, lm: f.lm, clear: best.clear, pid: best.pid, owner: !!(p && p.role === "owner"), now }); }   // smile.js
    }
    for (const t of S.tracks.slice()) if (now - t.last > TRACK_LOST) gone(t, now);
    lookAt(now);
    think(now);
    previewTick(now);
  }
  /** he looks at her (Dec 19 «ولما ابصلها المفروض تعبيراتها تختلف»): her eyes find the biggest face and follow it
   *  (mirrored, like a person facing you), and she perks up when a face appears; his own face = joy (faces think()) */
  function lookAt(now) {
    const t = S.tracks.slice().sort((a, b) => b.box.w - a.box.w)[0];
    if (window.Face && Face.someone) Face.someone(!!t);
    if (!t || !window.Face) return;
    const cx = (t.box.x + t.box.w / 2) / S.fw, cy = (t.box.y + t.box.h * .4) / S.fh;
    Face.attend(-(cx * 2 - 1) * .9, (cy * 2 - 1) * .7 - .12);
    if (t.first === t.last && now - S.peekAt > 20000 && !Face.dozing && !(window.Shush && Shush.silent)) {   // a new face in front: she perks up
      S.peekAt = now; if (!Face.sleeping) { Face.set("curious", 900); Face.bounce(); }
    }
  }
  const monoNow = () => { try { return performance.now(); } catch (e) { return NaN; } };   // (a clock nobody can set; no such clock = no number, and the cameras' key never turns)
  function identify(t, emb, now) {
    t.embAt = now; t.cmpAt = S.shotAt || now; t.cmpM = monoNow() - Math.min(10000, Math.max(0, now - t.cmpAt)); S.embeds++; const was0 = t.pid;   // (cmpAt: when the picture it was compared from was taken: voices.js, a lesson's turn; cmpM, build 105: the same on a clock nobody can set, for the cameras' key. Never `t.shot`: that is the passer-by's kept picture, three lines down)
    if (t.clear) { t.embs.push(emb); if (t.embs.length > 6) t.embs.shift(); }
    // Dec 22: a face nobody she knows: its picture and icon taken now, while it is here (a passer-by is kept when gone)
    if (t.clear && !t.pid && !t.snapped && !t.shot && t.embs.length >= 2 && farOff(t, 1)) { t.shot = { img: picOf(t), icon: iconOf(t) }; }
    const m = C.match(emb, S.people);
    if (m.near && !m.near.unk && m.score > (t.top || -1)) t.top = m.score;
    if (t.clear) { if (m.close) { t.nearN = (t.nearN || 0) + 1; t.offN = 0; } else { t.farN = (t.farN || 0) + 1; t.offN = (t.offN || 0) + 1; } }   // build 127
    { const o = S.people.find((x) => x.role === "owner");   // how like him this face is, on average over its looks
      if (o && (o.emb || []).length) { let b = -1; for (const e of o.emb) b = Math.max(b, C.cosine(e, emb)); t.ownN = (t.ownN || 0) + 1; { const c = C.cosine(C.middle(o), emb); t.ownMid = t.ownN === 1 ? c : t.ownMid + (c - t.ownMid) / Math.min(t.ownN, 6); } t.ownSc = t.ownN === 1 ? b : t.ownSc + (b - t.ownSc) / Math.min(t.ownN, 6); } }   // build 24.1: how near someone she knows it came
    // the scores she sees (no names): cloud Claude tunes the thresholds from the tablet's real camera (heartbeat `sc`)
    if (t.clear && m.score > -1) { S.scores.push(Math.round(m.score * 100) / 100); if (S.scores.length > 40) S.scores.shift(); if (m.near && m.near.role === "owner") S.ownScore = Math.round(m.score * 100) / 100; }
    if (m.person) {
      // sure: a strong match, or the same person twice running (a family likeness sits near the line)
      const twice = t.cand === m.person.id;
      const u0 = t.pid && byId(t.pid), keep = m.person.unk && u0 && !u0.unk && m.close && !(t.offN > 0);   // build 127: one she knows, still like themselves, is never handed to a face kept without a name
      if (!keep && m.mine && ((m.score >= .42 && m.mid >= C.SURE_MID) || (twice && m.score >= TWICE_MIN && m.mid >= C.TWICE_MID))) {
        if (u0 && u0.unk && !m.person.unk && m.score >= .5 && m.mid >= .42 && C.onePerson(u0, m.person, .42)) mergeInto(u0, m.person);   // the same face, a moment ago «غير معروف» at an angle
        const was = t.pid; t.pid = m.person.id; t.unknownN = 0; t.offN = 0;
        if (!was && window.EyeMirror && EyeMirror.found) EyeMirror.found();   // 24.15: the lens flashes: found
        if (m.person.role === "owner") { S.ownerSeenAt = now; t.everOwner = true; }
        if (was !== t.pid) seen(t, m.person, now, true);
        iconCheck(t, m.person, m.score, now);   // build 23: his phone's icon of them
        // learns how they look today (the light, the angle): the owner keeps up to 12 looks, others 5
        const own = m.person.role === "owner";
        // build 16: one new look per person every 2 min at most, and kept with the 30-min backup of seen times (Dec 20 the
        // NAS got her whole list every ~10 s: a fresh look each check, written to its NVMe each time)
        const la = S.learnAt || (S.learnAt = {});
        ownerUse(m.person, emb);   // Dec 22: everyone's looks count their uses (the most used = the icon on his phone)
        // build 22: the owner also from a look named twice running (the .363 path) that still scores ≥ .40
        // 24.8 (Dec 21 «مش بتتعرف عالناس الجديده بسرعه»): someone new (< 8 looks) learns from a sure look (≥ .44, was .5)
        // every 30 s (was 2 min), so a guest named a minute ago is known from other angles soon; then as before
        const fewLooks = !own && (m.person.emb || []).length < 8;
        const bar = own ? (twice ? OWNER_LEARN_TWICE : OWNER_LEARN) : fewLooks ? .44 : .5;
        // Dec 22 (he said «صور الناس اللي بتتعرف عليهم بتتمسح لوحدها»): with all looks kept, a new one took the place of
        // an old one (and its picture) every 2 min: now a full set takes a new look only when it is really new (< .75 to
        // every look she has: another angle, another light), at most every 10 min, and the one that goes is one with no
        // picture on the NAS first (keepPics)
        const full = (m.person.emb || []).length >= (own ? OWNER_MAX : C.MAX_EMB);
        const novel = !full || (m.person.emb || []).every((e) => C.cosine(e, emb) < .75);
        if (t.clear && m.score >= bar && novel && now - (la[m.person.id] || 0) > (full ? 600000 : fewLooks ? 30000 : 120000) && (keepPics(m.person, own), ownerAdd(m.person, [emb], own ? OWNER_MAX : C.MAX_EMB))) { la[m.person.id] = now; changed(m.person, true); lookPics(m.person, 1, t); }
        else if (t.clear && m.score >= .5) picFill(m.person, emb, t);   // 24.13: an older look without its picture gets this one
      }
      else if (t.clear && !m.close) t.unknownN++;   // build 127: like one look of hundreds, far from the person: still nobody she knows
      t.cand = m.person.id;
    } else { t.cand = null; if (t.clear && !m.close) t.unknownN++; if (t.pid && m.score < .25) t.pid = null; }
    if (t.pid && t.offN >= 3 && !(byId(t.pid) || {}).unk) {   // build 127: somebody else stands where they stood: a face of its own from here (none of the looks before are theirs)
      if ((byId(t.pid) || {}).role === "owner") S.ownerLostAt = now;
      Object.assign(t, { pid: null, cand: null, everOwner: false, first: now, embs: [emb], shot: null, unknownN: 1, nearN: 0, farN: 1, offN: 0, ownN: 0, ownMid: -1, ownSc: -1, top: -1, greeted: false, policed: false, asked: false, snapped: false, away: null });
    }
    C.noted(t, m, emb, was0, t.pid && byId(t.pid));   // (its best since it bears this name, and this look's own score: faces-core.js)
  }
  /** page 53 (Dec 31: 126 of the day's 276 passes ended without one clear look): a small face, two metres and more away, is compared too. It only gives a name to one who has none yet, and by a harder
   *  line than a near one (.5 and near their middle, or twice running at .42): nothing is learned from it, nobody is «new» by it, it takes no name away, and it proves nothing to the cameras' key,
   *  the voices or the games (sc 0, no cmpAt, no ownerSeenAt): those wait for a clear look, as before */
  function farLook(t, emb, now) {
    t.embAt = t.farAt = now; t.farTry = (t.farTry || 0) + 1; S.embeds++; if (t.pid) return;
    const m = C.match(emb, S.people), p = m.person, twice = p && t.farCand === p.id; t.farCand = p ? p.id : null;
    if (!p || p.unk || !m.mine || m.mid < C.TWICE_MID || !(m.score >= .5 || (twice && m.score >= .42))) return;
    t.pid = p.id; t.top = m.score; t.sc = 0; t.unknownN = 0; t.offN = 0; S.farNamed = (S.farNamed || 0) + 1;
    if (window.EyeMirror && EyeMirror.found) EyeMirror.found();
    seen(t, p, now, true);
  }
  /** are the small faces worth a comparison now? Six tries a face, then one every 4 s (a film's faces on a TV behind him) */
  const farDue = (now) => !S.tracks.length || S.tracks.some((t) => !t.pid && !t.clear && ((t.farTry || 0) < 6 || now - (t.farAt || 0) > 4000));
  function seen(t, p, now, fresh) {
    const prev = (p.seen_at || 0) * 1000;
    p.seen_at = Math.floor(now / 1000);
    if (fresh) { t.away = now - prev; changed(p, true); if (now - S.seenSaved > 60000) S.seenSaved = now; }
  }
  function gone(t, now) {
    { const gp = t.pid && byId(t.pid); if (t.everOwner || (gp && gp.role === "owner")) S.ownerLostAt = now; }   // build 24.1
    S.tracks = S.tracks.filter((x) => x !== t); emit("gone", t.tid);
    if (passerOk(t, now)) { t.gone = true; newFace(t, now, true); }
    if (!t.pid && !t.snapped && t.last - t.first >= 900) { const w = S.nw || (S.nw = [0, 0, 0]); w[t.embs.length < 2 ? 0 : !farOff(t, 2) ? 1 : 2]++; }   // build 127: who stayed and was not kept: no clear look . near somebody she knows . another reason
    if (window.FaridaPlug && t.last - t.first > 0) FaridaPlug.emit("passed", { pid: t.pid || "", ms: t.last - t.first, n: t.embs.length, w: Math.round(t.maxW || 0) });   // counted (pals.js): are those who pass known in time?
    const p = t.pid && byId(t.pid);
    if (p) { p.seen_at = Math.floor(t.last / 1000); save(p); }
    // build 23 (Dec 20 «تزعل لما يمشي»): he was with her ≥ 20 s and walked away: a sad look if he's still gone 4 s later
    // (a look only, no sound; not at night / silent / asleep; once per 10 min)
    if (p && p.role === "owner" && t.last - t.first >= 20000 && now - (S.sadAt || 0) > 600000) {
      clearTimeout(S.sadT);
      S.sadT = setTimeout(() => {
        if (S.tracks.some((x) => x.pid === p.id) || night() || (window.Shush && Shush.silent) || window.FaridaAsleep || !window.Face) return;
        S.sadAt = Date.now(); S.sads = (S.sads || 0) + 1; Face.set("sad", 2800); log("he left: sad");
      }, 4000);
    }
    else if (t.embs.length) { S.strangers.push({ emb: t.embs[t.embs.length - 1], at: now }); S.strangers = S.strangers.filter((s) => now - s.at < 10 * 60000).slice(-10); }
    if (S.police && S.police.tid === t.tid) endPolice("gone");
  }

  // ---- what she does about it. She speaks only when someone calls her by her name (he said Dec 19: «متتكلمش غير لما حد
  //      يرد عليها باسمها فريده»): inside a talk she says it now; otherwise her eyes show it and she says it the moment
  //      she's called (Talk.social keeps it for her next wake, 10 min at most). Never a session opened from here.
  function speak(kick, why) {
    const T = window.Talk; if (!T || night() || (window.Shush && Shush.silent)) return false;
    return T.social ? T.social(kick, why) : false;
  }
  function note(text, ms) {
    const el = document.getElementById("note"); if (!el) return;
    el.textContent = text; el.classList.add("on");
    clearTimeout(note.t); note.t = setTimeout(() => { if (el.textContent === text) { el.textContent = ""; el.classList.remove("on"); } }, ms || 5000);
  }
  function think(now) {
    // the owner, from his phone: the next clear single face held ≥ 1.5 s
    if (S.enroll) {
      if (S.enroll.until && now > S.enroll.until) { S.enroll = null; pend(0); log("enroll: timed out"); }
      else if (S.tracks.length === 1) {
        const t = S.tracks[0];
        if (t.clear && now - t.first >= HOLD_OWNER && t.embs.length >= 3) {
          if (!S.enroll.meet) enrollOwner(t, now);
          else if (isOwnerFace(t)) { if (now - (S.enroll.toldAt || 0) > 15000) { S.enroll.toldAt = now; note("ده إنت، خلّي " + S.enroll.meet.name + " يقف قدامي", 6000); } t.first = now; }
          else enrollMeet(t, now);
        }
        return;
      } else return;
    }
    const owner = S.tracks.find((t) => t.pid && (byId(t.pid) || {}).role === "owner");
    for (const t of S.tracks) {
      const p = t.pid && byId(t.pid);
      if (window.FaridaPlug) {   // build 9 (plug.js): who is in front, for the parts; the name stays on the tablet, in memory
        if (p && !p.unk) FaridaPlug.emit("seen", { who: p.role === "owner" ? "owner" : "known", name: display(p), pid: p.id });
        else if (p) FaridaPlug.emit("seen", { who: "stranger", pid: "t" + t.tid });
        else if (t.unknownN >= 2 && now - t.first >= HOLD_STRANGER) FaridaPlug.emit("seen", { who: "stranger", pid: "t" + t.tid });
      }
      if (window.Shush && Shush.silent) { t.greeted = t.policed = true; continue; }   // «shh»: no greeting, no police act, no question now, and none the moment she's let go
      if (p && p.unk && !t.greeted) {   // build 23: someone she met before without a name: ask again (once per 30 min)
        t.greeted = true;
        if (now - (S.greet[p.id] || 0) >= GREET_MS && !t.policed) { S.greet[p.id] = now; saveGreet(); t.policed = true; askWho(t, now, owner); }
        continue;
      }
      if (p && !t.greeted) {
        t.greeted = true;
        if (p.role === "owner" && !(window.Face && Face.dozing)) { Face.set("joy", 1800); Face.bounce(); }   // it's him
        greet(p, t, now);
      }
      if (!p && !t.policed && farOff(t, 2) && t.unknownN >= 2 && now - t.first >= HOLD_STRANGER && !knownStranger(t) && !ownerAngle(t, now)) {
        t.policed = true; S.strangers.push({ emb: t.embs[t.embs.length - 1], at: now });   // (asked once: not again though a chance look gives them a name for a moment)
        askWho(t, now, owner);
      }
      // build 23: kept, with the flash (24.1: only a face clearly nobody she knows, held ≥ 4 s)
      if (!p && t.policed && !t.snapped && t.clear && t.embs.length >= 2 && newOk(t, now)) newFace(t, now);
    }
    if (S.police && window.Shush && Shush.silent) endPolice("silent");
    if (S.police) {
      if (now - S.police.at > POLICE_MAX) endPolice("time");
      else if (Face.expression !== "police") Face.set("police", 4000);
    }
    const here = context();
    if (here !== S.here) { S.here = here; emit("here", here); }
  }
  /** a face she has no name for: the owner in front = she asks him who his guest is; alone = the playful police act */
  function askWho(t, now, owner) {
    if (night()) { Face.set("suspicious", 2500); log("stranger at night: a look only"); }
    else if (owner) {
      t.asked = true; Face.set("curious", 3000);
      speak("(صاحب البيت قدامك ومعاه حد جديد إنتي مش عارفاه. اسأليه بهزار وخفة دم مين ضيفه ده، ولما تعرفي اسم الضيف احفظي الاسم ده (meet).)", "guest");
      log("a new face with the owner: asked who");
    } else if (!window.FaridaPlug || FaridaPlug.policy("police", { tid: t.tid })) startPolice(t, now);
    else { Face.set("curious", 2500); log("a new face: no police act (a plug policy)"); }
  }
  function knownStranger(t) {
    const e = t.embs[t.embs.length - 1]; if (!e) return false;
    return S.strangers.some((s) => C.cosine(s.emb, e) >= C.SAME);   // the same stranger stepped out and back: no second act
  }
  function greet(p, t, now) {
    if (window.FaridaPals && FaridaPals.mine(p.id)) return;   // build 78: a child of the house is called by pals.js, each time they pass
    if (now - (S.greet[p.id] || 0) < GREET_MS || (t.away != null && t.away < GREET_MS)) return;
    if (window.FaridaCarry && FaridaCarry.due(p.id) && !FaridaCarry.held()) { S.greet[p.id] = now; saveGreet(); return; }   // build 110: somebody left a message for him: her hello is in it
    const prev = S.greet[p.id] || 0;
    (S.firstToday || (S.firstToday = {}))[p.id] = !prev || new Date(prev).toDateString() !== new Date(now).toDateString();   // night 1: the first time today
    S.greet[p.id] = now; saveGreet();
    log("greet (" + p.role + ")" + (night() ? " at night: a look" : ""));
    // build 106 (Dec 25, 23:01: a child was reading a card, he came in, and «نورت» fell into the middle of her question): while a game is on, a look too
    if (night() || (window.FaridaGames && FaridaGames.busy) || (window.FaridaPlug && !FaridaPlug.policy("greet", { role: p.role }))) { Face.set("happy", 2500); return; }   // build 9: a part's calm minutes (prayer.js): a look, no greeting
    Face.set("joy", 2500); Face.bounce();
    // build 23: said ALOUD (his exception), and everyone who shows up within ~1.2 s is greeted together in one line
    S.greetQ = (S.greetQ || []).filter((x) => x !== p); S.greetQ.push(p);
    clearTimeout(S.greetT); S.greetT = setTimeout(greetNow, 1200);
  }
  /** what she knows of someone, for a greeting that fits them (his words + her memory, a few lines) */
  function profileOf(p) {
    const n = display(p), a = [];
    const il = infoLine(p); if (il) a.push(il);
    if (window.Mind) { try { for (const l of Mind.about(p, n).slice(0, 3)) a.push(l); } catch (e) {} }
    else if ((p.notes || []).length) a.push(`حاجات تعرفيها عن ${n}: ${p.notes.slice(-3).join("؛ ")}`);
    return a.join(". ");
  }
  // night 1 (Dec 21, «greeting by profile»): the greeting fits the time of day and whether it's the first time today, from the tablet's own
  // clock; no name kept here. Dec 23: one word of it, the right one (told «صباح الخير / مساء الخير» she said «صباح الخير» at 15:55)
  function greetWhen(q, many, girl) {
    const first = q.every((p) => p._firstToday || (S.firstToday || {})[p.id]);
    return first ? (new Date().getHours() < 12 ? "صباح الخير" : "مساء الخير") : many ? "نورتوا" : girl ? "نورتي" : "نورت";
  }
  /** build 124: he comes in and a birthday is a week, three days, a day away, or today: she reminds him in her hello, once a day each */
  function nearDays(q) {
    if (q.length !== 1 || q[0].role !== "owner" || !window.Mind || !Mind.soon) return "";
    const day = new Date().toDateString(); let said = {}; try { said = JSON.parse(localStorage.getItem("faridaBdays") || "{}"); } catch (e) {} if (said.day !== day) said = { day, ids: [] };
    const l = Mind.soon().filter((x) => x.id !== q[0].id && !said.ids.includes(x.id)).slice(0, 2); if (!l.length) return "";
    q._bd = () => { said.ids.push(...l.map((x) => x.id)); try { localStorage.setItem("faridaBdays", JSON.stringify(said)); } catch (e) {} };   // (said only once her hello was)
    return l.map((x) => `${x.n} ${MindCore.after(x.b.days)}${x.b.turns ? (Mind.girl(x.id) === 1 ? " (هتكمل " : " (هيكمل ") + MindCore.years(x.b.turns) + ")" : ""}`).join("، وعيد ميلاد ");
  }
  /** her hello to who came in: who they are, what she knows, one word that fits. Measured Dec 23 on Google (24 calls, made-up names): the text before this
   *  one came back empty 2 times in 14 and once turned into a game; «رحّبي … بصوتك دلوقتي … في جملة واحدة كاملة» 8 of 8 good. again: the other way to ask */
  function greetText(q) {
    const ns = q.map(display), who = ns.length === 1 ? ns[0] : ns.slice(0, -1).join("، ") + " و" + ns[ns.length - 1], prof = q.map(profileOf).filter(Boolean).join(". "), one = q.length === 1;
    const g = one && window.Mind && Mind.girl && Mind.girl(q[0].id) === 1, bd = one && window.Mind && Mind.bday && Mind.bday(q[0].id), w = bd && !bd.days ? (g ? "كل سنة وإنتي طيبة" : "كل سنة وإنت طيب") : greetWhen(q, !one, g), a = g ? "ا" : "";
    const near = nearDays(q);
    return one ? { text: `(${who} لسه ${g ? "ظهرت" : "ظهر"} قدامك${q[0].role === "owner" ? " (ده صاحب البيت)" : ""} وبقاله${a} فترة مش هنا.${prof ? " " + prof + "." : ""} رحّبي بيه${a} باسمه${a} «${who}» بصوتك دلوقتي وبكلمة «${w}»${q[0].how ? "، وبالطريقة اللي صاحب البيت قالها" : ""}، في جملة واحدة كاملة تناسبه${a}${near ? "، وبعدها فكّريه في جملة تانية إن عيد ميلاد " + near : ""}، ومن غير أسئلة كتير.)`,
      again: [`(${who} ${g ? "واقفة قدامك ومستنية" : "واقف قدامك ومستني"} ترحيبك: قولي${g ? "لها" : "له"} دلوقتي جملة ترحيب كاملة فيها اسمه${a} و«${w}»${near ? "، وبعدها إن عيد ميلاد " + near : ""}.)`] }
      : { text: `(قدامك دلوقتي ${who} مع بعض وبقالهم فترة مش هنا.${prof ? " " + prof + "." : ""} رحّبي بيهم كلهم مع بعض بأساميهم بصوتك دلوقتي وبكلمة «${w}»، في جملة واحدة كاملة تناسب كل واحد فيهم، ومن غير أسئلة كتير.)`,
        again: [`(${who} واقفين قدامك ومستنيين ترحيبك: قوليلهم دلوقتي جملة ترحيب كاملة فيها أساميهم و«${w}».)`] };
  }
  function greetNow() {
    const q = (S.greetQ || []).splice(0); if (!q.length) return;
    const ns = q.map(display), who = ns.length === 1 ? ns[0] : ns.slice(0, -1).join("، ") + " و" + ns[ns.length - 1], kick = greetText(q);
    S.greetsAloud = S.greetsAloud || 0;
    const T = window.Talk, can = T && T.hello && !night() && !(window.Shush && Shush.silent) && !window.FaridaAsleep;
    Promise.resolve(can ? T.hello(kick) : false).then((ok) => {
      if (ok) { S.greetsAloud++; if (q._bd) q._bd(); log("greeted aloud (" + q.length + ")"); return; }
      if (!speak(kick.text, "greet")) { note("أهلاً يا " + who, 6000); Face.chirp && Face.chirp([[620, 900, .09], [900, 1250, .11]], .1); }
    });
  }
  function enrollOwner(t, now) {
    const call = String(conf().call || "").trim() || "صاحبي";
    let o = S.people.find((p) => p.role === "owner");
    const was = t.cand && byId(t.cand);
    if (!o) { o = { id: uid(), name: call, role: "owner", emb: [], met_at: Math.floor(now / 1000), seen_at: Math.floor(now / 1000), notes: [] }; S.people.push(o); }
    o.name = call; o.emb = o.emb || [];   // build 22: a new enrollment ADDS his looks of today (it wiped them before)
    const had = o.emb.length;
    if (was && was !== o && was.role !== "owner") {   // she had met him as a guest: one person now
      for (const f of was.notes || []) o.notes = C.addFact(o.notes, f).notes;
      S.people = S.people.filter((p) => p !== was); drop(was.id);
    }
    const added = ownerAdd(o, t.embs);
    lookPics(o, added, t);   // 24.10
    t.pid = o.id; t.greeted = true; t.cand = o.id; S.greet[o.id] = now; saveGreet();
    S.enroll = null; pend(0);
    changed(o);
    log("owner enrolled (" + o.emb.length + " faces: " + had + " kept, " + added + " new)");
    Face.set("joy", 3500); Face.bounce();
    Face.chirp && Face.chirp([[500, 700, .12], [700, 1000, .12], [1000, 1400, .16]], .13);
    const said = speak(`(صاحب البيت لسه معرّفك على وشه من موبايله. قوليله بفرحة بالظبط: «خلاص عرفتك يا ${call}» وبعدين استني.)`, "enroll");
    if (!said) note("خلاص عرفتك يا " + call, 12000);
  }
  // 24.15 (Dec 21 «زرار عند الشخصيه ادوس عليه عشان فريده تتعرف علي وش الشخص»): his phone named someone (conf.meet);
  // the next clear single face held 2.5 s that isn't his becomes that person (their looks added; someone new is made
  // with his words about them); the lens shows while she looks (mirror.js)
  function isOwnerFace(t) {
    const o = S.people.find((p) => p.role === "owner"); if (!o || !o.emb || !o.emb.length) return false;
    let best = 0; for (const e of t.embs.slice(-3)) for (const f of o.emb) best = Math.max(best, C.cosine(e, f));
    return best >= .45;
  }
  function enrollMeet(t, now) {
    const m = S.enroll.meet, at = Math.floor(now / 1000);
    let p = (m.id && byId(m.id)) || S.people.find((x) => x.role !== "owner" && !x.unk && C.sameName(x.name, m.name));
    if (!p) { p = { id: m.id || uid(), name: m.name, role: m.role || "guest", emb: [], met_at: at, seen_at: at, notes: [], name_at: at }; S.people.push(p); }
    if (m.who || m.how) { p.who = m.who || p.who || ""; p.how = m.how || p.how || ""; p.info_at = at; }
    const was = t.cand && byId(t.cand);
    if (was && was !== p && was.unk) mergeInto(was, p);   // she had kept this face unnamed: one person now
    const n0 = (p.emb || []).length;
    for (const e of t.embs) C.addEmb(p, e, C.MAX_EMB);
    lookPics(p, Math.max(1, p.emb.length - n0), t);
    t.pid = p.id; t.cand = p.id; t.greeted = true; S.greet[p.id] = now; saveGreet();
    S.enroll = null; pend(0); S.learned = (S.learned || 0) + 1;
    changed(p);
    log("learned a face from his phone (" + p.emb.length + " looks)");
    Face.set("joy", 3500); Face.bounce();
    if (window.EyeMirror && EyeMirror.found) EyeMirror.found();
    const said = speak(`(صاحب البيت طلب منك من موبايله تتعرفي على وش ${p.name}، وده اللي قدامك دلوقتي. قوليله بفرحة: «خلاص عرفتك يا ${p.name}» وبعدين استني.)`, "enroll");
    if (!said) note("خلاص عرفتك يا " + p.name, 12000);
  }
  function startPolice(t, now) {
    S.police = { tid: t.tid, at: now };
    Face.set("police", 4000); Face.siren && Face.siren(3.5);
    log("police act");
    if (!speak("(فيه حد غريب قدامك إنتي مش عارفاه. اعملي نفسك بوليس بهزار وخفة دم (من غير تخويف، ولو طفل خليكي لطيفة خالص): اسأليه «انت مين؟». أول ما يقول اسمه احفظي الاسم ده (meet).)", "police")) note("انت مين؟ نادي «فريدة» وقولّي اسمك", 8000);
  }
  function endPolice(why) {
    if (!S.police) return;
    S.police = null; log("police over (" + why + ")");
    Face.set(why === "met" ? "joy" : "pleased", 3000);
    if (why === "met") Face.bounce();
  }

  // ---- her tools (voice-tablet.js declares them; talk.js routes them here)
  /** build 124: a birthday he tells her («افتكري عيد ميلاد مريم ٥ مارس ٢٠١٧») is kept at home with the person, never as one more line of talk. He sets anybody's (his
   *  face the nearest one now); somebody else only their own, once. null = the house says it isn't a birthday told («نفسها في عجلة في عيد ميلادها»): it goes on as before */
  async function bday(name, a) {
    const p = S.tracks.length ? front() : null, own = !!p && p.role === "owner", T = window.Talk, dated = /[0-9٠-٩]/.test(String(a.fact || ""));   // (never whoever was here ten minutes ago)
    if (!T || !T.nasPost || (window.Office && Office.away && Office.away())) return null;
    try { const r = await T.nasPost("farida/devices", { op: "farida_bday", text: String(a.fact || "").slice(0, 300), said: String(a.said || "").slice(0, 300), pid: p ? p.id : "", own: own, off: name === "forget" }, 9000);
      if (!r || r.none) return null;
      if (window.Mind && Mind.sync) Mind.sync(); return { result: String((r && (r.result || r.error)) || "ماتسجلش، قوليها كده.") + " (قوليها بكلامك في جملة قصيرة)" };
    } catch (e) { return dated && name === "remember" ? { result: "ماتسجلش: البيت مردّش. قوليله يقولها تاني كمان شوية." } : null; }
  }
  function front() {   // the person in front: the BIGGEST face (the one talking to her), when she knows it
    // build 9: a face she doesn't know is nobody's: a colleague's facts never go under his name, also when he sits
    // further back in the same picture; with nobody in front, the owner only when she saw him in the last 10 minutes
    // (he talks to her from across the room)
    const t = S.tracks.slice().sort((a, b) => b.box.w - a.box.w)[0];
    if (t) { const p = t.pid && byId(t.pid); return p && !p.unk ? p : null; }   // build 23: an unnamed face is still nobody's
    const o = S.people.find((p) => p.role === "owner");
    // build 9 (office.js): at work, only when she saw him in the last minute (a colleague out of her sight may be talking)
    const keep = window.Office && Office.away() ? 60 : 600;
    return o && Date.now() / 1000 - (o.seen_at || 0) < keep ? o : null;
  }
  function tool(name, a) {
    a = a || {};
    if (name === "meet") {
      const nm = String(a.name || "").replace(/^\s*(انا|أنا|اسمي)\s+/, "").replace(/[«»"]/g, "").trim().slice(0, 40);
      if (!nm) return { result: "قولي الاسم اللي قاله بس." };
      if (!C.realName(nm)) return { result: `«${nm}» مش اسم حد: ماتسجّليش حاجة، واسأليه اسمه إيه في جملة قصيرة.` };
      const pol = S.police && S.tracks.find((x) => x.tid === S.police.tid);
      const t = pol || S.tracks.filter((x) => (!x.pid || (byId(x.pid) || {}).unk) && x.embs.length).sort((a2, b) => b.box.w - a2.box.w)[0];
      if (!t || !t.embs.length) return { result: "مش شايفة وش حد جديد قدامي دلوقتي. خليه يبص للتابلت ثانية وبعدين احفظيه (meet) تاني." };
      const now = Date.now(), o = S.people.find((p) => p.role === "owner");
      let p = S.people.find((x) => x.role !== "owner" && !x.unk && C.sameName(x.name, nm));
      const ownerName = o && (C.sameName(nm, o.name) || C.sameName(nm, conf().call));
      const u = t.pid && byId(t.pid), wasUnk = !!(u && u.unk);
      if (u && u.unk && !p) { p = u; p.name = nm; delete p.unk; p.name_at = Math.floor(now / 1000); }   // build 23: the face she kept gets its name
      else if (u && u.unk) mergeInto(u, p);   // she already knew that name: one person (the unnamed looks, icon and notes go to them)
      if (!p) { p = { id: uid(), name: nm, role: "guest", emb: [], met_at: Math.floor(now / 1000), seen_at: Math.floor(now / 1000), notes: [], name_at: Math.floor(now / 1000) }; S.people.push(p); }
      if (!p.icon) { const ic = iconOf(t); if (ic) { p.icon = ic; p.icon_at = Math.floor(now / 1000); p.icon_sc = 0; } }
      { const n0 = (p.emb || []).length; for (const e of t.embs) C.addEmb(p, e); lookPics(p, Math.max(0, (p.emb || []).length - n0) || 1, t); }   // 24.10
      t.pid = p.id; t.cand = p.id; t.greeted = true; S.greet[p.id] = now; saveGreet();
      changed(p); endPolice("met");
      Face.chirp && Face.chirp([[620, 900, .09], [900, 1250, .11]]);
      log("met a guest (" + S.people.length + " people" + (wasUnk ? ", was unnamed" : "") + ")");
      return { result: `ok: اتعرفتي عليه واسمه ${nm}، وهتعرفيه وتسلّمي عليه باسمه بعد كده.` +
        (ownerName ? " بس خدي بالك: ده مش صاحب البيت حتى لو اسمه زيه، صاحب البيت بيتعرّف من موبايله بس." : "") +
        " قوليله أهلاً باسمه بفرحة في جملة قصيرة وسيبك من دور البوليس." };
    }
    if (!a._nb && (name === "bday" || ((name === "remember" || name === "forget") && /عيد\s*ميلاد|مولود|اتولد|مواليد/.test(String(a.fact || ""))))) return bday(name, a).then((r) => r || (name === "bday" ? null : tool(name, Object.assign({}, a, { _nb: 1 }))));   // build 124
    if (name === "remember" || name === "forget") {
      if (!String(a.fact || "").trim()) return { result: "ماتسجلش حاجة: ابعتي fact، جملة قصيرة باللي قالوه." };   // build 107
      const p = front();
      if (!p) return { result: "مش عارفة مين قدامي دلوقتي، فمسجّلتش حاجة. لو عايز أفتكرها: بصّ لي ثانية وقولها تاني، ولو حد جديد قولّي اسمه الأول.", scheduling: "WHEN_IDLE" };
      if (name === "remember") {
        const r = C.addFact(p.notes || [], a.fact);
        if (r.added) { p.notes = r.notes; changed(p); log("remembered a fact (" + p.notes.length + ")"); }
        if (window.Mind) Mind.remember(p.id, a.fact);   // build 20: into her memory on the NAS too
        return { result: r.added ? "ok" : "ok: كنتي فاكراها", scheduling: "SILENT" };
      }
      let r = C.forgetFact(p.notes || [], a.fact), q = p;
      // build 9 (office.js): at work, a colleague in front never takes his facts away
      if (!r.removed && !(window.Office && Office.away())) { const o = S.people.find((x) => x.role === "owner"); if (o && o !== p) { const r2 = C.forgetFact(o.notes || [], a.fact); if (r2.removed) { r = r2; q = o; } } }
      if (r.removed) { q.notes = r.notes; changed(q); log("forgot " + r.removed + " fact(s)"); }
      if (window.Mind) Mind.forget(q.id, a.fact);   // build 20: what the NAS learned from talks forgets it too
      return { result: r.removed ? "ok: اتشالت" : "مكانتش متسجلة عندك", scheduling: "SILENT" };
    }
    if (name === "who_is_here") return { result: context() || "مش شايفة حد قدامي دلوقتي." };
    return null;
  }

  /** what he wrote about them on his phone, in her words (build 16) */
  function infoLine(p) {
    const a = [];
    if (p.who) a.push(`صاحب البيت قال إن ${display(p)}: ${p.who}`);
    if (p.how) a.push(`وقال تتعاملي معاه كده: ${p.how}`);
    return a.join(". ");
  }
  /** who is in front now, for her talk: «اللي قدامك دلوقتي: <name> (<role>)» + what she knows about them */
  function context() {
    if (window.Senses && Senses.camShut && Senses.camShut()) return "(الكاميرا بتاعتك مقفولة دلوقتي، فمش شايفة حد ولا حاجة: ماتقوليش إنك شايفة، ولو سألوكي قولي إنها مقفولة وبتتفتح من الزرار اللي فوق على الشمال.)";   // Dec 31
    const seenP = [], lines = [];
    for (const t of S.tracks) { const p = t.pid && byId(t.pid); if (p && !seenP.includes(p)) seenP.push(p); }
    const unknown = S.tracks.filter((t) => !t.pid).length;
    for (const p of seenP) {
      if (p.unk) { lines.push("قدامك حد شفتيه قبل كده بس لسه ماتعرفيش اسمه: لو كلّمك اسأليه اسمه، ولما يقوله احفظي الاسم ده (meet)."); continue; }
      const nick = window.Mind && Mind.nick ? Mind.nick(p.id) : "";   // build 82: she had called one of the girls by the other's
      lines.push(`اللي قدامك دلوقتي: ${display(p)} (${ROLE[p.role] || p.role})${nick ? "، واسم الدلع بتاع " + display(p) + ": " + nick : ""}`);
      try { const k = window.Mind && Mind.kid ? Mind.kid(p.id) : null; if (k && k.big) lines.push(`${display(p)} مش طفلة صغيرة: ${k.g === 0 ? "ولد كبير" : "بنت كبيرة"} في سن ١٠ لـ ١٣ تقريبًا، ${k.g === 0 ? "مسؤول" : "مسؤولة"} وبتتضايق لو حد كلمها كطفلة. كلميها زي صاحبة في سنها بتحترميها: من غير دلع ولا كلام أطفال ولا «يا قمر»، ومن غير حروف وأرقام وألعاب الصغيرين. لو عايزة تلعب: تحديات لعقلها، ألغاز صعبة بجد، أسئلة «لو تختاري»، ورأيك ورأيها في حاجات.`); } catch (x) {}   // build 126 (Dec 26: «ماتكلمهاش كطفلة … كلميها كأنها حد كبير»)
      const ab = infoLine(p); if (ab) lines.push(ab);
      if (window.Mind) { for (const l of Mind.about(p, display(p))) lines.push(l); continue; }   // build 20: her memory (mind.js)
      const n = (p.notes || []).slice(-15);
      if (n.length) lines.push(`حاجات تعرفيها عن ${display(p)}: ${n.join("؛ ")}`);
    }
    if (unknown) lines.push(seenP.length ? `ومعاه ${unknown === 1 ? "حد" : unknown + " ناس"} إنتي مش عارفاه${unknown === 1 ? "" : "م"}` : `قدامك ${unknown === 1 ? "حد" : unknown + " ناس"} إنتي مش عارفاه${unknown === 1 ? "" : "م"}`);
    return lines.join("\n");
  }

  /** his phone pressed «عرّفها عليّا»: conf.enroll (epoch s); within 3 min she takes the next clear face as him */
  function onConf(c) {
    const m = c && c.meet;   // 24.15: someone else's face, asked from his phone
    if (m && +m.at && m.name) {
      let seenM = 0; try { seenM = +localStorage.getItem("facesMeet") || 0; } catch (x) {}
      if (+m.at > seenM) {
        try { localStorage.setItem("facesMeet", String(m.at)); } catch (x) {}
        const age = Date.now() / 1000 - m.at;
        if (age <= 600 && age > -600) startEnroll(+m.at, { id: m.id || "", name: String(m.name), who: m.who || "", how: m.how || "", role: m.role || "guest" });
        else log("meet: too old");
      }
    }
    const e = +(c && c.enroll) || 0; if (!e) return;
    let seenE = 0; try { seenE = +localStorage.getItem("facesEnroll") || 0; } catch (x) {}
    if (e <= seenE) return;
    try { localStorage.setItem("facesEnroll", String(e)); } catch (x) {}
    const age = Date.now() / 1000 - e;
    if (age > ENROLL_WAIT || age < -600) { log("enroll: too old"); return; }
    startEnroll(e);
  }
  // build 13 (Dec 20: he pressed «عرّفها عليّا» while her models were still loading, the page crashed, and she never
  // learned him): the request is kept (localStorage, ≤ 30 min) across a crash / restart, and its 3 minutes start only
  // once the face models are ready.
  const ENROLL_WAIT = 1800;
  function pend(e) { try { e ? localStorage.setItem("facesEnrollPending", String(e)) : localStorage.removeItem("facesEnrollPending"); } catch (x) {} }
  function startEnroll(e, meet) {
    if (!meet) pend(e);   // someone else's face isn't kept across a restart (asked again from his phone)
    S.enroll = { at: e, until: S.state === "on" ? Date.now() + 180000 : 0, meet: meet || null };
    for (const t of S.tracks) t.first = Date.now();   // held from now on
    log("enroll: looking for " + (meet ? "someone his phone named" : "him") + (S.enroll.until ? "" : " (once the models are ready)"));
    if (meet) note("بصّلي يا " + meet.name + " عشان أعرفك", 8000);
    try { Face.set("curious", 3000); Face.bounce(); } catch (x) {}
  }
  setTimeout(() => {   // a request from before a crash / restart
    let e = 0; try { e = +localStorage.getItem("facesEnrollPending") || 0; } catch (x) {}
    if (e && Date.now() / 1000 - e < ENROLL_WAIT && !S.enroll) startEnroll(e); else if (e) pend(0);
  }, 0);

  // ---- the camera → the worker (≤ 3 checks a second, only while someone may be there)
  const big = document.createElement("canvas"), small = document.createElement("canvas");
  const bctx = big.getContext("2d", { willReadFrequently: true }), sctx = small.getContext("2d", { willReadFrequently: true });
  /** build 24: her name spotter's sound → embeddings (faces-worker.js spotFeed), on her face models' runtime */
  window.FacesSpot = (a, reset) => S.state === "on" && !held() ? ask({ op: "spot", a: a.buffer, reset: !!reset, base: BASE }, [a.buffer]).then((r) => r.emb) : Promise.reject(new Error("models not ready"));
  function ask(msg, transfer) {
    return new Promise((ok, no) => {
      if (!S.worker) return no(new Error("no models"));
      const id = ++S.seq, lane = msg.op === "spot" ? "snd" : /^room/.test(msg.op) ? "room" : "see"; msg.id = id;
      // build 76: three in a row that Java didn't answer (what she sees and her name's sound, each on its own) = the line is no good: in the page
      const bad = (why) => { if (ORT === "line" && lane !== "room" && (S.late[lane] = (S.late[lane] || 0) + 1) >= 3) lineOff(why); };
      const at = performance.now(), took = S.took[lane] || (S.took[lane] = []);   // build 94: how long the ones before took, for the line that says that it stopped
      const t = setTimeout(() => { delete S.wait[id]; no(new Error("worker timeout")); bad("stopped answering " + msg.op + " (before: " + (took.join(" ") || "-") + " ms; " + Object.keys(S.wait).length + " wait)"); alive(); }, S.askMs);
      S.wait[id] = (m) => { clearTimeout(t); if (m.op !== "error") { S.late[lane] = 0; took.push(Math.round(performance.now() - at)); if (took.length > 6) took.shift(); return ok(m); } no(new Error(m.error)); if (/^line /.test(m.error)) bad(m.error); };
      S.worker.postMessage(msg, transfer || []);
    });
  }
  /** build 92: a question of hers got no answer: does the worker still live? Not a word in 2.5 s = a new line now, not after two more silences of 15 s
   *  (a page that was asleep a while finds it well: every answer is there at once) */
  function alive() {
    if (ORT !== "line" || !S.worker || S.pinging) return; const w = S.worker, id = ++S.seq; S.pinging = true;
    const t = setTimeout(() => { S.pinging = false; if (!S.wait[id]) return; delete S.wait[id]; if (S.worker === w) lineOff("her worker is silent"); }, 2500);
    S.wait[id] = () => { clearTimeout(t); S.pinging = false; }; try { w.postMessage({ op: "ping", id }); } catch (e) {}
  }
  /** build 76: an answer of hers is on its way: what the tablet has goes to it */
  const answering = () => { const T = window.Talk && Talk.S; return !!(T && T.state === "open" && T.waitAt && Date.now() - T.waitAt < 8000); };
  async function tick() {
    if (S.state === "loading" && S.tracks.length && Date.now() - S.lastCheck > 12000) process([], Date.now());   // build 92: no line for a while: nobody is taken for being there
    if (S.state !== "on" || S.busy || document.hidden || window.FaridaAsleep || Date.now() < S.holdTill) return;   // 22.5: asleep: no face checks
    const sn = window.Senses, v = sn && sn.video, now = Date.now();
    if (!v || v.readyState < 2 || !v.videoWidth) { if (S.tracks.length && sn && sn.camShut && sn.camShut()) for (const t of S.tracks.slice()) gone(t, now); return; }
    const enrolling = !!S.enroll;
    const asked = now - (S.againAt || 0) < (S.againMs || 2500);   // build 105 (camkey.js): a touch on the cameras' icon, or «وريني الكاميرات»: her eyes look now, whatever their pace
    if (!enrolling && !asked && window.Talk && Talk.S.live && Talk.S.live.speaking && now - S.lastCheck < 2500) return;   // she speaks: fewer looks
    if (!enrolling && !asked && now - S.lastCheck < 1500 && answering()) return;
    if (!enrolling) {
      const motion = performance.now() - (sn.seenAt || -1e9) < 4000, someone = S.tracks.length > 0;
      if (!motion && !someone && !asked) return;                                           // nobody there: no checks
      if (sn.lum >= 0 && sn.lum < 10 && !asked) { if (S.tracks.length) process([], now); return; }  // dark room
      const gap = asked ? 333 : held() ? talking() ? 8000 : 1500 : night() ? 2000 : !motion ? 1000 : 333;
      if (now - S.lastCheck < gap) return;
    } else if (now - S.lastCheck < 333) return;
    S.lastCheck = now; S.busy = true; S.shotAt = Date.now();
    try {
      const need = enrolling || asked || C.due(S.tracks, now, keen());
      const gapE = S.tracks.some((t) => !t.pid) ? 550 : 900;   // 24.8: a face she doesn't know yet: looks more often
      const r = await look(v, v.videoWidth, v.videoHeight, need && now - S.lastEmbed > gapE ? (enrolling ? 1 : asked ? 4 : 2) : 0, !enrolling && farDue(now));   // (a look asked for, the cameras' key: up to four faces, he may stand behind two children)
      process(r.faces, Date.now());
    } catch (e) { log("check: " + e.message); S.err = String(e.message || e).slice(0, 120); S.checkErrs = (S.checkErrs || 0) + 1; }
    finally { S.busy = false; S.shotAt = 0; }
  }
  // build 76: the camera's frame handed to the worker as a picture: reading its bytes in the page held it still too (two canvases read back, 3 to 6
  // times a second). Checked once on a real frame against the bytes the page reads itself: another picture (a black one) = the old way stays
  // grab: [times, ms, the longest] of reading a frame's bytes, of asking for its picture, of that picture coming · holdTill: no looks until then (selftest.js)
  S.pics = "no"; S.grab = { read: [0, 0, 0], pic: [0, 0, 0], got: [0, 0, 0], diff: "" }; S.late = {}; S.took = {}; S.lineErr = ""; S.holdTill = 0; S.askMs = 15000;
  const took = (k, ms) => { const c = S.grab[k]; c[0]++; c[1] = Math.round((c[1] + ms) * 10) / 10; c[2] = Math.max(c[2], Math.round(ms)); };
  async function frameBm(src) {
    if (S.pics !== "yes" || src !== (window.Senses && Senses.video)) return null;
    const t0 = performance.now(); let bm = null;
    try { const p = createImageBitmap(src); took("pic", performance.now() - t0); bm = await p; took("got", performance.now() - t0); S.picBad = 0; }
    catch (e) { if ((S.picBad = (S.picBad || 0) + 1) >= 3) S.pics = "no"; log("frames as pictures: " + e.message); }
    return bm;
  }
  // the check itself could take an old WebView's page down with it (Dec 20: loading the models did): it is written down first, and a check that never
  // came back twice on this build = no pictures. "?" → "wait" (what is written down reaches the disk) → "now" → yes | no
  const PK = "facesPics", VER = (() => { try { return String(FaridaNative.version()); } catch (e) { return "web"; } })();
  const picTries = () => { try { const o = JSON.parse(localStorage.getItem(PK) || "null"); return o && o.v === VER ? o.n : 0; } catch (e) { return 0; } };
  function picsSoon() { S.pics = "wait"; try { localStorage.setItem(PK, JSON.stringify({ v: VER, n: picTries() + 1 })); } catch (e) {} setTimeout(() => { if (S.pics === "wait") S.pics = "now"; }, S.picWait || 6000); }
  async function picsOk(src, full, fw, fh) {
    S.pics = "checking";
    try {
      const bm = await createImageBitmap(src), r = (await ask({ op: "same", bm, full, fw, fh }, [bm, full])).same;
      if (r.a < 12) { S.pics = "now"; return; }   // too dark to tell: at another look
      S.grab.diff = r.diff + "/" + r.a + "/" + r.b; S.pics = Math.abs(r.a - r.b) < 14 && r.diff < 30 ? "yes" : "no";
      log("frames as pictures: " + S.pics + " (" + JSON.stringify(r) + ")");
    } catch (e) { S.pics = "no"; log("frames as pictures: " + e.message); }
    try { localStorage.removeItem(PK); } catch (e) {}
  }
  /** one picture through the models: faces in its (≤ 640 px) coordinates, with the numbers of up to `embed` clear ones */
  async function look(src, w, h, embed, far) {
    const fw = Math.min(640, w), fh = Math.round(fw * h / w);
    S.fw = fw; S.fh = fh;
    const sw = Math.min(320, fw), sh = Math.round(sw * fh / fw);
    const bm = await frameBm(src);
    if (bm) return looked(await ask({ op: "check", bm, fw, fh, sw, sh, embed, far }, [bm]));
    const t0 = performance.now();
    if (big.width !== fw || big.height !== fh) { big.width = fw; big.height = fh; small.width = sw; small.height = sh; }
    bctx.drawImage(src, 0, 0, fw, fh); sctx.drawImage(src, 0, 0, sw, sh);
    const full = bctx.getImageData(0, 0, fw, fh).data.buffer, sm = sctx.getImageData(0, 0, sw, sh).data.buffer;
    took("read", performance.now() - t0);
    if (src === (window.Senses && Senses.video)) { if (S.pics === "?") picsSoon(); else if (S.pics === "now") picsOk(src, full.slice(0), fw, fh); }
    return looked(await ask({ op: "check", full, small: sm, fw, fh, sw, sh, embed, far }, [full, sm]));
  }
  function looked(r) {
    S.checks++; S.ms = r.ms; if (r.ms.embeds) S.lastEmbed = Date.now(); if (r.faces && r.faces.length) S.lastDet = Date.now();
    return r;
  }
  // ---- the «shh» gesture (he asked Dec 19: a finger on his lips = she goes silent, see shush.js). The hand models run in the
  //      same worker, only while a face is in front of her and she isn't silent already: about 1.3 checks a second, 3.5 when a
  //      hand is near a face's mouth (day or night), else one every 1.5 s at night; nothing when it's dark, nobody is there
  //      or the page is hidden.
  //      The pose must be held (hands-core Holder: ≥ 4 of the last 6 looks over ≥ 0.8 s, the fingertip still).
  const hbig = document.createElement("canvas"), hctx = hbig.getContext("2d", { willReadFrequently: true });
  async function askHands(v, fw, fh, faces) {
    const bm = await frameBm(v); if (bm) return ask({ op: "shush", bm, fw, fh, faces, base: BASE }, [bm]);
    if (hbig.width !== fw || hbig.height !== fh) { hbig.width = fw; hbig.height = fh; }
    hctx.drawImage(v, 0, 0, fw, fh); const full = hctx.getImageData(0, 0, fw, fh).data.buffer;
    return ask({ op: "shush", full, fw, fh, faces, base: BASE }, [full]);
  }
  /** build 97 (seek.js): what stands where in her room now, from her front camera: {label, score, person: 48 x 64 each, ms, load, at: when the picture was taken (performance.now())} or null.
   *  Nothing of it is kept, and no picture leaves the tablet */
  const rbig = document.createElement("canvas"); let roomOn = null, roomN = 0;   // the look that is on now, and how many there were
  function room() { roomN++; const p = roomOn = room1(), off = () => { if (roomOn === p) roomOn = null; }; p.then(off, off); return p; }
  async function room1() {
    const v = window.Senses && Senses.video; if (S.inPage) return null;   // (the models are in the page itself: she would stand still for every look. The game goes on by what moves)
    if (S.state !== "on" || !v || v.readyState < 2 || !v.videoWidth) return null;
    const at = performance.now(), bm = await frameBm(v); let r;
    if (bm) r = await ask({ op: "room", bm, base: BASE }, [bm]);
    else { rbig.width = 512; rbig.height = 384; const c = rbig.getContext("2d", { willReadFrequently: true }); c.drawImage(v, 0, 0, 512, 384); const full = c.getImageData(0, 0, 512, 384).data.buffer; r = await ask({ op: "room", full, base: BASE }, [full]); }
    return Object.assign(r.room, { at });
  }
  /** the map is given back: after the look that is on (its picture is still being made: the word to give it back came to the worker first, and the map was loaded after it and stayed); not when
   *  another look was asked for meanwhile (another round: it is given back after that one) */
  async function roomFree() { const n = roomN; if (roomOn) try { await roomOn; } catch (e) {} if (n === roomN && S.state === "on") await ask({ op: "room-free" }).catch(() => {}); }
  /** night 1 (rps.js): one look at his hands now, whatever else is going on → the worker's answer ({rps, thumb, …}) or
   *  null (no camera / no hand models / busy too long). Nothing is kept. */
  async function handsOnce() {
    const H = S.hand, sn = window.Senses, v = sn && sn.video;
    if (S.state !== "on" || H.off || !H.ready || !v || v.readyState < 2 || !v.videoWidth) return null;
    for (let i = 0; i < 20 && H.busy; i++) await new Promise((ok) => setTimeout(ok, 50));
    if (H.busy) return null;
    H.busy = true;
    try {
      const fw = Math.min(640, v.videoWidth), fh = Math.round(fw * v.videoHeight / v.videoWidth);
      const now = Date.now(), fresh = S.tracks.filter((t) => t.lm && now - t.lmAt < 1500).map((t) => ({ lm: t.lm }));
      const r = await askHands(v, fw, fh, fresh);
      return r.shush || null;
    } catch (e) { log("hands once: " + e.message); return null; }
    finally { H.busy = false; }
  }
  const now0 = () => Date.now();
  async function shushTick() {
    const H = S.hand, Sh = window.Shush, HC = window.HandsCore;
    if (S.state !== "on" || H.busy || H.off || document.hidden || now0() < S.holdTill || !Sh || Sh.silent || !Sh.armed || !HC || (held() && (talking() || now0() - H.last < 2500))) return;
    const sn = window.Senses, v = sn && sn.video, now = Date.now();
    if (!v || v.readyState < 2 || !v.videoWidth || (sn.lum >= 0 && sn.lum < 10)) return;
    const fresh = S.tracks.filter((t) => t.lm && now - t.lmAt < 1500).map((t) => ({ lm: t.lm }));
    const handsUp = H.palmAt && now - H.palmAt < 4000;
    if (!fresh.length && S.lastFace && now - S.lastFace.at < (handsUp ? 10000 : 4000) && now - S.lastCheck < 12000) fresh.push({ lm: S.lastFace.lm });   // a finger / his hands may hide her face a moment
    // build 23.1: his hands in front of his eyes (the camera) hide his face: while palms are up, keep looking without one
    if (!fresh.length && !handsUp && !(S.tracks.length || (S.lastFace && now - S.lastFace.at < 30000))) { if (H.holder) H.holder.reset(); return; }
    // a hand near a mouth is looked at quickly day AND night: the Holder wants 4 looks within 3 s, so the night's 1.5 s
    // cadence alone could never hold the pose (build 9: the gesture didn't work 23:00-06:00)
    if (now - H.last < ((H.near && now - H.near < 2000) || (H.palmAt && now - H.palmAt < 3000) ? 260 : night() ? 1500 : 1000)) return;
    H.busy = true; H.last = now;
    try {
      const fw = Math.min(640, v.videoWidth), fh = Math.round(fw * v.videoHeight / v.videoWidth);
      const r = await askHands(v, fw, fh, fresh);
      const x = r.shush; H.checks++; H.ms = x.ms; H.why = x.why; H.fails = 0;
      if (x.near) H.near = Date.now();
      if (x.palms && x.palms.length) H.palmAt = Date.now();   // build 13: a hand up: look quickly, it may be waving
      try { window.Wave && Wave.push(Date.now(), x.palms || []); } catch (e) {}
      try { window.Gaze && Gaze.palms(x.palms || [], Date.now()); } catch (e) {}   // cycle 31: her eyes follow his hand
      if (!H.camHolder) { H.camHolder = HC.Holder(); H.camOne = HC.Holder({ need: 6, of: 8, span: 1600 }); }   // build 23: the «camera» gesture held → her photo with the flash
      if (x.cam) { H.camWhy = x.cam.why; H.camN = (H.camN || 0) + 1; if (x.cam.ok) H.camOk = (H.camOk || 0) + 1; }
      // build 149 (Dec 28 «بتصورني من غير ما اطلب»): two hands making a frame = a moment; one hand at the eye (a phone held, a hand on a cheek look like it) = 1.6 s without moving; one he stopped = not again for 10 min
      const cam = x.cam || { ok: false }, two = H.camHolder.push(Date.now(), cam.ok && !/2/.test(cam.why) ? { ok: false } : cam), one = H.camOne.push(Date.now(), cam);
      if ((two || one) && window.Photo && !Photo.busy && now - (H.camAt || 0) > 60000 && now > (H.camNo || 0) && !window.FaridaAsleep) {
        try { Talk.tl("photo-hand"); } catch (e) {} H.camOne.reset(); H.camAt = Date.now(); H.cams = (H.cams || 0) + 1; log("camera gesture: held, a photo");
        Photo.take(3).then((r) => { if (r && r.off) H.camNo = Date.now() + 600000; try { const el = document.getElementById("note"); if (el && r) { el.textContent = r.ok ? "اتصوّرت ✓" : r.say; el.classList.add("on"); setTimeout(() => { el.textContent = ""; el.classList.remove("on"); }, 4000); } } catch (e) {} });
      }
      // night 1: a thumbs-up («تمام») held a moment: her eyes say «تمام» back (looks only; in an open talk, a word)
      if (!H.thumbHolder) H.thumbHolder = HC.Holder({ need: 3, of: 5, span: 500 });
      if (x.thumb && H.thumbHolder.push(Date.now(), x.thumb) && now - (H.thumbAt || 0) > 20000 && !window.FaridaAsleep && !(window.Face && Face.dozing) && !(window.Talk && Talk.S && Talk.S.asleep)) {
        H.thumbAt = Date.now(); H.thumbs = (H.thumbs || 0) + 1; log("thumbs-up: held");
        try {
          const F = window.Face; if (F && !F.sleeping) { F.set("happy", 2200); F.bounce(); window.Fx && Fx.play("sparkle", { why: "thumb" }); }
          const T = window.Talk && Talk.S;
          if (T && T.state === "open" && !T.gated && T.live && !T.live.closed && T.live.sayWhenFree && !(window.Shush && Shush.silent))
            T.live.sayWhenFree("تمام يا فريدة! (ورفعلك صباعه الكبير)", "thumb");
        } catch (e) {}
      }
      if (!H.holder) H.holder = HC.Holder();
      if (H.holder.push(Date.now(), x)) { log("shush: held (" + x.deg + "° across " + x.across + ", " + x.ms + " ms)"); Sh.on("gesture"); }
    } catch (e) { log("shush: " + e.message); H.fails = (H.fails || 0) + 1; if (H.fails >= 5) { H.off = true; log("shush: off (models)"); } }
    finally { H.busy = false; }
  }
  /** the hand models, in this worker (each new one loads them again; one that goes off meanwhile leaves it to the next) */
  function startShush() {
    const H = S.hand, first = !H.started; H.started = true; H.ready = false; if (/[?&]noshush\b/.test(Q)) { H.off = true; return; }
    const w = S.worker, init = (again) => { if (S.worker === w) ask({ op: "hands-init", base: BASE }).then(() => { if (S.worker !== w) return; H.ready = true; H.off = false; log("hand models ready"); },
      (e) => { log("hand models: " + e.message); if (S.worker !== w) return; if (again && ORT !== "") setTimeout(() => init(false), 20000); else H.off = true; }); };
    setTimeout(() => init(true), first ? 15000 : 4000); if (first) setInterval(shushTick, 150);
  }

  function onModels(m) {
    if (m.op === "ready") { clearTimeout(lineT); if (ORT === "line") LN.ok = Date.now(); S.pics = m.pics && picTries() < 2 && LN.n < 2 ? "?" : "no"; guardDone(); S.state = "on"; if (S.enroll && !S.enroll.until) { S.enroll.until = Date.now() + 180000; log("enroll: models ready, looking for him now"); } S.ort = m.ort || ""; if (ORT === "line") LN.good = Date.now(); S.simd = !!m.simd; log("models ready (" + S.ort + ")" + (S.inPage ? " (in the page)" : "")); startShush(); return; }
    if (m.op === "error" && !m.id) {
      S.err = String(m.error || "").slice(0, 120);
      if (!S.inPage) { log("worker: " + m.error + ", trying in the page"); if (ORT === "line") lineOff(m.error); else inPage(); return; }
      guardDone(); S.state = "no (" + m.error + ")"; log("models: " + m.error); return;
    }
    const f = S.wait[m.id]; if (f) { delete S.wait[m.id]; f(m); }
  }
  const BASE = new URL("./", location.href).href;
  let ORT = /[?&]ortplain\b/.test(Q) ? "plain" : "";
  // build 10: on the MatePad (WebView 92) her page's renderer crashed twice while the face models loaded (Dec 20). A load
  // that never finished = a crash: the next start takes the plain (no-SIMD) runtime, and if that crashed too, no face
  // models for 6 h (her voice, eyes and everything else keep going). localStorage "ortTry" = {m, at} while loading.
  const GUARD_MS = 6 * 3600000;
  function guardRead() { try { const g = JSON.parse(localStorage.getItem("ortTry") || "null"); return g && Date.now() - g.at < GUARD_MS ? g : null; } catch (e) { return null; } }
  function guardSet(m, n) { try { localStorage.setItem("ortTry", JSON.stringify({ m: m, at: Date.now(), n: n || 1 })); } catch (e) {} }
  function guardDone() { try { localStorage.removeItem("ortTry"); } catch (e) {} }
  /** "" = go (ORT set), else why the models stay off now */
  function guardPick() {
    const g = guardRead();
    if (!g) { guardSet(ORT || "simd"); return ""; }
    if (g.m !== "plain") { ORT = "plain"; guardSet("plain"); log("models: the last load never finished (a crash?): the plain runtime now"); return ""; }
    return "off (crashed while loading)";
  }
  /** no worker in this WebView: the same models in the page */
  function inPage() {
    if (S.inPage) return; S.inPage = true;
    try { S.worker && S.worker.terminate(); } catch (e) {}
    const go = () => {
      const M = window.FacesModels; if (!M) { S.state = "no (models)"; return; }
      S.worker = { postMessage: (m) => { setTimeout(() => M.handle(m, onModels), 0); } };
      S.worker.postMessage({ op: "init", base: BASE, ort: ORT });
    };
    if (window.FacesModels) return go();
    const sc = document.createElement("script"); sc.src = "faces-worker.js"; sc.onload = go; sc.onerror = () => { S.state = "no (models)"; };
    document.head.appendChild(sc);
  }
  // build 92 (Dec 24, 10:04): her worker went silent in the middle of the day, and from then on the page asked the models itself: she stood still half a second at
  // every look, every hand and every sound like her name, for 53 minutes, till he closed her. A line that has worked once is now made anew instead (a new worker, a
  // new port, new threads in Java when the old ones hang), and the page never does its work for it: while there is none she only doesn't know who is there.
  // LN: when a line was last ready (0 = none ever came) · how many were made anew · the breaks in a row (one that worked for ten minutes starts over) · how often the page
  // itself asked for a line again
  const LN = S.line = { ok: 0, n: 0, row: 0, good: 0, back: 0, t: 0, heard: false, rest: [300, 3000, 30000, 120000, 300000] };
  const canLine = () => !!(window.Worker && window.FaridaNative && typeof FaridaNative.modelsLine === "function" && !/[?&]noline\b/.test(Q));
  /** the page itself runs Android's models (no line ever came): seldom then, hardly in a talk */
  const keen = () => { try { return (window.FaridaVoices && FaridaVoices.keen && FaridaVoices.keen()) || (window.FaridaCamKey && FaridaCamKey.keen && FaridaCamKey.keen()) ? 1500 : 5000; } catch (e) { return 5000; } };   // (a named face is compared again every 5 s; while she asks for a voice or learns one, or the cameras' key is about to run out (build 105, camkey.js), every 1.5 s)
  const held = () => !!S.inPage && ORT === "native" && canLine(), talking = () => { const T = window.Talk && Talk.S; return !!(T && T.state && T.state !== "idle"); };
  let lineT = 0;
  function startLine(nth) {
    ORT = "line"; guardSet("line", nth); clearTimeout(lineT); lineT = setTimeout(() => lineOff("no answer"), 45000);
    if (!LN.heard) addEventListener("message", (e) => {
      if (e.data !== "farida-models" || !e.ports || !e.ports[0] || ORT !== "line" || S.worker) return;
      try {
        const w = S.worker = new Worker("faces-worker.js"); clearTimeout(lineT); lineT = setTimeout(() => lineOff("no answer"), 45000);
        w.onmessage = (x) => { if (S.worker === w) onModels(x.data || {}); };
        w.onerror = (x) => { if (S.worker === w) lineOff(x.message || "error"); };
        w.postMessage({ op: "init", base: BASE, ort: "line", port: e.ports[0] }, [e.ports[0]]);
      } catch (x) { lineOff(x.message); }
    });
    LN.heard = true; FaridaNative.modelsLine();
  }
  /** the line is off. One that worked: a new one, soon, then later and later (never in the page). One that never came: the models asked by the page itself, the way it
   *  was until build 75 (slower: she stands still at every look), seldom, and a line is asked for again every ten minutes that nobody talks */
  function lineOff(why) {
    if (ORT !== "line") return; clearTimeout(lineT); const pics = S.pics, now = Date.now(); S.pics = "no"; S.lineErr = String(why).slice(0, 60);
    try { S.worker && S.worker.terminate(); } catch (e) {} S.worker = null; S.busy = false; S.hand.busy = S.hand.ready = false; S.state = "loading";
    for (const id of Object.keys(S.wait)) { const f = S.wait[id]; delete S.wait[id]; if (f) f({ op: "error", error: "her line is off" }); }   // what waited for it doesn't wait on (not «line …»: that is a line's own error, and counts)
    S.late = {};
    if (LN.ok) {
      if (LN.good && now - LN.good > 600000) LN.row = 0; LN.good = 0; LN.row++; LN.n++; const rest = LN.rest[Math.min(LN.row, LN.rest.length) - 1]; guardDone();
      log("models line: " + why + ", a new one in " + rest + " ms"); try { FaridaDiag.add("faces", "models line " + LN.n + ": " + String(why).slice(0, 90) + " (pictures " + pics + ", " + S.checks + " looks), a new one in " + Math.round(rest / 100) / 10 + " s"); } catch (e) {}
      clearTimeout(LN.t); LN.t = setTimeout(() => { if (ORT === "line" && !S.worker) startLine(1); }, rest); return;
    }
    ORT = "native"; log("models line: " + why + ", in the page"); try { FaridaDiag.add("faces", "models line: " + String(why).slice(0, 100) + ", in the page"); } catch (e) {}
    if (window.FacesModels) guardDone(); else guardSet("native"); inPage();
  }
  /** the page runs the models, nobody talks: is there a line now? (none: the page goes on as before) */
  LN.again = () => { if (!held() || S.state !== "on" || LN.back >= 12 || document.hidden || talking()) return false; LN.back++; log("the page runs the models: a line asked for again"); S.inPage = false; S.worker = null; S.busy = S.hand.busy = false; S.state = "loading"; startLine(1); return true; };
  setInterval(LN.again, 600000);
  function startWorker() {
    setInterval(tick, 111);
    // build 14: Android's own ONNX Runtime when her app has it (FaridaNative.onnxRun): in the page, no wasm at all
    const NATIVE = !/[?&]ortweb\b/.test(Q) && window.FaridaNative && typeof FaridaNative.onnxRun === "function";
    if (NATIVE) {
      const g = guardRead();
      // build 76: the worker with its own line to Android's runtime. A line whose loading never finished twice in a row (once = she was only closed in that
      // moment), or that never came, = in the page, as before
      if (window.Worker && typeof FaridaNative.modelsLine === "function" && !/[?&]noline\b/.test(Q) && !(g && (g.m === "native" || (g.m === "line" && (g.n || 1) >= 2)))) { S.state = "loading"; startLine(g && g.m === "line" ? 2 : 1); return; }
      if (g && g.m === "native") { S.state = "off (crashed while loading)"; S.err = S.state; log("models: native load never finished, not now"); try { FaridaDiag.add("faces", "native models never finished loading"); } catch (e) {} return; }
      ORT = "native"; guardSet("native"); S.state = "loading"; inPage(); return;
    }
    const no = guardPick();
    if (no) { S.state = no; S.err = no; log("models: " + no + ", not now"); if (window.FaridaDiag) try { FaridaDiag.add("faces", "models " + no); } catch (e) {} return; }
    S.state = "loading";
    try {
      const w = S.worker = new Worker("faces-worker.js");
      w.onmessage = (e) => onModels(e.data || {});
      w.onerror = (e) => { log("worker: " + (e.message || "error")); inPage(); };
      w.postMessage({ op: "init", base: BASE, ort: ORT });
    } catch (e) { log("worker: " + e.message); inPage(); }
  }

  // ---- while she's working out who someone is, he sees himself mirrored INSIDE her eyes (build 15, he said Dec 20
  //      «بدل ماتفتح الكاميرا ف window ممكن تخلي صورتي تنعكس فعنيها»; was a small window top-left, `#campeek`), gold-ringed
  //      while she learns his face; gone once she knows them, or 3 s after the last face. Visual only (mirror.js).
  function previewTick(now) {
    // build 16: also the first 4 s of ANY face (him too: she knows him in a moment, and he wants to see she saw him)
    const trying = !!S.enroll || S.tracks.some((t) => (!t.pid && now - t.first < 20000) || now - t.first < 4000);
    if (trying) S.prevSince = now;
    const want = S.state === "on" && (trying || (S.prevShown && now - S.prevSince < 3000 && S.tracks.some((t) => !t.pid)));
    const k = want ? (S.enroll ? 2 : 1) : 0;
    S.prevShown = want;
    if (window.EyeMirror) {   // 24.15: the lens looks at the face she is working out (the one his phone named, or a new one)
      const t = want && (S.enroll ? S.tracks[0] : S.tracks.find((x) => !x.pid) || S.tracks[0]);
      EyeMirror.box = t && t.box && S.fw ? { x: t.box.x / S.fw, y: t.box.y / S.fh, w: t.box.w / S.fw, h: t.box.h / S.fh } : null;
    }
    if (k !== S.prevK && window.EyeMirror) { S.prevK = k; EyeMirror.show(want, !!S.enroll); }
  }
  setInterval(() => { if (S.prevShown) previewTick(Date.now()); }, 500);

  // every minute: who's still in front keeps their «seen» time fresh
  setInterval(() => { const now = Date.now(); for (const t of S.tracks) { const p = t.pid && byId(t.pid); if (p) seen(t, p, now, false); } }, 60000);

  window.Faces = { greetText, nameOf: (id) => { const p = byId(id); return p ? display(p) : ""; }, greetTry: (p) => greet(p, {}, Date.now()),
    S, C, on(evt, fn) { (subs[evt] || []).push(fn); }, tool, context, onConf, process, push, sync, lookPics, applyDrops, picFlush, nasCopy, picFill, applyGot, keepPics, picHas, nasGet,
    /** build 20 (mind.js): the people she knows in front now (ids; no names) */
    /** her camera was closed by hand: nobody is taken for being there (senses.js) */
    nobody() { for (const t of S.tracks.slice()) gone(t, Date.now()); },
    presentIds() { const out = []; for (const t of S.tracks) if (t.pid && byId(t.pid) && !out.includes(t.pid)) out.push(t.pid); return out; },
    /** riddles.js (Dec 30): is this one him? */
    isOwner(pid) { const p = byId(pid); return !!(p && p.role === "owner"); },
    /** build 20 (mind.js): a fact he removed on his phone, off her own notes → removed */
    dropNote(pid, fact) { const p = byId(pid); if (!p || !(p.notes || []).length) return false; const r = C.forgetFact(p.notes, fact); if (!r.removed) return false; p.notes = r.notes; changed(p); log("a note he removed: off"); return true; },
    /** tests: a fake feed of faces [{x, y, w, h, score, clear, emb}] as one check */
    inject(list) { process(list || [], Date.now()); },
    /** build 105 (camkey.js): one fresh look now: every face she follows is compared again at her eyes' next check, whatever their pace */
    again(ms) {   // (ms, build 133: how long her eyes go on looking, twelve seconds at most) six a minute at most: a child who touches the dim icon again and again never keeps her eyes at full pace (past that her eyes keep their own pace)
      const now = Date.now(); S.againLog = (S.againLog || []).filter((x) => x <= now && now - x < 60000);
      if (S.againLog.length >= 6) { S.againNo = (S.againNo || 0) + 1; return false; }
      S.againLog.push(now); for (const t of S.tracks) t.embAt = 0; S.lastEmbed = 0; S.lastCheck = 0; S.againAt = now; S.againMs = Math.min(12000, ms || 2500); S.agains = (S.agains || 0) + 1; return true;
    },
    mergeUnknowns, greetWhen,
    /** tests: one hand check as the tick would do it (a fake worker answer) */
    shushTick, handsOnce, room, roomFree,
    /** tests / checking her on the tablet: a picture (img / canvas) through the real models, without acting on it */
    look(src, embed) { return look(src, src.naturalWidth || src.width, src.naturalHeight || src.height, embed == null ? 4 : embed); },
    get state() { return S.state; }, get people() { return S.people; }, get here() { return S.tracks.length; },
    /** the face pipeline for her heartbeat to the NAS (`house farida state`): no names, no pictures, only how it runs */
    status() {
      const sn = window.Senses || {}, now = Date.now();
      const cam = /^on/.test(sn.cam || "") ? "on" : /NotAllowed|Permission|Security/.test(sn.cam || "") ? "denied" : /^no/.test(sn.cam || "") ? "err" : "none";
      const mdl = S.state === "on" ? "ok" : S.state === "loading" ? "loading" : /^no/.test(S.state) ? "err" : S.state;
      return { cam, frames: sn.frames || 0, lum: sn.lum >= 0 ? Math.round(sn.lum) : -1, mdl, ort: (S.ort || "") + (LN.n && S.ort === "line" ? "." + LN.n : ""), page: S.inPage ? 1 : 0,
        checks: S.checks, det: S.lastDet ? Math.round((now - S.lastDet) / 1000) : -1, ppl: S.people.length, own: S.people.some((p) => p.role === "owner") ? 1 : 0,
        here: S.tracks.length, enr: S.enroll ? 1 : 0, own_n: (S.people.find((p) => p.role === "owner") || { emb: [] }).emb.length, own_sc: S.ownScore, nwf: (S.nw || [0, 0, 0]).join("."), sm: window.Smile ? Smile.n : -1, gz: window.Gaze ? Gaze.n + "." + (Gaze.tilts || 0) + "." + (Gaze.follows || 0) : -1, thb: S.hand.thumbs || 0, ic: S.icons || 0, pic: S.people.filter((p) => p.icon).length, snp: S.snaps || 0, gra: S.greetsAloud || 0, sad: S.sads || 0, tch: window.Face && Face.counts ? [Face.counts.head, Face.counts.tickle, Face.counts.knock, Face.counts.eye || 0, Face.counts.peek || 0, Face.counts.pinch || 0, Face.counts.spin || 0, Face.counts.draw || 0].join("/") : "-", unk: S.people.filter((p) => p.unk).length, mrg: S.merged || 0, lrn: (S.learned || 0) + "." + (S.moved || 0), pas: S.passers || 0, lp: S.picsSent + "." + S.picsDropped + "." + S.picQ.length + "." + (S.picsFilled || 0),
        sc: (() => { const a = S.scores.slice().sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] + "/" + a[a.length - 1] : "-"; })(), err: S.lineErr || S.err || (S.checkErrs ? "check" : ""), hand: S.hand.off ? "off" : S.hand.ready ? "ok" : "-", cf: window.Senses ? Senses.facing + "." + (Senses.backRefused || 0) : "-", camg: S.hand.cams || 0, camn: (S.hand.camOk || 0) + "/" + (S.hand.camN || 0), camw: String(S.hand.camWhy || "-").replace(/[^a-z0-9 ]/gi, "").slice(0, 24) };
    },
    counts() { return { people: S.people.length, owner: S.people.some((p) => p.role === "owner"), here: S.tracks.length, known: S.tracks.filter((t) => t.pid).length }; },
    ready: null,
  };
  window.Faces.ready = loadStore().then(() => { S.restored = true; mergeUnknowns(); sync(); });
  setInterval(() => { try { mergeUnknowns(); } catch (e) {} }, 10 * 60000);
  if (!/[?&]nofaces\b/.test(Q) && C && window.indexedDB) {
    if (window.Worker) startWorker(); else { S.state = "loading"; setInterval(tick, 111); inPage(); }
  }
  else S.state = C ? "fed" : "no (core)";
})();
