// Farida build 97: hide and seek with her camera. He said (Dec 24, 10:45): «فلعبه استغمايه المفروض فريده تغمض عنيها عالتابلت (انيميشن) / لكن فالحقيقه الكاميرا شغاله و بترصد
// الاطفال فين استخبوا و تقولهم». On the screen her eyes are shut behind her hands and she counts (seek-view.js); in truth the front camera looks on, here on the tablet only:
//   1. what MOVES, eight times a second, in a picture of 64 x 48 greys (senses.js gives it): whoever runs becomes a track, the way they went;
//   2. once a second a small model (vendor/room-w8.onnx, faces-worker.js op «room») says what stands where: a curtain, a sofa, a door, a person. All of them together: the map of the room;
//   3. when she has counted: where each track ended: out at the side of the picture, through a door, behind or under the thing that stands there, or still to be seen.
// No picture leaves the tablet and none is kept: names of things and places in numbers, gone with the round. What stays is the sentence she says of it, as of any talk.
//   begin(t), frame(greys, t), room({label, score, person}, t), where(t) → [{k: what, side, x, y (where her eyes look, -1..1), sure, seen, who (one child = one name here: "s0", "w1")}], the surest
//   first; stop(). Pure numbers (seek_test.js). For the game (games.js «hide»), the camera and the model joined to them, at the end of the file:
//   watch() a round begins · look() → {l: where(), cam: she could see the room, map: she knows what stands in it}, she follows nobody any more · done() the game is over
(function (W) {
  "use strict";
  const FW = 64, FH = 48, N = FW * FH, { abs, max, min, hypot, round } = Math;
  // what the model calls the things of a room (ADE20K's numbers) → what a child hides behind. A window, a fridge, stairs are no hiding place she would name (games.js DANGER)
  const KIND = { 18: "curtain", 63: "curtain", 14: "door", 58: "door", 23: "sofa", 30: "sofa", 19: "chair", 75: "chair", 97: "chair", 15: "table", 64: "table", 33: "desk", 7: "bed", 131: "blanket", 17: "plant",
    10: "cabinet", 35: "cabinet", 44: "cabinet", 62: "cabinet", 24: "cabinet" }, PERSON = 12;
  const WEIGHT = { curtain: 1.3, door: 1, sofa: 1.2, chair: 1.1, table: 1.15, desk: 1.1, bed: 1, blanket: .7, plant: 1, cabinet: .75 }, LIKES = ["curtain", "sofa", "door", "table", "bed", "chair", "desk", "plant", "cabinet"];
  const LONG = 180000, OLD = 8000;   // no round lasts so long: a watch that nobody ended ends itself · older than this a look says nothing of who is there NOW
  const S = { on: false, t0: 0, prev: null, tracks: [], hot: new Float32Array(N), votes: null, looks: [], n: 0, rooms: 0, jolt: 0, id: 0 };
  const hist = new Int32Array(511), mask = new Uint8Array(N), stack = new Int32Array(N);

  function begin(t) { S.on = true; S.t0 = S.t = t; S.prev = null; S.tracks = []; S.hot.fill(0); S.votes = new Map(); S.looks = []; S.n = S.rooms = S.jolt = 0; S.id = 0; }
  function stop() { S.on = false; S.prev = null; S.tracks = []; S.votes = null; S.looks = []; }

  // ================= what moves
  function frame(g, t) {
    if (!S.on) return; if (t - S.t0 > LONG) return done(); const p = S.prev, dt = min(.5, (t - (S.tp || t)) / 1000) || .12; S.prev = g; S.tp = S.t = t; S.n++; if (!p || p.length !== N) return;
    // the camera turns its own light up and down when somebody big comes or leaves: the change that most of the picture shares is no movement, and what trembles everywhere is its noise
    hist.fill(0); for (let i = 0; i < N; i++) hist[g[i] - p[i] + 255]++; let c = 0, med = 0; for (; med < 511; med++) if ((c += hist[med]) >= N / 2) break; c = hist[med]; let mad = 0; while (c < N / 2 && mad < 255) { mad++; c += (hist[med - mad] || 0) + (hist[med + mad] || 0); }
    const thr = max(11, 5 + mad * 5), k = min(1, dt / 2.5); med -= 255; let n = 0;
    for (let i = 0; i < N; i++) { const m = abs(g[i] - p[i] - med) > thr ? 1 : 0; S.hot[i] += (m - S.hot[i]) * k; mask[i] = m && S.hot[i] < .42 ? 1 : 0; n += mask[i]; }   // (a television, a fan, somebody who dances on the spot: always moving, going nowhere)
    if (n > N * .5) { S.jolt = t; return; }   // (the light went on or off, the tablet was moved)
    if (n) link(join(blobs()), t, dt);
  }
  /** cells that moved, two apart at the most, are one thing */
  function blobs() {
    const l = []; for (let i = 0; i < N; i++) { if (mask[i] !== 1) continue; let top = 0; stack[top++] = i; mask[i] = 2; const b = { x0: FW, y0: FH, x1: 0, y1: 0, n: 0, sx: 0, sy: 0 };
      while (top) { const j = stack[--top], x = j % FW, y = (j / FW) | 0; b.n++; b.sx += x; b.sy += y; if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y;
        for (let yy = max(0, y - 2); yy <= min(FH - 1, y + 2); yy++) for (let xx = max(0, x - 2); xx <= min(FW - 1, x + 2); xx++) { const q = yy * FW + xx; if (mask[q] === 1) { mask[q] = 2; stack[top++] = q; } } }
      if (b.n >= 3) l.push(b); } return l;
  }
  /** a head, a pair of legs and the plain shirt between them, which shows no change: one above the other = one */
  function join(l) {
    l.sort((a, b) => b.n - a.n); for (let i = 0; i < l.length; i++) for (let j = l.length - 1; j > i; j--) { const a = l[i], b = l[j], over = min(a.x1, b.x1) - max(a.x0, b.x0) + 1, gapY = max(a.y0, b.y0) - min(a.y1, b.y1), gapX = -over;
      const ha = a.y1 - a.y0 + 1, hb = b.y1 - b.y0 + 1, sameH = -gapY >= .5 * min(ha, hb) && gapX < .4 * max(ha, hb);   // (somebody close and big: only the two edges of the body show a change)
      if ((over >= .4 * min(a.x1 - a.x0 + 1, b.x1 - b.x0 + 1) && gapY < 9) || (gapX < 3 && gapY < 3) || sameH) { a.x0 = min(a.x0, b.x0); a.x1 = max(a.x1, b.x1); a.y0 = min(a.y0, b.y0); a.y1 = max(a.y1, b.y1); a.n += b.n; a.sx += b.sx; a.sy += b.sy; l.splice(j, 1); j = l.length; } }
    return l.filter((b) => b.n >= 4).map((b) => ({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, n: b.n, x: b.sx / b.n, y: (b.y0 + b.y1) / 2 }));
  }
  const side = (b) => (b.x0 <= 1 ? "l" : b.x1 >= FW - 2 ? "r" : ""), last = (k) => k.a[k.a.length - 1];
  /** each thing that moves now belongs to the track that was nearest; somebody who stood still goes on from where they stood; who went out at a side comes back in there */
  function link(l, t, dt) {
    const free = S.tracks.slice(); for (const b of l) {
      let best = null, d0 = 1e9; for (const k of free) { const e = last(k), age = (t - e.t) / 1000, h = max(b.y1 - b.y0, b.x1 - b.x0, 4), px = e.x + k.vx * min(age, .3), py = e.y + k.vy * min(age, .3);
        const d = hypot(b.x - px, (b.y - py) * .8), gate = age < 1.2 ? 5 + h * .45 + 45 * min(age, .3) : 6 + h * .5; if (d < gate && d - (age < 1.2 ? 4 : 0) < d0) { d0 = d - (age < 1.2 ? 4 : 0); best = k; } }
      if (!best) { const s = side(b), was = s && free.filter((k) => k.out === s && t - last(k).t > 300).sort((a, c) => last(c).t - last(a).t)[0]; if (was) best = was; }
      if (!best) { if (b.n < 5) continue; best = { id: ++S.id, a: [], vx: 0, vy: 0, out: "", big: 0 }; S.tracks.push(best); if (S.tracks.length > 24) S.tracks.shift(); }
      const i = free.indexOf(best); if (i >= 0) free.splice(i, 1); const e = last(best);
      if (e) { const q = max(.05, (t - e.t) / 1000); if (q < .6) { best.vx += ((b.x - e.x) / q - best.vx) * .5; best.vy += ((b.y - e.y) / q - best.vy) * .5; } else best.vx = best.vy = 0; }
      best.a.push({ t, x: b.x, y: b.y, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, n: b.n }); if (best.a.length > 400) best.a.splice(0, 100); best.big = max(best.big, b.y1 - b.y0 + 1); const s = side(b); best.out = s && (abs(best.vx) < 3 || (s === "l" ? best.vx < 0 : best.vx > 0)) ? s : "";
    }
  }

  // ================= what stands where
  /** one look of the model: every cell votes for what it is, a person never (they go away); and who is to be seen now */
  function room(r, t) {
    if (!S.on || !r || !r.label) return; S.rooms++; const { label, score, person } = r;
    for (let i = 0; i < N; i++) { const c = label[i] | 0; if (c === PERSON || person[i] > .35 || c < 0) continue; let v = S.votes.get(c); if (!v) S.votes.set(c, (v = new Float32Array(N))); v[i] += max(.05, score[i]); }
    for (let i = 0; i < N; i++) mask[i] = person[i] > .5 ? 1 : 0; S.looks.push({ t, l: blobs().filter((b) => b.n >= 5) }); if (S.looks.length > 40) S.looks.splice(1, 1);
  }
  const best = (i) => { let c = -1, v = 0; for (const [k, a] of S.votes) if (a[i] > v) { v = a[i]; c = k; } return c; };
  /** the hiding things in this part of the picture, the likeliest first: [{k, n, x, y}] */
  function things(x0, y0, x1, y1) {
    const m = {}; x0 = max(0, round(x0)); y0 = max(0, round(y0)); x1 = min(FW - 1, round(x1)); y1 = min(FH - 1, round(y1)); let all = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { all++; const k = KIND[best(y * FW + x)]; if (!k) continue; const o = m[k] || (m[k] = { k, n: 0, sx: 0, sy: 0 }); o.n++; o.sx += x; o.sy += y; }
    return Object.values(m).filter((o) => o.n >= max(4, all * .07)).map((o) => ({ k: o.k, n: o.n, w: o.n * WEIGHT[o.k] / max(1, all), x: o.sx / o.n, y: o.sy / o.n })).sort((a, b) => b.w - a.w);
  }

  /** the things round the place where somebody was last seen, the nearer the more they count: [{k, w}] (w = how much of that place it is) */
  function round1(e, h) {
    const m = {}, sx = max(3, (e.x1 - e.x0) * .3), sy = max(6, h * .5); let all = 0;
    for (let y = max(0, round(e.y - sy * 2.6)), y1 = min(FH - 1, round(e.y + sy * 2.6)); y <= y1; y++) for (let x = max(0, round(e.x - sx * 2.6)), x1 = min(FW - 1, round(e.x + sx * 2.6)); x <= x1; x++) {
      const dx = (x - e.x) / sx, dy = (y - e.y) / sy, q = Math.exp(-(dx * dx + dy * dy) / 2); all += q; const k = KIND[best(y * FW + x)]; if (k) m[k] = (m[k] || 0) + q; }
    return Object.keys(m).map((k) => ({ k, w: m[k] * WEIGHT[k] / max(1e-6, all) })).filter((o) => o.w > .06).sort((a, b) => b.w - a.w);
  }

  // ================= where they are
  const eye = (x, y) => ({ x: max(-1, min(1, -(x / (FW - 1) * 2 - 1))), y: max(-1, min(1, (y / (FH - 1) * 2 - 1) * .7)) });   // (a picture of who stands before her is turned round: its right is the left of the screen)
  /** the last part of a way: what moved in its last .7 s */
  function tail(k, ms) { const e = last(k), l = k.a.filter((p) => e.t - p.t <= (ms || 700)); return { t: e.t, x0: min(...l.map((p) => p.x0)), y0: min(...l.map((p) => p.y0)), x1: max(...l.map((p) => p.x1)), y1: max(...l.map((p) => p.y1)), e }; }
  /** how far somebody went in the picture. Straight away from her nobody goes sideways: they get smaller, and their feet come up */
  function travel(k) {
    let hs = 0; const l = k.a.filter((p) => { const q = p.y1 - p.y0 + 1; if (q < hs * .35) return false; hs = q; return true; });   // (a hand of somebody who sits there is no body that went there)
    let d = 0, h = 0, foot = 0; const a = l[0], e = l[l.length - 1]; for (const p of l) { d = max(d, hypot(p.x - a.x, p.y - a.y), hypot(p.x - e.x, p.y - e.y)); const q = p.y1 - p.y0 + 1; if (q > h) { h = q; foot = p.y1; } }
    const z = tail(k, 400), less = min(h - (z.y1 - z.y0 + 1), (foot - z.y1) * 1.6); return less >= 9 ? hypot(d, less) : d;
  }
  /** the ways that somebody went: the pieces of one body put together, a way that was lost and found again joined, the crumbs left out. The longest first, two at the most */
  function movers() {
    const at = (k, t) => { let b = k.a[0]; for (const p of k.a) { if (p.t > t) break; b = p; } return b; };
    let l = S.tracks.filter((k) => k.a.length >= 3).map((k) => ({ a: k.a, out: k.out, big: k.big })).sort((a, b) => a.a[0].t - b.a[0].t);
    for (let again = true; again;) { again = false; for (let i = 0; i < l.length && !again; i++) for (let j = 0; j < l.length && !again; j++) { if (i === j) continue; const p = l[i], q = l[j], p1 = last(p), q0 = q.a[0], q1 = last(q);
      // q went along with p, near it: a part of the same body
      if (q0.t >= p.a[0].t - 300 && q1.t <= p1.t + 500 && p.a.length >= q.a.length) { let d = 0; for (const o of q.a) { const m = at(p, o.t); d += max(0, abs(o.x - m.x) - (m.x1 - m.x0) / 2) + max(0, abs(o.y - m.y) - (m.y1 - m.y0) / 2) * .6; } if (d / q.a.length < 5) { l.splice(j, 1); again = true; } continue; }
      // q goes on where p was lost
      if (q0.t >= p1.t - 250 && q0.t - p1.t < 2600 && !(p.out && !q.a.some((o) => side(o) === p.out))) { const g = hypot(q0.x - p1.x, (q0.y - p1.y) * .8); if (g < 7 + (p1.y1 - p1.y0) * .4) { l[i] = { a: p.a.concat(q.a.filter((o) => o.t > p1.t)), out: q.out, big: max(p.big, q.big) }; l.splice(j, 1); again = true; } } } }
    l = l.filter((k) => k.a.length >= 5 && travel(k) >= 9).map((k) => Object.assign(k, { way: travel(k) * Math.sqrt(k.big) })).sort((a, b) => b.way - a.way); if (!l.length) return [];
    return l.filter((k) => k.way > l[0].way * .45).slice(0, 2).map((k, i) => Object.assign(k, { main: !i }));
  }
  /** was somebody there already when the game began (in the first looks, before anybody had gone anywhere)? They sit there, they don't play */
  const sits = (b) => { const l = S.looks.slice(0, max(2, S.looks.length - 3)), here = l.map((q) => q.l.some((o) => abs((o.x0 + o.x1) / 2 - (b.x0 + b.x1) / 2) < 4 && abs(o.y0 - b.y0) < 5)); return l.length > 1 && (here[0] || here[1]) && here.filter(Boolean).length >= max(2, l.length * .4); };
  function where(t) {
    if (!S.votes) return []; const out = [], put = (o) => { const f = out.find((q) => q.k === o.k && q.side === o.side && hypot(q.x - o.x, q.y - o.y) < .35); if (f) { if (o.sure > f.sure) Object.assign(f, o); } else out.push(o); };
    // who can be seen now (in two of the last three looks): the one who went there. Nobody went anywhere = whoever is there
    // Moving on the spot is no way anybody went, and whoever stood there before the way came to them is somebody else
    const L = S.looks.slice(-3).filter((q) => !(t - q.t > OLD)), now = L.length ? L[L.length - 1] : null, sat = now ? now.l.filter(sits) : [], within = (p, b, dx, dy) => p.x > b.x0 - dx && p.x < b.x1 + dx && p.y > b.y0 - dy && p.y < b.y1 + dy;
    const went = movers().filter((k) => !(now && now.l.some((b) => k.a.every((p) => within(p, b, 4, 5))))), seen = [];
    const since = (b) => { let t0 = now.t, miss = 0; for (let i = S.looks.length - 2; i >= 0 && miss < 2; i--) { if (S.looks[i].l.some((o) => abs((o.x0 + o.x1) / 2 - (b.x0 + b.x1) / 2) < 6 && abs((o.y0 + o.y1) / 2 - (b.y0 + b.y1) / 2) < 7)) { t0 = S.looks[i].t; miss = 0; } else miss++; } return t0; };
    const ends = (b) => went.some((k) => { let i = k.a.length; while (i > 0 && within(k.a[i - 1], b, 6, 8)) i--; return i < k.a.length && since(b) > k.a[i].t - 900; });
    if (now) for (const b of now.l) {
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, sit = sat.includes(b); if (L.length > 1 && !L.slice(0, -1).some((q) => q.l.some((o) => abs((o.x0 + o.x1) / 2 - cx) < 6 && abs((o.y0 + o.y1) / 2 - cy) < 7))) continue; if (sit && (went.length || now.l.length > 1)) continue;
      const h = b.y1 - b.y0 + 1, who = "s" + seen.length, th = things(b.x0 - 2, b.y0, b.x1 + 2, b.y1 + 1)[0], v = eye(cx, cy); seen.push(b); const front = h >= 28 && b.y1 >= FH - 4;
      put({ k: front ? "front" : th && th.n >= b.n * .35 ? th.k : "there", side: "", x: v.x, y: v.y, sure: (ends(b) || (!went.length && (front || !sit)) ? .92 : sit ? .5 : .45) * (b.n >= 12 ? 1 : .85), seen: true, who }); }
    // where each way ended
    went.forEach((k, i) => {
      const z = tail(k), e = z.e, v = eye(e.x, e.y), who = "w" + i; if (seen.some((b) => e.x > b.x0 - 4 && e.x < b.x1 + 4 && e.y > b.y0 - 5 && e.y < b.y1 + 5)) return;   // (they stand there still: said above)
      const s = k.out, w = k.main ? 1 : .8; if (s) {   // out of the picture
        const col = s === "l" ? 0 : FW - 7, d = things(col, z.y0 - 2, col + 6, z.y1 + 2).find((o) => o.k === "door"), near = e.y1 - e.y0 + 1 >= 30 && e.y1 >= FH - 4; put({ k: d ? "door" : near ? "near" : "side", side: s === "l" ? "r" : "l", x: s === "l" ? 1 : -1, y: v.y * .5, sure: .8 * w, who }); return; }
      const l = round1(e, z.y1 - z.y0 + 1); if (!l.length) { put({ k: "spot", side: "", x: v.x, y: v.y, sure: .5 * w, who }); return; }
      put({ k: l[0].k, side: "", x: v.x, y: v.y, sure: (.35 + min(.45, (l[0].w - (l[1] ? l[1].w * .5 : 0)) * .8)) * w, who }); if (l[1] && l[1].w > .3 * l[0].w) put({ k: l[1].k, side: "", x: v.x, y: v.y, sure: .34 * w, who });
    });
    // what else there is to hide behind in this room
    for (const k of LIKES) { if (out.some((o) => o.k === k)) continue; const l = things(0, 0, FW - 1, FH - 1).find((o) => o.k === k); if (l && l.n >= 40) { const v = eye(l.x, l.y); put({ k, side: "", x: v.x, y: v.y, sure: .2 }); } }
    return out.sort((a, b) => b.sure - a.sure);
  }

  // ================= joined to her camera, the model and the game
  const H = { looks: 0, ms: 0, saw: 0, sure: 0, no: "" }, clock = () => W.performance.now(); let run = 0, freeAt = 0;
  /** a round begins: from now on she follows who goes where. false = she has no camera now (the game goes on by guessing) */
  function watch() {
    clearTimeout(freeAt); const s = W.Senses; if (!s || s.cam !== "on") { H.no = "cam"; quit(); return false; }
    H.no = ""; begin(clock()); s.watch = frame; looks(++run); return true;
  }
  /** the room, looked at again and again till the round is over: a rest between two looks as long as the look itself and more (her face, the faces and her voice need the tablet too) */
  async function looks(id) {
    for (let bad = 0, slow = 0; run === id && S.on;) {
      const t = clock(); if (t - S.t0 > LONG) return done(); let r = null; try { r = W.Faces && W.Faces.room ? await W.Faces.room() : null; } catch (e) { const m = String((e && e.message) || e); H.no = /memory/.test(m) ? "mem" : "err"; if (H.no === "mem" || ++bad >= 3) { if (W.FaridaDiag && W.FaridaDiag.add) W.FaridaDiag.add("hide and seek: her map of the room", m); return; } }
      if (run !== id || !S.on) return; if (r && r.label) { room(r, r.at); H.looks++; H.ms = round(r.ms); H.no = ""; slow = r.ms > 3000 ? slow + 1 : 0; if (slow > 1 || r.ms > 8000) { H.no = "slow"; return; } }   // (what this tablet can't do beside her faces it leaves: who moves is still seen)
      const took = clock() - t; await new Promise((ok) => setTimeout(ok, max(300, 1200 - took, took * .6)));
    }
  }
  function quit() { run++; if (W.Senses && W.Senses.watch === frame) W.Senses.watch = null; stop(); }
  /** the model's memory is given back a while later: the next round may begin right away */
  function free(ms) { clearTimeout(freeAt); freeAt = setTimeout(() => { if (!S.on && W.Faces && W.Faces.roomFree) W.Faces.roomFree(); }, ms); }
  /** she has counted: where they are */
  function look() {
    const lum = W.Senses ? W.Senses.lum : -1, cam = S.on && S.n > 15 && !(lum >= 0 && lum < 10), l = cam ? where(clock()) : [], map = cam && S.rooms > 0; quit(); free(45000); if (!cam && !H.no) H.no = "dark";
    const best = l.find((o) => o.who != null && o.sure >= .3); if (best) { H.saw++; if (best.sure >= .6) H.sure++; } return { l, cam, map };
  }
  function done() { quit(); free(5000); }

  const X = W.FaridaSeek = { FW, FH, KIND, S, H, begin, stop, frame, room, where, things, movers, watch, look, done, _tail: tail, _travel: travel, get on() { return S.on; },
    /** her camera's part of `hid`: looks at the room . ms of one . rounds somebody was seen to go or to hide . places said for sure . why it couldn't look */
    hb: () => [H.looks, H.ms || "-", H.saw, H.sure, H.no || "-"].join(".") };
})(typeof window === "undefined" ? globalThis : window);
