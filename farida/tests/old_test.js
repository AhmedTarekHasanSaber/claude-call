// What an old WebView (Chrome 74-85: a car's box, an old phone) doesn't know must never be called bare by a part of the page every one of her devices loads (Dec 30: the version's
// label used replaceChildren, Chrome 86, and app.js stopped there on Chrome 74: no screen at all). Optional chaining on the thing itself, or a stand-in in polyfills.js, is fine.
const fs = require('fs'), path = require('path'), D = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const poly = fs.readFileSync(path.join(D, 'polyfills.js'), 'utf8'), NEW = ['replaceChildren', 'structuredClone', 'findLast', 'findLastIndex', 'replaceAll', 'hasOwn', 'toSorted', 'toReversed', 'checkVisibility', 'randomUUID', 'getAnimations'];
let bad = 0, n = 0;
for (const f of fs.readdirSync(D).filter((x) => x.endsWith('.js') && !/worker|polyfills/.test(x))) {
  const s = fs.readFileSync(path.join(D, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
  for (const k of NEW) { n++; if (new RegExp('\\.' + k + '\\(').test(s) && !poly.includes('"' + k + '"') && !new RegExp(k + '\\s*(\\?|&&|\\)\\s*\\{)').test(s)) { bad++; console.log('FAIL ' + f + ': .' + k + '( is newer than an old WebView'); } }
}
console.log(bad ? bad + ' failed' : 'no errors (' + n + ' checks)'); process.exit(bad ? 1 : 0);
