// node farida/tests/daily_test.js: the three new shapes of her eyes every day (moves-daily.js).
// He asked, Dec 23: «مهم جدا يوميا تتعلم اشكال و حركات جديده عالشاشه عشان ميزهقوش».
// So: every day three that were not there in the last 60 days, the same three whoever asks and whenever, each with words of her own, and every
// shape doing every motion with everything it may wear, drawn at 12 moments on a pretend canvas that complains about what the real one would.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), A = path.join(__dirname, "..", "app", "src", "main", "assets"), src = (f) => fs.readFileSync(path.join(A, f), "utf8");
const bad = []; let n = 0; const ok = (x, t) => { n++; if (!x) bad.push(t); };

// ---- a canvas that draws nothing and is stricter than the real one: no number that is not one, no negative radius, no colour it can't read, every save has its restore
class Grad { addColorStop(p, c) { if (!(p >= 0 && p <= 1)) throw Error("a colour stop at " + p); colour(c); } }
const colour = (c) => { if (c instanceof Grad) return; const m = typeof c === "string" && (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c) || c.match(/^rgba?\((\d+), ?(\d+), ?(\d+)(?:, ?([\d.]+))?\)$/)); if (!m || (m !== true && (m[1] > 255 || m[2] > 255 || m[3] > 255 || m[4] > 1))) throw Error("not a colour: " + c); };
class Ctx {
  constructor(canvas) { this.canvas = canvas; this.s = []; this.ops = 0; this.a = 1; this.path = 0; }
  num(w, l) { this.ops++; for (const x of l) if (typeof x !== "number" || !isFinite(x)) throw Error(w + "(" + [...l].join(", ") + ")"); }
  save() { this.s.push(this.a); } restore() { if (!this.s.length) throw Error("restore without a save"); this.a = this.s.pop(); }
  set globalAlpha(v) { if (!(v >= 0 && v <= 1)) throw Error("globalAlpha " + v); this.a = v; } get globalAlpha() { return this.a; }
  set fillStyle(v) { colour(v); } set strokeStyle(v) { colour(v); } set lineWidth(v) { if (!(v > 0 && isFinite(v))) throw Error("lineWidth " + v); }
  set lineCap(v) { } set lineJoin(v) { } set imageSmoothingEnabled(v) { }
  beginPath() { this.path = 0; } closePath() { } clip() { } fill() { if (!this.path) throw Error("nothing to fill"); this.ops++; } stroke() { if (!this.path) throw Error("nothing to draw"); this.ops++; }
  createLinearGradient(...l) { this.num("createLinearGradient", l); return new Grad(); } createRadialGradient(...l) { this.num("createRadialGradient", l); if (l[2] < 0 || l[5] < 0) throw Error("a negative radius in a gradient"); return new Grad(); }
  drawImage(im, ...l) { if (!im || !(im.width > 0)) throw Error("no picture to draw"); this.num("drawImage", l); }
}
for (const [f, k] of Object.entries({ moveTo: 2, lineTo: 2, quadraticCurveTo: 4, bezierCurveTo: 6, arcTo: 5, rect: 4 })) Ctx.prototype[f] = function (...l) { if (l.length !== k) throw Error(f + " with " + l.length + " numbers"); this.num(f, l); this.path++; };
for (const [f, k] of Object.entries({ translate: 2, rotate: 1, scale: 2, transform: 6, setTransform: 6, clearRect: 4, fillRect: 4 })) Ctx.prototype[f] = function (...l) { if (l.length !== k) throw Error(f + " with " + l.length + " numbers"); this.num(f, l); };
Ctx.prototype.arc = function (x, y, r, a, b, c) { this.num("arc", [x, y, r, a, b]); if (r < 0) throw Error("arc with a radius of " + r); this.path++; };
Ctx.prototype.ellipse = function (x, y, r, q, t, a, b) { this.num("ellipse", [x, y, r, q, t, a, b]); if (r < 0 || q < 0) throw Error("an ellipse of " + r + " by " + q); this.path++; };

