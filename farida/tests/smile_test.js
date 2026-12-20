"use strict";
// node smile_test.js: smile.js's core (SmileCore) on made-up YuNet points: a resting face, a smile (wider mouth, corners
// up), the same on a tilted head, a face with a wide mouth by nature, talking (one wide look), a long smile (once), the
// 20 s gap, and her answer in a bare page-less load. Prints "no errors".
const fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = fs.readFileSync(path.join(__dirname, "..", "app", "src", "main", "assets", "smile.js"), "utf8");
const ctx = { globalThis: null, Math, Date, console }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(SRC, ctx);
const C = ctx.SmileCore;
let fails = 0;
const ok = (c, w) => { if (!c) { fails++; console.log("FAIL: " + w); } };
// points around (200, 200): eyes 60 apart, mouth `mw` wide, `md` below the eyes; turned by `a` radians
function lm(mw, md, a, jit) {
  const p = [[-30, 0], [30, 0], [0, 35], [-mw / 2, md], [mw / 2, md]], c = Math.cos(a || 0), s = Math.sin(a || 0), out = [];
  let k = 1; const j = () => (jit ? (((k = (k * 9301 + 49297) % 233280) / 233280) - .5) * jit : 0);
  for (const [x, y] of p) out.push(200 + x * c - y * s + j(), 200 + x * s + y * c + j());
  return out;
}
const rest = (a) => lm(48, 62, a, 1.2), smile = (a) => lm(56, 58, a, 1.2);
function run(seq, a, base) {
  const m = C.make(); let t = 0; const got = [];
  for (const kind of seq) { t += 333; if (C.feed(m, C.measure(kind === "s" ? smile(a) : kind === "w" ? lm(60, 62, a, 1) : rest(a)), t, base)) got.push(t); }
  return { m, got };
}
ok(C.measure(rest(0)).w > .7 && C.measure(rest(0)).w < .9, "measure: mouth / eyes");
ok(Math.abs(C.measure(rest(.4)).w - C.measure(rest(0)).w) < .05 && Math.abs(C.measure(rest(.4)).v - C.measure(rest(0)).v) < .05, "measure: a tilted head reads the same");
ok(C.measure([1, 2, 3]) === null && C.measure(null) === null, "measure: no points = nothing");
let r = run("rrrrrrrrrr");
ok(r.got.length === 0, "resting: no smile");
r = run("rrrrrrrrrrssss");
ok(r.got.length === 1, "a held smile: she smiles back once: " + r.got);
r = run("rrrrrrrrrrssss".replace(/r/g, "r"), .5);
ok(r.got.length === 1, "a smile on a tilted head counts too");
r = run("rrrrrrrrrrsrrsrr");
ok(r.got.length === 0, "a flicker (talking) isn't a smile");
r = run("rrrrrrrrrr" + "s".repeat(30));
ok(r.got.length === 1, "a long smile is one smile");
r = run("rrrrrrrrrrssssrrrrssss");
ok(r.got.length === 1, "two smiles within 20 s: one answer");
r = run("rrrrrrrrrrssss" + "r".repeat(70) + "ssss");
ok(r.got.length === 2, "two smiles 25 s apart: two answers: " + r.got);
// a face with a wide mouth by nature: its own rest is wide, so resting stays resting
{ const m = C.make(); let t = 0, n = 0; for (let i = 0; i < 20; i++) { t += 333; if (C.feed(m, C.measure(lm(60, 62, 0, 1)), t)) n++; } ok(n === 0, "a wide mouth by nature isn't a smile"); }
// a person she knows: his resting look remembered, a smile counts from the first looks of a new track
{ const base = C.base(run("rrrrrrrrrr").m); r = run("ssss", 0, base); ok(base && r.got.length === 1, "known person: his rest remembered, a smile at once"); }
if (fails) process.exit(1);
console.log("no errors");
