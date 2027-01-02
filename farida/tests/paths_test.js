// node farida/tests/paths_test.js: every address of the house the page asks for is one her app lets through (MainActivity.java
// MINE / POSTS) and the NAS knows (home-agent/agent.py). Dec 22: farida/think, farida/name, farida/heard and the cameras'
// stills were missing in the app's lists: refused by her own app with a 403 nobody saw. Prints «no errors», exits 0.
"use strict";
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..", ".."), A = path.join(R, "farida/app/src/main/assets");
const fails = []; let n = 0; const ok = (c, what) => { n++; if (!c) fails.push(what); };
const java = fs.readFileSync(path.join(R, "farida/app/src/main/java/com/claudecall/farida/MainActivity.java"), "utf8"), nas = fs.readFileSync(path.join(R, "home-agent/agent.py"), "utf8");
const list = (nm) => { const m = java.match(new RegExp("String\\[\\] " + nm + " = \\{([^}]*)\\}")); return m ? m[1].match(/"[^"]+"/g).map((x) => x.slice(1, -1)) : []; };
const MINE = list("MINE"), POSTS = list("POSTS"); ok(MINE.length > 5 && POSTS.length > 5, "the app's two lists are read");
const OPEN = ["farida/home.json"];   // no key: her clock's weather, her updates
const gets = new Map(), posts = new Map(); const add = (m, k, f) => { if (!m.has(k)) m.set(k, f); };
for (const f of fs.readdirSync(A).filter((x) => x.endsWith(".js"))) {
  const s = fs.readFileSync(path.join(A, f), "utf8").split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n");
  for (const m of s.matchAll(/["'`]nas\/(\/?farida\/[a-z_]+(?:\.json|\/)?)/g)) add(gets, m[1], f);
  for (const m of s.matchAll(/nasGet\(["'`](\/?farida\/[a-z_]+(?:\.json|\/)?)/g)) add(gets, m[1], f);
  for (const m of s.matchAll(/[nN]asPost\(["'`](\/?[a-z]+\/[a-z_]+)/g)) add(posts, m[1], f);
  for (const m of s.matchAll(/\bpost\(["'`](\/?farida\/[a-z_]+)/g)) add(posts, m[1], f);
}
ok(gets.size >= 9 && posts.size >= 8, "the page's own addresses are found: " + [...gets.keys()] + " | " + [...posts.keys()]);
for (const [g, f] of gets) ok(OPEN.includes(g) || MINE.some((m) => g.startsWith(m)), "GET " + g + " (" + f + ") goes without her key: the house refuses it. Add it to MINE");
for (const [p, f] of posts) ok(POSTS.includes(p), "POST " + p + " (" + f + ") is refused by her own app. Add it to POSTS");
for (const m of MINE) ok(nas.includes('"/' + m) || nas.includes("/" + m.replace(/\/$/, "")), "the house knows " + m);
const took = (nas.match(/if p not in \(("\/farida\/cmd"[^)]*)\)/) || ["", ""])[1].match(/"[^"]+"/g) || []; ok(took.length > 8, "the house's own list of POSTs is read");
const OWN = ["farida/diag", "farida/meet", "farida/meet/piece", "farida/over"];   // these go from Java itself: her report (Diag), a meeting's sound (Meet, build 85), «something is over me» (Front)
for (const t of took.map((x) => x.slice(2, -1))) ok(OWN.includes(t) || POSTS.includes(t), "the house takes POST " + t + ", her app doesn't let it out");
ok(POSTS.includes("farida/carmsg") && MINE.includes("farida/carmsg/") && nas.includes('p == "/farida/carmsg"'), "his words from the car go out, and his voice comes in");
if (fails.length) { console.log("FAIL\n- " + fails.join("\n- ")); process.exit(1); }
console.log("no errors (" + n + " checks)");