/** her page as far as this file sees it, new each time */
function page(when) {
  const said = [], face = { style: { transform: "", opacity: "", transformOrigin: "" } }, canvas = () => { const c = { width: 1280, height: 800 }; c.x = new Ctx(c); c.getContext = () => c.x; return c; }, cv = canvas(), ctx = cv.x, lib = {};
  const c = vm.createContext({ console, setTimeout: () => ok(false, "it starts a timer of its own"), document: { getElementById: (i) => (i === "face" ? face : null), createElement: canvas }, FaridaDiag: { add: (w, e) => said.push(w + ": " + (e && e.stack || e)) } }); c.window = c;
  const now = when || new Date(2026, 11, 23, 12).getTime(); vm.runInContext("{ const D = Date; Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(" + now + "); } static now() { return " + now + "; } }; Math.random = () => { throw Error('Math.random: a day must be a day'); }; }", c);
  const bump = (t) => (t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t)), blob = (x, y, s) => { ctx.num("a heart or a spark", [x, y, s]); ctx.path++; }, eye = (x, side) => ({ x, y: 385.2, a: 134.3, b: 180.1, side });
  c.Fx = { add: (name, def) => { lib[name] = def; }, playing: [], kit: { ctx, R: () => { throw Error("k.R: chance"); }, bump, eyes: () => [eye(450.9, -1), eye(829.7, 1)], heart: blob, spark: blob, glowDot: (x, y, r, k, a) => { ctx.num("glowDot", [x, y, r, a]); if (r < 0) throw Error("a light of " + r); }, herColor: () => "60,242,230", W: 1280, H: 800 } };
  const load = (f) => vm.runInContext(src(f), c, { filename: f }); load("moves.js"); load("moves-daily.js"); return { c, D: c.FaridaDaily, M: c.FaridaMoves, lib, ctx, face, said, load };
}
const P = page(), D = P.D, names = (o) => Object.keys(o);
ok(!P.said.length, "loading it says " + P.said); { const c = vm.createContext({ console }); c.window = c; let e = ""; try { vm.runInContext(src("moves-daily.js"), c); } catch (x) { e = x.message; } ok(!e && !c.FaridaDaily, "alone in a page it stays quiet: " + e); }

// ---- how much there is of everything
const SH = names(D.shapes), MO = names(D.motions), WE = names(D.wears), SE = names(D.sets);
ok(SH.length >= 24 && MO.length >= 10 && WE.length >= 10 && SE.length >= 8, "shapes, motions, things to wear, colours: " + [SH.length, MO.length, WE.length, SE.length]);
const all = []; for (const s of SH) for (const m of MO) for (const w of [null, ...WE]) if (D.fits(s, m, w)) all.push([s, m, w]); ok(all.length * SE.length > 20000, "different ones: " + all.length * SE.length);
for (const s of SH) ok(MO.filter((m) => D.fits(s, m)).length >= 9, s + " can do too few things");

