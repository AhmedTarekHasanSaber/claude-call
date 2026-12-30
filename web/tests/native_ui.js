// Dec 30 (he said «أي ابديت مش محتاج … يتعمل في الواجهة … بس الحاجات الضرورية جدا جدا APK»): web/app/native.json changes the phone
// app's native words and numbers with no APK. Every word it changes must be a real Prefs.t("…") of the Java (else it changes nothing),
// and every number a real Prefs.n("…", default, lo, hi) inside its bounds.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..'), errs = [];
const j = JSON.parse(fs.readFileSync(path.join(root, 'web/app/native.json'), 'utf8'));
const dir = path.join(root, 'android/app/src/main/java/com/claudecall');
const java = fs.readdirSync(dir).filter((f) => f.endsWith('.java')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const ts = new Set([...java.matchAll(/Prefs\.t\("((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse('"' + m[1] + '"')));
const ns = {}; for (const m of java.matchAll(/Prefs\.n\("([a-z_]+)", ([\d_]+)L?, ([\d_]+)L?, ([\d_]+)L?\)/g)) ns[m[1]] = [m[2], m[3], m[4]].map((x) => +x.replace(/_/g, ''));
for (const [k, v] of Object.entries(j.s || {})) {
  if (!ts.has(k)) errs.push('no such native text: ' + k);
  if (!Array.isArray(v) || v.length !== 2 || v.some((x) => typeof x !== 'string')) errs.push('needs [Arabic, English]: ' + k);
  else for (const x of v) if (x && (/^\s/.test(k) !== /^\s/.test(x) || /\s$/.test(k) !== /\s$/.test(x))) errs.push('keep the spaces at the ends (the text is glued to another): ' + k);
}
for (const [k, v] of Object.entries(j.n || {})) {
  if (!ns[k]) { errs.push('no such native number: ' + k); continue; }
  const [, lo, hi] = ns[k]; if (typeof v !== 'number' || v < lo || v > hi) errs.push(k + ' outside ' + lo + '..' + hi + ': ' + v);
}
for (const k of Object.keys(ns)) if (!(k in (j.n || {}))) errs.push('number not listed in native.json: ' + k);
if (ts.size < 20) errs.push('too few native texts found: ' + ts.size);
// a call is a call only (Dec 30): the call's pages never use the page's own notices
for (const f of ['web/app/voice-core.js', 'web/app/call.js']) if (fs.existsSync(path.join(root, f)) && /\.notify\(/.test(fs.readFileSync(path.join(root, f), 'utf8'))) errs.push('a notice in the call page: ' + f);
if (/LanQ[\s\S]{0,4000}?native\.notify\(/.test(fs.readFileSync(path.join(root, 'web/app/app.js'), 'utf8'))) errs.push('LanQ makes a notice');
console.log(errs.join('\n') || 'no errors');
