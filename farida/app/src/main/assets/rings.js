// rings.js: today's two numbers as two small rings beside each other, bottom left (build 146). He said, Dec 28: «عايزِك تحوّلي عدد دقايق الكلام والإنترنت لدايرتين فيهم
// الusage … والرقم موجود جواهم … عداد بيلف … عدد الدقايق الموجودة في الsettings … يبقوا الاتنين جنب بعض واخدين مساحة قليلة», and the microphone that was there is gone.
//   talk (#mins, talk.js): the minutes of today out of «أقصى كلام في اليوم» of his phone. internet (#officeData, office.js): today's out of its biggest day since the 15th (ofTop, build 150)
//   green-blue as usual, amber from 70% of the minutes / more internet than usual, red from 90% of the minutes. It only shows: nothing to press
(function (W) {
  "use strict";
  const R = 21, L = 2 * Math.PI * R;
  /** set(el, k: 0..1 and over, num, unit, level: "" | "warn" | "bad") */
  function set(el, k, num, unit, level) {
    if (!el) return; k = Math.max(0, Math.min(1, +k || 0)); const key = [k.toFixed(3), num, unit, level].join("|"); if (el._ring === key) return; el._ring = key;
    if (!el.firstElementChild || !el.querySelector(".rn")) el.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle class="rt" cx="24" cy="24" r="' + R + '"/><circle class="rv" cx="24" cy="24" r="' + R + '" stroke-dasharray="' + L.toFixed(1) + '" stroke-dashoffset="' + L.toFixed(1) + '"/></svg><b class="rn"></b><i class="ru"></i>';
    const v = el.querySelector(".rv"); v.style.strokeDashoffset = (L * (1 - k)).toFixed(1); v.style.opacity = k > 0 ? 1 : 0;   // (a round end would show a dot at nothing)
    const n = el.querySelector(".rn"); n.textContent = num; n.classList.toggle("long", String(num).length > 3); el.querySelector(".ru").textContent = unit;
    el.classList.add("ring"); el.classList.toggle("warn", level === "warn"); el.classList.toggle("bad", level === "bad");
  }
  /** the small line under a ring: what a full one is («من 90», «أعلى يوم 1.2 جيجا») */
  function cap(el, text) { if (!el || !el._ring || el._cap === text) return; el._cap = text; let c = el.querySelector(".rc"); if (!c) { c = W.document.createElement("u"); c.className = "rc"; el.appendChild(c); } c.textContent = text; }
  /** build 150 (he said Dec 28 «نخليهم أعلى استهلاك وصله قبل كده»: and then «نعمل لها reset كل يوم 15 في الشهر»): full = the biggest day of this internet month before today; today above it = full, and it is the new one. No day known yet: out of the next whole giga */
  const ofTop = (b, top) => { b = Math.max(0, +b || 0); return top > 0 ? Math.min(1, b / top) : ofGiga(b); };
  /** until build 149 the internet's ring was out of the next whole giga (he said Dec 28 «مثلا الداونلود 900 ميجا يبقى من جيجا، لو عدى الجيجا … كأنه 2 جيجا»): 900 MB = most of one, 1.2 GB = over half of two; out of her usual day it was always full */
  const G = 1073741824, ofGiga = (b) => { b = Math.max(0, +b || 0); return b / (Math.max(1, Math.ceil(b / G)) * G); };
  /** Dec 29: the internet ring of a device whose bytes only it knows (the car, a phone): what she used today out of her biggest day since the 15th, as office.js does on the tablet.
   *  bytes = today's so far (NaN = nothing new); kept under `key`: numbers of bytes, nothing else */
  function net(el, key, bytes, now) {
    const t = now || new Date(), p2 = (n) => (n < 10 ? "0" : "") + n; let y = t.getFullYear(), m = t.getMonth() + 1; const day = y + "-" + p2(m) + "-" + p2(t.getDate());
    if (t.getDate() < 15 && !--m) { m = 12; y--; } const per = y + "-" + p2(m); let o = {}; try { o = JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch (e) { o = {}; }
    if (o.per !== per) o = { per: per, day: day, b: 0, top: 0 }; if (o.day !== day) { o.top = Math.max(o.top || 0, o.b || 0); o.day = day; o.b = 0; }
    if (bytes >= 0) o.b = bytes; try { localStorage.setItem(key, JSON.stringify(o)); } catch (e) { /* the ring still shows */ }
    const w = (x) => { x /= 1048576; return x >= 1000 ? [String(Math.round(x / 102.4) / 10), "جيجا"] : [String(x >= 10 ? Math.round(x) : Math.round(x * 10) / 10), "ميجا"]; }, n = w(o.b || 0);
    set(el, ofTop(o.b, o.top), n[0], n[1], o.top > 0 && o.b > o.top ? "warn" : ""); cap(el, !o.top ? "" : o.b > o.top ? "رقم قياسي" : "أعلى يوم " + w(o.top).join(" ")); return o;
  }
  W.FaridaRings = { set, cap, ofGiga, ofTop, net };
})(window);