// ---- 400 days, and the years after them
const key = (x) => [x.shape, x.motion, x.wear, x.set, x.odd].join(" "), flat = (t) => t.replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي"), seen = {}, pair = {}, count = {}, AR = /^[\u0621-\u064B،؟! ]+$/, len = (t) => t.split(/\s+/).length;
const DAYS = 400, week = []; for (let d = 0; d < DAYS; d++) {
  const l = [0, 1, 2].map((i) => D.make(d, i)), x = l.map((o) => o.mix); week.push(x.map(key).join(" / "));
  ok(l.every((o, i) => o.name === "day" + (i + 1) && ["start", "draw", "end"].every((f) => typeof o[f] === "function") && o.dur >= 4000 && o.dur <= 5500), "day " + d + ": not a move");
  ok(x.every((o) => D.fits(o.shape, o.motion, o.wear) && D.sets[o.set]), "day " + d + ": not allowed " + week[d]);
  for (const [what, k] of [["shape", (o) => o.shape], ["motion", (o) => o.motion], ["colours", (o) => o.set], ["family", (o) => D.who[o.shape][0]]]) ok(new Set(x.map(k)).size === 3, "day " + d + ": one " + what + " twice: " + week[d]);
  for (const o of x) { const a = key(o), b = o.shape + " " + o.motion; ok(!(d - seen[a] <= 60) && !(d - pair[b] <= 60), "day " + d + ": " + a + " was there on day " + (seen[a] || pair[b])); seen[a] = pair[b] = d; for (const q of [o.shape, o.motion, o.set, o.wear || "nothing"]) count[q] = (count[q] || 0) + 1; }
  for (const o of l) { ok(AR.test(o.title) && len(o.title) >= 2 && len(o.title) <= 3, "day " + d + ": the title " + o.title); ok(o.say.length === 2 && o.say[0] !== o.say[1], "day " + d + ": says " + o.say); }
  const w = l.map((o) => o.words.split("|")); ok(w.every((q, i) => q.length && q.every((t) => t && t === flat(t) && !w.some((z, j) => j !== i && z.includes(t)))), "day " + d + ": the words " + w.join(" / "));
  ok(new Set(l.map((o) => o.say[0].split("عينيا")[0])).size === 3, "day " + d + ": two begin alike: " + l.map((o) => o.say[0]));
}
for (const q of [...SH, ...MO, ...WE, ...SE]) ok(count[q] >= 3, q + " came only " + (count[q] || 0) + " times in " + DAYS + " days");
ok(count.nothing > DAYS * 1.2, "often she wears nothing: " + count.nothing + " of " + DAYS * 3);
for (let d = DAYS; d < 4000; d++) for (let i = 0; i < 3; i++) { const o = D.make(d, i).mix, a = key(o); if (d - seen[a] <= 60) ok(false, "day " + d + ": " + a + " was there on day " + seen[a]); seen[a] = d; } n++;
{ const q = page(); for (const d of [399, 7, 0, 123, 60, 398]) ok([2, 0, 1].map((i) => [i, key(q.D.make(d, i).mix) + q.D.make(d, i).say]).sort().map((x) => x[1]).join() === [0, 1, 2].map((i) => key(D.make(d, i).mix) + D.make(d, i).say).join(), "asked in another order, day " + d + " is another day"); }
for (const d of [-1, -20453, 1e9, NaN, undefined, "12"]) { let r = ""; try { r = D.make(d, 0).title; } catch (e) { r = "!" + e.message; } ok(r && r[0] !== "!", "a clock that is not set (" + d + "): " + r); }

// ---- every word she can say with them: her voice reads it exactly as it stands
const lines = new Set(), titles = new Set(); for (const [shape, motion, wear] of all) { titles.add(D.title({ shape, motion })); for (const l of D.lines({ shape, motion, wear })) for (const t of l) lines.add(t); }
for (const t of titles) ok(AR.test(t) && len(t) >= 2 && len(t) <= 3, "the title " + t);
for (const t of lines) ok(AR.test(t) && len(t) >= 4 && len(t) <= 12 && !/ {2}|^ | $| [،؟!]|[،؟!]{2}/.test(t) && !/(^| )(باي باي|صباح|مساء)( |$)/.test(t), "she says " + t + " (" + len(t) + " words)");
for (const s of SH) { const w = D.who[s][3].split("|"); ok(new Set(w).size === w.length && w.every((t) => t === flat(t) && AR.test(t) && !/^(مروحه|ساعه|نور|شباك|باب)$/.test(t)), "the words for " + s + ": " + w); ok(D.who[s][4].split("|").length >= 2, s + " has one joke only"); }
{ const by = {}; for (const s of SH) for (const t of D.who[s][3].split("|")) ok(!by[t] || !(by[t] = by[t] + " and " + s), "«" + t + "» asks for " + by[t]) || (by[t] = by[t] || s); }

