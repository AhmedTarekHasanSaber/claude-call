// Build 94 (he said Dec 24: «لما حد يرسم و تحبي تكملي رسمته يبقي بنفس الخطوط مش تجيبي رسمه online»): what she adds to a child's drawing: chosen by what it is, placed on it, drawn line after line
// by his own pen, and living with it. Checked on real people's drawings (what_samples.json: Quick, Draw! dataset, CC BY 4.0), without a screen.
// node farida/tests/adds_test.js  («no errors»)
"use strict";
const fs = require("fs"), path = require("path"), A0 = path.join(__dirname, "../app/src/main/assets/");
globalThis.window = globalThis; const snd = [], looks = []; globalThis.Face = { full: true, look: (x, y) => looks.push([x, y]), eyes: () => [], seen() {}, set() {} };
for (const f of ["living", "what-w", "what", "living-ways", "living-more", "living-hand", "adds-w", "living-add", "living-pen"]) require(A0 + f + ".js");
const X = FaridaLiving, A = FaridaAdds, Z = X.world, D = JSON.parse(fs.readFileSync(path.join(__dirname, "what_samples.json"), "utf8")).d, { hypot, max, min, abs, cos, sin, PI } = Math;
let n = 0; const bad = [], ok = (c, m) => { n++; if (!c) bad.push(m); };
const errs = []; X.onErr = (e) => errs.push(String(e && e.stack || e).split("\n").slice(0, 2).join(" | ")); X.snd = (b, k, v) => snd.push([k, v, b.id]);
Z.w = 1280; Z.h = 800; Z.floor = 734; const DT = 1 / 120;
const put = (s, size, cx, cy) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of s) for (let i = 0; i < q.length; i += 2) { x0 = min(x0, q[i]); x1 = max(x1, q[i]); y0 = min(y0, q[i + 1]); y1 = max(y1, q[i + 1]); } const k = size / max(x1 - x0, y1 - y0, 1); return s.map((q, j) => { const pts = []; for (let i = 0; i < q.length; i += 2) pts.push([cx + (q[i] - (x0 + x1) / 2) * k, cy + (q[i + 1] - (y0 + y1) / 2) * k]); return { pts, h0: j * 40, w: 7.27 }; }); };
const line = (...p) => { const o = []; for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], [c, d] = p[i], k = max(1, Math.ceil(hypot(c - a, d - b) / 8)); for (let j = i > 1 ? 1 : 0; j <= k; j++) o.push([a + (c - a) * j / k, b + (d - b) * j / k]); } return { pts: o, h0: 0, w: 7.27 }; };
const run = (sec, f) => { for (let i = 0, k = Math.round(sec / DT); i < k; i++) { X.step(DT); if (i % 2) for (const b of Z.all) X.place(b); X.tick(DT); if (f && f(i * DT, i) === false) break; } };
const fresh = (id, s, size = 330) => { X.end("test", true); X.clear(); Z.all = []; Z.bits = []; Z.t += 1; const b = X.wake(put(s, size, 640, 420), { id, fam: FaridaSees.name(id).fam }, null); if (b) { b.what = { id, fam: FaridaSees.name(id).fam, p: 1, name: 1 }; b.life = 999; } return b; };
const box = (l) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of l) for (const p of q.p) { a = min(a, p[0]); c = max(c, p[0]); b = min(b, p[1]); d = max(d, p[1]); } return [a, b, c, d]; };
const L = A.lists;

