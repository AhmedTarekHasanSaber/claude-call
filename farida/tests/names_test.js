// node farida/tests/names_test.js: no two functions of one file carry the same name in the same place. JavaScript takes the last one
// without a word: Dec 23 a new houseAsk (a request sent to the house) hid the old one (her answers with no internet), and only a page
// test that takes minutes showed it.
"use strict"; const fs = require("fs"), path = require("path"), A = path.join(__dirname, "..", "app", "src", "main", "assets"), W = path.join(__dirname, "..", "..", "web", "app");
const files = fs.readdirSync(A).filter((f) => /\.js$/.test(f)).map((f) => path.join(A, f)).concat(["live.js", "voice-core.js"].map((f) => path.join(W, f))); let n = 0; const bad = [];
for (const f of files) {
  const seen = new Map(), open = [];   // the names of each block, by how far it is indented (these files are written two spaces a level)
  fs.readFileSync(f, "utf8").split("\n").forEach((l, i) => {
    const d = l.search(/\S/); if (d < 0) return; while (open.length && open[open.length - 1] > d) { const k = open.pop(); seen.delete(k); }
    const m = l.match(/^\s*(?:async )?function\*? (\w+)\s*\(/); if (!m) return; if (open[open.length - 1] !== d) { open.push(d); seen.set(d, new Map()); }
    const s = seen.get(d); n++; if (s.has(m[1])) bad.push(path.basename(f) + ":" + (i + 1) + " " + m[1] + " is already at line " + s.get(m[1])); s.set(m[1], i + 1);
  });
}
// … and no statement was swallowed by a comment put before it on its line (Dec 23: «// what these are S.hangs = 0;», a count that was never a number)
for (const f of files) fs.readFileSync(f, "utf8").split("\n").forEach((l, i) => { const m = /[;{}]\s*\/\/(?!.*["'`]\s*[+,)]).*[^\s«(`"'] [A-Za-z_$][\w.$]* = [^=;]+;\s*$/.exec(l); n++; if (m) bad.push(path.basename(f) + ":" + (i + 1) + " a statement inside a comment: " + l.slice(-70)); });
for (const b of bad) console.log(" - " + b); console.log(bad.length ? bad.length + " of " + n + " failed" : "no errors (" + n + " functions and lines)"); process.exit(bad.length ? 1 : 0);