// ---- drawn: every shape × every motion (and what it doesn't do by itself too), every thing worn with every motion it goes with, every shape in all the colours
const AT = [0, .012, .04, .1, .2, .33, .47, .6, .74, .87, .955, 1], one = (spec) => {
  const def = D.build(spec), id = key(spec), o = { name: "probe" }; P.M.add("probe", "x", def); const L = P.lib.probe; try { L.start(o); let ops = 0; for (const t of AT) { P.ctx.ops = 0; L.draw(o, t, t * def.dur); ops += P.ctx.ops; if (P.ctx.s.length || P.ctx.a !== 1) throw Error("at " + t + " the canvas stays changed (" + P.ctx.s.length + " saves, alpha " + P.ctx.a + ")"); } L.end(o); ok(ops > 300, id + ": hardly anything is drawn (" + ops + ")"); }
  catch (e) { ok(false, id + ": " + e.message + " " + String(e.stack).split("\n").slice(1, 3).map((x) => x.trim()).join(" ")); P.ctx.s = []; P.ctx.a = 1; }
  ok(!P.face.style.transform && !P.face.style.opacity && !o.q.length, id + ": her own face is not back"); };
let i = 0; for (const shape of SH) for (const motion of MO) one({ shape, motion, wear: null, set: SE[i++ % SE.length], odd: i % 3 === 0, seed: i });
for (const motion of MO) for (const wear of WE) { const l = SH.filter((s) => D.fits(s, motion, wear)); if (!l.length) continue; for (const j of [0, 1]) one({ shape: l[(i++ * 7 + j) % l.length], motion, wear, set: SE[i % SE.length], odd: !j, seed: i }); }
for (const shape of SH) for (const set of SE) one({ shape, motion: "swap", wear: null, set, odd: false, seed: 1 });
for (const s of SH) { const o = { name: "probe", q: [] }, own = D.who[s][1].split(" ").includes("wings"); D.build({ shape: s, motion: "fly", set: "gold", seed: 1 }).start(o); ok(o.own === own, s + (own ? " has wings already: no second pair" : " has no wings to fly with")); }

// ---- today's three among her moves, over yesterday's
{ const q = page(new Date(2026, 11, 23, 23, 59).getTime()); for (const x of q.D.names) { const L = q.lib[x], o = { name: x }, was = q.D.now[q.D.names.indexOf(x)].dur; let e = ""; try { L.start(o); L.draw(o, .4, .4 * was); q.D.refresh(357); for (const t of [.45, .6, .8, 1]) L.draw(o, t, t * was); L.end(o); } catch (z) { e = z.message; } ok(!e && !q.ctx.s.length && !q.face.style.transform && !q.face.style.opacity && q.lib[x] !== L, "midnight in the middle of " + x + ": " + e); q.D.refresh(356); } }
{ const q = page(new Date(2026, 11, 23, 0, 5).getTime()), T = () => q.D.names.map((x) => q.M.list[x].title).join(); ok(q.D.day === 356, "the 23rd of December is day 356, not " + q.D.day); ok(q.D.names.every((x) => q.M.list[x] && q.lib[x] && q.lib[x].move), "they are not among her moves"); const a = T(), c = q.M.names.length;
  ok(q.D.refresh(357).join() === "day1,day2,day3" && q.D.day === 357 && T() !== a && q.M.names.length === c && T() === [0, 1, 2].map((i) => q.D.make(357, i).title).join() && T() === q.D.now.map((x) => x.title).join(), "tomorrow's three don't come over today's"); q.D.refresh(); ok(q.D.day === 356 && T() === a, "refresh() alone is today");
  for (const [w, d] of [[new Date(2026, 0, 1, 0, 1), 0], [new Date(2026, 6, 1, 23, 59), 181], [new Date(2027, 0, 1, 3), 365]]) ok(page(w.getTime()).D.day === d, "a day is counted wrong: " + w + " is not " + d); }
ok(!/[^.]\?\?=|\|\|=|&&=|\.at\(-1\)|hasOwn\(|roundRect|createConicGradient|setTimeout|setInterval|requestAnimationFrame|Math\.random|fetch\(|replaceAll/.test(src("moves-daily.js").replace(/\/\*[^]*?\*\/|\/\/.*$/gm, "")), "something her tablet's browser (Chrome 92) doesn't know, or a timer, or chance");

console.log(bad.length ? "FAILED " + bad.length + " of " + n + ":\n" + bad.slice(0, 40).join("\n") : "no errors (" + n + " checks; " + all.length * SE.length + " different ones: " + SH.length + " shapes, " + MO.length + " motions, " + WE.length + " things to wear, " + SE.length + " sets of colours)"); process.exit(bad.length ? 1 : 0);