// ================= every name leads to something she can draw, and every kind she can see has its list
{
  const kinds = FaridaSeesW.ids, lost = kinds.filter((k) => !L.FIT[k] && !["line", "writing", "scribble", "square", "eye", "flag", "lines", "triangle"].includes(k)); ok(lost.length < 8, "kinds with no list of their own: " + lost);
  for (const [t, T] of [["FIT", L.FIT], ["LIKE", L.LIKE], ["ANY", { ANY: L.ANY }]]) for (const [k, f] of Object.entries(T)) { for (const x of f.on) ok(L.ON[x], t + " " + k + ": «" + x + "» on it is known"); for (const x of f.by) ok(L.BY[x], t + " " + k + ": «" + x + "» beside it is known"); ok(f.by.length > 1, t + " " + k + ": something can stand beside it"); }
  for (const [k, o] of Object.entries(L.ON)) { ok(o.ar && o.say && o.g, k + " has its words"); if (typeof o.ar === "string") ok(/^[\u0621-\u064A\u064B-\u0652 «»،]+$/.test(o.ar), k + " is said in Arabic: " + o.ar); }
  for (const [k, o] of Object.entries(L.BY)) { const q = A.draw(k, 640, 600, 200); ok(q && q.length && q.every((p) => p.length > 1 && p.every((v) => isFinite(v[0]) && isFinite(v[1]))), k + " can be drawn"); const b = q && box(q.map((p) => ({ p }))); ok(b && b[2] - b[0] < 420 && b[3] - b[1] < 320 && b[3] <= 640, k + " has its size and stands on its foot: " + (b || []).map((v) => v.toFixed(0))); ok(FaridaSees.name(o.id2 || o.id) || o.ar, k + " has a name"); }
}

// ================= his words and hers → names
{
  const T = [["sun", "sun"], ["a hat and a sun", "hat sun"], ["زودي شمس", "sun"], ["ارسميلها عينين", "face"], ["حطي له برنيطة", "hat"], ["كمليها إنتي", ""], ["زوديلها باب وشباك", "door window"], ["عايز قلوب", "hearts"], ["ارسمي قطة جنبها", "cat"], ["shams", ""], ["door, window, tree", "door window tree"], ["وشجرة", "tree"], ["بالشمس", "sun"]];
  for (const [t, w] of T) ok(A.find(t).join(" ") === w, "«" + t + "» → " + A.find(t).join(" ") + " (wanted " + w + ")");
  ok(A.told({ on: [{ ar: "باب" }, { ar: "شباكين" }], by: [{ ar: "شمس" }] }) === "باب وشباكين، وجنبها شمس", "told in words: " + A.told({ on: [{ ar: "باب" }, { ar: "شباكين" }], by: [{ ar: "شمس" }] })); ok(A.told({ on: [], by: [{ ar: "شمس" }] }) === "شمس جنبها", "beside only");
}

// ================= a plan for every sample: its lines are inside the screen, on the drawing or touching it; what stands beside it stands clear of it
{
  let most = 0, sum = 0, k = 0, off = 0, none = 0; const far = [], names = new Set(), t0 = Date.now();
  for (const [id, s] of D) {
    const b = fresh(id, s); if (!b) continue; const t1 = performance.now(), p = A.plan(b, { on: 2, by: 1, boxes: X.boxes(b), ground: A.ground(b) }), ms = performance.now() - t1; most = max(most, ms); sum += ms; k++; if (!p.on.length && !p.by.length) none++;
    for (const q of p.on) { names.add(q.k); ok(q.lines.every((l) => l.p.length > 1 && l.p.every((v) => isFinite(v[0]) && isFinite(v[1]))), id + " + " + q.k + ": numbers"); const B = box(q.lines); if (B[0] < -30 || B[2] > Z.w + 30 || B[1] < -30 || B[3] > Z.h + 30) off++; let m = 1e9; for (const l of q.lines) for (const v of l.p) for (let i = 0; i < b.P.n; i += 2) m = min(m, hypot(b.P.x0[i] - v[0], b.P.y0[i] - v[1])); if (m > 46 && !(b.S && v0in(b, q))) far.push(id + "+" + q.k + " " + m.toFixed(0)); }
    for (const q of p.by) { names.add(q.k); const o = q.box, P = b.P, w = X.boxes(b)[0]; ok(o.l > 0 && o.r < Z.w && o.t > 0 && o.b <= Z.h, id + ": " + q.k + " beside it is on the screen"); ok(o.r <= w.l || o.l >= w.r || o.b <= w.t || o.t >= w.b, id + ": " + q.k + " stands clear of it"); if (!A.stays(b)) ok(!(o.t > P.b && o.l < P.r && o.r > P.l), id + ": nothing under what comes down to the floor: " + q.k); }
  }
  function v0in(b, q) { const B = box(q.lines), P = b.P; return B[0] < P.r && B[2] > P.l && B[1] < P.b && B[3] > P.t; }
  ok(none < k * .02, "a plan for (nearly) every drawing: " + none + " of " + k + " got nothing"); ok(off < k * .02, "inside the screen: " + off); ok(far.length < k * .03, "on the drawing, not in the air: " + far.slice(0, 8).join(", ")); ok(names.size > 45, "many different things: " + names.size); ok(sum / k < 12, "a plan takes " + (sum / k).toFixed(1) + " ms, at most " + most.toFixed(0));
  console.log(k + " plans in " + ((Date.now() - t0) / 1000).toFixed(1) + " s: " + (sum / k).toFixed(1) + " ms each, at most " + most.toFixed(0) + "; " + names.size + " different things");
}

