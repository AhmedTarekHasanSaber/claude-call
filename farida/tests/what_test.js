// what.js: does she know what was drawn? Held-out drawings of real people (Quick, Draw! dataset, CC BY 4.0: what_samples.json),
// things no finger should be able to break, the time, and the names' table against tools/draws/labels.py. node farida/tests/what_test.js
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process"), A = path.join(__dirname, "../app/src/main/assets/");
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("BAD: " + m); } };
globalThis.window = globalThis;
require(A + "what-w.js"); require(A + "what.js");
const F = globalThis.FaridaSees, D = JSON.parse(fs.readFileSync(path.join(__dirname, "what_samples.json"), "utf8")).d;
// a drawing as her screen gives it: CSS px, any size, any place
const screen = (s, k, x, y) => s.map((q) => { const pts = []; for (let i = 0; i < q.length; i += 2) pts.push([q[i] * k + x, q[i + 1] * k + y]); return { pts }; });

// a little under what was reached when the net was taught
const MIN = { top: 0.82, family: 0.87, five: 0.95, sureOk: 0.9, sureFam: 0.92, sure: 0.75, wheels: 0.97, plants: 0.86, ms: 16 };

(function () {
  ok(F && F.ready, "the weights are there");
  // ---- the names are labels.py's
  const py = JSON.parse(cp.execFileSync("python3", ["-I", "-S", path.join(__dirname, "../tools/draws/labels.py"), "js"], { encoding: "utf8" }));
  const ids = Object.keys(py);
  ok(JSON.stringify(globalThis.FaridaSeesW.ids) === JSON.stringify(ids), "the ids are labels.py's");
  for (const id of ids) { const v = F.name(id); ok(v && v.fam === py[id][0] && v.ar === py[id][1] && v.f === (py[id][2] === "f"), "name of " + id); }
  ok(F.name("nothing") === null && F.name("toString") === null && F.name() === null, "no name for what isn't an id");

  // ---- held-out drawings
  ok(D.length >= 300, "enough drawings: " + D.length);
  const fam = (id) => py[id][0], groups = [["car", "truck", "bus", "train", "bike"], ["palm", "tree", "flower"]];
  let top = 0, family = 0, five = 0, sure = 0, sureOk = 0, sureFam = 0; const g = groups.map(() => [0, 0]);
  for (const [id, s] of D) {
    const r = F.of(screen(s, 2.4, 300, 80));
    if (!r) { ok(false, "nothing seen in a " + id); continue; }
    if (r.id === id) top++;
    if (r.fam === fam(id)) family++;
    if (r.top.some((t) => t[0] === id)) five++;
    if (r.p >= 0.6) { sure++; if (r.id === id) sureOk++; if (r.fam === fam(id)) sureFam++; }
    groups.forEach((list, i) => { if (list.includes(id)) { g[i][1]++; if (fam(r.id) === fam(id)) g[i][0]++; } });
  }
  const pc = (a, b) => (100 * a / b).toFixed(1) + "%";
  console.log("top1 " + pc(top, D.length) + ", family " + pc(family, D.length) + ", in five " + pc(five, D.length) + "; sure (p>=.6) " + pc(sure, D.length) + " right " + pc(sureOk, sure) + " family " + pc(sureFam, sure) + "; wheels " + pc(...g[0]) + ", plants " + pc(...g[1]));
  ok(top / D.length >= MIN.top, "top1"); ok(family / D.length >= MIN.family, "family"); ok(five / D.length >= MIN.five, "in the first five");
  ok(sureOk / sure >= MIN.sureOk, "a sure answer is right"); ok(sureFam / sure >= MIN.sureFam, "a sure answer's family"); ok(sure / D.length >= MIN.sure, "often enough sure");
  ok(g[0][0] / g[0][1] >= MIN.wheels, "wheels stay wheels"); ok(g[1][0] / g[1][1] >= MIN.plants, "plants stay plants");

  // ---- the same drawing anywhere on the screen, at any size
  let same = 0; const some = D.filter((_, i) => i % 6 === 0);
  for (const [, s] of some) { const a = F.of(screen(s, 0.6, 5, 5)), b = F.of(screen(s, 2.9, 500, 30)); if (a && b && a.id === b.id && Math.abs(a.p - b.p) < 0.02) same++; }
  ok(same >= some.length - 1, "size and place do not matter: " + same + "/" + some.length);

  // ---- the answer's shape
  const r = F.of(screen(D[0][1], 2, 100, 100));
  ok(r && typeof r.id === "string" && r.p > 0 && r.p <= 1 && r.fam === fam(r.id) && r.top.length === 5 && r.top[0][0] === r.id && r.top[0][1] === r.p && r.top.every((t, i) => !i || t[1] <= r.top[i - 1][1]) && r.ms >= 0, "the shape");

  // ---- nothing to see, and odd things
  const none = { "nothing": undefined, "null": null, "a word": "line", "empty": [], "a stroke of nothing": [{ pts: [] }], "no pts": [{}, null, 7], "one point": [{ pts: [[5, 5]] }], "a dot": [{ pts: [[5, 5], [7, 6]] }, { pts: [[6, 6]] }], "all NaN": [{ pts: [[NaN, NaN], [NaN, 1]] }], "endless": [{ pts: [[Infinity, 0], [-Infinity, 9]] }], "not pairs": [{ pts: [1, 2, 3] }] };
  for (const k in none) ok(F.of(none[k]) === null, "nothing to see: " + k);
  const fine = (s, m) => { let r, e; try { r = F.of(s); } catch (x) { e = x; } ok(!e && r && r.p > 0 && r.p <= 1, "stands " + m + (e ? ": " + e : "")); };
  fine([{ pts: [[0, 0], [NaN, 3], [200, 200], null, [1e12, 0]] }], "NaN among points");
  fine([{ pts: [[100, 100]] }, { pts: [[400, 300]] }], "two dots far apart");
  fine([{ pts: [[0, 50], [900, 50]] }], "a flat line");
  let x = 1; const rnd = () => ((x = (x * 48271) % 2147483647) / 2147483647);
  fine(Array.from({ length: 200 }, () => ({ pts: Array.from({ length: 5 }, () => [rnd() * 1280, rnd() * 800]) })), "200 strokes");
  fine([{ pts: Array.from({ length: 20000 }, () => [rnd() * 1280, rnd() * 800]) }], "20000 wild points");
  fine([{ pts: Array.from({ length: 100000 }, (_, i) => [i % 700, (i * 7) % 500]) }], "100000 points");

  // ---- the time (this machine; the tablet is some seven times slower)
  const all = D.map(([, s]) => screen(s, 2, 100, 50));
  for (let i = 0; i < 100; i++) F.of(all[i]);
  const ms = all.map((s) => { const t = performance.now(); F.of(s); return performance.now() - t; }).sort((a, b) => a - b), mid = ms[ms.length >> 1];
  console.log("time " + mid.toFixed(1) + " ms (median)");
  ok(mid < MIN.ms, "quick: " + mid.toFixed(1) + " ms");
  const size = fs.statSync(A + "what-w.js").size;
  ok(size < 650000, "small: " + size);
})();

if (bad) { console.log(bad + " of " + n + " failed"); process.exit(1); }
console.log("no errors (" + n + " checks)");
