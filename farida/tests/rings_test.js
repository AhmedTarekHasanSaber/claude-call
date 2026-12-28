// node farida/tests/rings_test.js: the internet's ring is out of her biggest day (build 150; none known: the next whole giga, 149; his words are in rings.js)
"use strict"; const fs = require("fs"), path = require("path"), A = path.join(__dirname, "..", "app", "src", "main", "assets"), W = {}; new Function("window", fs.readFileSync(path.join(A, "rings.js"), "utf8"))(W);
const M = 1048576, bad = []; let n = 0; for (const [mb, k] of [[0, 0], [512, .5], [900, .879], [1024, 1], [1228.8, .6], [2048, 1], [2560, .833], [-5, 0]]) { n++; const g = W.FaridaRings.ofGiga(mb * M); if (Math.abs(g - k) > .002) bad.push(mb + " MB: " + g + ", not " + k); }
for (const [b, top, k] of [[300, 1200, .25], [1200, 1200, 1], [1500, 1200, 1], [512, 0, .5], [0, 900, 0]]) { n++; const g = W.FaridaRings.ofTop(b * M, top * M); if (Math.abs(g - k) > .002) bad.push(b + " of the biggest " + top + ": " + g + ", not " + k); }   // build 150: full = her biggest day
n++; if (!/FaridaRings\.ofTop\(b, top\)/.test(fs.readFileSync(path.join(A, "office.js"), "utf8"))) bad.push("office.js uses it");
console.log(bad.length ? bad.join("\n") : "no errors (" + n + " checks)"); process.exit(bad.length ? 1 : 0);