// ================= not the same again and again; asked for by name; asked for twice
{
  const cat = D.find((d) => d[0] === "cat")[1], got = []; for (let i = 0; i < 6; i++) { const b = fresh("cat", cat); got.push(A.plan(b, { on: 1, by: 0, boxes: X.boxes(b) }).on.map((q) => q.k).join("")); } ok(new Set(got).size >= 4, "another thing each time: " + got); ok(got.every((k, i) => !i || k !== got[i - 1]), "never the one of just now: " + got);
  const b = fresh("cat", cat), a = A.plan(b, { names: ["hat"], boxes: X.boxes(b) }), c = A.plan(b, { names: ["hat"], boxes: X.boxes(b) }), d = A.plan(b, { names: ["sun", "glasses"], boxes: X.boxes(b) }); ok(a.on.length === 1 && a.on[0].k === "hat" && !a.by.length, "a hat when a hat is asked for"); ok(!c.on.length && !c.by.length, "not two hats"); ok(d.on.length === 1 && d.by.length === 1 && d.by[0].k === "sun", "glasses on it, a sun beside it: " + d.on.map((q) => q.k) + " + " + d.by.map((q) => q.k));
  const e = fresh("cat", cat), f = A.plan(e, { names: ["star"], beside: true, boxes: X.boxes(e) }); ok(!f.on.length && f.by.length === 1, "«جنبها»: beside it, not on it"); const g = A.plan(null, { names: ["cat"], boxes: [], ground: Z.floor }); ok(g.by.length === 1 && g.by[0].id === "cat", "a cat on an empty screen"); ok(!A.plan(null, { names: ["hat"], boxes: [] }).on.length, "no hat in the air");
}

// ================= what he drew already she doesn't draw again; what is asked for by name finds a place, also where she would never put it by herself
{
  const wall = () => line([500, 500], [500, 380], [700, 380], [700, 500], [500, 500]), roof = () => line([480, 380], [600, 290], [720, 380]), dr = () => line([580, 500], [580, 440], [620, 440], [620, 500]);
  const house = (...l) => { X.end("test", true); X.clear(); Z.all = []; Z.bits = []; Z.t += 1; const b = X.wake(l, { id: "house", fam: "house" }, null); b.what = { id: "house", fam: "house", p: 1, name: 1 }; b.life = 999; return b; };
  let one = 0, two = 0; for (let i = 0; i < 60; i++) { if (A.plan(house(wall(), roof()), { on: 2, by: 0 }).on.some((q) => q.k === "door")) one++; if (A.plan(house(wall(), roof(), dr()), { on: 2, by: 0 }).on.some((q) => q.k === "door")) two++; } ok(one > 4 && !two, "a door for a house with none, never a second one: " + one + " / " + two); ok(A.plan(house(wall(), roof(), dr()), { names: ["door"] }).on.length === 1, "… but he asks for another door: he gets it");
  let sun = 0, sun2 = 0; for (let i = 0; i < 60; i++) { const h = house(wall(), roof()); if (A.plan(h, { on: 0, by: 1, boxes: X.boxes(h) }).by.some((q) => q.k === "sun")) sun++; const h2 = house(wall(), roof()); if (A.plan(h2, { on: 0, by: 1, here: ["house", "sun"], boxes: X.boxes(h2) }).by.some((q) => q.k === "sun")) sun2++; } ok(sun > 3 && !sun2, "no second sun beside his own: " + sun + " / " + sun2);
  for (const k of ["glasses", "mustache", "hat", "face", "smile", "crown", "hearts"]) { let n1 = 0, no = 0; for (const [id, st] of D) { if (!L.FIT[id] || id === "face" || !/^(cat|dog|horse|cow|lion|bear|rabbit|mouse|sheep|sun|moon|cloud|ball|balloon|car|bus|house|tree|fruit|fish|elephant|penguin|duck|snowman|person)$/.test(id)) continue; const b = fresh(id, st); if (!b || (k === "face" && b.eyes && b.eyes.length) || (k === "smile" && !(b.eyes && b.eyes.length === 2))) continue; n1++; const q = A.plan(b, { names: [k], boxes: X.boxes(b) }); if (!q.on.length && !q.by.length) no++; } ok(n1 > 8 && no <= n1 * (k === "smile" ? .25 : .08),   /* (a mouth he drew himself: no second one) */ k + " asked for: no place on " + no + " of " + n1); }
}

