// node farida/tests/pics_test.js: the 52 single things of her games (game-pics.js): their names and the words a child may call them, and each picture by its
// pixels, in Chromium: drawn without an error at several moments, inside its box, about 84 x 84 and in the middle, clear corners, whole at 0, nothing left behind.
// To look at them with eyes: pics_shots.js.
"use strict"; process.env.TZ = process.env.TZ || "Africa/Cairo";
const fs = require("fs"), path = require("path"), vm = require("vm"), { open } = require("./pics_shots.js"), A = process.env.ASSETS || path.join(__dirname, "..", "app", "src", "main", "assets");
const src = (f) => fs.readFileSync(path.join(A, f), "utf8"), bad = []; let n = 0; const ok = (x, t) => { n++; if (!x) bad.push(t); return !!x; };
const WANT = { animal: "cat dog lion elephant rabbit duck rooster cow monkey fish bird butterfly frog horse", fruit: "apple banana watermelon strawberry grapes orange", food: "pizza icecream cake egg",
  ride: "car train plane boat rocket bike bus", thing: "ball umbrella clock key book glasses pencil cup phone lamp balloon", nature: "sun moon star flower tree cloud", wear: "shoe hat sock dress" };

// ======== the file: loads anywhere (no page), keeps to its rules
const c = vm.createContext({ console, Intl, localStorage: { getItem: () => null, setItem() {} } }); c.window = c; for (const f of ["looks.js", "riddles-w.js", "riddles.js", "sure.js", "game-pics.js"]) vm.runInContext(src(f), c, { filename: f });
const P = c.FaridaPics, S = c.FaridaSure, flat = c.FaridaLooks.flat, code = src("game-pics.js").replace(/^\s*\/\/.*$/gm, "");
for (const [re, t] of [[/\bk\.[uWHf]\b/, "the page (k.u / W / H / f)"], [/Math\.random|Date\.now|performance\./, "chance or the time"], [/set(?:Timeout|Interval)|requestAnimationFrame/, "a timer"], [/(?:fill|stroke)Text|\.font\b/, "letters"], [/roundRect|createConicGradient|\bfilter\b/, "what the tablet's WebView has not"],
  [/fetch\(|new Image|https?:|data:/, "something from outside"], [/\p{Extended_Pictographic}/u, "an emoji"], [/\?\?=|\|\|=|&&=|replaceAll|structuredClone|hasOwn\(|[^kK]\.at\(-/, "newer than ES2020"]]) ok(!re.test(code), "the file uses " + t + ": " + (code.match(re) || [""])[0]);
ok(Array.isArray(P.list) && P.list.every((p) => P.by[p.id] === p), "list and by hold the same things");
{ const ids = Object.values(WANT).join(" ").split(" "); ok(ids.length === 52 && P.list.length === 52 && ids.every((i) => P.by[i]), "the 52 things: " + P.list.length + ", missing " + ids.filter((i) => !P.by[i]));
  for (const [k, l] of Object.entries(WANT)) for (const i of l.split(" ")) ok(P.by[i] && P.by[i].kind === k, i + " is of the kind " + k); }

// ======== names
const AR = /^[\u0621-\u064A ]+$/, FEM = ["sun", "boat", "pizza"];   // feminine with no ة: الشمس، المركب، البيتزا
for (const p of P.list) {
  ok(AR.test(p.name) && AR.test(p.many) && p.many !== p.name, p.id + ": name and plural in Arabic: " + p.name + " / " + p.many); ok(p.the === "ال" + p.name, p.id + ": «ال» before its name: " + p.the);
  ok(p.g === (/ة$/.test(p.name) || FEM.includes(p.id) ? 1 : 0), p.id + ": g " + p.g + " for " + p.name); ok(typeof p.draw === "function" && typeof p.shadow === "boolean", p.id + ": draw, shadow");
  ok((S.cry(flat(p.the + " بيقول إيه")) || undefined) === p.cry, p.id + ": its cry as in sure.js: " + p.cry + " / " + S.cry(flat(p.the + " بيقول إيه"))); }
ok(P.list.filter((p) => p.shadow).length >= 30, "30 known by their shadow: " + P.list.filter((p) => p.shadow).length);

// ======== words, matched as the games do: whole words in flat text, with or without ال / لل / و …
// (the lion's plural «أسود» is the colour black as well: he answers to «أسد» only)
const fits = (p, t) => new RegExp(" (?:و|ف|ب|ك)?(?:ال|لل)?(?:" + p.words + ") ").test(flat(t));
/** every plain thing a words source stands for: groups opened, \S* and look-aheads dropped */
const plain = (w) => { const out = []; let d = 0, s = ""; for (const x of w.replace(/\(\?!(?:[^()]|\([^()]*\))*\)/g, "") + "|") { if (x === "(") d++; if (x === ")") d--; if (x === "|" && !d) { out.push(s); s = ""; } else s += x; }
  return out.flatMap(function un(x) { const m = x.match(/\((?:\?:)?([^()]*)\)(\?)?/); return m ? m[1].split("|").concat(m[2] ? [""] : []).flatMap((y) => un(x.replace(m[0], y))) : [x.replace(/\\S\*/g, "").replace(/[+*?]/g, "")]; }); };
for (const p of P.list) {
  let re = null; try { re = new RegExp("^(?:" + p.words + ")$"); } catch (e) { /* said below */ } if (!ok(re, p.id + ": its words are no regex: " + p.words)) continue;
  const l = plain(p.words); ok(l.length >= 3 && new Set(l).size === l.length && l.every((x) => /^[ء-ي ]+$/.test(x) && !/[أإآةى]/.test(x) && !/^ال(?!م )/.test(x)), p.id + ": its words are plain, each once: " + l.filter((x, i) => l.indexOf(x) !== i || /[أإآةى]/.test(x) || !/^[ء-ي ]+$/.test(x)));
  for (const t of [p.name, p.the, p.id === "lion" ? "الأسدين" : p.many, "أنا شايفة " + p.name + " كبيرة", "دي " + p.the + "!", "و" + p.the, "بتاع لل" + p.name.replace(/^ال/, "")]) ok(fits(p, t), p.id + " answers to «" + t + "»");
  for (const q of P.list) if (q !== p) for (const t of [p.name, p.the, p.many, ...l]) ok(!fits(q, t), "«" + t + "» (" + p.id + ") fits " + q.id + " too"); }
// what children say all the time names nothing (black, seven, «give me», the bathroom, a name …)
for (const t of ["أسود", "أبيض", "أحمر", "أزرق", "أصفر", "أخضر", "برتقاني", "بمبي", "بني", "وردي", "دهبي", "واحد", "اتنين", "تلاتة", "أربعة", "خمسة", "ستة", "سبعة", "سبع", "تمانية", "تسعة", "عشرة", "أيوه", "لأ", "مش عارفة", "إيه ده", "أهو", "أهي", "هنا", "فوق", "تحت", "بس", "كمان", "تاني", "يلا", "هاتي", "عايزة الحمام",
  "عايزة أشرب", "كريم", "فيلم", "يا فريدة", "أنا كسبت", "دي صعبة", "مفيش", "كبيرة", "صغيرة", "حلوة أوي", "بابا", "ماما", "لعبة", "صورة", "كلبش", "ورق", "قطعة", "سمكري"]) for (const p of P.list) ok(!fits(p, t), "«" + t + "» is no " + p.id);
for (const [t, id] of [["دي القطقوطة", "cat"], ["كلبوبة!", "dog"], ["سيمبا", "lion"], ["أبو زلومة", "elephant"], ["الأرنوب", "rabbit"], ["بطوطة", "duck"], ["الفرخة", "rooster"], ["دي سمكة نيمو", "fish"], ["ضفضعة", "frog"], ["سفينة الفضاء", "rocket"], ["مركبة فضائية", "rocket"], ["سفينة", "boat"], ["آيس كريم", "icecream"], ["كاب", "hat"], ["كوتشي", "shoe"],
  ["شاي", "cup"], ["بلالين", "balloon"], ["النور", "lamp"], ["عجل", "bike"], ["نظارة", "glasses"], ["قلم رصاص", "pencil"]]) ok(P.list.filter((p) => fits(p, t)).map((p) => p.id).join() === id, "«" + t + "» = " + id + ": " + P.list.filter((p) => fits(p, t)).map((p) => p.id));

// ======== the pictures
(async () => {
  const { chromium } = require("playwright"), b = await chromium.launch(), errs = []; let got = [], alike = [];
  try {
    const page = await open(b, errs);
    got = await page.evaluate(() => {
      const cv = document.getElementById("fx"), x = cv.getContext("2d"), K = FaridaMoves.k, Z = 4, N = 560, M = N / 2, B = M - 50 * Z, E = M + 50 * Z, asked = new Set(), k = new Proxy(K, { get: (o, p) => { if (["u", "W", "H", "f"].includes(p)) asked.add(p); return o[p]; } }), res = [];
      const clear = () => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); }, u = (v) => +((v - M) / Z).toFixed(1);
      /** drawn with room all round its box and no clip: where it is, how much of it, how far outside, what is in the corners */
      const look = (p, ms) => { clear(); x.globalAlpha = 1; x.setTransform(Z, 0, 0, Z, M, M); const r = { ms, err: "" }; try { p.draw(k, ms); } catch (e) { r.err = String(e && e.message || e); }
        const t = x.getTransform(); r.kept = t.a === Z && t.b === 0 && t.e === M && t.f === M && x.globalAlpha === 1 && x.globalCompositeOperation === "source-over";
        x.setTransform(1, 0, 0, 1, 0, 0); const d = x.getImageData(0, 0, N, N).data; let x0 = N, y0 = N, x1 = 0, y1 = 0, in_ = 0, out = 0, cor = 0, h = 0, dark = 0, light = 0; const cols = new Set(), C = 5 * Z;
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = (j * N + i) * 4, a = d[q + 3]; if (!a) continue; h = (h * 31 + d[q] + d[q + 1] * 3 + d[q + 2] * 7 + a + i + j * 2) | 0; if (a > 24) { x0 = Math.min(x0, i); x1 = Math.max(x1, i + 1); y0 = Math.min(y0, j); y1 = Math.max(y1, j + 1); }
          if (a > 8 && (i < B || i >= E || j < B || j >= E)) out++; if ((i < B + C || i >= E - C) && (j < B + C || j >= E - C)) cor = Math.max(cor, a); if (a > 128) { in_++; if (!(q % 28)) cols.add((d[q] >> 4) * 256 + (d[q + 1] >> 4) * 16 + (d[q + 2] >> 4));
            if (Math.max(Math.abs(d[q] - 15), Math.abs(d[q + 1] - 23), Math.abs(d[q + 2] - 48)) > 70) dark++; if (Math.max(Math.abs(d[q] - 253), Math.abs(d[q + 1] - 241), Math.abs(d[q + 2] - 220)) > 60) light++; } }
        x.fillStyle = "#000"; x.fillRect(0, 0, N, N); const e = x.getImageData(0, 0, N, N).data; r.clip = [3, (N * N - 1) * 4 + 3, (M * N + M) * 4 + 3, (N - 1) * 4 + 3].some((q) => e[q] !== 255); clear();
        return Object.assign(r, { box: [u(x0), u(y0), u(x1), u(y1)], full: in_ / (1e4 * Z * Z), out, cor, h, cols: cols.size, dark: dark / in_, light: light / in_ }); };
      for (const p of FaridaPics.list) res.push({ id: p.id, one: look(p, 0), again: look(p, 0).h, none: look(p).h, more: [430, 900, 1700, 2600, 3620, 9990, 777777].map((ms) => look(p, ms)) });
      return res.map((r) => Object.assign(r, { asked: [...asked] })); });
    // two shadows that look the same would make «whose shadow?» unfair: how much of two of them lies on each other
    alike = await page.evaluate(() => { const l = FaridaPics.list.filter((p) => p.shadow), N = 60, m = l.map((p) => { const o = one(p.id, 240, 0), s = document.createElement("canvas"); s.width = s.height = N; const x = s.getContext("2d"); x.drawImage(o, 0, 0, N, N); return x.getImageData(0, 0, N, N).data; }), r = [];
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { let a = 0, o = 0; for (let q = 3; q < m[i].length; q += 4) { const u = m[i][q] > 120, v = m[j][q] > 120; if (u && v) a++; if (u || v) o++; } r.push([l[i].id, l[j].id, a / o]); } return r.sort((x, y) => y[2] - x[2]); });
  } catch (e) { errs.push(String(e && e.stack || e)); } finally { await b.close(); }
  ok(!errs.length, "the page: " + [...new Set(errs)].join(" / ")); ok(got.length === 52, "all of them were drawn: " + got.length); ok(!got.length || !got[0].asked.length, "a picture asked for the page: k." + (got[0] || { asked: [] }).asked);
  for (const g of got) { const o = g.one, [x0, y0, x1, y1] = o.box, w = x1 - x0, h = y1 - y0;
    for (const m of [o, ...g.more]) { ok(!m.err, g.id + " at " + m.ms + ": " + m.err); ok(m.kept && !m.clip, g.id + " at " + m.ms + " leaves the canvas as it was"); ok(!m.out, g.id + " at " + m.ms + " goes out of its box: " + m.box + " (" + m.out + " points)"); ok(m.cor <= 8, g.id + " at " + m.ms + ": its corners are clear");
      ok(Math.abs(m.full / o.full - 1) < (g.id === "butterfly" ? .22 : .12) && m.box.every((v, i) => Math.abs(v - o.box[i]) < (g.id === "butterfly" ? 10 : 6)), g.id + " at " + m.ms + " is as whole as at 0: " + (m.full / o.full).toFixed(2) + " " + m.box + " / " + o.box); }
    ok(Math.max(w, h) >= 76 && Math.max(w, h) <= 96 && Math.min(w, h) >= 46, g.id + " fills about 84 x 84: " + w.toFixed(1) + " x " + h.toFixed(1)); ok(Math.abs(x0 + x1) / 2 < 4.5 && Math.abs(y0 + y1) / 2 < 3, g.id + " is in the middle: " + ((x0 + x1) / 2).toFixed(1) + ", " + ((y0 + y1) / 2).toFixed(1));
    ok(o.full > .16 && o.full < .72, g.id + " is not empty and not a full square: " + o.full.toFixed(2)); ok(o.cols >= 8, g.id + " has light and shade: " + o.cols + " colours"); ok(o.dark > .5 && o.light > .2, g.id + " is seen on dark and on light: " + o.dark.toFixed(2) + " / " + o.light.toFixed(2));
    ok(g.again === o.h && g.none === o.h, g.id + " is the same picture each time"); }
  for (const [a, b, q] of alike) ok(q < .86, "the shadows of " + a + " and " + b + " are too alike: " + q.toFixed(2));
  if (process.argv.includes("-v")) { for (const g of got) console.log(g.id.padEnd(11), g.one.box.join(" ").padEnd(26), "full " + g.one.full.toFixed(2), "colours " + g.one.cols, "dark " + g.one.dark.toFixed(2), "light " + g.one.light.toFixed(2), g.more.some((m) => m.h !== g.one.h) ? "" : "still"); console.log("shadows most alike: " + alike.slice(0, 8).map((x) => x[0] + "/" + x[1] + " " + x[2].toFixed(2)).join(" · ")); }
  for (const x of bad.slice(0, 60)) console.log(" - " + x);
  console.log(bad.length ? bad.length + " of " + n + " failed" : "no errors (" + n + " checks, " + P.list.length + " things, " + P.list.filter((p) => p.shadow).length + " known by their shadow)"); process.exit(bad.length ? 1 : 0);
})();
