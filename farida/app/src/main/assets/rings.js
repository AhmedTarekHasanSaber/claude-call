// rings.js: today's two numbers as two small rings beside each other, bottom left (build 146). He said, Dec 28: «عايزِك تحوّلي عدد دقايق الكلام والإنترنت لدايرتين فيهم
// الusage … والرقم موجود جواهم … عداد بيلف … عدد الدقايق الموجودة في الsettings … يبقوا الاتنين جنب بعض واخدين مساحة قليلة», and the microphone that was there is gone.
//   talk (#mins, talk.js): the minutes of today out of «أقصى كلام في اليوم» of his phone. internet (#officeData, office.js): today's out of the next whole giga (ofGiga, build 149)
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
  /** the internet's ring is out of the next whole giga (he said Dec 28 «مثلا الداونلود 900 ميجا يبقى من جيجا، لو عدى الجيجا … كأنه 2 جيجا»): 900 MB = most of one, 1.2 GB = over half of two; out of her usual day it was always full */
  const G = 1073741824, ofGiga = (b) => { b = Math.max(0, +b || 0); return b / (Math.max(1, Math.ceil(b / G)) * G); };
  W.FaridaRings = { set, ofGiga };
})(window);