// ================= her pen: one line after another at a hand's pace, in the rainbow that goes on from his; each line of his colour runs belongs to a hue; eyes follow the tip
{
  const b = fresh("house", D.find((d) => d[0] === "house")[1]), p = A.plan(b, { names: ["door", "window", "flag"], boxes: X.boxes(b) }), all = p.on.flatMap((q) => q.lines).length; run(1.1); looks.length = 0; const r = X.add(b, p.on, { hue: 200 }); ok(all > 3 && b.more.length === all, "all of its lines hang on it: " + all); ok(r.s > 1 && r.s < 9, "drawn in " + r.s.toFixed(1) + " s");
  let two = 0, tips = 0, order = [], was = -1; const y0 = b.P.y[0]; let moved = 0; run(r.s + .3, () => { const now = b.more.filter((o) => o.n > 0 && o.n < o.p.length).length; two = max(two, now); if (X.tip()) tips++; const k = b.more.findIndex((o) => o.n > 0 && o.n < o.p.length); if (k >= 0 && k !== was) order.push(was = k); moved = max(moved, abs(b.P.y[0] - y0)); });
  ok(two <= 1, "one pen: never two lines at once: " + two); ok(order.every((v, i) => !i || v > order[i - 1]), "in their order: " + order); ok(tips > 40, "the tip of her pen shows: " + tips); ok(b.more.every((o) => o.n === o.p.length), "and all is there at the end"); ok(X.penLeft() === 0, "the pen is free");
  { const o = b.more.find((q) => q.p.length > 8), i = o.n >> 1 & ~1, h = X.hungAt(b, o.x[i], o.y[i], 34), w = X.at(o.x[i], o.y[i]); ok(h && h.d < .01 && h.i >= 0 && h.i < b.P.n && w && w.b === b, "a finger on a line of hers is on the drawing: " + JSON.stringify(h)); }
  { const c = fresh("house", D.find((d) => d[0] === "house")[1]), q = A.plan(c, { names: ["window", "flag"], boxes: X.boxes(c) }); run(1.1); const r2 = X.add(c, q.on, { hue: 0 }); run(r2.s / 2); const n1 = c.more.map((o) => o.n).join(), tip1 = !!X.tip(); c.out = true; X.penDown(); for (let i = 0; i < 30; i++) { X.step(DT); X.place(c); } ok(tip1 && c.more.map((o) => o.n).join() === n1 && !X.tip() && X.penLeft() === 0, "taken away in the middle of it: her pen stops where it is"); }
  const pts = b.more.reduce((s, o) => s + o.p.length - 1, 0), runs = b.byHue.flat().reduce((s, q) => s + q.z - q.a, 0); ok(runs === pts, "every piece of hers has its colour: " + runs + " of " + pts); ok(b.byHue.filter((l) => l.length).length > 5, "a rainbow: " + b.byHue.filter((l) => l.length).length + " hues"); ok(abs(((b.more[0].h0 - 200) % 360)) < 1, "it goes on from where his line's colour ended"); ok(snd.some((s) => s[0] === "pen"), "her pen is heard"); ok(looks.length > 8 && looks.every((l) => abs(l[0]) <= .85 && abs(l[1]) <= .7), "her eyes follow it: " + looks.length + " looks");
}

