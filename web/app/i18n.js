// The app's language (he asked Dec 16: «اعدادات اللغه فال app بحيث يخلي ال app كله انجليزي بكل تفاصيله»).
// Arabic is the source: every Arabic text the page shows (from app.js, from the NAS, toasts, menus) is put into
// English as it lands in the page (a MutationObserver), from the dictionary in en.js: exact lines, lines whose
// numbers differ (# = any number), and templates ({} = any part, itself translated). What no rule knows (text
// Claude wrote, old logbook lines) is asked of Gemini once and kept on the phone. Numbers and dates use the English
// locale (`I18N.loc()`), the page runs left to right, and the call's voice speaks English.
(function () {
  "use strict";
  const AR = /[\u0600-\u06FF]/;
  const MARKS = /[\u0660-\u0669\u06F0-\u06F9\u066A\u066B\u066C\u060C\u061F\u061B«»]/;
  const NUM = /[+-]?[\d\u0660-\u0669\u06F0-\u06F9]+(?:[.,\u066B\u066C][\d\u0660-\u0669\u06F0-\u06F9]+)*/g;
  const I18N = window.I18N = {
    lang: localStorage.getItem("lang") === "en" ? "en" : "ar",
    en() { return this.lang === "en"; },
    loc() { return this.en() ? "en-GB" : "ar-EG"; },
    set(l) {
      l = l === "en" ? "en" : "ar"; if (l === this.lang) return;
      try { localStorage.setItem("lang", l); } catch (e) {}
      try { if (window.Native && window.Native.setLang) window.Native.setLang(l); } catch (e) {}
      location.reload();
    },
    EN: {}, TPL: [], miss: new Set(),
  };
  // Arabic digits, the Arabic comma / question mark / percent and «» quotes, in English text
  const latin = (s) => String(s).replace(/[\u0660-\u0669]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[\u06F0-\u06F9]/g, (d) => d.charCodeAt(0) - 0x6F0)
    .replace(/\u066B/g, ".").replace(/\u066C/g, ",").replace(/\u066A/g, "%").replace(/\u060C\s?/g, ", ").replace(/\u061F/g, "?").replace(/\u061B/g, ";")
    .replace(/«/g, "“").replace(/»/g, "”");
  I18N.latin = latin;

  let compiled = null, exact = null, nums = null;
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function compile() {
    exact = new Map(); nums = new Map(); compiled = [];
    for (const [k, v] of Object.entries(I18N.EN)) {
      const key = k.trim();
      if (key.includes("{}")) {
        // {} = any part (translated on its own), # = a number; the English fills each kind in its own order
        const kinds = []; const src = key.split(/(\{\}|#)/).map((p) => p === "{}" ? (kinds.push("t"), "([\\s\\S]+?)") : p === "#" ? (kinds.push("n"), "(" + NUM.source + ")") : esc(p)).join("");
        compiled.push({ re: new RegExp("^" + src + "$"), v, kinds, w: key.replace(/\{\}|#/g, "").length });
      } else if (key.includes("#")) nums.set(key, v);
      else exact.set(key, v);
    }
    compiled.sort((a, b) => b.w - a.w);
  }
  const cache = new Map();
  // one piece of text: exact, then with its numbers as #, then a template, then split at its separators
  function one(t, depth) {
    if (!t) return t;
    if (!AR.test(t)) return latin(t);
    if (exact.has(t)) return exact.get(t);
    const ns = []; const k = t.replace(NUM, (x) => { ns.push(x); return "#"; });
    if (ns.length && nums.has(k)) { let i = 0; return nums.get(k).replace(/#/g, () => latin(ns[i++] != null ? ns[i - 1] : "")); }
    if (depth > 4) return null;
    for (const c of compiled) {
      const m = t.match(c.re); if (!m) continue;
      const tx = [], nx = []; let ok = true;
      for (let i = 1; i < m.length && ok; i++) {
        if (c.kinds[i - 1] === "n") { nx.push(latin(m[i])); continue; }
        const x = one(m[i].trim(), depth + 1); if (x == null) ok = false; else tx.push(x);
      }
      if (!ok) continue;
      let ti = 0, ni = 0;
      return c.v.replace(/\{\}|#/g, (tok) => tok === "#" ? (nx[ni++] || "") : (tx[ti++] || ""));
    }
    // a line of several parts («A · B»): each part on its own
    for (const sep of [" · ", " — ", " - ", "\n", "، ", "؛ ", ": ", ". ", " | ", " ← ", " → "]) {
      if (!t.includes(sep)) continue;
      const ps = t.split(sep), out = [];
      for (const p of ps) { const x = p.trim() ? one(p.trim(), depth + 1) : ""; if (x == null) return null; out.push(x); }
      const s2 = sep === "، " ? ", " : sep === "؛ " ? "; " : sep === " ← " ? " → " : sep;
      return out.join(s2);
    }
    // wrapped in brackets or quotes: what is inside
    const w = t.match(/^([(«"“\[▼▲✓✔⚠️·•\u2190-\u21FF\u2600-\u27BF\uFE0F\s]*)([\s\S]+?)([\s)»"”\]?!.:,،·…]*)$/);
    if (w && (w[1] || w[3])) { const x = one(w[2], depth + 1); if (x != null) return latin(w[1]) + x + latin(w[3]); }
    return null;
  }
  // the whole text (spaces around it kept); null = nothing knows it
  I18N.tr = function (s) {
    if (s == null) return s;
    s = String(s);
    if (I18N.lang !== "en" || !(AR.test(s) || MARKS.test(s))) return s;
    if (!compiled) compile();
    if (cache.has(s)) return cache.get(s);
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
    let r = one(m[2], 0);
    if (r == null) { r = AI.get(m[2]); if (r == null) { I18N.miss.add(m[2]); AI.ask(m[2]); if (window.__i18nMiss) try { window.__i18nMiss(m[2]); } catch (e) {} return s; } }
    // a line on its own starts with a capital; a short name on its own drops «the» («the Mac» → «Mac»)
    if (/^the \S+(?: \S+){0,2}$/.test(r) && !/[.!?…]$/.test(r)) r = r.slice(4);
    if (/^[a-z]/.test(r) && !/^[a-z][A-Z]/.test(r)) r = r[0].toUpperCase() + r.slice(1);
    // «1 events» → «1 event»
    r = m[1] + r.replace(/(^|[^\d.])1 (event|call|time|device|problem|hour|minute|day|camera|motion|clip|item|line|cut)s\b/g, "$1" + "1 $2") + m[3];
    if (cache.size > 4000) cache.clear();
    cache.set(s, r);
    return r;
  };
  I18N.add = function (dict) { Object.assign(I18N.EN, dict); compiled = null; cache.clear(); };

  // what the dictionary doesn't know (text Claude wrote, logbook lines from the NAS): Gemini puts it into English
  // once (several at a time), kept on the phone; without the internet or a key it stays Arabic
  const AI = {
    key: "i18nAI", map: null, q: new Set(), one: new Set(), timer: 0, busy: false, off: 0,
    load() { if (!this.map) { try { this.map = JSON.parse(localStorage.getItem(this.key) || "{}"); } catch (e) { this.map = {}; } } return this.map; },
    get(s) { const v = this.load()[s]; return v == null ? null : v; },
    save() { try { const e = Object.entries(this.map); if (e.length > 1500) this.map = Object.fromEntries(e.slice(-1200)); localStorage.setItem(this.key, JSON.stringify(this.map)); } catch (e) {} },
    // kept while Gemini can't be reached and asked again later (Dec 17: the logbook stayed Arabic: what was missed while
    // it was off was dropped and never asked again)
    ask(s) {
      if (s.length > 1200 || this.q.size > 400) return;
      this.q.add(s); clearTimeout(this.timer);
      this.timer = setTimeout(() => this.run(), Math.max(700, this.off - Date.now() + 50));
    },
    // why it doesn't translate goes to the NAS's -diag once in a while (Dec 17: Arabic stayed and nothing said why)
    report(m) { this.err = m; const t = Date.now(); if (t - (this.said || 0) < 20 * 60e3 && m === this.lastSaid) return; this.said = t; this.lastSaid = m;
      try { if (I18N.onReport) I18N.onReport("i18n: " + m + " · waiting " + this.q.size + "+" + this.one.size); } catch (e) {} },
    later(ms) { this.off = Date.now() + ms; clearTimeout(this.timer); this.timer = setTimeout(() => this.run(), ms + 50); },
    async call(gk, list) {
      const prompt = "Translate each Arabic (Egyptian) UI text of a smart-home phone app into short, natural English as an app would show it. " +
        "Keep names, numbers, times, symbols and any HTML as they are. Answer with only a JSON array of strings, same order and length.\n" + JSON.stringify(list);
      // the light model first: the calls' voice lives on the same key and its daily limit (he must never lose a call to this)
      for (const model of ["gemini-flash-lite-latest", "gemini-3.5-flash-lite", "gemini-flash-latest", "gemini-2.5-flash-lite"]) {   // Dec 23: the 2.5 ones answer 404 now
        const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(gk), {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.2 } }) });
        if (r.status === 404 || r.status === 400) continue;
        if (!r.ok) { let m = ""; try { m = ((await r.json()).error || {}).message || ""; } catch (e) {} throw new Error(model + " http " + r.status + " " + m.slice(0, 160)); }
        const j = await r.json(), txt = (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map((p) => p.text || "").join("");
        return JSON.parse(txt.replace(/^```(?:json)?\s*|\s*```$/g, ""));
      }
      throw new Error("no model");
    },
    async run() {
      if (this.busy || !(this.q.size || this.one.size) || Date.now() < this.off) return;
      let gk = ""; try { gk = window.Native && window.Native.getGeminiKey ? window.Native.getGeminiKey() : ""; } catch (e) {}
      if (!gk) { this.report("no Gemini key on the phone"); this.later(10 * 60e3); return; }
      const single = this.one.size > 0, list = single ? [this.one.values().next().value] : [...this.q].slice(0, 15);
      list.forEach((x) => { this.q.delete(x); this.one.delete(x); }); this.busy = true;
      try {
        const out = await this.call(gk, list);
        if (Array.isArray(out) && out.length === list.length) {
          this.load(); list.forEach((s, i) => { if (typeof out[i] === "string" && out[i] && !AR.test(out[i])) this.map[s] = out[i]; });
          this.save(); cache.clear(); I18N.apply(document.body); this.okN = (this.okN || 0) + list.length;
          if (!this.okSaid && this.okN >= 5) { this.okSaid = true; this.report("ok: Gemini translated " + this.okN + " texts"); }
        } else { this.report("answer did not match (" + (Array.isArray(out) ? out.length : typeof out) + " for " + list.length + ")"); if (!single) list.forEach((x) => this.one.add(x)); }   // each on its own
      } catch (e) { this.report(String(e && e.message || e)); list.forEach((x) => (single ? this.one : this.q).add(x)); this.later(2 * 60e3); }
      finally { this.busy = false; if (this.q.size || this.one.size) { clearTimeout(this.timer); this.timer = setTimeout(() => this.run(), Math.max(1500, this.off - Date.now() + 50)); } }
    },
  };
  I18N.AI = AI;

  const ATTRS = ["placeholder", "aria-label", "title", "alt"];
  function fixText(n) {
    const v = n.nodeValue; if (!v || !(AR.test(v) || MARKS.test(v))) return;
    const p = n.parentNode; if (p && (p.nodeName === "SCRIPT" || p.nodeName === "STYLE" || p.nodeName === "TEXTAREA")) return;
    if (p && p.closest && p.closest("[data-noi18n]")) return;
    const t = I18N.tr(v); if (t !== v) n.nodeValue = t;
  }
  function fixAttrs(el) {
    for (const a of ATTRS) { const v = el.getAttribute && el.getAttribute(a); if (v && (AR.test(v) || MARKS.test(v))) { const t = I18N.tr(v); if (t !== v) el.setAttribute(a, t); } }
    if (el.nodeName === "INPUT" && (el.type === "button" || el.type === "submit") && AR.test(el.value)) el.value = I18N.tr(el.value);
  }
  I18N.apply = function (root) {
    if (I18N.lang !== "en" || !root) return;
    if (root.nodeType === 3) return fixText(root);
    if (root.nodeType !== 1) return;
    fixAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) fixText(n); else fixAttrs(n); }
  };
  function start() {
    if (I18N.lang !== "en") return;
    document.documentElement.lang = "en"; document.documentElement.dir = "ltr";
    document.title = "Farida";
    I18N.apply(document.body);
    new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === "characterData") fixText(m.target);
        else if (m.type === "attributes") fixAttrs(m.target);
        else m.addedNodes.forEach((x) => I18N.apply(x));
      }
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (I18N.lang === "en") { document.documentElement.lang = "en"; document.documentElement.dir = "ltr"; }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