// ================= it holds still while she draws on it as it wakes, and then gets up with everything on it; a finger ends the stillness
{
  const car = D.find((d) => d[0] === "car")[1], go = (touch) => { const b = fresh("car", car), p = A.plan(b, { names: ["flag", "driver"], boxes: X.boxes(b) }); run(.9); const x0 = b.P.x[0], y0 = b.P.y[0], r = X.add(b, p.on, { hue: 0 }); if (touch) b.wanted = true; let m = 0; run(r.s - .1, () => { m = max(m, hypot(b.P.x[0] - x0, b.P.y[0] - y0)); }); const m1 = m; run(5, () => { m = max(m, hypot(b.P.x[0] - x0, b.P.y[0] - y0)); }); return [m1, m, r.s]; };
  const a = go(false), c = go(true); ok(a[0] < 6, "still while she draws: " + a[0].toFixed(1) + " px in " + a[2].toFixed(1) + " s"); ok(a[1] > 60, "then it drives: " + a[1].toFixed(0)); ok(c[0] > 30, "a finger on it: it moves at once: " + c[0].toFixed(0));
}

// ================= on the real drawings, living for 9 s: what hangs on them stays on them, whatever they do; no number breaks
{
  let count = 0, worst = 0; const lost = [], errs0 = errs.length, t0 = Date.now(), some = {}; for (const [id, s] of D) { some[id] = (some[id] || 0) + 1; if (some[id] !== 1) continue; const b = fresh(id, s, 300); if (!b) continue; const p = A.plan(b, { on: 2, by: 0, boxes: X.boxes(b) }); if (!p.on.length) continue; count++; X.add(b, p.on, { hue: 0 }); const rest = b.more.map((o) => { let m = 1e9; for (let i = 0; i < b.P.n; i++) m = min(m, hypot(b.P.x0[i] - o.p[0][0], b.P.y0[i] - o.p[0][1])); return m; }); let nan = 0, off = 0;
    run(9, (t, i) => { if (i === 500 && b.tap) b.tap(b.P.x[0], b.P.y[0], 0); if (i % 10) return; b.more.forEach((o, k) => { if (o.n < o.p.length || (o.fr && o.fr.free)) return; const x = o.x[0], y = o.y[0]; if (!isFinite(x) || !isFinite(y)) { nan++; return; } let m = 1e9; for (let j = 0; j < b.P.n; j++) m = min(m, hypot(b.P.x[j] - x, b.P.y[j] - y)); off = max(off, m - rest[k]); }); });
    ok(!nan, id + ": numbers"); worst = max(worst, off); if (off > 75) lost.push(id + " (" + b.way + ") " + p.on.map((q) => q.k) + " " + off.toFixed(0)); }
  ok(lost.length < 4, "her lines stay on the drawing: " + lost.join(", ")); ok(errs.length === errs0, "no error: " + errs.slice(errs0, errs0 + 2)); console.log(count + " kinds with her lines on them lived 9 s in " + ((Date.now() - t0) / 1000).toFixed(1) + " s; a line of hers went at most " + worst.toFixed(0) + " px from its place");
}

// ================= they live: a coconut falls when the palm is shaken and lies on the ground; a hat lags behind; eyes shut with his blink
{
  const palm = [line([400, 640], [408, 560], [414, 480], [420, 400]), line([420, 400], [370, 360], [310, 372], [270, 420]), line([420, 400], [380, 330], [330, 300], [290, 310]), line([420, 400], [430, 330], [470, 290], [520, 290]), line([420, 400], [480, 370], [540, 385], [580, 440])]; X.end("t", true); X.clear(); Z.all = [];
  const b = X.wake(palm, { id: "palm", fam: "plant" }, null); b.what = { id: "palm", p: 1, name: 1, fam: "plant" }; b.life = 999; const p = A.plan(b, { names: ["coconuts"], boxes: X.boxes(b) }), r = X.add(b, p.on, { hue: 0 }); ok(b.more.some((o) => o.drop), "coconuts that can fall"); run(1 + r.s + .6); const at0 = b.more.filter((o) => o.drop).map((o) => o.y[0]); for (let i = 0; i < 6; i++) { b.tap(b.P.x[60], b.P.y[60], 60); run(.7); } run(2); const down = b.more.filter((o) => o.drop && o.fr && o.fr.free); ok(down.length > 0, "shaken, they fall: " + down.length + " of " + at0.length); ok(down.every((o) => o.fr.y > 560 && o.fr.y < 660), "and lie on its ground: " + down.map((o) => o.fr.y.toFixed(0))); ok(snd.some((s) => s[0] === "fruit"), "with their sound");
  const f = fresh("ball", [Array.from({ length: 41 }, (_, i) => [600 + 120 * cos(i / 20 * PI), 420 + 120 * sin(i / 20 * PI)]).flat()], 240), q = A.plan(f, { names: ["face"], boxes: X.boxes(f) }); X.add(f, q.on, { hue: 0 }); run(4); const e = f.more.find((o) => o.live && o.live.k === "eye" && !o.live.soft); ok(e, "a face has eyes that blink"); if (e) { f.next = 0; let least = 1e9, most = 0; run(.3, () => { let a = 0; for (let i = 0, j = e.p.length - 1; i < e.p.length; j = i++) a += e.x[j] * e.y[i] - e.x[i] * e.y[j]; a = abs(a) / 2; least = min(least, a); most = max(most, a); }); ok(least < most * .3, "they shut: " + least.toFixed(0) + " of " + most.toFixed(0) + " px²"); }
}

// ================= beside it: her pen draws it, then it wakes and lives; three things in a row are born one by one; and she stops when the screen is somebody else's
{
  const b = fresh("house", D.find((d) => d[0] === "house")[1]); run(1.2); const p = A.plan(b, { names: ["sun", "cat", "flower"], beside: true, boxes: X.boxes(b), ground: A.ground(b) }); ok(p.by.length === 3, "three beside it: " + p.by.map((q) => q.k)); snd.length = 0; const r = X.grow(p.by, { hue: 90, w: 7 }); ok(r.s > 1.5 && r.s < 14, "drawn in " + r.s.toFixed(1) + " s"); let births = [], was = Z.all.length, half = 0; run(r.s + .2, (t) => { if (Z.all.length !== was) { births.push(+t.toFixed(1)); was = Z.all.length; } if (Z.all.some((q) => q.grow && q.P.show > 0 && q.P.show < q.P.n)) half++; });
  ok(births.length === 3 && births[2] > births[1] && births[1] > births[0], "born one after another: " + births); ok(half > 60, "they grow under her pen: " + half); ok(Z.all.length === 4 && Z.all.slice(1).every((q) => q.hers && !q.grow && q.P.show === undefined), "whole and hers at the end"); ok(snd.filter((s) => s[0] === "wake").length === 3, "each wakes: " + snd.filter((s) => s[0] === "wake").length); const cat = Z.all.find((q) => q.id === "cat"), x0 = cat && cat.P.x[0]; run(8); ok(cat && abs(cat.P.x[0] - x0) > 8, "the cat walks");
  const c = fresh("house", D.find((d) => d[0] === "house")[1]), q = A.plan(c, { names: ["sun", "cat"], beside: true, boxes: X.boxes(c), ground: A.ground(c) }); X.grow(q.by, { hue: 0 }); run(.4); X.end("clear", true); run(3); ok(!Z.all.length && X.penLeft() === 0, "ended: nothing is born after it: " + Z.all.length);
  X.clear(); Z.all = []; const o = A.plan(null, { names: ["cat"], boxes: [], ground: Z.floor }); X.grow(o.by, { hue: 0 }); ok(Z.all.length === 1, "on an empty screen she begins at once"); run(6); ok(Z.all.length === 1 && Z.all[0].id === "cat" && !Z.all[0].grow, "and it lives");
}
ok(!errs.length, errs.slice(0, 3).join(" ; "));
console.log(bad.length ? bad.slice(0, 40).join("\n") + "\n" + bad.length + " of " + n + " failed" : "no errors (" + n + " checks)"); process.exit(bad.length ? 1 : 0);
