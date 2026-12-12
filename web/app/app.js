// Claude Call web UI. Loaded from GitHub Pages so it updates without a new APK.
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const app = $("#app");

  // ---------- Native bridge (with a mock for desktop preview) ----------
  const N = window.Native || (function mock() {
    const st = { server: "https://ntfy.sh", channel: "cc-preview1234567890ab", enabled: true, status: "متصل ومستني أسئلة ✅",
      hasGeminiKey: false, versionCode: 5, uiVersion: 1, batteryOk: false, fullScreenOk: true, queue: 0 };
    let key = localStorage.getItem("mockKey") || "";   // browser preview only (no Android)
    return {
      getState: () => JSON.stringify(Object.assign(st, { hasGeminiKey: !!key })),
      saveSettings: (s, c) => { st.server = s; st.channel = c; }, getGeminiKey: () => key, setGeminiKey: (k) => { key = k; },
      start: () => { st.enabled = true; }, stop: () => { st.enabled = false; }, copy: () => {}, openBattery: () => {},
      openFullScreen: () => {}, openUrl: (u) => window.open(u), checkUpdate: () => {}, testCall: () => { location.hash = "call"; },
      getQuestion: () => localStorage.getItem("mockQ") || JSON.stringify({ id: "demo", title: "Claude (tarekdesk)",
        question: "عايز يشغّل الأمر: git push origin main. والغرض: رفع تعديلات الواجهة الجديدة. توافق؟", options: ["أيوه", "لأ"] }),
      stopRinging: () => {}, sendAnswer: (...a) => console.log("answer", a), endCall: () => { location.hash = "home"; },
      vibrate: () => {}, setSpeaker: () => {}, boostVolume: () => {}, speak: (t) => setTimeout(() => window.onNative("tts-done", "ok"), 1500),
      stopSpeaking: () => {}, listen: () => {}, stopListening: () => {},
      getCallers: () => localStorage.getItem("mockCallers") || JSON.stringify({
        "claude:tarekdesk": { name: "Claude Code · tarekdesk", app: "claude", last: Date.now() - 3600e3, count: 4 },
        "farewell-video": { name: "Farewell Video", icon: "🎬", last: Date.now() - 86400e3, count: 2 },
        "nas": { name: "الـ NAS", icon: "🗄️", last: Date.now() - 600e3, count: 7, blocked: 1 } }),
      getRules: () => localStorage.getItem("mockRules") || "{}", setRules: (j) => localStorage.setItem("mockRules", j)
    };
  })();
  const native = window.Native ? new Proxy({}, { get: (_, k) => (...a) => window.Native[k](...a) }) : N;

  let config = { models: ["gemini-2.5-flash-native-audio-preview-12-2025"], voice: "Puck", ringSeconds: 45, maxCallSeconds: 240 };
  const cfgReady = fetch("config.json?t=" + Date.now()).then((r) => r.json()).then((c) => { config = Object.assign(config, c); }).catch(() => {});

  const nativeHandlers = {};
  window.onNative = (type, data) => { (nativeHandlers[type] || []).concat(globalHandlers[type] || []).forEach((f) => f(data)); };
  const onN = (t, f) => { (nativeHandlers[t] = nativeHandlers[t] || []).push(f); };
  const globalHandlers = {};
  const onNGlobal = (t, f) => { (globalHandlers[t] = globalHandlers[t] || []).push(f); };
  const clearN = () => { for (const k in nativeHandlers) delete nativeHandlers[k]; };

  // ---------- icons ----------
  const I = {
    plane: '<svg viewBox="0 0 24 24"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>',
    people: '<svg viewBox="0 0 24 24"><path d="M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 2c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4zm8 0c-.3 0-.7 0-1.1.1 1.3.9 2.1 2.2 2.1 3.9v2h7v-2c0-2.7-5.3-4-8-4z"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z"/></svg>',
    hang: '<svg viewBox="0 0 24 24"><path d="M12 9c-1.6 0-3.2.3-4.6.7v3.1c0 .4-.2.7-.6.9-1 .5-1.9 1.1-2.7 1.8-.2.2-.4.3-.7.3s-.5-.1-.7-.3L.3 13.1A1 1 0 0 1 0 12.4c0-.3.1-.5.3-.7A16.9 16.9 0 0 1 12 7c4.6 0 8.7 1.8 11.7 4.7.2.2.3.4.3.7s-.1.5-.3.7l-2.5 2.4c-.2.2-.4.3-.7.3s-.5-.1-.7-.3c-.8-.7-1.7-1.3-2.7-1.8a1 1 0 0 1-.6-.9V9.7C15.2 9.3 13.6 9 12 9z"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5.3-3a5.3 5.3 0 0 1-10.6 0H5a7 7 0 0 0 6 6.9V21h2v-3.1a7 7 0 0 0 6-6.9h-1.7z"/><path d="M3 3l18 18" stroke="#fff" stroke-width="0"/></svg>',
    micOff: '<svg viewBox="0 0 24 24"><path d="M19 11h-1.7c0 .7-.2 1.4-.4 2.1l1.3 1.3c.5-1 .8-2.2.8-3.4zm-4 .2V5a3 3 0 0 0-6-.2l6 6.4zM4.3 3 3 4.3l6 6V11a3 3 0 0 0 4.5 2.6l1.7 1.7c-.9.5-2 .7-3.2.7A5.3 5.3 0 0 1 6.7 11H5a7 7 0 0 0 6 6.9V21h2v-3.1c1-.1 2-.5 2.8-1L19.7 21l1.3-1.3L4.3 3z"/></svg>',
    keypad: '<svg viewBox="0 0 24 24"><circle cx="6" cy="4" r="2"/><circle cx="12" cy="4" r="2"/><circle cx="18" cy="4" r="2"/><circle cx="6" cy="10" r="2"/><circle cx="12" cy="10" r="2"/><circle cx="18" cy="10" r="2"/><circle cx="6" cy="16" r="2"/><circle cx="12" cy="16" r="2"/><circle cx="18" cy="16" r="2"/><circle cx="12" cy="22" r="2"/></svg>',
    speaker: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>',
    list: '<svg viewBox="0 0 24 24"><path d="M4 6h2v2H4zm4 0h12v2H8zM4 11h2v2H4zm4 0h12v2H8zm-4 5h2v2H4zm4 0h12v2H8z"/></svg>',
    repeat: '<svg viewBox="0 0 24 24"><path d="M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/></svg>',
    text: '<svg viewBox="0 0 24 24"><path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zM6 9h12v2H6zm8 5H6v-2h8zm4-6H6V6h12z"/></svg>',
    msg: '<svg viewBox="0 0 24 24"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.6 3.4 6.1L4.5 21l4.3-2.4c1 .3 2.1.4 3.2.4 5.5 0 10-3.6 10-8s-4.5-8-10-8z"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/></svg>',
    bolt: '<svg viewBox="0 0 24 24"><path d="M7 2v11h3v9l7-12h-4l4-8z"/></svg>',
    key: '<svg viewBox="0 0 24 24"><path d="M12.6 10A6 6 0 1 0 7 18a6 6 0 0 0 5.6-4H17v4h4v-4h2v-4H12.6zM7 14a2 2 0 1 1 0-4 2 2 0 0 1 0 4z"/></svg>',
    wave: '<svg viewBox="0 0 24 24"><path d="M7 18h2V6H7v12zm4 4h2V2h-2v20zm-8-8h2v-4H3v4zm12 4h2V6h-2v12zm4-8v4h2v-4h-2z"/></svg>',
    server: '<svg viewBox="0 0 24 24"><path d="M4 3h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm0 10h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1zm3-7a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm0 10a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><path d="M18 8h-1V6a5 5 0 0 0-10 0v2H6a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zM9 6a3 3 0 0 1 6 0v2H9V6z"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z"/></svg>',
    battery: '<svg viewBox="0 0 24 24"><path d="M15.7 4H14V2h-4v2H8.3C7.6 4 7 4.6 7 5.3v15.3c0 .8.6 1.4 1.3 1.4h7.3c.8 0 1.4-.6 1.4-1.3V5.3C17 4.6 16.4 4 15.7 4z"/></svg>',
    screen: '<svg viewBox="0 0 24 24"><path d="M17 1H7a2 2 0 0 0-2 2v18c0 1.1.9 2 2 2h10a2 2 0 0 0 2-2V3a2 2 0 0 0-2-2zm0 18H7V5h10v14z"/></svg>',
    update: '<svg viewBox="0 0 24 24"><path d="M21 10.1h-6.8l2.7-2.8a7 7 0 0 0-9.8-.1 6.8 6.8 0 0 0 0 9.7 7 7 0 0 0 9.8 0c.9-.8 1.3-1.8 1.4-3h2a9 9 0 0 1-15.4 5.6 8.8 8.8 0 0 1 0-12.5 8.9 8.9 0 0 1 12.5 0L21 3v7.1z"/></svg>'
  };
  I.recents = '<svg viewBox="0 0 24 24"><path d="M13 3a9 9 0 0 0-9 9H1l3.9 3.9.1.1L9 12H6a7 7 0 1 1 2.1 5l-1.4 1.4A9 9 0 1 0 13 3zm-1 5v5l4.3 2.5.7-1.2-3.5-2.1V8z"/></svg>';
  I.gear = '<svg viewBox="0 0 24 24"><path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.4 2.9c-.6.3-1.2.6-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.9c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5L19.4 13zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>';
  I.home = '<svg viewBox="0 0 24 24"><path d="M12 3 2 11h3v9h5v-6h4v6h5v-9h3z"/></svg>';
  I.bt = '<svg viewBox="0 0 24 24"><path d="M17.7 7.7 12 2h-1v7.6L6.4 5 5 6.4l5.6 5.6L5 17.6 6.4 19l4.6-4.6V22h1l5.7-5.7-4.3-4.3 4.3-4.3zM13 5.8l1.9 1.9L13 9.6V5.8zm1.9 10.5L13 18.2v-3.8l1.9 1.9z"/></svg>';
  I.check = '<svg viewBox="0 0 24 24"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>';
  I.x = '<svg viewBox="0 0 24 24"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>';
  const sparkAv = '<div class="av">' + I.spark + "</div>";
  const meshHTML = '<div class="mesh"><i class="m1"></i><i class="m2"></i><i class="m3"></i><i class="m4"></i></div>';
  const hasNative = (k) => !window.Native || typeof window.Native[k] === "function";
  const TOPICS = { decision: "قرارات", alert: "أعطال", report: "تقارير", info: "تنبيهات" };
  // Every caller (program, or Claude chat) gets its own invented picture: a character on a colour.
  // It is chosen once and pinned, so the same caller always looks the same.
  // ---------- caller pictures: professional line icons, matched to what the caller is about ----------
  // [key, color, svg inner (24x24, stroked)]
  // [from, to, svg]: two-hue gloss tile, white line icon with a soft filled part (class f) for depth
  // glyphs: Phosphor Icons «fill» (MIT, phosphoricons.com), viewBox 0 0 256 256, white on the glass disc
  const ICONS = {
    phone:  ["#4f8cff", "#2340c9", '<path d="M231.88,175.08A56.26,56.26,0,0,1,176,224C96.6,224,32,159.4,32,80A56.26,56.26,0,0,1,80.92,24.12a16,16,0,0,1,16.62,9.52l21.12,47.15,0,.12A16,16,0,0,1,117.39,96c-.18.27-.37.52-.57.77L96,121.45c7.49,15.22,23.41,31,38.83,38.51l24.34-20.71a8.12,8.12,0,0,1,.75-.56,16,16,0,0,1,15.17-1.4l.13.06,47.11,21.11A16,16,0,0,1,231.88,175.08Z"/>'],
    video:  ["#ff8a3d", "#d1341b", '<path d="M192,72V184a16,16,0,0,1-16,16H32a16,16,0,0,1-16-16V72A16,16,0,0,1,32,56H176A16,16,0,0,1,192,72Zm58,.25a8.23,8.23,0,0,0-6.63,1.22L209.78,95.86A4,4,0,0,0,208,99.19v57.62a4,4,0,0,0,1.78,3.33l33.78,22.52a8,8,0,0,0,8.58.19,8.33,8.33,0,0,0,3.86-7.17V80A8,8,0,0,0,250,72.25Z"/>'],
    media:  ["#c26bff", "#6a22d6", '<path d="M216,104H102.09L210,75.51a8,8,0,0,0,5.68-9.84l-8.16-30a15.93,15.93,0,0,0-19.42-11.13L35.81,64.74a15.75,15.75,0,0,0-9.7,7.4,15.51,15.51,0,0,0-1.55,12L32,111.56c0,.14,0,.29,0,.44v88a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V112A8,8,0,0,0,216,104ZM192.16,40l6,22.07L164.57,71,136.44,54.72ZM77.55,70.27l28.12,16.24-59.6,15.73-6-22.08Z"/>'],
    router: ["#2ad4d4", "#0a6f9e", '<path d="M244.35,92.8l-104,125.43A15.93,15.93,0,0,1,128,224h0a15.93,15.93,0,0,1-12.31-5.77L11.65,92.8A15.65,15.65,0,0,1,8.11,80.91,15.93,15.93,0,0,1,14.28,70.1,186.67,186.67,0,0,1,128,32,186.67,186.67,0,0,1,241.72,70.1a15.93,15.93,0,0,1,6.17,10.81A15.65,15.65,0,0,1,244.35,92.8Z"/>'],
    server: ["#8aa0bf", "#36435c", '<path d="M208,40H48A16,16,0,0,0,32,56v48a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V56A16,16,0,0,0,208,40ZM180,92a12,12,0,1,1,12-12A12,12,0,0,1,180,92Z"/><path d="M208,136H48a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V152A16,16,0,0,0,208,136Zm-28,52a12,12,0,1,1,12-12A12,12,0,0,1,180,188Z"/>'],
    speaker:["#34e0b4", "#0a7a6a", '<path d="M160,32.25V223.69a8.29,8.29,0,0,1-3.91,7.18,8,8,0,0,1-9-.56l-65.57-51A4,4,0,0,1,80,176.16V79.84a4,4,0,0,1,1.55-3.15l65.57-51a8,8,0,0,1,10,.16A8.27,8.27,0,0,1,160,32.25ZM60,80H32A16,16,0,0,0,16,96v64a16,16,0,0,0,16,16H60a4,4,0,0,0,4-4V84A4,4,0,0,0,60,80Zm126.77,20.84a8,8,0,0,0-.72,11.3,24,24,0,0,1,0,31.72,8,8,0,1,0,12,10.58,40,40,0,0,0,0-52.88A8,8,0,0,0,186.74,100.84Zm40.89-26.17a8,8,0,1,0-11.92,10.66,64,64,0,0,1,0,85.34,8,8,0,1,0,11.92,10.66,80,80,0,0,0,0-106.66Z"/>'],
    desk:   ["#c9a27a", "#6b4a2e", '<path d="M232,168h-8V72a24,24,0,0,0-24-24H56A24,24,0,0,0,32,72v96H24a8,8,0,0,0-8,8v16a24,24,0,0,0,24,24H216a24,24,0,0,0,24-24V176A8,8,0,0,0,232,168ZM112,72h32a8,8,0,0,1,0,16H112a8,8,0,0,1,0-16ZM224,192a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8v-8H224Z"/>'],
    home:   ["#5be37d", "#13803f", '<path d="M224,120v96a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V164a4,4,0,0,0-4-4H108a4,4,0,0,0-4,4v52a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V120a16,16,0,0,1,4.69-11.31l80-80a16,16,0,0,1,22.62,0l80,80A16,16,0,0,1,224,120Z"/>'],
    music:  ["#ff6fae", "#b0145f", '<path d="M212.92,17.71a7.89,7.89,0,0,0-6.86-1.46l-128,32A8,8,0,0,0,72,56V166.1A36,36,0,1,0,88,196V102.25l112-28V134.1A36,36,0,1,0,216,164V24A8,8,0,0,0,212.92,17.71Z"/>'],
    money:  ["#3ee08f", "#05774b", '<path d="M216,64H56a8,8,0,0,1,0-16H192a8,8,0,0,0,0-16H56A24,24,0,0,0,32,56V184a24,24,0,0,0,24,24H216a16,16,0,0,0,16-16V80A16,16,0,0,0,216,64Zm-36,80a12,12,0,1,1,12-12A12,12,0,0,1,180,144Z"/>'],
    mail:   ["#5aa8ff", "#1f3fd1", '<path d="M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48Zm-8,144H40V74.19l82.59,75.71a8,8,0,0,0,10.82,0L216,74.19V192Z"/>'],
    camera: ["#7d8597", "#2a2f3a", '<path d="M208,56H180.28L166.65,35.56A8,8,0,0,0,160,32H96a8,8,0,0,0-6.65,3.56L75.71,56H48A24,24,0,0,0,24,80V192a24,24,0,0,0,24,24H208a24,24,0,0,0,24-24V80A24,24,0,0,0,208,56Zm-44,76a36,36,0,1,1-36-36A36,36,0,0,1,164,132Z"/>'],
    game:   ["#a78bff", "#4b1fc4", '<path d="M247.44,173.75a.68.68,0,0,0,0-.14L231.05,89.44c0-.06,0-.12,0-.18A60.08,60.08,0,0,0,172,40H83.89a59.88,59.88,0,0,0-59,49.52L8.58,173.61a.68.68,0,0,0,0,.14,36,36,0,0,0,60.9,31.71l.35-.37L109.52,160h37l39.71,45.09c.11.13.23.25.35.37A36.08,36.08,0,0,0,212,216a36,36,0,0,0,35.43-42.25ZM104,112H96v8a8,8,0,0,1-16,0v-8H72a8,8,0,0,1,0-16h8V88a8,8,0,0,1,16,0v8h8a8,8,0,0,1,0,16Zm40-8a8,8,0,0,1,8-8h24a8,8,0,0,1,0,16H152A8,8,0,0,1,144,104Zm84.37,87.47a19.84,19.84,0,0,1-12.9,8.23A20.09,20.09,0,0,1,198,194.31L167.8,160H172a60,60,0,0,0,51-28.38l8.74,45A19.82,19.82,0,0,1,228.37,191.47Z"/>'],
    design: ["#ff7ac6", "#a3127a", '<path d="M200.77,53.89A103.27,103.27,0,0,0,128,24h-1.07A104,104,0,0,0,24,128c0,43,26.58,79.06,69.36,94.17A32,32,0,0,0,136,192a16,16,0,0,1,16-16h46.21a31.81,31.81,0,0,0,31.2-24.88,104.43,104.43,0,0,0,2.59-24A103.28,103.28,0,0,0,200.77,53.89ZM84,168a12,12,0,1,1,12-12A12,12,0,0,1,84,168Zm0-56a12,12,0,1,1,12-12A12,12,0,0,1,84,112Zm44-24a12,12,0,1,1,12-12A12,12,0,0,1,128,88Zm44,24a12,12,0,1,1,12-12A12,12,0,0,1,172,112Z"/>'],
    chart:  ["#4cc3ff", "#0b5fa8", '<path d="M232,208a8,8,0,0,1-8,8H32a8,8,0,0,1,0-16h8V136a8,8,0,0,1,8-8H72a8,8,0,0,1,8,8v64H96V88a8,8,0,0,1,8-8h32a8,8,0,0,1,8,8V200h16V40a8,8,0,0,1,8-8h40a8,8,0,0,1,8,8V200h8A8,8,0,0,1,232,208Z"/>'],
    lock:   ["#ffc24a", "#c26a06", '<path d="M208,80H176V56a48,48,0,0,0-96,0V80H48A16,16,0,0,0,32,96V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V96A16,16,0,0,0,208,80Zm-72,78.63V184a8,8,0,0,1-16,0V158.63a24,24,0,1,1,16,0ZM160,80H96V56a32,32,0,0,1,64,0Z"/>'],
    web:    ["#4fd1ff", "#0b6fc2", '<path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm88,104a87.62,87.62,0,0,1-6.4,32.94l-44.7-27.49a15.92,15.92,0,0,0-6.24-2.23l-22.82-3.08a16.11,16.11,0,0,0-16,7.86h-8.72l-3.8-7.86a15.91,15.91,0,0,0-11-8.67l-8-1.73L96.14,104h16.71a16.06,16.06,0,0,0,7.73-2l12.25-6.76a16.62,16.62,0,0,0,3-2.14l26.91-24.34A15.93,15.93,0,0,0,166,49.1l-.36-.65A88.11,88.11,0,0,1,216,128ZM40,128a87.53,87.53,0,0,1,8.54-37.8l11.34,30.27a16,16,0,0,0,11.62,10l21.43,4.61L96.74,143a16.09,16.09,0,0,0,14.4,9h1.48l-7.23,16.23a16,16,0,0,0,2.86,17.37l.14.14L128,205.94l-1.94,10A88.11,88.11,0,0,1,40,128Z"/>'],
    doc:    ["#8f8cff", "#3a2fc2", '<path d="M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,176H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm0-32H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm-8-56V44l44,44Z"/>'],
    travel: ["#3fe0e8", "#0a7f9e", '<path d="M215.52,197.26a8,8,0,0,1-1.86,8.39l-24,24A8,8,0,0,1,184,232a7.09,7.09,0,0,1-.79,0,8,8,0,0,1-5.87-3.52l-44.07-66.12L112,183.59V208a8,8,0,0,1-2.34,5.65s-14,14.06-15.88,15.88A7.91,7.91,0,0,1,91,231.41a8,8,0,0,1-10.41-4.35l-.06-.15-14.7-36.76L29,175.42a8,8,0,0,1-2.69-13.08l16-16A8,8,0,0,1,48,144H72.4l21.27-21.27L27.56,78.65a8,8,0,0,1-1.22-12.32l24-24a8,8,0,0,1,8.39-1.86l85.94,31.25L176.2,40.19a28,28,0,0,1,39.6,39.6l-31.53,31.53Z"/>'],
    bot:    ["#ff9b6b", "#c2402a", '<path d="M200,48H136V16a8,8,0,0,0-16,0V48H56A32,32,0,0,0,24,80V192a32,32,0,0,0,32,32H200a32,32,0,0,0,32-32V80A32,32,0,0,0,200,48ZM172,96a12,12,0,1,1-12,12A12,12,0,0,1,172,96ZM96,184H80a16,16,0,0,1,0-32H96ZM84,120a12,12,0,1,1,12-12A12,12,0,0,1,84,120Zm60,64H112V152h32Zm32,0H160V152h16a16,16,0,0,1,0,32Z"/>'],
    tools:  ["#ff7b6b", "#b8181e", '<path d="M232,96a72,72,0,0,1-100.94,66L79,222.22c-.12.14-.26.29-.39.42a32,32,0,0,1-45.26-45.26c.14-.13.28-.27.43-.39L94,124.94a72.07,72.07,0,0,1,83.54-98.78,8,8,0,0,1,3.93,13.19L144,80l5.66,26.35L176,112l40.65-37.52a8,8,0,0,1,13.19,3.93A72.6,72.6,0,0,1,232,96Z"/>'],
    code:   ["#7f8ea8", "#1f2a3d", '<path d="M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM92.8,145.6a8,8,0,1,1-9.6,12.8l-32-24a8,8,0,0,1,0-12.8l32-24a8,8,0,0,1,9.6,12.8L69.33,128Zm58.89-71.4-32,112a8,8,0,1,1-15.38-4.4l32-112a8,8,0,0,1,15.38,4.4Zm53.11,60.2-32,24a8,8,0,0,1-9.6-12.8L186.67,128,163.2,110.4a8,8,0,1,1,9.6-12.8l32,24a8,8,0,0,1,0,12.8Z"/>'],
    alert:  ["#ff6b5b", "#c4101a", '<path d="M236.8,188.09,149.35,36.22h0a24.76,24.76,0,0,0-42.7,0L19.2,188.09a23.51,23.51,0,0,0,0,23.72A24.35,24.35,0,0,0,40.55,224h174.9a24.35,24.35,0,0,0,21.33-12.19A23.51,23.51,0,0,0,236.8,188.09ZM120,104a8,8,0,0,1,16,0v40a8,8,0,0,1-16,0Zm8,88a12,12,0,1,1,12-12A12,12,0,0,1,128,192Z"/>'],
  };
  // callers with no topic get one of these (never letters), always the same one for the same caller
  const GENERIC = ['<path d="M208,144a15.78,15.78,0,0,1-10.42,14.94L146,178l-19,51.62a15.92,15.92,0,0,1-29.88,0L78,178l-51.62-19a15.92,15.92,0,0,1,0-29.88L78,110l19-51.62a15.92,15.92,0,0,1,29.88,0L146,110l51.62,19A15.78,15.78,0,0,1,208,144ZM152,48h16V64a8,8,0,0,0,16,0V48h16a8,8,0,0,0,0-16H184V16a8,8,0,0,0-16,0V32H152a8,8,0,0,0,0,16Zm88,32h-8V72a8,8,0,0,0-16,0v8h-8a8,8,0,0,0,0,16h8v8a8,8,0,0,0,16,0V96h8a8,8,0,0,0,0-16Z"/>', '<path d="M128,24A104,104,0,0,0,36.18,176.88L24.83,210.93a16,16,0,0,0,20.24,20.24l34.05-11.35A104,104,0,1,0,128,24ZM84,140a12,12,0,1,1,12-12A12,12,0,0,1,84,140Zm44,0a12,12,0,1,1,12-12A12,12,0,0,1,128,140Zm44,0a12,12,0,1,1,12-12A12,12,0,0,1,172,140Z"/>', '<path d="M213.85,125.46l-112,120a8,8,0,0,1-13.69-7l14.66-73.33L45.19,143.49a8,8,0,0,1-3-13l112-120a8,8,0,0,1,13.69,7L153.18,90.9l57.63,21.61a8,8,0,0,1,3,12.95Z"/>', '<path d="M101.85,191.14C97.34,201,82.29,224,40,224a8,8,0,0,1-8-8c0-42.29,23-57.34,32.86-61.85a8,8,0,0,1,6.64,14.56c-6.43,2.93-20.62,12.36-23.12,38.91,26.55-2.5,36-16.69,38.91-23.12a8,8,0,1,1,14.56,6.64Zm122-144a16,16,0,0,0-15-15c-12.58-.75-44.73.4-71.4,27.07h0L88,108.7A8,8,0,0,1,76.67,97.39l26.56-26.57A4,4,0,0,0,100.41,64H74.35A15.9,15.9,0,0,0,63,68.68L28.7,103a16,16,0,0,0,9.07,27.16l38.47,5.37,44.21,44.21,5.37,38.49a15.94,15.94,0,0,0,10.78,12.92,16.11,16.11,0,0,0,5.1.83A15.91,15.91,0,0,0,153,227.3L187.32,193A16,16,0,0,0,192,181.65V155.59a4,4,0,0,0-6.83-2.82l-26.57,26.56a8,8,0,0,1-11.71-.42,8.2,8.2,0,0,1,.6-11.1l49.27-49.27h0C223.45,91.86,224.6,59.71,223.85,47.12Z"/>', '<path d="M234.29,114.85l-45,38.83L203,211.75a16.4,16.4,0,0,1-24.5,17.82L128,198.49,77.47,229.57A16.4,16.4,0,0,1,53,211.75l13.76-58.07-45-38.83A16.46,16.46,0,0,1,31.08,86l59-4.76,22.76-55.08a16.36,16.36,0,0,1,30.27,0l22.75,55.08,59,4.76a16.46,16.46,0,0,1,9.37,28.86Z"/>', '<path d="M221.8,175.94C216.25,166.38,208,139.33,208,104a80,80,0,1,0-160,0c0,35.34-8.26,62.38-13.81,71.94A16,16,0,0,0,48,200H88.81a40,40,0,0,0,78.38,0H208a16,16,0,0,0,13.8-24.06ZM128,216a24,24,0,0,1-22.62-16h45.24A24,24,0,0,1,128,216Z"/>', '<path d="M223.68,66.15,135.68,18a15.88,15.88,0,0,0-15.36,0l-88,48.17a16,16,0,0,0-8.32,14v95.64a16,16,0,0,0,8.32,14l88,48.17a15.88,15.88,0,0,0,15.36,0l88-48.17a16,16,0,0,0,8.32-14V80.18A16,16,0,0,0,223.68,66.15ZM128,120,47.65,76,128,32l80.35,44Zm8,99.64V133.83l80-43.78v85.76Z"/>', '<path d="M176,232a8,8,0,0,1-8,8H88a8,8,0,0,1,0-16h80A8,8,0,0,1,176,232Zm40-128a87.55,87.55,0,0,1-33.64,69.21A16.24,16.24,0,0,0,176,186v6a16,16,0,0,1-16,16H96a16,16,0,0,1-16-16v-6a16,16,0,0,0-6.23-12.66A87.59,87.59,0,0,1,40,104.49C39.74,56.83,78.26,17.14,125.88,16A88,88,0,0,1,216,104Zm-32.11-9.34a57.6,57.6,0,0,0-46.56-46.55,8,8,0,0,0-2.66,15.78c16.57,2.79,30.63,16.85,33.44,33.45A8,8,0,0,0,176,104a9,9,0,0,0,1.35-.11A8,8,0,0,0,183.89,94.66Z"/>'];
  // what the chat or program is about -> icon (first match wins)
  const TOPIC_ICONS = [
    [/apk|android|mobile|phone|موبايل|تليفون|تطبيق|app\b|call|مكالم/i, "phone"],
    [/video|فيديو|farewell|film|render|رندر|مونتاج/i, "video"],
    [/plex|jellyfin|media|tdarr|sonarr|radarr|مسلسل|فيلم|movie/i, "media"],
    [/router|راوتر|wifi|واي ?فاي|network|شبكة|نت\b|internet|انترنت/i, "router"],
    [/nas|server|سيرفر|docker|backup|باك ?اب|storage|تخزين/i, "server"],
    [/speaker|سماعة|ياسمينا|yasmina|voice|صوت/i, "speaker"],
    [/desk|مكتب|esp32|arduino|linak|mac|dynabook|laptop|لابتوب/i, "desk"],
    [/home|البيت|بيت|smart|ذكي|light|نور|lamp/i, "home"],
    [/music|song|أغاني|اغاني|موسيقى|spotify/i, "music"],
    [/money|فلوس|bank|بنك|invoice|فاتورة|budget|ميزانية|price|سعر/i, "money"],
    [/mail|email|ايميل|إيميل|gmail/i, "mail"],
    [/photo|image|صور|camera|كاميرا|poster/i, "camera"],
    [/game|لعبة|العاب|ألعاب/i, "game"],
    [/design|تصميم|ui|ux|واجهة|logo|لوجو/i, "design"],
    [/data|database|sql|excel|sheet|dashboard|داشبورد|تقرير|report|chart/i, "chart"],
    [/secur|password|باسورد|أمان|امان|key|مفتاح|login/i, "lock"],
    [/web|site|موقع|landing|html|seo/i, "web"],
    [/doc|pdf|word|مستند|ملف|كتاب|book|write|كتابة|مقال/i, "doc"],
    [/travel|سفر|trip|flight|طيران|booking|فندق/i, "travel"],
    [/bug|error|fix|crash|عطل|مشكلة|إصلاح/i, "tools"],
    [/code|git|repo|python|script|كود|برمجة|deploy/i, "code"],
    [/bot|agent|ai\b|claude|gpt|gemini|ذكاء/i, "bot"]
  ];
  // emoji some callers send (older scripts) -> the matching clean icon
  const EMOJI_ICON = { "🗄️": "server", "🗄": "server", "🎞️": "video", "🎬": "video", "📱": "phone", "📡": "router", "🔊": "speaker",
    "🏠": "home", "🍿": "media", "🎵": "music", "💰": "money", "✉️": "mail", "📷": "camera", "🎮": "game", "🎨": "design",
    "📊": "chart", "🔒": "lock", "🌐": "web", "📄": "doc", "🧳": "travel", "🤖": "bot", "🛠️": "tools", "💻": "code", "🚨": "alert", "🪑": "desk" };
  const MONO = ["#475569", "#2f6fdf", "#0f766e", "#7c3aed", "#b45309", "#be185d", "#0369a1", "#15803d"];
  /** The picture pinned to a caller: an icon that fits what it is about, else its initials. Stays the same once chosen. */
  function pinnedFace(key, hint) {
    let m = {}; try { m = JSON.parse(localStorage.getItem("faces2") || "{}"); } catch (e) {}
    if (!m[key] || (m[key].auto && hint)) {
      const topic = hint ? TOPIC_ICONS.find(([re]) => re.test(hint)) : null;
      if (topic) m[key] = { k: topic[1] };
      else if (!m[key]) {
        let h = 0; for (const ch of key) h = (h * 31 + ch.codePointAt(0)) >>> 0;
        const name = String(hint || key).replace(/^claude[:|]?|Claude Code ·?/gi, "").trim();
        const words = name.split(/[\s\-_|:]+/).filter(Boolean);
        const init = (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || "?").slice(0, 2)).toUpperCase();
        m[key] = { t: init, c: MONO[h % MONO.length], auto: true };
      }
      try { localStorage.setItem("faces2", JSON.stringify(m)); } catch (x) {}
    }
    return m[key];
  }
  /** key: who to pin the picture to; icon: a URL, an icon name or an emoji the caller sent (wins); claude: add the Claude badge */
  function avatarHTML(key, icon, cls, claude, hint) {
    const badge = claude ? `<i class="badge">${I.spark}</i>` : "";
    if (/^https?:\/\//.test(icon || "")) return `<div class="${cls}" style="background:#333"><img src="${esc(icon)}" alt="">${badge}</div>`;
    const sent = icon && icon !== "claude" ? (ICONS[icon] ? icon : EMOJI_ICON[icon]) : null;
    const f = sent ? { k: sent } : pinnedFace(String(key || "?"), hint);
    if (f.k && ICONS[f.k]) {
      const [c1, c2, svg] = ICONS[f.k];
      return `<div class="${cls} pro" style="--c1:${c1};--c2:${c2}"><svg class="pi ph" viewBox="0 0 256 256">${svg}</svg>${badge}</div>`;
    }
    const c = f.c || "#475569";
    let h = 0; for (const ch of String(key || "?")) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    return `<div class="${cls} pro" style="--c1:color-mix(in srgb,${c} 70%,#fff);--c2:color-mix(in srgb,${c} 75%,#000)"><svg class="pi ph" viewBox="0 0 256 256">${GENERIC[h % GENERIC.length]}</svg>${badge}</div>`;
  }

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function toast(msg) {
    let t = $(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2300);
  }

  // ---------- sheets opened over a page (الأجهزة, رسالة, …) ----------
  // Android's back gesture closes the top sheet (not the page behind it), a drag down closes it too,
  // and a page change takes every sheet with it, so none is left floating over another page.
  const Sheets = (() => {
    const stack = []; let skipPop = 0;
    const isSheet = (n) => n.nodeType === 1 && n.parentNode === document.body && n.querySelector(":scope > .sheet-bg");
    new MutationObserver((ms) => {
      for (const m of ms) {
        m.addedNodes.forEach((n) => { if (isSheet(n) && !stack.includes(n)) { n.classList.add("fs"); stack.push(n); history.pushState({ sheet: stack.length }, ""); } });
        m.removedNodes.forEach((n) => {
          const i = stack.indexOf(n); if (i < 0) return;
          stack.splice(i, 1);
          if (history.state && history.state.sheet) { skipPop++; history.back(); }   // closed by a tap: take its back step away too
        });
      }
      backBtn();
    }).observe(document.body, { childList: true });
    // every sheet fills the screen (nothing behind it to tap by mistake) and has a back button on top
    let back;
    function backBtn() {
      if (!back) {
        // a solid bar across the top: the button stays in one place and the page scrolls under the bar, not under the button
        back = document.createElement("div"); back.className = "sheetback";
        back.innerHTML = `<button aria-label="رجوع"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>رجوع</span></button>`;
        back.querySelector("button").onclick = () => { const top = stack[stack.length - 1]; if (top) top.remove(); };
        document.documentElement.appendChild(back);   // outside body, so it is not taken for a sheet
      }
      back.classList.toggle("show", stack.length > 0);
    }
    window.addEventListener("popstate", () => {
      if (skipPop) { skipPop--; return; }
      const top = stack.pop(); if (top) top.remove();
    });
    window.addEventListener("hashchange", () => { while (stack.length) stack.pop().remove(); });
    // drag down from the top of a sheet to close it
    let drag = null, touching = false, waiting = [];
    document.addEventListener("touchstart", (e) => {
      const sh = e.target.closest && e.target.closest("body > div > .sheet");
      if (!sh) return;
      touching = true;
      drag = e.touches.length > 1 || e.target.closest("input,textarea,[data-nodrag]") || sh.scrollTop > 0 ? null : { sh, y0: e.touches[0].clientY, dy: 0 };
    }, { passive: true });
    document.addEventListener("touchmove", (e) => {
      if (!drag) return;
      const dy = e.touches[0].clientY - drag.y0;
      if (drag.sh.scrollTop > 0 || (dy < 0 && !drag.dy)) { drag = null; return; }   // he is scrolling, not closing
      drag.dy = Math.max(0, dy); drag.sh.style.transition = "none"; drag.sh.style.transform = `translateY(${drag.dy}px)`;
    }, { passive: true });
    const end = () => {
      if (drag) {
        const { sh, dy } = drag; drag = null;
        sh.style.transition = ""; sh.style.transform = "";
        if (dy > 110 && sh.parentNode) sh.parentNode.remove();
      }
      touching = false; const w = waiting; waiting = []; w.forEach((f) => f());
    };
    document.addEventListener("touchend", end, { passive: true });
    document.addEventListener("touchcancel", end, { passive: true });
    // a redraw while a finger is on the sheet kills the scroll or the tap: hold it until the finger is up
    return { later(f) { if (touching) waiting.push(f); else f(); } };
  })();

  // ---------- call history (kept on the phone) ----------
  // questions you answered «متسألنيش تاني» for, from callers that can't remember it themselves
  const Always = {
    all() { try { return JSON.parse(localStorage.getItem("always") || "[]"); } catch (e) { return []; } },
    has(k) { return this.all().includes(k); },
    add(k) { const a = this.all(); if (!a.includes(k)) { a.push(k); localStorage.setItem("always", JSON.stringify(a.slice(-300))); } }
  };
  const History = {
    all() {
      let h; try { h = JSON.parse(localStorage.getItem("history") || "[]"); } catch (e) { h = []; }
      // calls the phone turned away (blocked caller / airplane mode) wait in native until we read them (APK 11+)
      let b = []; try { if (window.Native && window.Native.takeBlocked) b = JSON.parse(window.Native.takeBlocked() || "[]"); } catch (e) {}
      if (b.length) { h = h.concat(b).sort((x, y) => (y.ts || 0) - (x.ts || 0)).slice(0, 100); localStorage.setItem("history", JSON.stringify(h)); }
      return h;
    },
    add(item) { const h = this.all(); h.unshift(item); localStorage.setItem("history", JSON.stringify(h.slice(0, 100))); }
  };
  // ---------- Gemini usage (estimated on the phone; Google has no balance API for free keys) ----------
  // The daily budget learns itself: when Gemini reports the quota is exhausted, the minutes
  // used so far become the limit (averaged over the last 3 observations); if a day goes past
  // the current budget without hitting the limit, the budget is raised to what was used.
  const Usage = {
    today() { return new Date().toDateString(); },
    learn() { try { return JSON.parse(localStorage.getItem("learn") || "{}"); } catch (e) { return {}; } },
    saveLearn(l) { localStorage.setItem("learn", JSON.stringify(l)); },
    get() {
      let u; try { u = JSON.parse(localStorage.getItem("usage") || "{}"); } catch (e) { u = {}; }
      if (u.day !== this.today()) {
        if (u.day && !u.exhausted && u.seconds / 60 > this.budgetMin()) this.setLearned(u.seconds / 60, "raised");
        u = { day: this.today(), seconds: 0, calls: 0, exhausted: false };
        this.save(u);
      }
      return u;
    },
    save(u) { localStorage.setItem("usage", JSON.stringify(u)); },
    addCall(seconds) {
      const u = this.get(); u.seconds += Math.max(0, seconds); u.calls += 1; this.save(u);
      if (!u.exhausted && u.seconds / 60 > this.budgetMin()) this.setLearned(u.seconds / 60, "raised");
    },
    markExhausted() {
      const u = this.get();
      if (u.exhausted) return;
      u.exhausted = true; this.save(u);
      const used = u.seconds / 60;
      if (used >= 0.5) {
        const l = this.learn();
        l.samples = (l.samples || []).concat([+used.toFixed(1)]).slice(-3);
        this.saveLearn(l);
        this.setLearned(l.samples.reduce((x, y) => x + y, 0) / l.samples.length, "limit");
      }
    },
    setLearned(min, why) {
      const l = this.learn();
      l.budget = Math.max(1, Math.round(min * 10) / 10); l.when = Date.now(); l.why = why;
      this.saveLearn(l);
    },
    budgetMin() {
      const l = this.learn();
      if (l.budget) return l.budget;
      return +(localStorage.getItem("budgetMin") || config.dailyBudgetMinutes || 30);
    },
    learnedNote() {
      const l = this.learn();
      if (!l.budget) return "لسه بيتعلّم: الحد هيتظبط لوحده أول ما يخلص مرة";
      const d = new Date(l.when).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
      return (l.why === "limit" ? "اتحسب لوحده من آخر مرة الحد خلص" : "اتعلّى لوحده بعد ما عدّيته") + " · " + d;
    },
    percentLeft() {
      const u = this.get();
      if (u.exhausted) return 0;
      return Math.max(0, Math.round(100 - (u.seconds / 60) / this.budgetMin() * 100));
    }
  };

  function ringGauge(p) {
    const r = 52, c = 2 * Math.PI * r, col = p > 50 ? "#1fbf62" : p > 20 ? "#ffab2e" : "#f2443a";
    return `<svg viewBox="0 0 130 130" class="g-ring">
      <circle cx="65" cy="65" r="${r}" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="12"/>
      <circle cx="65" cy="65" r="${r}" fill="none" stroke="${col}" stroke-width="12" stroke-linecap="round"
        stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p / 100)}" transform="rotate(-90 65 65)" class="g-arc"/>
      <text x="65" y="66" text-anchor="middle" dominant-baseline="middle" class="g-num">${p}%</text>
      <text x="65" y="92" text-anchor="middle" class="g-lbl">متبقي</text></svg>`;
  }

  function analogGauge(p) {
    // semicircle dial 0..100 from left (-90deg) to right (+90deg), with ticks and a needle
    let ticks = "";
    for (let i = 0; i <= 100; i += 10) {
      const a = (-90 + i * 1.8) * Math.PI / 180, big = i % 50 === 0;
      const r1 = big ? 44 : 48, r2 = 56;
      ticks += `<line x1="${65 + r1 * Math.sin(a)}" y1="${70 - r1 * Math.cos(a)}" x2="${65 + r2 * Math.sin(a)}" y2="${70 - r2 * Math.cos(a)}"
        stroke="rgba(255,255,255,${big ? .9 : .45})" stroke-width="${big ? 2.4 : 1.4}" stroke-linecap="round"/>`;
    }
    const arc = (from, to, col) => {
      const p1 = (-90 + from * 1.8) * Math.PI / 180, p2 = (-90 + to * 1.8) * Math.PI / 180, R = 60;
      return `<path d="M ${65 + R * Math.sin(p1)} ${70 - R * Math.cos(p1)} A ${R} ${R} 0 0 1 ${65 + R * Math.sin(p2)} ${70 - R * Math.cos(p2)}" stroke="${col}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    };
    const deg = -90 + p * 1.8;
    return `<svg viewBox="-8 0 146 100" class="g-dial">
      ${arc(0, 20, "#f2443a")}${arc(20, 50, "#ffab2e")}${arc(50, 100, "#1fbf62")}
      ${ticks}
      <text x="14" y="92" class="g-tk">0</text><text x="116" y="92" text-anchor="end" class="g-tk">100</text>
      <g class="needle" style="transform:rotate(${deg}deg)"><line x1="65" y1="70" x2="65" y2="22" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>
      <circle cx="65" cy="70" r="7" fill="#d97757" stroke="#fff" stroke-width="2"/></svg>`;
  }

  function usageCard(s) {
    const u = Usage.get(), p = Usage.percentLeft(), used = (u.seconds / 60), b = Usage.budgetMin();
    const left = Math.max(0, b - used);
    return `<div class="sec">رصيد Gemini النهارده</div>
      <div class="card pad usage">
        <div class="gauges">
          <div class="gbox">${ringGauge(p)}</div>
          <div class="gbox">${analogGauge(p)}<div class="g-cap">${u.exhausted ? "الحد خلص" : left.toFixed(1) + " دقيقة فاضلة"}</div></div>
        </div>
        <div class="ustats">
          <div><b>${used.toFixed(1)}</b><span>دقيقة اتصرفت</span></div>
          <div><b>${u.calls}</b><span>مكالمة</span></div>
          <div><b>${b}</b><span>الحد اليومي (دقيقة)</span></div>
        </div>
        <div class="learn">⚙︎ ${Usage.learnedNote()}</div>
        <div class="foot" style="margin:12px 0 0">${s.hasGeminiKey ? "" : "⚠️ مفيش مفتاح Gemini، المكالمات بتستخدم صوت الموبايل المجاني. "}تقدير محسوب على الموبايل، لأن Google مش بتوفّر طريقة تعرّف بيها الرصيد. كل مرة الحد بيخلص، التطبيق بيسجّل اتصرف قد إيه ويعدّل الحد لوحده.</div>
      </div>`;
  }

  // ---------- Home agent: shared secret + HMAC signing (must match home-agent/signing.py) ----------
  const Home = {
    secret() {
      let s = localStorage.getItem("homeSecret");
      if (!s) {
        const b = new Uint8Array(24); crypto.getRandomValues(b);
        s = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
        localStorage.setItem("homeSecret", s);
      }
      if (s !== this._shared && window.Native && window.Native.setHomeSecret) { window.Native.setHomeSecret(s); this._shared = s; }
      return s;
    },
    async sign(id, ts, text) {
      const enc = new TextEncoder();
      const k = await crypto.subtle.importKey("raw", enc.encode(this.secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const sig = await crypto.subtle.sign("HMAC", k, enc.encode(`${id}|${ts}|${text}`));
      return [...new Uint8Array(sig)].map((x) => x.toString(16).padStart(2, "0")).join("");
    },
    async publish(suffix, obj, field) {
      const st = JSON.parse(native.getState());
      obj.ts = Date.now();
      obj.sig = await this.sign(obj.id, obj.ts, obj[field]);
      const r = await fetch(`${st.server}/${st.channel}-${suffix}`, { method: "POST", body: JSON.stringify(obj) });
      if (!r.ok) throw new Error("HTTP " + r.status);
    },
    // a command is kept in the outbox until ntfy took it: no request is lost to a bad connection or a closed call
    command(text) {
      const item = { id: "c-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), command: text, at: Date.now() };
      Outbox.put(item);
      return this.publish("cmd", { id: item.id, command: text }, "command").then(() => Outbox.drop(item.id));
    },
    answer(id, answer, decision, via) { return this.publish("a", { id, answer, decision: decision || "", via }, "answer"); }
  };
  // SmartThings tag notices (e.g. «Detected movement by …») go to the NAS, which makes the speaker say them.
  // Android needs «notification access» for that: share the home secret with the app and ask once.
  setTimeout(() => {
    try {
      Home.secret();
      const N = window.Native;
      if (!N || !N.tagWatchAllowed || location.hash.startsWith("#call") || N.tagWatchAllowed() || localStorage.getItem("tagAsked")) return;
      localStorage.setItem("tagAsked", "1");
      if (confirm("عشان ياسمينا تقول حركة التاجات (زي كوكي): افتح «Claude Call» في الشاشة الجاية وفعّله.")) N.openTagWatchSettings();
    } catch (e) {}
  }, 4000);
  window.__Home = Home;
  const Outbox = {
    all() { try { return JSON.parse(localStorage.getItem("outbox") || "[]"); } catch (e) { return []; } },
    save(a) { localStorage.setItem("outbox", JSON.stringify(a)); },
    put(it) { this.save(this.all().concat(it)); },
    drop(id) { this.save(this.all().filter((x) => x.id !== id)); },
    busy: false,
    async flush() {
      if (this.busy || !window.Native) return;
      this.busy = true;
      try {
        for (const it of this.all()) {
          if (Date.now() - it.at < 20000) continue;   // its first send may still be on its way
          if (Date.now() - it.at > 3600_000) {   // an hour old: too late to do it now, say so in the log
            this.drop(it.id);
            History.add({ ts: Date.now(), id: it.id, topic: "dial", title: "البيت", question: it.command, answer: "ماتبعتش: النت كان واقع ساعة", blocked: "" });
            continue;
          }
          try { await Home.publish("cmd", { id: it.id, command: it.command }, "command"); this.drop(it.id); toast("✓ أمر متأخر وصل للبيت: " + it.command.slice(0, 40)); }
          catch (e) { break; }
        }
      } finally { this.busy = false; }
    }
  };
  setTimeout(() => Outbox.flush(), 3000);
  setInterval(() => Outbox.flush(), 20000);
  addEventListener("online", () => Outbox.flush());

  function timeAgo(ts) {
    const d = new Date(ts), now = new Date();
    const hm = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    if (d.toDateString() === now.toDateString()) return hm;
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) + " " + hm;
  }

  // =====================================================================
  // HOME (tabs: home / recents / settings)
  // =====================================================================
  let homeTimer, tab = sessionStorage.getItem("tab") || "home";
  // the call put the phone in "communication" audio mode; put it back, or the phone (and APK 31) thinks you're on a call from then on
  function endCallNow(remove) { try { native.setSpeaker(false); } catch (e) {} native.endCall(remove); }
  function renderHome() {
    clearInterval(homeTimer);
    const s = JSON.parse(native.getState());
    let body = "";
    if (tab === "home") body = homeTab(s);
    else if (tab === "recents") body = recentsTab();
    else if (tab === "callers") body = `<div class="oneui-head" style="height:22vh;min-height:150px"><h1>مين يكلمني</h1></div>
      <p class="hint-p">لكل برنامج اختار يكلمك في إيه، أو اقفله خالص. لو قفلته، طلباته هتفضل على الكمبيوتر بس.</p>${callersCard()}`;
    else body = settingsTab(s);
    app.innerHTML = `<div class="home">${body}</div>
      <nav class="nav">
        <button data-t="home" class="${tab === "home" ? "on" : ""}">${I.home}الرئيسية</button>
        <button data-t="recents" class="${tab === "recents" ? "on" : ""}">${I.recents}السجل</button>
        <button data-t="callers" class="${tab === "callers" ? "on" : ""}">${I.people}المتصلين</button>
        <button data-t="settings" class="${tab === "settings" ? "on" : ""}">${I.gear}الإعدادات</button>
      </nav>`;
    app.querySelectorAll(".nav button").forEach((b) => b.onclick = () => { tab = b.dataset.t; sessionStorage.setItem("tab", tab); renderHome(); });
    bindHome(s);
    const refresh = () => {
      const st = JSON.parse(native.getState());
      const ok = st.enabled && st.status.indexOf("✅") >= 0;
      const el = $("#st");
      if (el) el.innerHTML = `<span class="dot ${ok ? "ok" : st.enabled ? "warn" : ""}"></span>${esc(st.enabled ? st.status.replace(" ✅", "") : "الاستقبال مقفول")}`;
    };
    let n = 0;
    const house = () => House.refresh().then(() => { const c = $("#housecard"); if (c && tab === "home") { const t = document.createElement("div"); t.innerHTML = houseCard(); c.replaceWith(t.querySelector("#housecard")); bindHouse(); }
      const nw = $("#nightwrap"); if (nw && tab === "home") { const html = nightCard(); if (nw.innerHTML !== html) nw.innerHTML = html; } });
    if (tab === "home") house();
    refresh(); homeTimer = setInterval(() => { refresh(); if (tab === "home" && ++n % 40 === 0) house(); }, 1500);
  }

  // «البيت دلوقتي»: is the NAS alive, today's internet, open problems, the last power cut; each opens its page
  const mbTxt = (x) => x >= 1000 ? (x / 1000).toFixed(x >= 10000 ? 0 : 1) + " جيجا" : Math.round(x) + " ميجا";
  const agoTxt = (sec) => !isFinite(sec) ? "—" : sec < 90 ? "دلوقتي" : sec < 3600 ? "من " + Math.round(sec / 60) + " دقيقة" : sec < 86400 ? "من " + Math.round(sec / 3600) + " ساعة" : "من " + Math.round(sec / 86400) + " يوم";
  // in the morning (5:00 -> 13:00): what happened while he slept, from the NAS's heartbeat; a tap opens the logbook
  function nightCard() {
    const h = House.get(), hr = new Date().getHours();
    if (!h || !h.night || hr < 5 || hr >= 13 || localStorage.getItem("nightSeen") === String(h.night.to)) return "";
    if (h.t < h.night.to - 600) {   // the last word from the NAS came before the night ended: silent (Dec 12) or the night not over yet
      if (House.age(h) < 720) return "";
      return `<div class="card pad nightcard" id="nightcard"><div class="nhead"><b>🌙 وانت نايم</b><button id="nightx">×</button></div><div class="nlist"><span>⚠️ الـ NAS ماكانش بيرد ${agoTxt(House.age(h)).replace("من ", "من ")}، فمعرفش إيه اللي حصل بعدها</span></div></div>`;
    }
    const n = h.night.n || {}, parts = [];
    if (n.cam) parts.push(`📹 ${n.cam} ${n.cam === 1 ? "حركة" : "حركات"} على الكاميرات`);
    if (n.power) parts.push(`⚡ النور قطع ${n.power === 1 ? "مرة" : n.power + " مرات"}`);
    if (n.problem) parts.push(`⚠️ ${n.problem} ${n.problem === 1 ? "مشكلة" : "مشاكل"}` + (n.solved ? ` (${n.solved} اتحلت)` : ""));
    if (n.tv) parts.push("📺 التلفزيون فصل من الشبكة");
    if (n.netdown) parts.push(`📡 خط النت قطع ${n.netdown === 1 ? "مرة" : n.netdown + " مرات"}`);
    if (n.newdev) parts.push(`📶 ${n.newdev === 1 ? "جهاز جديد" : n.newdev + " أجهزة جديدة"} دخل الشبكة`);
    if (n.net) parts.push(`🌐 ${n.net} ${n.net === 1 ? "حاجة" : "حاجات"} في النت`);
    if (n.update) parts.push("🔄 الـ NAS اتحدّث");
    return `<div class="card pad nightcard" id="nightcard"><div class="nhead"><b>🌙 وانت نايم</b><button id="nightx">×</button></div>
      ${parts.length ? `<div class="nlist">${parts.map((x) => `<span>${x}</span>`).join("")}</div><small>دوس تشوف التفاصيل في سجل البيت</small>` : `<div class="nlist"><span>✓ الليلة عدّت هادية، مفيش حاجة حصلت</span></div>`}</div>`;
  }
  // «الجديد»: what was added (once per batch of versions), each item opens its page
  const WHATS_NEW = { v: 173, items: [
    ["📶", "مين على الشبكة", "كل جهاز متوصّل بالواي فاي دلوقتي، وأي جهاز جديد يدخل بيتكتب في سجل البيت", "net"],
    ["📡", "خط النت", "الراوتر بيشيك على النت كل دقيقة: كل قطع بمدته والـ ping، حتى لو الـ NAS واقف", "netq"],
    ["📦", "باقة الشهر", "حدّد باقتك وشوف فاضل كام، والبيت يكلمك عند ٨٠٪ ولما تخلص", "plan"],
    ["🌙", "قطع النت كل ليلة", "من «مين على الشبكة» ← جهاز ← «كل ليلة…»: الراوتر يقطعه ويرجّعه لوحده", "net"],
    ["🎙️", "اقطع النت بصوتك", "في المكالمة: «اقطع النت عن التابلت ساعة» أو «رجّعه» بيتعمل على طول", ""],
    ["📊", "ملخص الأسبوع", "من سجل البيت: النت والكهربا وخط النت والكاميرات، مقارنة بالأسبوع اللي فات", "log"],
    ["🛟", "الـ NAS بيحمي نفسه", "لو نسخة جديدة وقعت أول ما اشتغلت، بيرجع لوحده لآخر نسخة كانت شغالة", "log"]] };
  function newCard() {
    if (+(localStorage.getItem("newSeen") || 0) >= WHATS_NEW.v) return "";
    if (!localStorage.getItem("newSeen") && !localStorage.getItem("houseHB")) { localStorage.setItem("newSeen", String(WHATS_NEW.v)); return ""; }   // a fresh install: nothing is «new»
    return `<div class="card pad newcard" id="newcard"><div class="nhead"><b>✨ الجديد في البرنامج</b><button id="newx">×</button></div>
      ${WHATS_NEW.items.map(([i, t, x, a]) => `<button class="nitem" data-new="${a}"><span class="ni">${i}</span><div><b>${t}</b><small>${x}</small></div>${a ? `<span class="chev">‹</span>` : ""}</button>`).join("")}</div>`;
  }
  function houseCard() {
    const h = House.get(), age = House.age(h), on = age < 720, probs = h ? h.problems || [] : [];
    const st = !h ? `<span class="dot warn"></span><b>لسه مفيش إشارة من الـ NAS</b>`
      : on ? `<span class="dot ok"></span><b>البيت شغال</b><small>آخر إشارة ${agoTxt(age)}</small>`
      : `<span class="dot bad"></span><b>الـ NAS مش بيرد</b><small>آخر إشارة ${agoTxt(age)}</small>`;
    const cut = h && h.last_cut ? agoTxt(Date.now() / 1000 - h.last_cut.to) : "—";
    return `<div class="sec">البيت دلوقتي</div><div class="card pad housecard" id="housecard">
      <button class="hstat ${h && !on ? "off" : ""}" data-h="devs">${st}<span class="chev">‹</span></button>
      ${h && !on ? `<small class="rhint warn">مكالمات البيت والكاميرات ومراقبة النت واقفة لحد ما يرجع. لو طوّل: Container Manager على الـ NAS ← claude-home ← Restart.</small>` : ""}
      <div class="htiles">
        <button data-h="usage"><b>${h ? mbTxt(h.today_mb || 0) : "—"}</b><small>النت النهارده</small></button>
        <button data-h="issues"><b class="${probs.length ? "warn" : "ok"}">${h ? (probs.length || "✓") : "—"}</b><small>${!h ? "المشاكل" : probs.length ? (probs.length === 1 ? "مشكلة" : "مشاكل") + " في البيت" : "مفيش مشاكل"}</small></button>
        <button data-h="power"><b>${cut}</b><small>آخر قطع كهربا</small></button>
      </div>
      ${h && on && (h.net_on != null || (h.netq && h.netq.at)) ? `<button class="hnet" data-h="net">${!(h.netq && h.netq.at) ? "<span>📡 خط النت: لسه مفيش قياس</span>" : h.netq.down ? `<span class="warn">📡 خط النت قاطع ${agoTxt(Date.now() / 1000 - h.netq.down)}</span>`
        : `<span>📡 خط النت شغال${h.netq && h.netq.ping != null ? " · " + h.netq.ping + " ms" : ""}</span>`}${h.net_on != null ? `<span>📶 ${h.net_on} أجهزة متوصّلة</span>` : ""}</button>` : ""}
      ${h && (h.top_today || []).length ? `<div class="htop">${h.top_today.map(([n, mb]) => `<span>${esc(n)} <b>${mbTxt(mb)}</b></span>`).join("")}</div>` : ""}
      ${probs.length ? `<div class="hprob">${probs.slice(0, 3).map((p) => `<span>⚠️ ${esc(p[1])}</span>`).join("")}</div>` : ""}
      <button class="hlog" data-h="log"><span>${h && h.last_event ? (EV_KIND[h.last_event.k] || ["•"])[0] + " " + esc(h.last_event.x) + " · " + agoTxt(Date.now() / 1000 - h.last_event.t) : "📖 اللي حصل في البيت"}</span><b>سجل البيت ‹</b></button>
    </div>`;
  }
  // one-tap shortcuts on the home screen for what he does most (each goes straight to the NAS, the answer as a toast)
  const QUICK = [
    ["cams", "الكاميرات دلوقتي", "📹"], ["clip", "آخر حدث على التلفزيون", "🎬"], ["desk", "المكتب", "🪑"],
    ["tv", "التلفزيون", "📺"], ["yas", "سكّت ياسمينا", "🔇"],
  ];
  const quickRow = () => `<div class="quick" id="quick">${QUICK.map(([k, l, e]) => `<button data-q="${k}"><span>${e}</span>${l}</button>`).join("")}</div>`;
  function quickAct(k) {
    const act = (cmd, wait) => { if (wait) toast(wait); return nasDevices(cmd).then((b) => { toast(b.result || "✓"); return b; }).catch((e) => toast("مقدرتش أوصل للـ NAS: " + e.message)); };
    const st = (() => { try { return JSON.parse(localStorage.getItem("devState") || "null") || {}; } catch (e) { return {}; } })();
    if (k === "cams") {
      toast("بجهّز البث… ثواني");
      nasDevices({ op: "act", what: "live_phone" }).then((b) => {
        const url = (b.state && b.state.clips_url) || st.clips_url;
        if (/جاهز|شغال/.test(b.result || "") && url) N.openUrl(url + "/play.html?src=" + encodeURIComponent("live.m3u8")); else toast(b.result || "البث ماشتغلش");
      }).catch((e) => toast("مقدرتش أوصل للـ NAS: " + e.message));
    } else if (k === "clip") act({ op: "act", what: "clip_tv" }, "ببعت آخر حدث للتلفزيون…");
    else if (k === "yas") act({ op: "act", what: "yas_stop" });
    else if (k === "desk") actionMenu("المكتب", "", true, [["الشغل (قعدة)", () => act({ op: "act", what: "desk", args: ["go", "WORKING"] }, "المكتب بيتحرك…")],
      ["الوصول (وقوف)", () => act({ op: "act", what: "desk", args: ["go", "ARRIVING"] }, "المكتب بيتحرك…")],
      ["المشي", () => act({ op: "act", what: "desk", args: ["go", "AWAY"] }, "المكتب بيتحرك…")], ["وقّفه", () => act({ op: "act", what: "desk", args: ["stop"] })]]);
    else if (k === "tv") actionMenu("التلفزيون", "", true, [["شغّله", () => act({ op: "act", what: "tv_on" }, "بشغّل التلفزيون… ممكن ياخد دقيقة")],
      ["وقّف / كمّل اللي شغال", () => act({ op: "act", what: "tv_pause" })], ["اقفله", () => act({ op: "act", what: "tv_off" })]]);
  }
  // «سجل البيت»: what happened in the house (camera events, power cuts, problems and their fixes, the TV on the
  // network, internet hogs, Windows Update blocks, desk moves, NAS updates), newest first, by day; kept on the phone
  const EV_KIND = { cam: ["📹", "الكاميرات"], power: ["⚡", "الكهربا"], problem: ["⚠️", "المشاكل"], solved: ["✅", "المشاكل"], tv: ["📺", "الأجهزة"],
    desk: ["🪑", "الأجهزة"], net: ["🌐", "النت"], newdev: ["📶", "النت"], netdown: ["📡", "النت"], update: ["🔄", "الأجهزة"] };
  function houseLog() {
    let ev = (() => { try { return JSON.parse(localStorage.getItem("houseEvents") || "null"); } catch (e) { return null; } })(), f = "الكل", fresh = false;
    const m = document.createElement("div");
    const hm = (t) => new Date(t * 1000).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" });
    const dayName = (t) => { const a = new Date(t * 1000), n = new Date(), y = new Date(); y.setDate(y.getDate() - 1);
      return a.toDateString() === n.toDateString() ? "النهارده" : a.toDateString() === y.toDateString() ? "امبارح" : a.toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "numeric" }); };
    const render = () => {
      const prev = m.querySelector(".logview"), top = prev ? prev.scrollTop : 0;
      const cats = ["الكل", ...new Set(Object.values(EV_KIND).map((x) => x[1]))];
      const list = (ev || []).filter((e) => f === "الكل" || (EV_KIND[e.k] || ["", "الأجهزة"])[1] === f);
      let last = "", body = "";
      for (const e of list) {
        const d = dayName(e.t);
        if (d !== last) { body += `${last ? "</div>" : ""}<div class="sec">${esc(d)}</div><div class="card">`; last = d; }
        const k = EV_KIND[e.k] || ["•", ""];
        body += `<${e.clip ? `button data-clip="${esc(e.clip)}"` : "div"} class="row evrow"><span class="evi">${k[0]}</span><div class="ri"><b>${esc(e.x)}</b>${e.clip ? "<small>دوس يشتغل على التلفزيون</small>" : ""}</div><span class="evt">${hm(e.t)}</span></${e.clip ? "button" : "div"}>`;
      }
      if (last) body += "</div>";
      m.innerHTML = `<div class="sheet-bg show" id="lgbg"></div><div class="sheet show alwsheet logview"><div>
        <h3>سجل البيت <small>${fresh ? "آخر ٧ أيام" : ev ? "بجيب الجديد…" : ""}</small></h3>
        <button class="opt small" id="lgweek" style="margin:2px 0 6px">📊 ملخص الأسبوع</button>
        <div class="chips evchips">${cats.map((c) => `<button class="chip ${c === f ? "on" : ""}" data-f="${esc(c)}">${esc(c)}</button>`).join("")}</div>
        ${ev ? (body || `<div class="empty">مفيش حاجة حصلت هنا الأيام دي</div>`) : `<div class="empty">بجيب السجل من الـ NAS…</div>`}
        <button class="opt" id="lgx" style="margin-top:10px">تمام</button></div></div>`;
      m.querySelector(".logview").scrollTop = top;
      m.querySelector("#lgbg").onclick = m.querySelector("#lgx").onclick = () => m.remove();
      m.querySelectorAll("[data-f]").forEach((b) => b.onclick = () => { f = b.dataset.f; native.vibrate(10); render(); });
      m.querySelector("#lgweek").onclick = () => { native.vibrate(10); weekView(ev || []); };
      m.querySelectorAll("[data-clip]").forEach((b) => b.onclick = () => actionMenu("الحدث ده", "", true, [["شغّله على التلفزيون", () =>
        nasDevices({ op: "act", what: "clip_tv", name: b.dataset.clip }).then((r) => toast(r.result || "✓")).catch((e) => toast("مقدرتش أوصل للـ NAS: " + e.message))]]));
    };
    render(); document.body.appendChild(m);
    nasDevices({ op: "events", days: 7 }).then((b) => { if (b.events) { ev = b.events; fresh = true; try { localStorage.setItem("houseEvents", JSON.stringify(ev)); } catch (e) {} if (m.isConnected) render(); } })
      .catch((e) => { if (m.isConnected) { toast("مقدرتش أجيب السجل: " + e.message); if (!ev) { ev = []; render(); } } });
  }
  // «الأجهزة على الشبكة» (like Fing): every device the router has seen, online first, today's MB, «جديد» for one first
  // seen in the last day; a tap: pause / give back its internet (the router ends a pause on time by itself)
  // what kind of device, from its name (the router's or his own): an icon for the list
  const devKind = (n) => /\btab|ipad/i.test(n) ? "📲" : /\bs2\d|galaxy|iphone|phone|redmi|xiaomi|oppo|realme|vivo|huawei|honor|pixel|oneplus|infinix|tecno|samsung|android/i.test(n) ? "📱"
    : /\btv\b|haier|bravia|chromecast|roku|fire.?stick/i.test(n) ? "📺" : /\bcam|ezviz|hikvision|imou|tapo/i.test(n) ? "📹"
    : /desktop|laptop|dynabook|macbook|\bmac\b|hp|dell|lenovo|asus|acer|\bpc\b|win/i.test(n) ? "💻" : /nas|ds\d{3}|synology/i.test(n) ? "🗄️"
    : /esp|desk|tasmota|shelly|sonoff|tuya|smart|plug|bulb/i.test(n) ? "🔌" : /echo|alexa|speaker|yasmina|nest|home/i.test(n) ? "🔊" : /ps\d|xbox|switch|playstation/i.test(n) ? "🎮" : "📡";
  function netView() {
    let list = (() => { try { return JSON.parse(localStorage.getItem("netDevs") || "null"); } catch (e) { return null; } })(), fresh = false, showOff = false;
    const m = document.createElement("div"), now = () => Date.now() / 1000;
    const nm = (x) => x.name || x.host || x.mac;
    const row = (x) => {
      const isNew = x.first && now() - x.first < 86400 && list.some((y) => y.first && x.first - y.first > 7200);
      const sub = [x.ip, x.on ? (x.mb ? "النهارده " + mbTxt(x.mb) : "متوصّل") : x.last ? "آخر مرة " + agoTxt(now() - x.last) : "مش متوصّل",
        x.paused != null ? "⏸ النت مقطوع عنه" : "", x.sched ? "🌙 كل يوم " + x.sched[0] + "–" + x.sched[1] : ""].filter(Boolean).join(" · ");
      return `<button class="row netrow" data-mac="${esc(x.mac)}"><span class="dkind ${x.on ? "on" : ""}">${devKind(nm(x) + " " + (x.host || ""))}</span><div class="ri"><b>${esc(nm(x))}${isNew ? ` <span class="newtag">جديد</span>` : ""}</b><small>${esc(sub)}</small></div><span class="chev">‹</span></button>`;
    };
    const render = () => {
      const prev = m.querySelector(".netview"), top = prev ? prev.scrollTop : 0;
      const on = (list || []).filter((x) => x.on), off = (list || []).filter((x) => !x.on);
      m.innerHTML = `<div class="sheet-bg show" id="ntbg"></div><div class="sheet show alwsheet netview logview"><div>
        <h3>على الشبكة <small>${fresh ? on.length + " متوصّلين دلوقتي" : list ? "بجيب الجديد…" : ""}</small></h3>
        ${!list ? `<div class="empty">بجيب الأجهزة من الـ NAS…</div>` : !list.length ? `<div class="empty">لسه الـ NAS ماشافش أجهزة (بيبص كل ٣ دقايق)</div>` : `
        <div class="sec">متوصّلين دلوقتي · ${on.length}</div>${on.length ? `<div class="card">${on.map(row).join("")}</div>` : `<div class="empty">ولا جهاز</div>`}
        ${off.length ? `<button class="opt small" id="ntoff" style="margin:10px 0">${showOff ? "اخفي" : "اعرض"} اللي مش متوصّلين (${off.length})</button>
          ${showOff ? `<div class="card">${off.map(row).join("")}</div>` : ""}` : ""}`}
        <small class="rhint">من جدول الراوتر نفسه (بيتحدّث كل ٣ دقايق). أي جهاز جديد يدخل الشبكة بيتكتب في سجل البيت.</small>
        <button class="opt" id="ntx" style="margin-top:10px">تمام</button></div></div>`;
      m.querySelector(".netview").scrollTop = top;
      m.querySelector("#ntbg").onclick = m.querySelector("#ntx").onclick = () => { clearInterval(tick); m.remove(); };
      const t = m.querySelector("#ntoff"); if (t) t.onclick = () => { showOff = !showOff; native.vibrate(10); render(); };
      m.querySelectorAll("[data-mac]").forEach((b) => b.onclick = () => { native.vibrate(10);
        const x = list.find((y) => y.mac === b.dataset.mac); if (!x) return;
        const go = (cmd, wait) => { toast(wait); nasDevices(cmd).then((r) => { toast(r.result || "✓"); load(); }).catch((e) => toast("مقدرتش أوصل للـ NAS: " + e.message)); };
        const info = [x.host && x.host !== nm(x) ? "اسمه في الراوتر " + x.host : "", x.ip, x.mac, x.first ? "أول مرة شفته " + agoTxt(now() - x.first) : ""].filter(Boolean).join(" · ");
        // every night (Google Wifi / Plume's bedtime): the router pauses it at that time by itself
        const sch = (a, b) => go({ op: "act", what: "sched", mac: x.mac, start: a, end: b, name: nm(x) }, a ? "بظبط الجدول…" : "بشيل الجدول…");
        const nightly = ["كل ليلة…", () => actionMenu("اقطع النت عن " + nm(x) + " كل يوم", x.sched ? "دلوقتي: من " + x.sched[0] + " لـ " + x.sched[1] : "الراوتر بيقطعه ويرجّعه لوحده كل يوم", true,
          [["من ١١ بالليل لـ ٧ الصبح", () => sch("23:00", "07:00")], ["من ١٢ بالليل لـ ٧ الصبح", () => sch("00:00", "07:00")], ["من ١ بالليل لـ ٨ الصبح", () => sch("01:00", "08:00")],
            ...(x.sched ? [["شيل الجدول", () => sch("", "")]] : [])])];
        if (x.paused != null) { actionMenu(nm(x), info, true, [["رجّع النت", () => go({ op: "act", what: "resume", mac: x.mac, name: nm(x) }, "برجّع النت…")], nightly]); return; }
        const morning = (() => { const d = new Date(); d.setHours(7, 0, 0, 0); if (d < new Date()) d.setDate(d.getDate() + 1); return Math.max(1, Math.ceil((d - new Date()) / 60000)); })();
        const p = (min) => go({ op: "act", what: "pause", mac: x.mac, minutes: min, name: nm(x) }, "بقطع النت عن " + nm(x) + "…");
        actionMenu(nm(x), info, true, [["اقطع النت نص ساعة", () => p(30)], ["اقطع النت ساعة", () => p(60)], ["اقطع النت لحد الصبح (٧)", () => p(morning)], ["اقطع النت لحد ما أرجّعه", () => p(0), 1], nightly]);
      });
    };
    const load = () => nasDevices({ op: "net" }).then((b) => { if (b.net) { list = b.net; fresh = true; try { localStorage.setItem("netDevs", JSON.stringify(list)); localStorage.setItem("netDevsAt", String(Date.now())); } catch (e) {} if (m.isConnected) render(); } })
      .catch((e) => { if (m.isConnected) { toast("مقدرتش أجيب الأجهزة: " + e.message); if (!list) { list = []; render(); } } });
    const tick = setInterval(() => { if (!m.isConnected) { clearInterval(tick); return; } load(); }, 60000);
    render(); document.body.appendChild(m); load();
  }
  // «ملخص الأسبوع»: this week against the one before, from what the phone already keeps (usage, power, the line, the logbook)
  function weekView(ev) {
    const u = UsageCache.get() || {}, d = (() => { try { return JSON.parse(localStorage.getItem("devState") || "null") || {}; } catch (e) { return {}; } })();
    const now = Date.now() / 1000, W = 7 * 86400;
    const sum = (a) => a.reduce((x, y) => x + (y || 0), 0);
    const h14 = u.house14 || [], thisW = sum(h14.slice(-7)), lastW = sum(h14.slice(-14, -7));
    const cutsIn = (cuts, a, b) => (cuts || []).filter((c) => c.to > now - a && c.to <= now - b);
    const pw = [cutsIn((d.power || {}).cuts, W, 0), cutsIn((d.power || {}).cuts, 2 * W, W)];
    const nq = [cutsIn((d.netq || {}).cuts, W, 0), cutsIn((d.netq || {}).cuts, 2 * W, W)];
    const evW = (k) => ev.filter((e) => e.k === k && e.t > now - W).length;
    const dur = (l) => { const m = Math.round(sum(l.map((c) => c.to - c.from)) / 60); return m < 60 ? m + " دقيقة" : (m / 60).toFixed(1) + " ساعة"; };
    const delta = (a, b, unit, lowGood) => { if (!b) return ""; const pc = Math.round((a - b) / b * 100); if (Math.abs(pc) < 5) return `<small class="wd">زي الأسبوع اللي فات</small>`;
      const good = lowGood ? pc < 0 : pc > 0, was = " (" + (unit || mbTxt)(b) + ")";
      if (pc > 300) return `<small class="wd ${good ? "ok" : "warn"}">▲ أكتر بكتير من الأسبوع اللي فات${was}</small>`;
      return `<small class="wd ${good ? "ok" : "warn"}">${pc > 0 ? "▲" : "▼"} ${Math.abs(pc)}٪ عن الأسبوع اللي فات${unit ? was : ""}</small>`; };
    const devs = (u.devices || []).map((e) => [e.name, sum((e.d14 || []).slice(-7)), sum((e.d14 || []).slice(-14, -7))]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const days = (u.days14 || []).slice(-7), peak = h14.slice(-7).reduce((bi, v, i, a) => v > a[bi] ? i : bi, 0);
    const tile = (icon, title, big, sub) => `<div class="wtile"><span>${icon}</span><div><small>${title}</small><b>${big}</b>${sub || ""}</div></div>`;
    const m = document.createElement("div");
    m.innerHTML = `<div class="sheet-bg show" id="wkbg"></div><div class="sheet show alwsheet weekview"><div>
      <h3>ملخص الأسبوع <small>آخر ٧ أيام</small></h3>
      ${tile("🌐", "النت اللي اتسحب", h14.length ? mbTxt(thisW) : "—", h14.length ? delta(thisW, lastW, mbTxt, true) + (days[peak] ? `<small class="wd">أكتر يوم: ${new Date(days[peak] + "T12:00").toLocaleDateString("ar-EG", { weekday: "long" })} ${mbTxt(h14.slice(-7)[peak])}</small>` : "") : `<small class="wd">لسه مفيش أرقام</small>`)}
      ${tile("⚡", "الكهربا", pw[0].length ? (pw[0].length === 1 ? "قطعت مرة" : `قطعت ${pw[0].length} مرات`) : "ماقطعتش ✓", pw[0].length ? `<small class="wd">${dur(pw[0])} في المجموع${pw[1].length ? " · الأسبوع اللي فات " + pw[1].length : ""}</small>` : "")}
      ${d.netq && d.netq.at ? tile("📡", "خط النت", nq[0].length ? (nq[0].length === 1 ? "قطع مرة" : `قطع ${nq[0].length} مرات`) : "ماقطعش ✓", nq[0].length ? `<small class="wd">${dur(nq[0])} في المجموع${nq[1].length ? " · الأسبوع اللي فات " + nq[1].length : ""}</small>` : (d.netq.ping_med != null ? `<small class="wd">الـ ping العادي ${d.netq.ping_med} ms</small>` : "")) : ""}
      ${tile("📹", "حركات الكاميرات", String(evW("cam")), "")}
      ${tile("⚠️", "مشاكل", String(evW("problem")), evW("solved") ? `<small class="wd ok">${evW("solved")} اتحلت لوحدها</small>` : "")}
      ${devs.length ? `<div class="sec">أكتر الأجهزة الأسبوع ده</div><div class="card">${devs.map(([n, a, b]) => `<div class="row"><div class="ri"><b>${esc(n)}</b>${delta(a, b, null, true)}</div><b class="wmb">${mbTxt(a)}</b></div>`).join("")}</div>` : ""}
      <small class="rhint">من الأرقام اللي على الموبايل (آخر مرة اتحدّثت من الـ NAS).</small>
      <button class="opt" id="wkx" style="margin-top:10px">تمام</button></div></div>`;
    document.body.appendChild(m);
    m.querySelector("#wkbg").onclick = m.querySelector("#wkx").onclick = () => m.remove();
  }
  // the house in words, for the voice in a call (house_status)
  function houseStatusText(h, u) {
    if (!h) return "مفيش بيانات من الـ NAS لسه.";
    const age = House.age(h), out = [];
    out.push(age < 720 ? "الـ NAS شغال (آخر إشارة " + agoTxt(age) + ")." : "الـ NAS مش بيرد " + agoTxt(age) + "، فالأرقام دي قديمة.");
    out.push("النت النهارده: " + mbTxt(h.today_mb || 0) + "، والشهر ده من " + (h.month_from || "15") + ": " + mbTxt(h.month_mb || 0) + "."
      + (h.quota_gb ? (h.month_mb / 1000 < h.quota_gb ? " فاضل من الباقة (" + h.quota_gb + " جيجا) " + mbTxt(h.quota_gb * 1000 - h.month_mb) + "." : " الباقة (" + h.quota_gb + " جيجا) خلصت.") : ""));
    const devs = ((u && u.devices) || []).filter((e) => e.today && e.today[0] >= 50).sort((a, b) => b.today[0] - a.today[0]).slice(0, 4);
    if (devs.length) out.push("أكتر الأجهزة النهارده: " + devs.map((e) => e.name + " " + mbTxt(e.today[0]) + (e.today[1].length ? " (" + e.today[1].slice(0, 2).map((x) => x[0] + " " + mbTxt(x[1])).join("، ") + ")" : "") + (e.paused != null ? " [النت مقطوع عنه]" : "")).join("؛ ") + ".");
    else if ((h.top_today || []).length) out.push("أكتر الأجهزة النهارده: " + h.top_today.map(([n, mb]) => n + " " + mbTxt(mb)).join("، ") + ".");
    out.push((h.problems || []).length ? "مشاكل مفتوحة: " + h.problems.map((p) => p[1]).join("؛ ") + "." : "مفيش مشاكل مفتوحة في البيت.");
    if (h.net_on != null) out.push(h.net_on + " أجهزة متوصّلة بالشبكة دلوقتي.");
    if (h.netq && h.netq.down) out.push("خط النت قاطع دلوقتي من " + agoTxt(Date.now() / 1000 - h.netq.down).replace("من ", "") + ".");
    else if (h.last_netcut) out.push("آخر قطع في خط النت " + agoTxt(Date.now() / 1000 - h.last_netcut.to) + " (" + Math.max(1, Math.round((h.last_netcut.to - h.last_netcut.from) / 60)) + " دقيقة)" + (h.netq && h.netq.ping != null ? "، والـ ping دلوقتي " + h.netq.ping + " ms" : "") + ".");
    if (h.last_cut && h.last_cut.to) out.push("آخر قطع كهربا " + agoTxt(Date.now() / 1000 - h.last_cut.to) + " (" + Math.max(1, Math.round((h.last_cut.to - h.last_cut.from) / 60)) + " دقيقة).");
    if (h.last_event) out.push("آخر حاجة حصلت: " + h.last_event.x + " " + agoTxt(Date.now() / 1000 - h.last_event.t) + ".");
    return out.join("\n");
  }
  function bindHouse() {   // again after each redraw of the card (it is replaced, with its handler)
    const c = $("#housecard"); if (!c) return;
    c.onclick = (e) => { const b = e.target.closest("[data-h]"); if (!b) return; native.vibrate(10);
      const w = b.dataset.h; if (w === "issues") issuesSheet(); else if (w === "log") houseLog(); else if (w === "net") netView(); else devicesSheet(w === "devs" ? "" : w); };
  }
  function homeTab(s) {
    const last = History.all()[0];
    return `
      <div class="oneui-head"><h1>Claude Call</h1><div class="st" id="st"></div></div>
      <div class="hero">${meshHTML}
        <div class="hero-in">${sparkAv}<div><h2>كلّم Claude</h2><small>قول أمر يتعمل في البيت: الراوتر، الـ NAS، الماك، السماعة…</small></div></div>
        <div class="fabs">
          <div><button class="callfab" id="dial">${I.phone}</button><div class="cap2">اتصل</div></div>
          <div><button class="callfab msgfab" id="msgdial">${I.msg}</button><div class="cap2">رسالة</div></div>
        </div>
      </div>
      <div id="updbanner"></div>
      <div id="nightwrap">${nightCard()}</div>
      <div id="newwrap">${newCard()}</div>
      ${houseCard()}
      ${quickRow()}
      ${airRow()}
      <div class="card">
        <div class="row"><div class="ic pro" style="--c1:var(--green);--c2:color-mix(in srgb,var(--green) 62%,#000)">${I.phone}</div>
          <div class="ri"><b>استقبال المكالمات</b><small>${s.enabled ? "شغال" : "مقفول"}</small></div>
          <button class="sw ${s.enabled ? "on" : ""}" id="sw"></button></div>
        <div class="row"><div class="ic pro" style="--c1:#6d5ce8;--c2:color-mix(in srgb,#6d5ce8 62%,#000)">${I.spark}</div>
          <div class="ri"><b>الصوت الذكي (Gemini)</b><small class="${s.hasGeminiKey ? "ok" : "warn"}">${s.hasGeminiKey ? "شغال: محادثة طبيعية" : "ضيف المفتاح من الإعدادات"}</small></div></div>
      </div>
      ${usageCard(s)}
      ${last ? `<div class="sec">آخر مكالمة</div><div class="card">${recRow(last)}</div>` : ""}`;
  }

  const TOPIC_ICON = { decision: "✋", alert: "🚨", report: "📋", info: "🔔", dial: "🏠" };
  // old log entries were saved before calls carried a topic: guess it from what the call looked like
  function recTopic(h) {
    if (h.topic === "dial" || TOPICS[h.topic]) return h.topic;
    if (/^h-alr-/.test(h.id || "")) return "alert";
    if (/^h-rep-/.test(h.id || "") || h.kind === "report" || /تقرير/.test(h.title || "")) return "report";
    return "decision";
  }
  function recSource(h) { return h.source || (h.project ? "claude:" + h.project.toLowerCase() : ""); }
  function recRow(h, i) {
    const ok = /^approve/.test(h.decision || ""), no = h.decision === "deny" || h.answer === "__declined__" || h.missed;
    const color = h.blocked ? "#8e8e93" : h.missed ? "#f2443a" : ok ? "var(--green)" : no ? "#f2443a" : "#3e91ff";
    const ans = h.blocked === "airplane" ? "اتمنعت: وضع الطيارة ✈️" : h.blocked ? "اتمنعت: إنت قافل المتصل ده أو النوع ده" : h.missed ? "فائتة" : h.answer === "__declined__" ? "رفضت المكالمة" : h.answer === "__elsewhere__" ? "اتقرر من الكمبيوتر" : esc(h.answer);
    const who = h.topic === "dial" ? (h.via === "text" ? "إنت بعت رسالة للبيت" : "إنت اتصلت بالبيت") : (h.caller || (h.project ? "Claude Code · " + h.project : h.title || "Claude"));
    const isClaude = h.app === "claude" || /^Claude|^claude:/.test(who + recSource(h));
    const av = h.topic === "dial" ? `<div class="ic pro" style="--c1:var(--green);--c2:color-mix(in srgb,var(--green) 62%,#000)">${I.home}</div>`
      : avatarHTML(isClaude ? recSource(h) + "|" + (h.title || "") : recSource(h) || who, h.icon, "ic av-s", isClaude, (h.title || "") + " " + who);
    const t = recTopic(h);
    const cat = `<span class="cat t-${t}">${TOPIC_ICON[t]} ${t === "dial" ? "أمر للبيت" : TOPICS[t]}</span>`;
    return `<div class="rec" data-i="${i == null ? "" : i}">${av}
      <div class="ri" style="flex:1;min-width:0"><div class="who"><b>${esc(who)}</b>${cat}</div>
        <div class="q"><span class="why">السبب:</span> ${esc(shortReason(h.question))}</div>
        <div class="a"><span class="dot2" style="background:${color}"></span><b>${ans}</b></div></div>
      <div class="tm">${timeAgo(h.ts)}</div></div>`;
  }
  // a written request to the house instead of a call: same signed command, same log as «أوامري»
  function msgSheet() {
    const sheet = document.createElement("div");
    sheet.innerHTML = `<div class="sheet-bg show" id="msbg"></div><div class="sheet show msgsheet"><div>
      <h3>رسالة للبيت</h3>
      <textarea id="mstext" rows="4" dir="auto" placeholder="اكتب طلبك… (مثلاً: شغّل آخر حدث من الكاميرات على التلفزيون)"></textarea>
      <button class="opt" id="mssend">ابعت</button></div></div>`;
    document.body.appendChild(sheet);
    const close = () => sheet.remove();
    const ta = sheet.querySelector("#mstext");
    ta.value = sessionStorage.getItem("msgDraft") || "";
    ta.oninput = () => sessionStorage.setItem("msgDraft", ta.value);
    setTimeout(() => ta.focus(), 50);
    sheet.querySelector("#msbg").onclick = close;
    sheet.querySelector("#mssend").onclick = () => {
      const text = ta.value.trim();
      if (!text) { ta.focus(); return; }
      const id = "msg-" + Date.now();
      History.add({ ts: Date.now(), id, topic: "dial", title: "البيت", question: "رسالة مكتوبة", answer: text, decision: "instructions", via: "text" });
      Home.command(text).then(() => toast("✓ الرسالة وصلت للبيت")).catch((e) => toast("هتتبعت أول ما النت يرجع: " + e.message));
      sessionStorage.removeItem("msgDraft");
      native.vibrate(30);
      close(); renderHome();
    };
  }

  function recSheet(h) {   // from the log: stop this caller, or just this kind of call from it
    const id = recSource(h); if (!id || h.topic === "dial") return;
    const name = h.caller || (h.project ? "Claude Code · " + h.project : h.title || id), t = recTopic(h);
    const sheet = document.createElement("div");
    sheet.innerHTML = `<div class="sheet-bg show" id="rsbg"></div><div class="sheet show"><div>
      <h3>${esc(name)}</h3><p>${esc(h.question)}</p>
      <button class="opt" data-a="topic">ماتكلمنيش في «${TOPICS[t] || t}» من ${esc(name)}</button>
      <button class="opt" data-a="all">اقفل ${esc(name)} خالص</button>
      <button class="opt" data-a="go">افتح صفحة المتصلين</button></div></div>`;
    document.body.appendChild(sheet);
    const close = () => sheet.remove();
    sheet.querySelector("#rsbg").onclick = close;
    sheet.querySelectorAll("[data-a]").forEach((b) => b.onclick = () => {
      const rules = JSON.parse(native.getRules() || "{}"), r = rules[id] || { on: true, topics: Object.keys(TOPICS) };
      if (b.dataset.a === "all") { r.on = false; toast("مش هيكلمك تاني ✓"); }
      else if (b.dataset.a === "topic") { r.topics = (r.topics || Object.keys(TOPICS)).filter((x) => x !== t); toast("تمام، مش هيكلمك في " + (TOPICS[t] || t)); }
      if (b.dataset.a !== "go") { rules[id] = r; native.setRules(JSON.stringify(rules)); }
      else { tab = "callers"; sessionStorage.setItem("tab", tab); }
      close(); renderHome();
    });
  }

  // «متسألنيش تاني»: what the phone remembers itself + what the NAS remembers (asked over the signed home channel)
  function alwaysLabel(k) {
    const m = /^([^|]*)\|(.*)$/.exec(k);
    return m ? `${m[1] || "مكالمة"}: ${m[2].replace(/[.؟?]?\s*توافق؟?$/, "").slice(0, 90)}` : k;
  }
  // the NAS's answer on <channel>-st, read from ONE open connection: polling every 1.5 s ran into ntfy's
  // rate limit (HTTP 429), because the phone on the home Wi-Fi shares its address with the NAS
  async function waitSt(id, since, ms) {
    const st = JSON.parse(native.getState()), ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(`${st.server}/${st.channel}-st/json?since=${since}`, { signal: ctl.signal });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const rd = r.body.getReader(), dec = new TextDecoder(), pend = []; let buf = "";
      for (;;) {
        const { value, done } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let i; while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i); buf = buf.slice(i + 1);
          try { const m = JSON.parse(line); if (m.event === "message") {
            // an answer over 4 KB (the state with the week's clips) comes as an attachment: read it (it was ignored and the app
            // showed its saved copy from days ago: yesterday's clips, Cam1, the TV tile not answering, Dec 11)
            if (m.attachment && m.attachment.url) { pend.push(m.attachment.url); continue; }
            const b = JSON.parse(m.message); if (b.id === id) return b; } } catch (e) {}
        }
        while (pend.length) {
          try { const b = await (await fetch(pend.shift(), { signal: ctl.signal })).json(); if (b && b.id === id) return b; } catch (e) { if (e.name === "AbortError") throw e; }
        }
      }
    } catch (e) { if (e.name !== "AbortError") throw e; }
    finally { clearTimeout(t); ctl.abort(); }
    throw new Error("الـ NAS مارَدّش");
  }
  async function nasAlways(op, list) {
    const id = "c-alw-" + Date.now().toString(36);
    const since = Math.floor(Date.now() / 1000) - 2;
    await Home.publish("cmd", { id, kind: "always", command: JSON.stringify(op === "set" ? { op, list } : { op }) }, "command");
    return (await waitSt(id, since, 20000)).list || [];
  }
  function alwaysSheet() {
    const sheet = document.createElement("div");
    let phone = Always.all(), nas = null, nasOn = new Set(), phoneOn = new Set(phone), nasErr = "";
    const row = (grp, k, on, label) => `<label class="alw"><input type="checkbox" data-g="${grp}" data-k="${esc(k)}" ${on ? "checked" : ""}><span>${esc(label)}</span></label>`;
    const draw = () => {
      sheet.innerHTML = `<div class="sheet-bg show" id="asbg"></div><div class="sheet show alwsheet"><div>
        <h3>متسألنيش تاني</h3><p>العلامة معناها إنه بيوافق لوحده من غير ما يكلمك. شيلها عشان يرجع يسألك.</p>
        <div class="sec">🗄️ الـ NAS</div>
        ${nas === null ? `<div class="empty">${nasErr ? esc(nasErr) : "بجيب القايمة من الـ NAS…"}</div>` : nas.length ? nas.map((k) => row("nas", k, nasOn.has(k), k)).join("") : `<div class="empty">مفيش حاجة</div>`}
        <div class="sec">📱 مكالمات تانية (الموبايل فاكرها)</div>
        ${phone.length ? phone.map((k) => row("phone", k, phoneOn.has(k), alwaysLabel(k))).join("") : `<div class="empty">مفيش حاجة</div>`}
        <small class="rhint">الماك والداينابوك فاكرين اختياراتهم على الجهاز نفسه (ملف always.json جوه فولدر ‎.claude-call).</small>
        <button class="opt" id="asdone">تمام</button></div></div>`;
      sheet.querySelector("#asbg").onclick = close;
      sheet.querySelector("#asdone").onclick = close;
      sheet.querySelectorAll("input[data-g]").forEach((c) => c.onchange = () => {
        const set = c.dataset.g === "nas" ? nasOn : phoneOn;
        if (c.checked) set.add(c.dataset.k); else set.delete(c.dataset.k);
      });
    };
    const close = async () => {
      sheet.remove();
      localStorage.setItem("always", JSON.stringify(Always.all().filter((k) => phoneOn.has(k) || !phone.includes(k))));
      if (nas && (nasOn.size !== nas.length)) {
        try { await nasAlways("set", [...nasOn]); toast("✓ الـ NAS هيرجع يسألك على اللي شلته"); }
        catch (e) { toast("مقدرتش أوصل للـ NAS: " + e.message); }
      }
    };
    document.body.appendChild(sheet); draw();
    nasAlways("get").then((l) => { nas = l; nasOn = new Set(l); if (sheet.isConnected) draw(); })
      .catch((e) => { nasErr = "مقدرتش أجيب قايمة الـ NAS: " + e.message; if (sheet.isConnected) draw(); });
  }

  // «الأجهزة»: the NAS keeps the settings (tags.json, face_tv.on); this page reads and changes them over the signed channel
  async function nasDevices(cmd, onGo, again) {   // onGo: the desk's «it got the command now» (the move's drawing starts from it)
    const id = "c-dev-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), since = Math.floor(Date.now() / 1000) - 2;
    await Home.publish("cmd", { id, kind: "devices", command: JSON.stringify(cmd) }, "command");
    if (onGo) waitSt(id + "-go", since, 60000).then((g) => { if (g && g.go) onGo(g.go); }).catch(() => {});
    let b;
    // a look (not an action) that gets no answer is asked once more: the NAS restarts for a minute when it updates itself
    try { b = await waitSt(id, since, cmd.op === "act" ? 170000 : again ? 40000 : 25000); }   // «تشغيل التلفزيون» or the live view can take a couple of minutes
    catch (e) { if (again || !(cmd.op === "get" || cmd.op === "desk_peek")) throw e; return nasDevices(cmd, onGo, true); }
    if (b.error) throw new Error(b.error);
    return b;
  }
  // «استهلاك النت» numbers are always kept on the phone (he asked, Dec 12: quick to read) and refreshed every 3 minutes
  // while the app is open, so the page opens at once with the latest; it says how old they are
  const UsageCache = {
    get() { try { return JSON.parse(localStorage.getItem("usageCache") || "null"); } catch (e) { return null; } },
    at() { return +localStorage.getItem("usageCacheAt") || 0; },
    put(u) { if (!u || !u.devices) return; try { localStorage.setItem("usageCache", JSON.stringify(u)); localStorage.setItem("usageCacheAt", String(Date.now())); } catch (e) {} },
    busy: false,
    refresh() {
      if (UsageCache.busy || document.visibilityState === "hidden") return Promise.resolve(UsageCache.get());
      UsageCache.busy = true;
      return nasDevices({ op: "usage" }).then((b) => { if (b && b.usage) UsageCache.put(b.usage); return UsageCache.get(); })
        .catch(() => UsageCache.get()).finally(() => { UsageCache.busy = false; });
    },
  };
  // the NAS says «I'm alive» with the house at a glance every 5 minutes on <channel>-hb (Dec 12: it was down all
  // night and nothing showed it); the home screen shows the last one, and the NAS as not answering when it is old
  const House = {
    get() { try { return JSON.parse(localStorage.getItem("houseHB") || "null"); } catch (e) { return null; } },
    age(h) { return h && h.t ? Date.now() / 1000 - h.t : Infinity; },
    async refresh() {
      if (document.visibilityState === "hidden") return House.get();
      try {
        const st = JSON.parse(native.getState());
        if (!st.server || !st.channel) return House.get();
        const ac = new AbortController(), to = setTimeout(() => ac.abort(), 12000);
        const r = await fetch(`${st.server}/${st.channel}-hb/json?poll=1&since=40m`, { signal: ac.signal });
        const lines = (await r.text()).trim().split("\n").filter(Boolean);
        for (let i = lines.length - 1; i >= 0; i--) {
          let m;
          try { const ev = JSON.parse(lines[i]); if (ev.event !== "message") continue;
            m = ev.attachment && ev.attachment.url ? await (await fetch(ev.attachment.url, { signal: ac.signal })).json() : JSON.parse(ev.message); }   // over 4 KB comes as a file
          catch (e) { continue; }
          if (!m || typeof m.t !== "number") continue;
          const cur = House.get();
          if (!cur || typeof cur.t !== "number" || m.t >= cur.t) localStorage.setItem("houseHB", JSON.stringify(m));
          break;
        }
        clearTimeout(to);
      } catch (e) {}
      return House.get();
    },
  };
  setTimeout(() => UsageCache.refresh(), 20000);
  setInterval(() => UsageCache.refresh(), 180000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && Date.now() - UsageCache.at() > 120000) UsageCache.refresh(); });
  // «الأجهزة»: a device with an on/off state is one glass icon that shows it; a tap flips it (Phosphor fill glyphs)
  const DEV_ICONS = {
    tv: "<path d=\"M216,64H147.31l34.35-34.34a8,8,0,1,0-11.32-11.32L128,60.69,85.66,18.34A8,8,0,0,0,74.34,29.66L108.69,64H40A16,16,0,0,0,24,80V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V80A16,16,0,0,0,216,64Zm0,136H40V80H216V200ZM200,100v80a4,4,0,0,1-4,4H60a4,4,0,0,1-4-4V100a4,4,0,0,1,4-4H196A4,4,0,0,1,200,100Z\"/>", live: "<path d=\"M168,128a40,40,0,1,1-40-40A40,40,0,0,1,168,128Zm40,0a79.74,79.74,0,0,0-20.37-53.33,8,8,0,1,0-11.92,10.67,64,64,0,0,1,0,85.33,8,8,0,0,0,11.92,10.67A79.79,79.79,0,0,0,208,128ZM80.29,85.34A8,8,0,1,0,68.37,74.67a79.94,79.94,0,0,0,0,106.67,8,8,0,0,0,11.92-10.67,63.95,63.95,0,0,1,0-85.33Zm158.28-4A119.48,119.48,0,0,0,213.71,44a8,8,0,1,0-11.42,11.2,103.9,103.9,0,0,1,0,145.56A8,8,0,1,0,213.71,212,120.12,120.12,0,0,0,238.57,81.29ZM32.17,168.48A103.9,103.9,0,0,1,53.71,55.22,8,8,0,1,0,42.29,44a119.87,119.87,0,0,0,0,168,8,8,0,1,0,11.42-11.2A103.61,103.61,0,0,1,32.17,168.48Z\"/>", spkOn: "<path d=\"M160,32.25V223.69a8.29,8.29,0,0,1-3.91,7.18,8,8,0,0,1-9-.56l-65.57-51A4,4,0,0,1,80,176.16V79.84a4,4,0,0,1,1.55-3.15l65.57-51a8,8,0,0,1,10,.16A8.27,8.27,0,0,1,160,32.25ZM60,80H32A16,16,0,0,0,16,96v64a16,16,0,0,0,16,16H60a4,4,0,0,0,4-4V84A4,4,0,0,0,60,80Zm126.77,20.84a8,8,0,0,0-.72,11.3,24,24,0,0,1,0,31.72,8,8,0,1,0,12,10.58,40,40,0,0,0,0-52.88A8,8,0,0,0,186.74,100.84Zm40.89-26.17a8,8,0,1,0-11.92,10.66,64,64,0,0,1,0,85.34,8,8,0,1,0,11.92,10.66,80,80,0,0,0,0-106.66Z\"/>", spkOff: "<path d=\"M213.92,210.62a8,8,0,1,1-11.84,10.76L160,175.09v48.6a8.29,8.29,0,0,1-3.91,7.18,8,8,0,0,1-9-.56l-65.55-51A4,4,0,0,1,80,176.18V87.09L42.08,45.38A8,8,0,1,1,53.92,34.62Zm-27.21-55.46a8,8,0,0,0,11.29-.7,40,40,0,0,0,0-52.88,8,8,0,1,0-12,10.57,24,24,0,0,1,0,31.72A8,8,0,0,0,186.71,155.16Zm40.92-80.49a8,8,0,1,0-11.92,10.66,64,64,0,0,1,0,85.34,8,8,0,1,0,11.92,10.66,80,80,0,0,0,0-106.66ZM153,119.87a4,4,0,0,0,7-2.7V32.25a8.27,8.27,0,0,0-2.88-6.4,8,8,0,0,0-10-.16L103.83,59.33a4,4,0,0,0-.5,5.85ZM60,80H32A16,16,0,0,0,16,96v64a16,16,0,0,0,16,16H60a4,4,0,0,0,4-4V84A4,4,0,0,0,60,80Z\"/>", camOn: "<path d=\"M192,72V184a16,16,0,0,1-16,16H32a16,16,0,0,1-16-16V72A16,16,0,0,1,32,56H176A16,16,0,0,1,192,72Zm58,.25a8.23,8.23,0,0,0-6.63,1.22L209.78,95.86A4,4,0,0,0,208,99.19v57.62a4,4,0,0,0,1.78,3.33l33.78,22.52a8,8,0,0,0,8.58.19,8.33,8.33,0,0,0,3.86-7.17V80A8,8,0,0,0,250,72.25Z\"/>", camOff: "<path d=\"M256,80.23v95.45a8.33,8.33,0,0,1-3.86,7.17,8,8,0,0,1-8.58-.19l-33.78-22.52a4,4,0,0,1-1.78-3.33V99.19a4,4,0,0,1,1.78-3.32l33.78-22.53a8,8,0,0,1,9.73.66A8.23,8.23,0,0,1,256,80.23ZM53.92,34.62A8,8,0,1,0,42.08,45.38L51.73,56H32A16,16,0,0,0,16,72V184a16,16,0,0,0,16,16H182.64l19.44,21.38a8,8,0,1,0,11.84-10.76ZM185,155.07a4,4,0,0,0,7-2.7V72a16,16,0,0,0-16-16H104a4,4,0,0,0-3,6.69Z\"/>",
  };
  DEV_ICONS.desk = "<path d=\"M248,64H8A8,8,0,0,0,8,80h8V192a8,8,0,0,0,16,0V144H224v48a8,8,0,0,0,16,0V80h8a8,8,0,0,0,0-16ZM80,112H56a8,8,0,0,1,0-16H80a8,8,0,0,1,0,16Zm56,8a8,8,0,0,1-16,0V88a8,8,0,0,1,16,0Zm64-8H176a8,8,0,0,1,0-16h24a8,8,0,0,1,0,16Z\"/>";
  DEV_ICONS.bolt = "<path d=\"M213.85,125.46l-112,120a8,8,0,0,1-13.69-7l14.66-73.33L45.19,143.49a8,8,0,0,1-3-13l112-120a8,8,0,0,1,13.69,7L153.18,90.9l57.63,21.61a8,8,0,0,1,3,12.95Z\"/>";
  DEV_ICONS.wifi = "<path d=\"M140,204a12,12,0,1,1-12-12A12,12,0,0,1,140,204ZM237.08,87A172,172,0,0,0,18.92,87,8,8,0,0,0,29.08,99.37a156,156,0,0,1,197.84,0A8,8,0,0,0,237.08,87ZM205,122.77a124,124,0,0,0-153.94,0A8,8,0,0,0,61,135.31a108,108,0,0,1,134.06,0,8,8,0,0,0,11.24-1.3A8,8,0,0,0,205,122.77Zm-32.26,35.76a76.05,76.05,0,0,0-89.42,0,8,8,0,0,0,9.42,12.94,60,60,0,0,1,70.58,0,8,8,0,1,0,9.42-12.94Z\"/>";
  DEV_ICONS.globe = "<path d=\"M128,24h0A104,104,0,1,0,232,128,104.12,104.12,0,0,0,128,24Zm87.62,96H175.79C174,83.49,159.94,57.67,148.41,42.4A88.19,88.19,0,0,1,215.63,120ZM96.23,136h63.54c-2.31,41.61-22.23,67.11-31.77,77C118.45,203.1,98.54,177.6,96.23,136Zm0-16C98.54,78.39,118.46,52.89,128,43c9.55,9.93,29.46,35.43,31.77,77Zm11.36-77.6C96.06,57.67,82,83.49,80.21,120H40.37A88.19,88.19,0,0,1,107.59,42.4ZM40.37,136H80.21c1.82,36.51,15.85,62.33,27.38,77.6A88.19,88.19,0,0,1,40.37,136Zm108,77.6c11.53-15.27,25.56-41.09,27.38-77.6h39.84A88.19,88.19,0,0,1,148.41,213.6Z\"/>";
  DEV_ICONS.chart = "<path d=\"M224,200h-8V40a8,8,0,0,0-8-8H152a8,8,0,0,0-8,8V80H96a8,8,0,0,0-8,8v40H48a8,8,0,0,0-8,8v64H32a8,8,0,0,0,0,16H224a8,8,0,0,0,0-16Z\"/>";
  DEV_ICONS.laptop = "<path d=\"M232,168h-8V72a24,24,0,0,0-24-24H56A24,24,0,0,0,32,72v96H24a8,8,0,0,0-8,8v16a24,24,0,0,0,24,24H216a24,24,0,0,0,24-24V176A8,8,0,0,0,232,168ZM112,72h32a8,8,0,0,1,0,16H112a8,8,0,0,1,0-16ZM224,192a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8v-8H224Z\"/>";
  // computers and the router: a tap opens a small menu; the choice goes to the house as a written request (the NAS does it)
  const HOST_MENU = {
    router: [["حالته", "قولي حالة الراوتر والنت دلوقتي"], ["مين متوصل؟", "مين متوصل بالواي فاي دلوقتي؟"], ["سرعة النت", "اعمل اختبار سرعة للنت وقولي النتيجة"],
      ["ريستارت", "اعمل ريستارت للراوتر", 1]],
    pc: [["حالته", "قولي حالة %s دلوقتي"], ["صحّيه", "صحّي %s"], ["اقفل الشاشة", "اقفل شاشة %s"], ["نيّمه", "نيّم %s", 1],
      ["ريستارت", "اعمل ريستارت لـ%s", 1], ["اقفله", "اقفل %s خالص (shutdown)", 1]],
  };
  DEV_ICONS.tag = "<path d=\"M243.31,136,144,36.69A15.86,15.86,0,0,0,132.69,32H40a8,8,0,0,0-8,8v92.69A15.86,15.86,0,0,0,36.69,144L136,243.31a16,16,0,0,0,22.63,0l84.68-84.68a16,16,0,0,0,0-22.63ZM84,96A12,12,0,1,1,96,84,12,12,0,0,1,84,96Z\"/>";
  // a small menu over «الأجهزة»: items are [label, action, risky]; risky ones (they cut something off) ask twice
  function actionMenu(title, sub, ok, items) {
    // items: [label, act, risky, keep]. keep = the menu stays open (volume up/down: several taps), and what act
    // returns (a promise of a line, e.g. «صوت التلفزيون: 12») shows under the title. keep items sit side by side.
    const m = document.createElement("div");
    let sure = -1;
    const btn = ([l, , risky], i) => `<button class="opt ${risky ? "risky" : ""} ${sure === i ? "sure" : ""}" data-i="${i}">${sure === i ? "متأكد؟ دوس تاني عشان " + esc(l) : esc(l)}</button>`;
    const draw = () => {
      const kept = items.map((x, i) => [x, i]).filter(([x]) => x[3]);
      let row = false; const prev = m.querySelector(".hostmenu"), top = prev ? prev.scrollTop : 0;
      m.innerHTML = `<div class="sheet-bg show" id="hmbg"></div><div class="sheet show alwsheet hostmenu"><div>
        <h3>${esc(title)} ${sub ? `<small class="${ok ? "ok" : "warn"}" id="hmsub">${esc(sub)}</small>` : ""}</h3>
        ${items.map((x, i) => x[3] ? (row ? "" : (row = true, `<div class="hmrow">${kept.map(([y, j]) => btn(y, j)).join("")}</div>`)) : btn(x, i)).join("")}
        <button class="opt ghost" id="hmx">خلاص</button></div></div>`;
      m.querySelector(".hostmenu").scrollTop = top;
      m.querySelector("#hmbg").onclick = m.querySelector("#hmx").onclick = () => m.remove();
      m.querySelectorAll("[data-i]").forEach((b) => b.onclick = () => {
        const i = +b.dataset.i, [, act, risky, keep] = items[i]; native.vibrate(15);
        if (risky && sure !== i) { sure = i; draw(); return; }
        if (keep) {
          const r = act();
          if (r && r.then) r.then((t) => { if (t && m.isConnected) { sub = t; const e = m.querySelector("#hmsub"); if (e) e.textContent = t; } }).catch((e) => toast("مقدرتش أوصل للـ NAS: " + e.message));
          return;
        }
        m.remove(); act();
      });
    };
    document.body.appendChild(m); draw();
  }
  function hostMenu(k, h) {
    const items = HOST_MENU[k === "router" ? "router" : "pc"];
    actionMenu(h.name, h.on ? "على الشبكة" : "مش على الشبكة", h.on, items.map(([l, text, risky]) => [l, () =>
      Home.command(text.replace("%s", h.name)).then(() => toast("✓ بعته للبيت: " + l + " · هيرد عليك")).catch((e) => toast("هيتبعت أول ما النت يرجع: " + e.message)), risky]));
  }
  function devicesSheet(then) {   // then: "usage" / "power" opens that page over it at once
    const sheet = document.createElement("div");
    // the last state shows at once (kept on the phone); the NAS's fresh answer replaces it a moment later
    let d = null, err = "", busy = "", pend = "", stale = false, old = 0;   // old: the saved copy's time, while the NAS doesn't answer
    try { d = JSON.parse(localStorage.getItem("devState") || "null"); stale = !!d; } catch (e) { d = null; }
    const keep = (st) => { old = 0; if (st && st.usage) UsageCache.put(st.usage); try { localStorage.setItem("devState", JSON.stringify(st)); localStorage.setItem("devStateAt", String(Date.now())); } catch (e) {} };
    // the saved copy said nothing about its age: Cam1 and yesterday's clips looked current when the NAS didn't answer (Dec 11)
    const oldNote = () => { const t = old || +localStorage.getItem("devStateAt") || 0;
      return t ? "دي آخر نسخة من " + new Date(t).toLocaleString("ar-EG", { weekday: "long", hour: "numeric", minute: "2-digit" }) + "، الـ NAS مش بيرد دلوقتي وبحاول تاني" : "دي نسخة قديمة، الـ NAS مش بيرد دلوقتي وبحاول تاني"; };
    const sw = (attrs, on) => `<button class="dsw ${on ? "on" : ""}" ${attrs}></button>`;
    const tvOn = () => /^\s*on\b/.test(d.tv || "");
    // ياسمينا: colored while she plays something (a tap stops it); with no word from her yet, the tag announcements
    // «الكهربا»: the NAS answering = power is on; the cuts come from its heartbeat log
    const ago = (t) => { const m = Math.round((Date.now() / 1000 - t) / 60); return m < 60 ? `من ${m} دقيقة` : m < 1440 ? `من ${Math.round(m / 60)} ساعة` : `من ${Math.round(m / 1440)} يوم`; };
    const dur = (sec) => { const m = Math.max(1, Math.round(sec / 60)); return m < 60 ? m + " دقيقة" : Math.floor(m / 60) + " ساعة" + (m % 60 ? " و" + (m % 60) + " دقيقة" : ""); };
    const powerSub = () => { const p = d.power; if (!p) return "شغالة"; const c = (p.cuts || [])[0]; return c ? "شغالة · آخر قطع " + ago(c.to) : "شغالة · مفيش قطع متسجل"; };
    function powerView(kind) {   // kind "net": the internet line's cuts (the router pings every minute), else the power's
      const isNet = kind === "net", p = (isNet ? d.netq : d.power) || {}, cuts = p.cuts || [], now = Date.now() / 1000;
      const inDays = (n) => cuts.filter((c) => now - c.to < n * 86400);
      const total = (l) => l.reduce((a, c) => a + (c.to - c.from), 0);
      const fmt = (t) => new Date(t * 1000).toLocaleString("ar-EG", { weekday: "short", day: "numeric", month: "numeric", hour: "numeric", minute: "2-digit" });
      // a week, a month, three months: each a button with its number of cuts and how long they lasted; the list shows the one picked
      const PER = [[7, "الأسبوع ده"], [30, "الشهر ده"], [90, "آخر ٣ شهور"]];
      let per = +(localStorage.getItem(isNet ? "netPer" : "powPer") || 7);
      const m = document.createElement("div");
      const render = () => {
        const sel = inDays(per), prev = m.querySelector(".powview"), top = prev ? prev.scrollTop : 0;
        m.innerHTML = `<div class="sheet-bg show" id="pwbg"></div><div class="sheet show alwsheet powview"><div>
        <h3>${isNet ? "خط النت" : "الكهربا"} ${isNet ? (p.down ? `<small class="warn">قاطع ${ago(p.down)}</small>` : `<small class="ok">شغال${p.ping != null ? " · " + p.ping + " ms" : ""}${cuts[0] ? " · من غير قطع " + ago(cuts[0].to).replace("من ", "من ") : ""}</small>`)
          : `<small class="ok">شغالة${p.since ? " " + ago(p.since).replace("من", "من غير قطع من") : ""}</small>`}</h3>
        ${isNet && (p.pings || []).length > 2 ? (() => { const v = p.pings.map((x) => x[1]), mx = Math.max(...v, 1), W = 340, H = 46, st = W / (v.length - 1);
          const pts = v.map((y, i) => `${(i * st).toFixed(1)},${(H - 4 - y / mx * (H - 10)).toFixed(1)}`).join(" ");
          return `<div class="pingchart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="${pts}"/></svg><small>الـ ping آخر ${v.length} دقيقة · أعلى ${mx} ms · أقل ${Math.min(...v)} ms</small></div>`; })() : ""}
        <div class="pwstats">${PER.map(([n, l]) => { const x = inDays(n); return `<button class="pwp${n === per ? " on" : ""}" data-per="${n}"><b>${x.length}</b><small>${x.length === 1 ? "قطع واحد" : "مرة قطع"}<br>${l}<br>${x.length ? dur(total(x)) : "—"}</small></button>`; }).join("")}</div>
        <div class="sec">الانقطاعات · ${PER.find((x) => x[0] === per)[1]}</div>
        ${sel.length ? `<div class="card">${sel.map((c) => `<div class="row"><div class="ri"><b>${fmt(c.from)}</b><small>لحد ${new Date(c.to * 1000).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" })} · ${dur(c.to - c.from)}</small></div></div>`).join("")}</div>`
          : `<div class="empty">مفيش انقطاعات في الفترة دي</div>`}
        <small class="rhint">${isNet ? "الراوتر بيبعت ping للنت كل دقيقة (1.1.1.1)؛ دقيقتين من غير رد أو أكتر = قطع، بيتسجل حتى لو الـ NAS واقف." + (p.ping_med != null ? " الـ ping العادي " + p.ping_med + " ms." : "") : "الـ NAS بيسجل القطع لما يقوم بعده (من آخر مرة كان شغال لحد ما رجع)."}</small>
        <button class="opt" id="pwx" style="margin-top:10px">تمام</button></div></div>`;
        m.querySelector(".powview").scrollTop = top;
        m.querySelectorAll("[data-per]").forEach((b) => b.onclick = () => { per = +b.dataset.per; localStorage.setItem(isNet ? "netPer" : "powPer", per); native.vibrate(10); render(); });
        m.querySelector("#pwbg").onclick = m.querySelector("#pwx").onclick = () => m.remove();
      };
      render();
      document.body.appendChild(m);

    }
    // ----- «استهلاك النت» (he asked, Dec 11: Traffic Analyzer's «SSL/TLS», «QUIC», «General» say nothing): each device
    // today / yesterday / this month (from the 15th), what it went on by plain names (the NAS names each address the
    // device talked to); a tap on a device opens its list; «اوقفه» sends a written request to the house -----
    const sz = (mb) => mb >= 1000 ? (mb / 1000).toFixed(mb >= 10000 ? 0 : 1) + " جيجا" : Math.round(mb) + " ميجا";
    const usageSub = () => { const u = UsageCache.get() || (d && d.usage); if (!u || !u.devices) return "بجيب الأرقام…"; const t = u.devices.reduce((a, e) => a + ((e.month || [0])[0] || 0), 0); return "الشهر ده " + sz(t) + " · مين بيسحب إيه"; };
    function usageView() {
      let u = UsageCache.get() || (d && d.usage) || null;   // null: the NAS hasn't sent numbers yet (it was updating): say so, never a page of zeros
      const PER = [["today", "النهارده"], ["yday", "امبارح"], ["month", "الشهر ده"]];
      let per = localStorage.getItem("usePer") || "today", open = null;
      const m = document.createElement("div");
      const render = () => {
        if (!u) { m.innerHTML = `<div class="sheet-bg show" id="usbg"></div><div class="sheet show alwsheet useview"><div><h3>استهلاك النت</h3>
          <div class="empty">بجيب الأرقام من الـ NAS…</div><button class="opt" id="usx" style="margin-top:10px">تمام</button></div></div>`;
          m.querySelector("#usbg").onclick = m.querySelector("#usx").onclick = () => { clearInterval(tick); m.remove(); }; return; }
        const list = (u.devices || []).filter((e) => e[per] && e[per][0] >= 1).sort((a, b) => b[per][0] - a[per][0]);
        const all = list.reduce((a, e) => a + e[per][0], 0);
        const prev = m.querySelector(".useview"), top = prev ? prev.scrollTop : 0;
        // the last 14 days: the house, or the device that is open; today in a brighter color, the biggest day labelled
        // where the month ends at today's pace (his month runs from the 15th to the next 15th)
        // «باقة الشهر» (the line is metered): how much of the plan is used and what is left; a tap sets it (the NAS calls at 80 % and 100 %)
        const planBar = () => { const q = u.quota_gb || 0, t = u.month_total_gb != null ? u.month_total_gb : (u.devices || []).reduce((a, e) => a + ((e.month || [0])[0] || 0), 0) / 1000;
          if (!q) return `<button class="planbar none" id="plan"><span>📦 باقة الشهر: مش متحددة</span><b>حدّدها ‹</b></button>`;
          const pc = Math.min(100, t / q * 100), cls = pc >= 100 ? "bad" : pc >= 80 ? "warn" : "ok";
          return `<button class="planbar" id="plan"><div class="pbt"><span>📦 باقة الشهر ${Math.round(q)} جيجا</span><b class="${cls}">${t >= q ? "خلصت" : "فاضل " + (q - t).toFixed(q - t >= 10 ? 0 : 1) + " جيجا"}</b></div>
            <div class="pbar"><i class="${cls}" style="width:${pc.toFixed(1)}%"></i></div><small>${Math.round(pc)}٪ من الباقة · الـ NAS بيكلمك عند ٨٠٪ و١٠٠٪</small></button>`; };
        const proj = (t) => { if (!u.from) return ""; const a = new Date(u.from + "T00:00"), b = new Date(a); b.setMonth(b.getMonth() + 1);
          const at = (u.updated ? u.updated * 1000 : 0) || UsageCache.at() || Date.now(), done = (at - a) / 864e5, all = (b - a) / 864e5;
          return done >= 2 && done <= all && t > 0 ? sz(t / done * all) : ""; };
        const chart = () => {
          const days = u.days14 || [], dev = open && (u.devices || []).find((e) => e.mac === open);
          const vals = dev ? dev.d14 || [] : u.house14 || [];
          if (!days.length || !vals.some((v) => v > 0)) return "";
          const max = Math.max(...vals), W = 360, H = 120, bw = W / vals.length;
          const bars = vals.map((v, i) => { const h = Math.max(2, Math.round(v / max * (H - 26))), x = i * bw + 3, y = H - 16 - h;
            const lab = new Date(days[i] + "T12:00").toLocaleDateString("ar-EG", { weekday: "narrow" });
            return `<rect x="${x}" y="${y}" width="${bw - 6}" height="${h}" rx="4" class="${i === vals.length - 1 ? "today" : ""}"><title>${days[i]}: ${sz(v)}</title></rect>
              ${i === vals.indexOf(max) ? `<text x="${x + (bw - 6) / 2}" y="${y - 4}" class="mx">${sz(v)}</text>` : ""}<text x="${x + (bw - 6) / 2}" y="${H - 3}" class="dl">${lab}</text>`; }).join("");
          const avg = vals.slice(0, -1).reduce((a, v) => a + v, 0) / Math.max(1, vals.length - 1);
          return `<div class="uschart"><div class="usct"><b>${dev ? esc(dev.name) : "البيت كله"}</b><small>آخر ١٤ يوم · المتوسط ${sz(avg)} في اليوم</small></div>
            <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${bars}</svg></div>`;
        };
        const row = (e) => {
          const [tot, labs] = e[per], on = open === e.mac, known = labs.reduce((a, x) => a + x[1], 0), rest = tot - known;
          const big = labs.length ? labs[0][1] : 0;
          return `<button class="row usrow${on ? " on" : ""}" data-dev="${esc(e.mac)}"><div class="ri"><b>${e.paused != null ? "⏸ " : ""}${esc(e.name)}</b>
            <small>${labs.length ? labs.slice(0, 2).map((x) => esc(x[0]) + " " + sz(x[1])).join(" · ") : "لسه مفيش تفاصيل"}</small></div><span class="usz">${sz(tot)}</span></button>
            ${on ? `<div class="usdet"><div class="uspause">${e.paused != null
                ? `<span>⏸ النت مقطوع عنه ${e.paused ? "لحد " + new Date(e.paused * 1000).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" }) : "لحد ما ترجّعه"}</span><button class="opt small" data-resume="${esc(e.mac)}">رجّع النت</button>`
                : `<span>عايز توقفه شوية؟</span><button class="opt small risky" data-pause="${esc(e.mac)}">اقطع النت عنه</button>`}</div>${labs.map((x) => `<div class="usl"><div class="ri"><b>${esc(x[0])}</b> <small>${sz(x[1])}</small>
              ${x[2] ? `<span class="usnew">جديد</span>` : ""}<div class="usbar"><i style="width:${Math.max(3, Math.round(x[1] / (big || 1) * 100))}%"></i></div></div>
              <button class="opt small" data-stop="${esc(e.name)}|${esc(x[0])}">اوقفه</button></div>`).join("")}
              ${rest >= 1 ? `<div class="usl"><div class="ri"><b>لسه مش متصنف</b><small>${sz(rest)} · الأسماء بتتجمع من ${u.names_from ? esc(u.names_from.slice(5).split("-").reverse().join("/")) : "النهارده"} بس</small></div></div>` : ""}</div>` : ""}`;
        };
        m.innerHTML = `<div class="sheet-bg show" id="usbg"></div><div class="sheet show alwsheet useview"><div>
          <h3>استهلاك النت <small>${sz(all)} · ${PER.find((x) => x[0] === per)[1]}</small></h3>
          <small class="rhint">آخر تحديث ${ago((u.updated || UsageCache.at() / 1000) || Date.now() / 1000).replace("من 0 دقيقة", "دلوقتي")} · بيتحدّث لوحده طول ما البرنامج مفتوح</small>
          <div class="pwstats">${PER.map(([k, l]) => { const t = (u.devices || []).reduce((a, e) => a + ((e[k] || [0])[0] || 0), 0); return `<button class="pwp${k === per ? " on" : ""}" data-per="${k}"><b>${sz(t)}</b><small>${l}${k === "month" ? "<br>من " + esc((u.from || "").slice(5).split("-").reverse().join("/")) + (proj(t) ? "<br>متوقع " + proj(t) : "") : ""}</small></button>`; }).join("")}</div>
          ${planBar()}
          ${chart()}
          <div class="sec">الأجهزة · دوس على جهاز تشوف راح في إيه</div>
          ${list.length ? `<div class="card">${list.map(row).join("")}</div>` : `<div class="empty">مفيش استهلاك متسجل في الفترة دي</div>`}
          ${u.wu_blocked ? `<small class="rhint">تحديثات ويندوز ممنوعة من الراوتر · ${u.wu_blocked} عنوان اتمنع لحد دلوقتي (كل واحد ٣ أيام)</small>` : ""}
          <small class="rhint">الإجمالي من عدّاد الراوتر نفسه، والأسماء من المواقع اللي كل جهاز كلّمها (بتتحدّث كل ٣ دقايق).</small>
          <button class="opt" id="usx" style="margin-top:10px">تمام</button></div></div>`;
        m.querySelector(".useview").scrollTop = top;
        m.querySelectorAll("[data-per]").forEach((b) => b.onclick = () => { per = b.dataset.per; localStorage.setItem("usePer", per); native.vibrate(10); render(); });
        const pl = m.querySelector("#plan"); if (pl) pl.onclick = () => { native.vibrate(10);
          const setQ = (gb) => { toast("بحفظ الباقة…"); nasDevices({ op: "set", quota: gb }).then(() => { u.quota_gb = gb; if (m.isConnected) render(); toast(gb ? "✓ الباقة " + gb + " جيجا" : "✓ من غير باقة"); UsageCache.refresh(); })
            .catch((e) => toast("مقدرتش أوصل للـ NAS: " + e.message)); };
          actionMenu("باقة النت في الشهر", "من يوم 15 لـ 15 · الـ NAS بيكلمك لما توصل ٨٠٪ ولما تخلص", true,
            [...[140, 200, 250, 300, 400, 600, 1000].map((g) => [g + " جيجا" + (g === u.quota_gb ? " ✓" : ""), () => setQ(g)]), ["مفتوح (من غير باقة)", () => setQ(0)]]); };
        m.querySelectorAll("[data-dev]").forEach((b) => b.onclick = () => { open = open === b.dataset.dev ? null : b.dataset.dev; native.vibrate(10); render(); });
        // pause a device's internet (Google Nest / Plume style): the router ends it on time by itself
        const devAct = (cmd, wait) => { toast(wait); nasDevices(cmd).then((r) => { toast(r.result || "✓");
            const e = (u.devices || []).find((x) => x.mac === cmd.mac);   // shown at once, not after the next refresh (one may be running)
            if (e && !/مقدرتش|❌|غلط/.test(r.result || "")) { if (cmd.what === "pause") e.paused = cmd.minutes ? Date.now() / 1000 + cmd.minutes * 60 : 0; else delete e.paused; if (m.isConnected) render(); }
            const again = (n) => UsageCache.busy && n < 6 ? setTimeout(() => again(n + 1), 5000) : UsageCache.refresh().then((c) => { if (c && m.isConnected) { u = c; render(); } });
            again(0); })
          .catch((er) => toast("مقدرتش أوصل للـ NAS: " + er.message)); };
        m.querySelectorAll("[data-pause]").forEach((b) => b.onclick = (ev) => { ev.stopPropagation();
          const e = (u.devices || []).find((x) => x.mac === b.dataset.pause), nm = e ? e.name : "";
          const morning = (() => { const t = new Date(); t.setHours(7, 0, 0, 0); if (t < new Date()) t.setDate(t.getDate() + 1); return Math.max(1, Math.ceil((t - new Date()) / 60000)); })();
          const go = (min) => devAct({ op: "act", what: "pause", mac: b.dataset.pause, minutes: min, name: nm }, "بقطع النت عن " + nm + "…");
          actionMenu("اقطع النت عن " + nm, "الراوتر هيرجّعه لوحده في معاده", true,
            [["نص ساعة", () => go(30)], ["ساعة", () => go(60)], ["٣ ساعات", () => go(180)], ["لحد الصبح (٧)", () => go(morning)], ["لحد ما أرجّعه", () => go(0), 1]]); });
        m.querySelectorAll("[data-resume]").forEach((b) => b.onclick = (ev) => { ev.stopPropagation();
          const e = (u.devices || []).find((x) => x.mac === b.dataset.resume);
          devAct({ op: "act", what: "resume", mac: b.dataset.resume, name: e ? e.name : "" }, "برجّع النت…"); });
        m.querySelectorAll("[data-stop]").forEach((b) => b.onclick = (ev) => { ev.stopPropagation(); const [dev, what] = b.dataset.stop.split("|");
          actionMenu("اوقف " + what, "على " + dev, true, [["أيوه اوقفه", () => Home.command(`امنع ${what} على ${dev} من الراوتر (من صفحة استهلاك النت). قولّي عملت إيه وإزاي أرجّعه.`)
            .then(() => toast("✓ بعته للبيت · هيرد عليك")).catch((e) => toast("هيتبعت أول ما النت يرجع: " + e.message)), 1]]); });
        m.querySelector("#usbg").onclick = m.querySelector("#usx").onclick = () => { clearInterval(tick); m.remove(); };
      };
      // while it is open: fresh numbers every minute (the NAS takes the router's every 3 minutes and names new things)
      const tick = setInterval(() => { if (!document.body.contains(m)) { clearInterval(tick); return; }
        UsageCache.refresh().then((c) => { if (c && document.body.contains(m)) { u = c; render(); } }); }, 60000);
      const first = (n) => UsageCache.refresh().then((c) => { if (c && UsageCache.at() > opened && document.body.contains(m)) { u = c; render(); }
        else if (n < 6 && document.body.contains(m)) setTimeout(() => first(n + 1), 15000); });
      const opened = Date.now();
      first(0);
      render();
      document.body.appendChild(m);
    }
    // ----- «الكليبات»: every event with its time (newest first, by day); a tap plays it on the TV -----
    function clipsView() {
      const list = d.clips || (d.last_clip ? [{ name: d.last_clip.name, t: 0, label: d.last_clip.t, cams: [] }] : []);
      const camName = (c) => { const k = (d.cams || []).find((x) => x.name === c); return k && k.label ? k.label : c; };
      const day = (t) => { const a = new Date(t * 1000), n = new Date(), y = new Date(Date.now() - 86400000);
        return a.toDateString() === n.toDateString() ? "النهارده" : a.toDateString() === y.toDateString() ? "امبارح" : a.toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "numeric" }); };
      const hm = (t) => new Date(t * 1000).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" });
      const asked = {};   // events he sent to the TV from here: name -> what the NAS said (playing now / waiting its turn)
      let open = null;
      const m = document.createElement("div");
      const render = () => {
        // one section per day (its name, the date, how many events), tap to open or close it; the newest day opens first
        const groups = [];
        [...list].sort((x, y) => (y.t || 0) - (x.t || 0)).forEach((c) => { const k = c.t ? new Date(c.t * 1000).toDateString() : "?";
          let g = groups.find((x) => x.k === k); if (!g) groups.push(g = { k, t: c.t, items: [] }); g.items.push(c); });
        if (!open) open = new Set(groups.length ? [groups[0].k] : []);
        const row = (c) => {
          const who = (c.cams || []).length ? c.cams.map(camName).map(esc).join(" · ") : c.mix ? "كل الكاميرات" : "";
          return `<button class="row clrow${asked[c.name] ? " on" : ""}" data-clip="${esc(c.name)}">
            <div class="ic pro" style="--c1:#ffb547;--c2:color-mix(in srgb,#ffb547 62%,#000)"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M8 5v14l11-7z" fill="#fff"/></svg></div>
            <div class="ri"><b>${c.t ? hm(c.t) : esc(c.label || "")}${c.mix ? ` <small class="cltag">شاشة مقسومة</small>` : ""}</b>
            <small>${asked[c.name] ? esc(asked[c.name]) : (who || "كاميرا") + (c.dur ? ` · ${c.dur < 60 ? c.dur + " ثانية" : Math.floor(c.dur / 60) + ":" + String(c.dur % 60).padStart(2, "0") + " دقيقة"}` : "")}</small></div></button>`;
        };
        const rows = groups.map((g) => {
          const on = open.has(g.k), dt = g.t ? new Date(g.t * 1000).toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "numeric" }) : "";
          const name = g.t ? day(g.t) : "آخر حدث";
          return `<button class="clday${on ? " on" : ""}" data-day="${esc(g.k)}"><b>${esc(name)}</b>${name !== dt && dt ? `<small>${esc(dt)}</small>` : ""}
            <span class="cln">${g.items.length} ${g.items.length === 1 ? "حدث" : g.items.length <= 10 ? "أحداث" : "حدث"}</span><span class="clch">${on ? "▴" : "▾"}</span></button>
            ${on ? `<div class="card">${g.items.map(row).join("")}</div>` : ""}`;
        }).join("");
        const prev = m.querySelector(".clview"), top = prev ? prev.scrollTop : 0;   // a tap redraws: stay where he was
        m.innerHTML = `<div class="sheet-bg show" id="clbg"></div><div class="sheet show alwsheet clview"><div>
          <h3>الكليبات <small>دوس على أي حدث يشتغل على التلفزيون</small></h3>${old || stale ? `<div class="dold">${esc(stale ? "بجيب الجديد من الـ NAS… دي آخر نسخة محفوظة" : oldNote())}</div>` : ""}
          ${list.length ? rows : `<div class="empty">لسه مفيش كليبات</div>`}
          <button class="opt" id="clx" style="margin-top:10px">تمام</button></div></div>`;
        m.querySelector(".clview").scrollTop = top;
        m.querySelector("#clbg").onclick = m.querySelector("#clx").onclick = () => m.remove();
        m.querySelectorAll("[data-day]").forEach((b) => b.onclick = () => { const k = b.dataset.day; open.has(k) ? open.delete(k) : open.add(k); native.vibrate(10); render(); });
        m.querySelectorAll("[data-clip]").forEach((b) => b.onclick = () => {
          const name = b.dataset.clip;
          if (asked[name]) { toast("الحدث ده اتبعت خلاص"); return; }
          asked[name] = "بيتبعت للتلفزيون…"; native.vibrate(15); render();
          // a second event while one plays waits its turn on the NAS and plays after it
          nasDevices({ op: "act", what: "clip_tv", name }).then((r) => { asked[name] = /الدور/.test(r.result || "") ? "في الدور: بعد اللي شغال" : "بيشتغل على التلفزيون"; toast(r.result || "✓"); })
            .catch((e) => { delete asked[name]; toast("مقدرتش أوصل للـ NAS: " + e.message); })
            .finally(() => { if (m.isConnected) render(); setTimeout(() => { delete asked[name]; if (m.isConnected) render(); }, 180000); });
        });
      };
      render();
      document.body.appendChild(m);
    }
    const deskSub = () => !d.desk ? "دوس للاختيارات" : d.desk.h == null ? "مش باعت حالته" : (d.desk.fault ? "عطل · " : d.desk.mode && d.desk.mode !== "idle" && d.desk.mode !== "fault" ? "بيتحرك · " : "") + (+d.desk.h).toFixed(1) + " سم";
    const tagsOn = () => d.speaker === false ? 0 : d.tags.filter((t) => !t.off.includes("*")).length;
    let tsheet = null;   // the tags open in their own sheet over this one (back closes it)
    let csheet = null;   // the cameras too
    const camsOk = () => d.cams.filter((c) => c.ok || c.off).length;
    const yasOn = () => d.yasmina ? !!d.yasmina.playing : !!d.speaker;
    const yasSub = () => d.yasmina && d.yasmina.playing ? (d.yasmina.title ? esc(d.yasmina.title.slice(0, 22)) : "شغالة") + " · دوس تسكّتها" : "ساكتة · دوس للاختيارات";
    const netqSub = () => { const q = d.netq, c = (q.cuts || [])[0]; return q.down ? "قاطع " + ago(q.down) : "شغال" + (q.ping != null ? " · " + q.ping + " ms" : "") + (c ? " · آخر قطع " + ago(c.to) : ""); };
    const netSub = () => { const h = House.get(); return h && h.net_on != null ? h.net_on + " أجهزة متوصّلة دلوقتي" : "مين متوصّل بالواي فاي"; };
    const tile = (id, label, on, glyph, c1, c2, sub) => `<button class="dtile ${on ? "on" : ""} ${pend === id ? "busy" : ""}" data-tile="${id}" aria-pressed="${on}">
        <span class="ic pro" style="--c1:${on ? c1 : "#5d6370"};--c2:${on ? c2 : "#262a31"}"><svg class="pi ph" viewBox="0 0 256 256">${glyph}</svg></span>
        <b>${label}</b><small>${pend === id ? "لحظة…" : sub}</small></button>`;
    const draw = () => {
      const tags = d ? d.tags.map((t, i) => `
          <div class="dtag">
            <div class="dhead"><b>🏷️ ${esc(t.name)}</b>${sw(`data-tag="${i}" data-cat="*"`, !t.off.includes("*"))}</div>
            <label class="dname">ياسمينا تقول اسمه: <input data-sayas="${i}" value="${esc(t.say_as || t.name)}"></label>
            <div class="chips ${t.off.includes("*") ? "off" : ""}">${d.cats.map(([k, l]) => `<button class="chip ${t.off.includes(k) ? "" : "on"}" data-tag="${i}" data-cat="${k}">${esc(l)}</button>`).join("")}</div>
            <small class="rhint">${t.last ? "آخر حاجة: " + esc(t.last) + " (" + esc((d.cats.find((c) => c[0] === t.last_cat) || ["", t.last_cat])[1]) + ")" : "لسه ماوصلش منه حاجة"}
              · <a href="#" data-try="${i}">جرّب</a></small>
          </div>`).join("") : "";
      const prev = sheet.querySelector(".devsheet"), top = prev ? prev.scrollTop : 0;   // a tap redraws: stay where he was
      sheet.innerHTML = `<div class="sheet-bg show" id="dvbg"></div><div class="sheet show alwsheet devsheet"><div>
        <h3>الأجهزة${stale ? ` <small class="dstale">بيتحدّث…</small>` : ""}</h3>${old ? `<div class="dold">${esc(oldNote())}</div>` : ""}
        ${!d ? `<div class="empty">${err ? esc(err) : "بجيب الإعدادات من الـ NAS…"}</div>` : `
        <div class="dtiles">
          ${tile("tv", "التلفزيون", tvOn(), DEV_ICONS.tv, "#4fb4ff", "#1747b8", tvOn() ? "شغال · دوس للاختيارات" : /asleep|off/.test(d.tv || "") ? "مقفول" : "مش باين على الشبكة")}
          ${tile("live", "بث الكاميرات", !!d.live, DEV_ICONS.live, "#ff6b6b", "#b3122a", d.live ? "شغال · دوس تشوفه" : "دوس تشوفه دلوقتي")}
          ${tile("spk", "ياسمينا", yasOn(), yasOn() ? DEV_ICONS.spkOn : DEV_ICONS.spkOff, "#34e0b4", "#0a7a6a", yasSub())}
          ${tile("cams", "الكليبات", !!d.last_clip, DEV_ICONS.camOn, "#ffb547", "#c26a06", d.last_clip ? "آخر حدث " + esc(d.last_clip.t) + " · اختار حدث" : "لسه مفيش")}
          ${tile("power", "الكهربا", true, DEV_ICONS.bolt, "#ffd84d", "#c98a00", powerSub())}
          ${tile("usage", "استهلاك النت", true, DEV_ICONS.chart, "#6fd3ff", "#1d6fb8", usageSub())}
          ${tile("net", "على الشبكة", true, DEV_ICONS.wifi, "#8be08b", "#2a8a4a", netSub())}
          ${d.netq && d.netq.at ? tile("netq", "خط النت", !d.netq.down, DEV_ICONS.globe, "#9ad0ff", "#3a5fd6", netqSub()) : ""}
          ${tile("desk", "المكتب", !!(d.desk && d.desk.h != null && !d.desk.fault), DEV_ICONS.desk, "#c9a27a", "#7a4f2a", deskSub())}
          ${tile("camlist", "الكاميرات", d.cams.length > 0 && camsOk() === d.cams.length, DEV_ICONS.camOn, "#7ad97a", "#1f7a3a", d.cams.length ? (camsOk() === d.cams.length ? `${d.cams.length} شغالين` : `${camsOk()} من ${d.cams.length} شغالين · ⚠️`) : "لسه مفيش")}
          ${tile("tags", "التاجات", tagsOn() > 0, DEV_ICONS.tag, "#ff8fc7", "#b0306e", d.tags.length ? `${tagsOn()} من ${d.tags.length} بتتقال` : "لسه مفيش")}
          ${Object.entries(d.hosts || {}).map(([k, h]) => tile("h:" + k, esc(h.name), !!h.on, k === "router" ? ICONS.router[2] : DEV_ICONS.laptop,
            k === "router" ? "#2ad4d4" : "#b7a6ff", k === "router" ? "#0a6f9e" : "#5a3fd6", h.on ? "شغال · دوس للاختيارات" : "مقفول · دوس للاختيارات")).join("")}
        </div>
        <div class="sec">🖥️ الـ NAS</div>
        <div class="dhead"><span>النسخة: ${esc(d.agent || "؟")}</span><small>بيجيب آخر تحديث من GitHub</small></div>
        <div class="pills"><button class="opt small" data-act="nas_update">حدّث الـ NAS</button></div>`}
        ${busy ? `<div class="empty">${esc(busy)}</div>` : ""}
        <button class="opt" id="dvdone">تمام</button></div></div>`;
      sheet.querySelector(".devsheet").scrollTop = top;
      sheet.querySelector("#dvbg").onclick = close;
      sheet.querySelector("#dvdone").onclick = close;
      if (!d) return;
      const save = (patch, msg) => run({ op: "set", ...patch }, msg || "✓ اتحفظ");
      sheet.querySelectorAll("[data-tile]").forEach((b) => b.onclick = () => {
        const t = b.dataset.tile;
        if (t === "desk") { deskView(); return; }
        if (t === "power") { powerView(); return; }
        if (t === "net") { netView(); return; }
        if (t === "netq") { powerView("net"); return; }
        if (t === "usage") { usageView(); return; }   // his office desk, drawn: it rises and falls as the real one moves
        if (t === "camlist") { csheet = document.createElement("div"); csheet.innerHTML = `<div class="sheet-bg"></div>`; document.body.appendChild(csheet); draw(); return; }
        if (t === "tags") { tsheet = document.createElement("div"); tsheet.innerHTML = `<div class="sheet-bg"></div>`; document.body.appendChild(tsheet); draw(); return; }
        if (t.startsWith("h:")) { hostMenu(t.slice(2), d.hosts[t.slice(2)]); return; }
        if (pend) return; native.vibrate(15);
        if (t === "spk") {
          if (d.yasmina && d.yasmina.playing) { d.yasmina.playing = false; pend = "spk"; run({ op: "act", what: "yas_stop" }, "✓ ياسمينا سكتت"); return; }
          const vol = d.yasmina && d.yasmina.volume != null ? " · الصوت " + Math.round(d.yasmina.volume * 100) + "%" : "";
          actionMenu("ياسمينا", (d.speaker ? "بتقول التاجات" : "مش بتقول التاجات") + vol, true, [
            ["قولّها «وقّفي اللي شغال»", () => run({ op: "act", what: "yas_cmd", text: "وقفي" }, null, "ببعت لياسمينا «وقفي»…")],
            ["قول جملة تجربة", () => run({ op: "act", what: "say_test" }, null, "ياسمينا بتقول…")],
            ["الصوت واطي (٣٠٪)", () => run({ op: "act", what: "yas_vol", level: 0.3 })],
            ["الصوت متوسط (٦٠٪)", () => run({ op: "act", what: "yas_vol", level: 0.6 })],
            ["الصوت عالي (١٠٠٪)", () => run({ op: "act", what: "yas_vol", level: 1 })],
            [d.speaker ? "متقولش التاجات" : "قول التاجات", () => { d.speaker = !d.speaker; draw(); save({ speaker: d.speaker }, d.speaker ? "✓ ياسمينا هتقول التاجات" : "✓ ياسمينا مش هتقول التاجات"); }],
          ]);
          return;
        }
        // the cameras on the phone (home Wi-Fi: the NAS serves them on the LAN), in the phone's browser
        const openCam = (src) => { if (!d.clips_url) { toast("مش عارف عنوان الـ NAS لسه"); return; } N.openUrl(d.clips_url + "/play.html?src=" + encodeURIComponent(src)); };
        if (t === "cams") { clipsView(); return; }   // the events with their times: a tap plays that one on the TV
        if (t === "live") {
          pend = "live"; draw(); toast("بجهّز البث… ثواني");
          nasDevices({ op: "act", what: "live_phone" }).then((b) => {
            if (b.state) { d = b.state; keep(d); } pend = ""; redraw();
            if (/جاهز|شغال/.test(b.result || "")) openCam("live.m3u8"); else toast(b.result || "البث ماشتغلش");
          }).catch((e) => { pend = ""; redraw(); toast("مقدرتش أوصل للـ NAS: " + e.message); });
          return;
        }
        if (stale) { toast("لحظة، بجيب حالته دلوقتي"); return; }   // don't flip what may have changed since last time
        if (t === "tv" && tvOn()) {   // on: what he most likely wants is in a small menu; off: a tap turns it on
          actionMenu("التلفزيون", "شغال", true, [
            ["وقّف / كمّل اللي شغال", () => run({ op: "act", what: "tv_pause" }, "✓")],
            ["🔉 وطّي الصوت", () => nasDevices({ op: "act", what: "tv_vol_down" }).then((b) => b.result), false, true],   // the menu stays open: tap again
            ["علّي الصوت 🔊", () => nasDevices({ op: "act", what: "tv_vol_up" }).then((b) => b.result), false, true],
            [d.live ? "اقفل بث الكاميرات" : "اعرض الكاميرات على التلفزيون", () => run({ op: "act", what: d.live ? "live_off" : "live_on" }, null, d.live ? "بقفل البث…" : "بفتح البث على التلفزيون… ممكن ياخد دقيقة")],
            [d.cams_tv ? "كليبات الحركة على التلفزيون: شغالة ✓ (دوس تقفلها)" : "كليبات الحركة على التلفزيون: مقفولة (دوس تشغّلها)", () => { d.cams_tv = !d.cams_tv; draw(); save({ cams_tv: d.cams_tv }, d.cams_tv ? "✓ الكليبات هتطلع على التلفزيون" : "✓ الكليبات مش هتطلع"); }],
            ["اقفل التلفزيون", () => { d.tv = "asleep"; pend = "tv"; run({ op: "act", what: "tv_off" }, null, "بقفل التلفزيون…"); }],
          ]);
          return;
        }
        const on = t === "tv" ? tvOn() : !!d.live;
        const what = t === "tv" ? (on ? "tv_off" : "tv_on") : (on ? "live_off" : "live_on");
        if (t === "tv") d.tv = on ? "asleep" : "on"; else d.live = !on;   // shows the new state at once; the NAS's answer corrects it
        pend = t;
        run({ op: "act", what }, null, { tv_on: "بفتح التلفزيون… ممكن ياخد دقيقة", tv_off: "بقفل التلفزيون…", live_on: "بفتح البث على التلفزيون… ممكن ياخد دقيقة", live_off: "بقفل البث…" }[what]);
      });
      sheet.querySelectorAll("[data-act]").forEach((b) => b.onclick = () =>
        run({ op: "act", what: b.dataset.act }, null, b.dataset.act === "tv_on" ? "بفتح التلفزيون… ممكن ياخد دقيقة" : b.dataset.act === "live_on" ? "بفتح البث على التلفزيون… ممكن ياخد دقيقة" : b.dataset.act === "nas_update" ? "بحدّث الـ NAS…" : "لحظة…"));
      drawTags(tags); drawCams();
    };
    const drawCams = () => {   // every camera: is it recording, and its name (shown with the camera everywhere)
      if (!csheet || !csheet.isConnected || !d) return;
      const prev = csheet.querySelector(".devsheet"), top = prev ? prev.scrollTop : 0;
      csheet.innerHTML = `<div class="sheet-bg show" id="cmbg"></div><div class="sheet show alwsheet devsheet"><div>
        <h3>الكاميرات</h3>${old || stale ? `<div class="dold">${esc(stale ? "بجيب الجديد من الـ NAS… دي آخر نسخة محفوظة" : oldNote())}</div>` : ""}
        ${d.cams.length ? d.cams.map((c, i) => `<div class="dtag"><div class="dhead"><span><bdi>${esc(c.name)}</bdi>${c.label ? ` · <b><bdi>${esc(c.label)}</bdi></b>` : ""}</span><small class="${c.ok === false && !c.off ? "warn" : "ok"}">${c.off ? "متسابة دلوقتي" : c.ok == null ? "لسه بيتشيك" : c.ok ? "شغالة" : c.net ? "على الشبكة، مش بتسجّل" : "مش على الشبكة"}</small></div>
          <label class="dname">اسمها: <input data-camlabel="${i}" value="${esc(c.label || "")}" placeholder="زي البوابة"></label></div>`).join("") : `<div class="empty">مفيش كاميرات</div>`}
        <button class="opt" id="cmdone">تمام</button></div></div>`;
      csheet.querySelector(".devsheet").scrollTop = top;
      csheet.querySelector("#cmbg").onclick = csheet.querySelector("#cmdone").onclick = () => csheet.remove();
      csheet.querySelectorAll("[data-camlabel]").forEach((inp) => inp.onchange = () => {
        const c = d.cams[+inp.dataset.camlabel]; c.label = inp.value.trim(); draw();
        run({ op: "set", cams: [{ name: c.name, label: c.label }] }, c.label ? `✓ ${c.name} اسمها «${c.label}»` : "✓ اتشال الاسم");
      });
    };
    const drawTags = (tags) => {
      if (!tsheet || !tsheet.isConnected || !d) return;
      const prev = tsheet.querySelector(".devsheet"), top = prev ? prev.scrollTop : 0;
      tsheet.innerHTML = `<div class="sheet-bg show" id="tgbg"></div><div class="sheet show alwsheet devsheet"><div>
        <h3>التاجات</h3>
        <small class="rhint">العلامة الخضرا = ياسمينا تقولها. أي تاج جديد بيظهر هنا لوحده أول ما يوصل منه إشعار.${N && N.tagWatchAllowed && !N.tagWatchAllowed() ? ` <a href="#" id="dperm">⚠️ لازم تدي البرنامج «Notification access»</a>` : ""}</small>
        ${d.speaker === false ? `<small class="rhint warn">ياسمينا مش بتقول التاجات خالص دلوقتي (من زرار ياسمينا)</small>` : ""}
        ${tags || `<div class="empty">مفيش تاجات</div>`}
        <button class="opt" id="tgdone">تمام</button></div></div>`;
      tsheet.querySelector(".devsheet").scrollTop = top;
      tsheet.querySelector("#tgbg").onclick = tsheet.querySelector("#tgdone").onclick = () => tsheet.remove();
      const save = (patch, msg) => run({ op: "set", ...patch }, msg || "✓ اتحفظ");
      const perm = tsheet.querySelector("#dperm"); if (perm) perm.onclick = (e) => { e.preventDefault(); N.openTagWatchSettings(); };
      tsheet.querySelectorAll("[data-cat]").forEach((b) => b.onclick = () => {
        const t = d.tags[+b.dataset.tag], k = b.dataset.cat;
        t.off = t.off.includes(k) ? t.off.filter((x) => x !== k) : [...t.off, k];
        draw(); save({ tags: [{ name: t.name, off: t.off }] }); native.vibrate(15);
      });
      tsheet.querySelectorAll("[data-sayas]").forEach((inp) => inp.onchange = () => {
        const t = d.tags[+inp.dataset.sayas]; t.say_as = inp.value.trim();
        save({ tags: [{ name: t.name, say_as: t.say_as }] }, "✓ ياسمينا هتقول «" + (t.say_as || t.name) + "»");
      });
      tsheet.querySelectorAll("[data-try]").forEach((a) => a.onclick = (e) => {
        e.preventDefault(); run({ op: "act", what: "tag_test", name: d.tags[+a.dataset.try].name }, null, "ياسمينا بتقول…");
      });
    };
    // ----- the desk, drawn: its top follows the real height (polled while it moves); drag it to pick a height -----
    function deskView() {
      const HMIN = 60, HMAX = 140, Y = (cm) => 300 - (cm - HMIN) / (HMAX - HMIN) * 240, CM = (y) => HMIN + (300 - y) / 240 * (HMAX - HMIN);
      const PRE = [["ARRIVING", "الوصول"], ["WORKING", "الشغل"], ["AWAY", "المشي"]];
      // the NAS may not have the desk's state this moment (the portal is slow or down): the last one known keeps the buttons
      if (d.desk && d.desk.targets) localStorage.setItem("deskLast", JSON.stringify(d.desk));
      let dk = d.desk || (() => { try { return Object.assign(JSON.parse(localStorage.getItem("deskLast") || "{}"), { old: true }); } catch (e) { return {}; } })(), pick = null, moving = false, sim = null;
      // the move, drawn as close to the real desk as possible. The NAS watches every move (a reading a second, each with the
      // time the desk read it) and keeps what the desk really does: its speed up and down and the seconds from the command
      // to the first move (dk.motion, the middle of its last 12 moves). The drawing starts when the NAS says the desk got
      // the command and travels at that speed; a real reading that is ahead pulls it forward, and it never goes back.
      // Before the NAS has numbers, the phone's own guesses (learned the same way from the readings it sees) are used.
      const L = (k, d0) => { const x = +localStorage.getItem(k); return x > 0 ? x : d0; };
      const simStart = (from, to) => {
        const dir = Math.sign(to - from), sk = dir > 0 ? "deskSpeedUp" : "deskSpeedDown", mo = dk.motion || {};
        const nasSpeed = dir > 0 ? mo.up : mo.down;
        sim = { from0: from, to, dir, sk, pos: from, t0: performance.now(), last: performance.now(), tGo: null,
                speed: nasSpeed || L(sk, 2.6), nasSpeed: !!nasSpeed, delay: mo.delay != null ? mo.delay : null, guessDelay: L("deskDelay", 6),
                r: null, first: null, lastMove: null };
        $v("#dktop").classList.remove("dkmove");
        const step = (now) => {
          if (!sim || !v.isConnected) return;
          const dt = Math.min(0.1, (now - sim.last) / 1000); sim.last = now;
          let est = sim.tGo != null ? sim.from0 + sim.dir * sim.speed * Math.max(0, (now - sim.tGo) / 1000 - (sim.delay || 0))   // from the NAS's «got it»
            : sim.from0 + sim.dir * sim.speed * Math.max(0, (now - sim.t0) / 1000 - sim.guessDelay);                          // no word from the NAS yet
          if (sim.r) {
            if (sim.dir * (sim.r.h - est) > 0) est = sim.r.h;   // the desk is already further: catch up
            const cap = sim.r.h + sim.dir * sim.speed * 4;
            if (sim.first && sim.dir * (est - cap) > 0) est = cap;   // far ahead of the last reading: something is off, slow down
          }
          if (sim.dir * (est - sim.to) > 0) est = sim.to;
          const np = sim.pos + (est - sim.pos) * Math.min(1, dt * 6);
          if (sim.dir * (np - sim.pos) > 0) sim.pos = np;   // a desk never goes back: if the drawing is ahead, it waits for the desk
          $v("#dktop").setAttribute("transform", `translate(0,${Y(sim.pos).toFixed(2)})`);
          $v("#dkh").textContent = sim.pos.toFixed(1);
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      };
      const simGo = (g) => {   // the NAS: the desk got the command now, with what it learned so far
        if (!sim) return;
        const mo = g.motion || {}, sp = sim.dir > 0 ? mo.up : mo.down;
        if (sp) { sim.speed = sp; sim.nasSpeed = true; }
        if (mo.delay != null) { sim.tGo = performance.now() - 300; sim.delay = mo.delay; }   // (~0.3 s: the time the word took to come)
      };
      const simReal = (h, t) => {   // a real reading came while moving (t = when it was read, about)
        if (!sim || h == null) return;
        if (Math.abs(h - sim.from0) > 0.3) {
          if (!sim.first) {   // first reading that moved: the phone's own guess of how long it takes to start
            sim.first = { h, t };
            const d = (t - sim.t0) / 1000 - Math.abs(h - sim.from0) / sim.speed;
            if (d > 0 && d < 30) localStorage.setItem("deskDelay", (L("deskDelay", 6) * 0.6 + d * 0.4).toFixed(2));
          }
          if (!sim.lastMove || Math.abs(h - sim.lastMove.h) > 0.2) sim.lastMove = { h, t };
        }
        sim.r = { h, t };
      };
      const simLearn = () => {   // the phone's own guess of the speed (used only until the NAS has its numbers)
        if (sim && !sim.nasSpeed && sim.first && sim.lastMove && (sim.lastMove.t - sim.first.t) > 2000) {
          const sp = Math.abs(sim.lastMove.h - sim.first.h) / ((sim.lastMove.t - sim.first.t) / 1000);
          if (sp > 0.8 && sp < 8) localStorage.setItem(sim.sk, (L(sim.sk, sp) * 0.5 + sp * 0.5).toFixed(2));
        }
      };
      const simEnd = () => { simLearn(); sim = null; $v("#dktop").classList.add("dkmove"); };
      const v = document.createElement("div");
      v.innerHTML = `<div class="sheet-bg show" id="dkbg"></div><div class="sheet show alwsheet deskview"><div>
        <h3>المكتب <small id="dkst"></small></h3>
        <div class="dkh"><b id="dkh">—</b> سم</div>
        <svg id="dksvg" data-nodrag viewBox="0 64 360 266">
          <defs><clipPath id="dkclip"><rect x="0" y="0" width="360" height="306"/></clipPath>
            <linearGradient id="dkwood" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d9b48a"/><stop offset="1" stop-color="#9c7148"/></linearGradient></defs>
          <g id="dkpre"></g>
          <g id="dkghost" style="opacity:0"><rect x="40" y="-6" width="220" height="12" rx="4" fill="#fff" opacity=".28"/><text id="dkgt" x="36" y="26" text-anchor="start" fill="#fff" font-size="14"></text></g>
          <g clip-path="url(#dkclip)"><g id="dktop" class="dkmove">
            <rect x="143" y="6" width="14" height="300" fill="#8d939c"/>
            <rect x="34" y="-6" width="232" height="13" rx="4" fill="url(#dkwood)"/>
            <rect x="112" y="-40" width="76" height="30" rx="3" fill="#2b2f36" stroke="#555" stroke-width="2"/><rect x="146" y="-10" width="8" height="5" fill="#555"/>
          </g></g>
          <rect x="137" y="236" width="26" height="72" rx="3" fill="#5c626b"/>
          <rect x="95" y="304" width="110" height="8" rx="4" fill="#4a4f57"/>
          <line x1="10" y1="312" x2="350" y2="312" stroke="#666" stroke-width="2"/>
        </svg>
        <div class="dkpb" id="dkpb"></div>
        <small class="rhint">اسحب سطح المكتب لفوق أو لتحت وسيبه على الرقم اللي عايزه، أو دوس على زرار.</small>
        <small class="rhint" id="dkmo"></small>
        <div id="dkact"></div>
        <button class="opt ghost" id="dkx">خلاص</button></div></div>`;
      document.body.appendChild(v);
      const $v = (q) => v.querySelector(q), svg = $v("#dksvg");
      const close = () => { moving = false; sim = null; v.remove(); };
      $v("#dkbg").onclick = $v("#dkx").onclick = close;
      const upd = () => {
        const h = dk.h != null ? +dk.h : null, tg = dk.targets || {};
        if (!sim) {   // while it moves, the animation draws the height (below)
          $v("#dkh").textContent = h == null ? "—" : h.toFixed(1);
          if (h != null) $v("#dktop").setAttribute("transform", `translate(0,${Y(h).toFixed(1)})`);
        }
        $v("#dkst").textContent = dk.old ? (d.desk_err ? "مش بيرد: " + d.desk_err.slice(0, 60) : "بجيب حالته…") : dk.fault ? "واقف على عطل" : moving || (dk.mode && !/idle|fault/.test(dk.mode)) ? "بيتحرك…" : h == null ? "مش باعت حالته" : "واقف";
        $v("#dkst").className = dk.fault || dk.old ? "warn" : "ok";
        $v("#dkpre").innerHTML = PRE.filter(([k]) => typeof tg[k] === "number").map(([k, l]) => `<g>
          <line x1="10" x2="350" y1="${Y(tg[k])}" y2="${Y(tg[k])}" stroke="#ffb547" stroke-dasharray="4 5" opacity=".45"/>
          <text x="350" y="${Y(tg[k]) - 5}" text-anchor="end" fill="#ffcf8a" opacity=".8" font-size="11">${l} ${tg[k]}</text></g>`).join("");
        // the heights the desk itself keeps (from its ESP): one button each
        $v("#dkpb").innerHTML = PRE.filter(([k]) => typeof tg[k] === "number").map(([k, l]) =>
          `<button class="dkp${h != null && Math.abs(h - tg[k]) < 1 ? " here" : ""}" data-p="${k}"${moving ? " disabled" : ""}><b>${l}</b><small>${tg[k]} سم</small></button>`).join("");
        v.querySelectorAll(".dkp").forEach((m) => m.onclick = () => go(["go", m.dataset.p]));
        const mo = dk.motion || {}, f = (x) => x == null ? "؟" : (+x).toFixed(1);
        $v("#dkmo").textContent = mo.n ? `اللي اتعلمته من آخر ${mo.n} حركة: طالع ${f(mo.up)} سم/ث · نازل ${f(mo.down)} سم/ث · بيبدأ بعد ${f(mo.delay)} ث` : "لسه بيتعلّم سرعة المكتب من أول حركة";
        const act = $v("#dkact");
        act.innerHTML = (moving ? `<button class="opt stop" id="dkstop">وقّفه</button>` : "")
          + (!moving && pick != null ? `<button class="opt go" id="dkgo">حرّكه لـ ${pick.toFixed(1)} سم</button>` : "")
          + (!moving && dk.fault ? `<button class="opt" id="dkun">شيل العطل</button>` : "");
        if ($v("#dkstop")) $v("#dkstop").onclick = () => { nasDevices({ op: "act", what: "desk", args: ["stop"] }).catch(() => {}); toast("بوقّفه"); };
        if ($v("#dkgo")) $v("#dkgo").onclick = () => { const c = pick; pick = null; ghost(); go(["go", c.toFixed(1)]); };
        if ($v("#dkun")) $v("#dkun").onclick = () => go(["unfreeze"]);
      };
      const ghost = () => {
        const g = $v("#dkghost");
        if (pick == null) { g.style.opacity = 0; return; }
        g.style.opacity = 1; g.setAttribute("transform", `translate(0,${Y(pick).toFixed(1)})`); $v("#dkgt").textContent = pick.toFixed(1) + " سم";
      };
      // drag: where the finger is = the height he wants (68-133), shown as a ghost top; a button sends it
      let dragging = false;
      const at = (e) => { const r = svg.getBoundingClientRect(); return Math.max(68, Math.min(128, Math.round(CM(64 + (e.clientY - r.top) / r.height * 266) * 2) / 2)); };
      svg.addEventListener("pointerdown", (e) => { if (moving) return; dragging = true; svg.setPointerCapture(e.pointerId); pick = at(e); ghost(); });
      // like turning a gear: a light tick for every half centimetre the finger passes
      svg.addEventListener("pointermove", (e) => { if (!dragging) return; const c = at(e); if (c !== pick) { native.vibrate(c % 5 === 0 ? 14 : 6); pick = c; ghost(); } });
      // letting go = go there now, and watch it move
      const up = () => { if (!dragging) return; dragging = false; if (pick == null) return; const c = pick, h = dk.h != null ? +dk.h : null;
        if (h != null && Math.abs(c - h) < 0.5) { pick = null; ghost(); upd(); return; }
        native.vibrate(25); pick = null; ghost(); go(["go", c.toFixed(1)]); };
      svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
      // the move is over when the desk itself says so (it moved, or it was told to and time passed, and now it is idle or
      // faulted): don't wait for the NAS's answer to the command (it was seen keeping «بيتحرك» long after the desk stopped)
      let mv0 = null, moveSeq = 0;
      const doneByDesk = () => {
        if (!moving) return;
        moving = false; simEnd(); ghost(); upd(); redraw();
      };
      async function poll() {
        mv0 = { t: performance.now(), h: dk.h != null ? +dk.h : null, went: false };
        while (moving && v.isConnected) {
          const t1 = performance.now();
          try {
            const b = await nasDevices({ op: "desk_peek" });
            if (b.desk && moving) {
              dk = b.desk; const h = dk.h != null ? +dk.h : null;
              if (/moving|up|down/i.test(dk.mode || "") || (h != null && mv0.h != null && Math.abs(h - mv0.h) > 0.3)) mv0.went = true;
              simReal(h, (t1 + performance.now()) / 2);
              if (/idle|fault/i.test(dk.mode || "") && (mv0.went || performance.now() - mv0.t > 12000)) { doneByDesk(); break; }
              upd();
            }
          } catch (e) {}
          await new Promise((r) => setTimeout(r, 500));
        }
      }
      function go(args) {
        if (moving) return;
        const want = args[0] === "go" ? (isNaN(+args[1]) ? (dk.targets || {})[args[1]] : +args[1]) : null;
        moving = true; pick = null; upd(); native.vibrate(20);
        const my = ++moveSeq;   // answers of an earlier move (ended by the desk) must not touch this one
        if (typeof want === "number" && dk.h != null) simStart(+dk.h, Math.max(68, Math.min(133, want)));
        if (typeof want === "number") { const g = $v("#dkghost"); g.style.opacity = .7; g.setAttribute("transform", `translate(0,${Y(want).toFixed(1)})`); $v("#dkgt").textContent = "رايح لـ " + want + " سم"; }
        poll();
        nasDevices({ op: "act", what: "desk", args, state: true }, (g) => { if (my === moveSeq) simGo(g); }).then((b) => {
          if (my !== moveSeq) { if (b.result) toast(b.result); return; }
          moving = false; simEnd(); if (b.state) { d = b.state; keep(d); if (d.desk) dk = d.desk; } if (v.isConnected) { ghost(); upd(); } toast(b.result || "✓"); redraw();
        }).catch((e) => { if (my !== moveSeq) return; moving = false; simEnd(); if (v.isConnected) { ghost(); upd(); } toast("مقدرتش أوصل للـ NAS: " + e.message); });
      }
      upd();
      if (!d.desk) nasDevices({ op: "desk_peek" }).then((b) => { if (b.desk) { dk = b.desk; localStorage.setItem("deskLast", JSON.stringify(b.desk)); upd(); } })
        .catch((e) => { d.desk_err = e.message; if (v.isConnected) upd(); });
    }
    const N = window.Native;
    const run = async (cmd, okMsg, wait) => {
      if (wait) { busy = wait; draw(); toast(wait); }
      try { const b = await nasDevices(cmd); if (b.state) { d = b.state; keep(d); stale = false; } busy = ""; pend = ""; redraw(); toast(okMsg || b.result || "✓"); }
      catch (e) { busy = ""; pend = ""; redraw(); toast("مقدرتش أوصل للـ NAS: " + e.message); }
    };
    const close = () => sheet.remove();
    // the NAS's answer comes while he may be scrolling: redraw when the finger is up; only the «بيتحدّث…» goes if nothing changed
    const redraw = (same) => Sheets.later(() => {
      if (!sheet.isConnected) return;
      if (same) { const t = sheet.querySelector(".dstale"); if (t) t.remove(); return; }
      draw();
    });
    document.body.appendChild(sheet); draw();
    if (then === "usage") usageView();
    else if (then === "power") { if (d) powerView(); else toast("لسه مفيش بيانات من الـ NAS"); }
    else if (then === "netq") { if (d && d.netq && d.netq.at) powerView("net"); else toast("لسه مفيش أرقام لخط النت من الراوتر"); }
    const was = JSON.stringify(d);
    // no answer: say the shown copy is old and keep asking every 30 s while the page is open (the NAS restarts for a minute on updates)
    const fetchState = (n) => nasDevices({ op: "get" }).then((b) => { const o = old; if (b.state) { d = b.state; keep(d); } stale = false; redraw(JSON.stringify(d) === was && was !== "null" && !o ? "same" : ""); })
      .catch((e) => { stale = false;
        if (d) { if (!old) { old = +localStorage.getItem("devStateAt") || 1; toast("مقدرتش أحدّث من الـ NAS: " + e.message); } }
        else err = "مقدرتش أجيب الإعدادات: " + e.message;
        redraw(); if (n < 10) setTimeout(() => { if (sheet.isConnected) fetchState(n + 1); }, 30000); });
    fetchState(0);
  }

  let recFilter = "all", recShown = [];
  function recentsTab() {
    const h = recShown = History.all();   // the click handler uses this same list: new blocked calls can re-order the log
    const kinds = [["all", "الكل"], ...Object.entries(TOPICS), ["dial", "أوامري"]];
    const shown = h.map((x, i) => [x, i]).filter(([x]) => recFilter === "all" || recTopic(x) === recFilter);
    return `<div class="oneui-head" style="height:22vh;min-height:150px"><h1>السجل</h1></div>
      <div class="card"><button class="row" id="hlogrow"><div class="ic pro" style="--c1:#6fd3ff;--c2:color-mix(in srgb,#6fd3ff 62%,#000)">${I.home}</div>
        <div class="ri"><b>سجل البيت</b><small>الكاميرات والكهربا والنت والمشاكل والأجهزة، يوم بيوم</small></div></button></div>
      ${h.length ? `<div class="chips recf" id="recf">${kinds.map(([k, v]) => `<button class="chip ${recFilter === k ? "on" : ""}" data-f="${k}">${k === "all" ? "" : TOPIC_ICON[k] + " "}${v}</button>`).join("")}</div>
        <div class="card" id="recs">${shown.length ? shown.map(([x, i]) => recRow(x, i)).join("") : `<div class="empty">مفيش مكالمات من النوع ده</div>`}</div>
        <small class="rhint">دوس على أي مكالمة عشان توقف المتصل ده، أو توقف النوع ده بس من مكالماته</small>`
        : `<div class="empty">لسه مفيش مكالمات</div>`}`;
  }

  // Everyone who ever called (phone's list) + past calls in the log + the programs we know about,
  // so you can set the rules before they call.
  function knownCallers() {
    const all = {
      "nas": { name: "الـ NAS", icon: "🗄️", last: 0, count: 0 },
      "claude:code": { name: "Claude Code · محادثات عامة", app: "claude", last: 0, count: 0 }
    };
    for (const h of History.all()) {
      const id = h.source || (h.project ? "claude:" + h.project.toLowerCase() : "");
      if (!id) continue;
      const c = all[id] || (all[id] = { name: h.project ? "Claude Code · " + h.project : (h.title || id), app: /^claude:/.test(id) ? "claude" : "", icon: h.icon, last: 0, count: 0 });
      c.count++; c.last = Math.max(c.last, h.ts || 0);
    }
    let real = {}; try { real = JSON.parse(native.getCallers() || "{}"); } catch (e) {}
    for (const [id, c] of Object.entries(real)) all[id] = Object.assign(all[id] || {}, c);
    return all;
  }

  // ---------- Airplane mode (rules["*"], applied by the phone before ringing) ----------
  const Air = {
    get() { try { return JSON.parse(native.getRules() || "{}")["*"] || {}; } catch (e) { return {}; } },
    set(a) { const r = JSON.parse(native.getRules() || "{}"); r["*"] = a; native.setRules(JSON.stringify(r)); },
    mins(s) { const [h, m] = String(s || "0:0").split(":").map(Number); return h * 60 + (m || 0); },
    active(a) {
      a = a || this.get();
      if (a.on && (!a.until || Date.now() < a.until)) return "on";
      if (a.quiet && a.quiet.on) {
        const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), f = this.mins(a.quiet.from || "00:00"), t = this.mins(a.quiet.to || "08:00");
        if (f <= t ? (m >= f && m < t) : (m >= f || m < t)) return "quiet";
      }
      return "";
    },
    label(a) {
      a = a || this.get();
      const st = this.active(a), alerts = (a.allow || []).includes("alert") ? " · الأعطال بس بترن" : "";
      if (st === "on") return (a.until ? "شغال لحد " + new Date(a.until).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" }) : "شغال لحد ما تقفله") + alerts;
      if (st === "quiet") return `شغال لوحده لحد ${a.quiet.to} (مواعيد النوم)` + alerts;   // short: the long form was cut on the tile
      return a.quiet && a.quiet.on ? `مقفول · بيشتغل لوحده من ${a.quiet.from} لـ ${a.quiet.to}` : "مقفول · كل المكالمات بترن";
    }
  };
  window.__Air = Air;
  function airRow() {
    const st = Air.active();
    return `<div class="card air ${st ? "on" : ""}">
      <div class="row" id="airrow"><div class="ic pro" style="--c1:${st ? "#ff9f0a" : "#636366"};--c2:color-mix(in srgb,${st ? "#ff9f0a" : "#636366"} 62%,#000)">${I.plane}</div>
        <div class="ri"><b>وضع الطيران</b><small id="airl">${esc(Air.label())}</small></div>
        <button class="sw ${st ? "on" : ""}" id="airsw"></button></div>
      ${hasNative("isAirplane") ? "" : `<div class="row"><div class="ri"><small class="warn">محتاج الإصدار 9 من التطبيق عشان يشتغل</small></div></div>`}
    </div>`;
  }
  function airSheet() {
    const a = Air.get(), q = a.quiet || { on: false, from: "00:00", to: "08:00" }, alerts = (a.allow || []).includes("alert");
    const sheet = document.createElement("div");
    sheet.innerHTML = `<div class="sheet-bg show" id="asbg"></div><div class="sheet show"><div>
      <h3>وضع الطيران ✈️</h3><p>محدش هيرن عليك. أي طلب هيرجع للكمبيوتر على طول.</p>
      <div class="sec" style="margin:8px 4px">شغّله دلوقتي</div>
      <div class="chips">
        <button class="chip" data-u="0">لحد ما أقفله</button><button class="chip" data-u="60">ساعة</button>
        <button class="chip" data-u="180">3 ساعات</button><button class="chip" data-u="morning">لحد 8 الصبح</button>
        ${a.on ? `<button class="chip" data-u="off" style="background:#f2443a;color:#fff">اقفله</button>` : ""}
      </div>
      <div class="sec" style="margin:14px 4px 8px">مواعيد النوم كل يوم</div>
      <div class="row" style="padding:6px 4px"><div class="ri"><b>شغّله لوحده</b><div class="times">من <input type="time" id="qf" value="${esc(q.from)}"> لـ <input type="time" id="qt" value="${esc(q.to)}"></div></div>
        <button class="sw ${q.on ? "on" : ""}" id="qsw"></button></div>
      <div class="row" style="padding:0 4px"><div class="ri"><small class="warn wrap" id="qwarn"></small></div></div>
      <div class="row" style="padding:6px 4px"><div class="ri"><b>سيب الأعطال ترن</b><small class="wrap">لو حاجة وقعت، زي سيرفر أو برنامج، يكلمك برضه</small></div>
        <button class="sw ${alerts ? "on" : ""}" id="alsw"></button></div>
    </div></div>`;
    document.body.appendChild(sheet);
    const close = () => { sheet.remove(); renderHome(); };
    const save = (patch) => { Air.set(Object.assign(Air.get(), patch)); native.vibrate(20); };
    sheet.querySelector("#asbg").onclick = close;
    sheet.querySelectorAll("[data-u]").forEach((b) => b.onclick = () => {
      const u = b.dataset.u;
      if (u === "off") save({ on: false, until: 0 });
      else if (u === "morning") { const d = new Date(); d.setHours(8, 0, 0, 0); if (d < new Date()) d.setDate(d.getDate() + 1); save({ on: true, until: d.getTime() }); }
      else save({ on: true, until: +u ? Date.now() + +u * 60000 : 0 });
      toast(u === "off" ? "المكالمات رجعت ✓" : "✈️ وضع الطيران شغال"); close();
    });
    const saveQuiet = () => save({ quiet: { on: sheet.querySelector("#qsw").classList.contains("on"), from: sheet.querySelector("#qf").value || "00:00", to: sheet.querySelector("#qt").value || "08:00" } });
    sheet.querySelector("#qsw").onclick = (e) => { e.currentTarget.classList.toggle("on"); saveQuiet(); };
    // the times sit right-to-left, so «من» and «لـ» get swapped easily: say it when the night is longer than 12 hours
    const qwarn = () => { const f = Air.mins(sheet.querySelector("#qf").value), t = Air.mins(sheet.querySelector("#qt").value), len = (t - f + 1440) % 1440;
      sheet.querySelector("#qwarn").textContent = len > 720 ? `ده معناه إنه شغال ${Math.round(len / 60)} ساعة في اليوم. لو قصدك العكس، بدّل الوقتين.` : ""; };
    qwarn();
    sheet.querySelector("#qf").onchange = () => { saveQuiet(); qwarn(); }; sheet.querySelector("#qt").onchange = () => { saveQuiet(); qwarn(); };
    sheet.querySelector("#alsw").onclick = (e) => { const on = e.currentTarget.classList.toggle("on"); save({ allow: on ? ["alert"] : [] }); };
  }

  // A new APK can't install itself (Android asks you), so show it as soon as the app opens.
  let apkInfo = null;
  async function checkApk(s) {
    try {
      if (!apkInfo) apkInfo = await (await fetch("https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/dist/version.json?t=" + Date.now(), { cache: "no-store" })).json();
      const el = $("#updbanner");
      if (!el || !apkInfo || !(apkInfo.versionCode > (s.versionCode || 0))) return;
      el.innerHTML = `<div class="card upd"><button class="row" id="getapk"><div class="ic pro" style="--c1:#3e91ff;--c2:color-mix(in srgb,#3e91ff 62%,#000)">${I.down || I.phone}</div>
        <div class="ri"><b>فيه إصدار جديد (${apkInfo.versionCode})</b><small class="wrap">${esc(apkInfo.notes || "")} · دوس تنزّله وبعدين «تثبيت»</small></div></button></div>`;
      $("#getapk").onclick = () => native.openUrl(apkInfo.apk);
    } catch (e) {}
  }

  function callersCard() {
    if (!hasNative("getCallers")) return `<div class="card"><div class="row"><div class="ri"><b>محتاج تحديث للتطبيق</b><small>نزّل آخر نسخة من الإشعار عشان تتحكم مين يكلمك</small></div></div></div>`;
    const callers = knownCallers(), rules = JSON.parse(native.getRules() || "{}");
    const ids = Object.keys(callers).sort((x, y) => (callers[y].last || 0) - (callers[x].last || 0));
    if (!ids.length) return `<div class="card"><div class="row"><div class="ri"><b>لسه محدش كلمك</b><small>أي برنامج يتصل بيك هيظهر هنا وتقدر تمنعه أو تختار يكلمك في إيه</small></div></div></div>`;
    return `<div class="card" id="callers">` + ids.map((id) => {
      const c = callers[id], r = rules[id] || {}, on = r.on !== false, tp = r.topics || Object.keys(TOPICS);
      return `<div class="caller" data-id="${esc(id)}">
        <div class="row">${avatarHTML(id, c.icon, "ic av-s", c.app === "claude" || /^Claude/.test(c.name || ""), (c.name || "").replace(/^Claude Code ·?\s*/, "") + " " + id.replace(/^claude:/, ""))}
          <div class="ri"><b>${esc(c.name)}</b><small>${c.last ? timeAgo(c.last) + " · " + (c.count || 0) + " مكالمة" : "لسه ماتصلش"}${c.blocked ? ` · اتمنع ${c.blocked}` : ""}</small></div>
          <button class="sw ${on ? "on" : ""}" data-act="on"></button></div>
        <div class="topics ${on ? "" : "off"}">${Object.entries(TOPICS).map(([k, v]) => `<button class="chip ${tp.includes(k) ? "on" : ""}" data-act="t" data-t="${k}">${v}</button>`).join("")}</div>
      </div>`;
    }).join("") + `</div>`;
  }

  // the phone permissions, one row outside (orange while any needs him), the details in a sheet
  const permIssues = (s) => [s.batteryOk, s.fullScreenOk, s.installOk, s.popUpOk].filter((x) => x === false).length;
  function permsSheet() {
    let s = {}; try { s = JSON.parse(native.getState()); } catch (e) {}
    const m = document.createElement("div");
    m.innerHTML = `<div class="sheet-bg show" id="pmbg"></div><div class="sheet show alwsheet"><div><h3>الصلاحيات</h3><div class="card">
        <button class="row" id="bat"><div class="ic pro" style="--c1:var(--green);--c2:color-mix(in srgb,var(--green) 62%,#000)">${I.battery}</div>
          <div class="ri"><b>تشغيل في الخلفية</b><small class="${s.batteryOk ? "ok" : "warn"}">${s.batteryOk ? "تمام" : "دوس عشان تظبطها"}</small></div></button>
        <button class="row" id="fs"><div class="ic pro" style="--c1:#ef4b6b;--c2:color-mix(in srgb,#ef4b6b 62%,#000)">${I.screen}</div>
          <div class="ri"><b>الرن على الشاشة المقفولة</b><small class="${s.fullScreenOk ? "ok" : "warn"}">${s.fullScreenOk ? "تمام" : "دوس عشان تظبطها"}</small></div></button>
        ${s.installOk === undefined ? "" : `<button class="row" id="inst"><div class="ic pro" style="--c1:#8e5cf7;--c2:color-mix(in srgb,#8e5cf7 62%,#000)">${I.battery}</div>
          <div class="ri"><b>التحديث لوحده</b><small class="wrap ${s.installOk ? "ok" : "warn"}">${s.installOk ? "تمام: النسخ الجديدة بتتسطب لوحدها" : "دوس وفعّل «السماح من المصدر ده» عشان يتحدّث لوحده"}</small></div></button>`}
        ${s.popUpOk === undefined ? "" : `<button class="row" id="pop"><div class="ic pro" style="--c1:#3e91ff;--c2:color-mix(in srgb,#3e91ff 62%,#000)">${I.screen}</div>
          <div class="ri"><b>المكالمة تفتح على الشاشة كلها</b><small class="wrap ${s.popUpOk ? "ok" : "warn"}">${s.popUpOk ? "تمام: بتفتح زي المكالمة الحقيقية" : "دوس وفعّل «الظهور فوق التطبيقات»، وإلا هتجيلك شريط فوق بس"}</small></div></button>`}
</div><button class="opt" id="pmx" style="margin-top:10px">تمام</button></div></div>`;
    document.body.appendChild(m);
    const on = (id, f) => { const e = m.querySelector("#" + id); if (e) e.onclick = f; };
    on("pmbg", () => m.remove()); on("pmx", () => m.remove());
    on("bat", () => native.openBattery()); on("pop", () => native.openPopUp());
    on("inst", () => native.openInstall()); on("fs", () => native.openFullScreen());
  }
  function connSheet() {   // server, channel, house key and the copy buttons, in one sheet
    let s = {}; try { s = JSON.parse(native.getState()); } catch (e) {}
    const m = document.createElement("div");
    m.innerHTML = `<div class="sheet-bg show" id="cnbg"></div><div class="sheet show alwsheet"><div><h3>الاتصال ومساعد البيت</h3>
      <div class="sec">الاتصال</div><div class="card">
        <div class="row"><div class="ic pro" style="--c1:#5a5a60;--c2:color-mix(in srgb,#5a5a60 62%,#000)">${I.server}</div>
          <div class="ri"><b>السيرفر</b><input id="srv" value="${esc(s.server || "")}"></div></div>
        <div class="row"><div class="ic pro" style="--c1:#f39b26;--c2:color-mix(in srgb,#f39b26 62%,#000)">${I.lock}</div>
          <div class="ri"><b>القناة (سرية)</b><small>دوس عليها عشان تبان</small><input id="ch" class="secret" type="password" autocomplete="off" value="${esc(s.channel || "")}"></div></div>
        <button class="row" id="copy"><div class="ic pro" style="--c1:#2fb3c6;--c2:color-mix(in srgb,#2fb3c6 62%,#000)">${I.copy}</div>
          <div class="ri"><b>انسخ إعدادات الكمبيوتر</b><small>للـ hook والسكريبت</small></div></button></div>
      <div class="sec">مساعد البيت</div><div class="card">
        <button class="row" id="hcopy"><div class="ic pro" style="--c1:var(--green);--c2:color-mix(in srgb,var(--green) 62%,#000)">${I.home}</div>
          <div class="ri"><b>انسخ إعدادات الـ NAS</b><small class="wrap">فيها مفتاح البيت السري: حطها في docker-compose على الـ NAS بس</small></div></button>
        <div class="row"><div class="ic pro" style="--c1:#f39b26;--c2:color-mix(in srgb,#f39b26 62%,#000)">${I.lock}</div>
          <div class="ri"><b>مفتاح البيت</b><input id="hsec" class="secret" type="password" placeholder="الصق مفتاح البيت" value="${esc(Home.secret())}"></div></div>
        <button class="row" id="hnew"><div class="ic pro" style="--c1:#f2443a;--c2:color-mix(in srgb,#f2443a 62%,#000)">${I.key}</div>
          <div class="ri"><b>غيّر مفتاح البيت</b><small class="wrap">لو حسيت إنه اتسرّب. لازم تنسخه للـ NAS تاني</small></div></button></div>
      <button class="opt" id="cnx" style="margin-top:10px">تمام</button></div></div>`;
    document.body.appendChild(m);
    const q = (id) => m.querySelector("#" + id), on = (id, ev, f) => { const e = q(id); if (e) e[ev] = f; };
    const saveConn = () => native.saveSettings(q("srv").value, q("ch").value);
    const close = () => { m.remove(); renderHome(); };
    on("cnbg", "onclick", close); on("cnx", "onclick", close);
    on("srv", "onchange", saveConn); on("ch", "onchange", saveConn);
    on("copy", "onclick", () => { saveConn(); native.copy(`export CLAUDE_CALL_SERVER=${q("srv").value}\nexport CLAUDE_CALL_CHANNEL=${q("ch").value}`); toast("اتنسخ ✓"); });
    on("hcopy", "onclick", () => { saveConn(); native.copy(`CLAUDE_CALL_SERVER=${q("srv").value}\nCLAUDE_CALL_CHANNEL=${q("ch").value}\nCLAUDE_CALL_HOME_SECRET=${Home.secret()}`); toast("اتنسخ ✓ ابعته للـ NAS بس"); });
    on("hsec", "onchange", () => {
      const v = q("hsec").value.trim();
      if (!/^[0-9a-f]{32,128}$/i.test(v)) { toast("المفتاح لازم يكون hex"); return; }
      localStorage.setItem("homeSecret", v.toLowerCase()); Home.secret(); toast("اتحفظ ✓");
    });
    on("hnew", "onclick", () => {
      if (!confirm("أغيّر مفتاح البيت؟ الـ NAS هيبطل يسمع لحد ما تحط المفتاح الجديد.")) return;
      localStorage.removeItem("homeSecret"); q("hsec").value = Home.secret(); toast("اتغيّر ✓ انسخ الإعدادات للـ NAS");
    });
    m.querySelectorAll("input.secret").forEach((i) => {
      i.addEventListener("focus", () => { i.type = "text"; });
      i.addEventListener("blur", () => { i.type = "password"; });
    });
  }
  // the last Gemini problem and the mic of the last call, in one sheet (orange outside when there is something to see)
  function issuesCount() {
    let n = 0;
    try { const e = JSON.parse(localStorage.getItem("lastGeminiError") || "null"); if (e && Date.now() - e.ts < 3 * 86400000) n++; } catch (x) {}
    try { const d = JSON.parse(localStorage.getItem("lastCallDiag") || "null"); if (d && !(d.heard > 0)) n++; } catch (x) {}
    return n + houseProblems().length;
  }
  function checkAt() {   // when «فحص شامل» was last pressed, for its row
    const t = +localStorage.getItem("checkAt") || 0; if (!t) return "";
    const d = new Date(t), today = new Date().toDateString() === d.toDateString();
    return (today ? "النهارده " : d.getDate() + "/" + (d.getMonth() + 1) + " ") + d.toTimeString().slice(0, 5);
  }
  function houseProblems() {   // the NAS's open problems (TV, NAS services, cameras, what the full check left), from the last devices state
    try { const d = JSON.parse(localStorage.getItem("devState") || "null"); return (d && d.problems) || []; } catch (e) { return []; }
  }
  function issuesSheet() {
    let fresh = false;
    const ago = (t) => { const m = Math.round((Date.now() / 1000 - t) / 60); return m < 60 ? "من " + Math.max(1, m) + " دقيقة" : m < 1440 ? "من " + Math.round(m / 60) + " ساعة" : "من " + Math.round(m / 1440) + " يوم"; };
    const house = () => { const ps = houseProblems(); return `<div class="sec">البيت${fresh ? "" : " · بيتحدّث…"}</div><div class="card">${ps.length ? ps.map((p) =>
        `<button class="row" data-fix="${esc(p.key)}"><div class="ic pro" style="--c1:${p.fixing ? "#0a84ff" : "#ff9f0a"};--c2:color-mix(in srgb,${p.fixing ? "#0a84ff" : "#ff9f0a"} 62%,#000)">${p.fixing ? I.repeat : I.x}</div>
          <div class="ri"><b>${esc(p.title)}</b><small class="wrap">${esc(p.detail || "")}${p.detail ? " · " : ""}${ago(p.since)}${p.fixing ? " · بيتصلّح دلوقتي" : p.tries ? " · اتحاول " + p.tries + " مرة" + (p.note ? ": " + esc(p.note.slice(-90)) : "") : ""} · ${p.fixing ? "استنى النتيجة" : "دوس عشان يتصلّح"}</small></div></button>`).join("")
        : `<div class="empty">مفيش مشاكل في البيت دلوقتي</div>`}</div>`; };
    const body = `      <div id="ishouse">${house()}</div>
      ${(() => { let e; try { e = JSON.parse(localStorage.getItem("lastGeminiError") || "null"); } catch (x) {} if (!e) return "";
        const when = new Date(e.ts).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
        return `<div class="sec">التطبيق: آخر مشكلة في Gemini</div><div class="card"><div class="row"><div class="ic pro" style="--c1:#f2443a;--c2:color-mix(in srgb,#f2443a 62%,#000)">${I.x}</div>
          <div class="ri"><b>${esc(e.reason || "اتقطع من غير سبب")}${e.code ? " · كود " + e.code : ""}</b>
          <small>${when} · ${e.where === "mid-call" ? "في نص المكالمة بعد " + (e.seconds || 0) + " ثانية" : e.where === "connect" ? "وهو بيتصل" : esc(e.where)}${e.quota ? " · الحد خلص" : ""}</small></div></div></div>`; })()}
      ${(() => { let d; try { d = JSON.parse(localStorage.getItem("lastCallDiag") || "null"); } catch (x) {} if (!d) return "";
        const ok = d.heard > 0, quiet = d.micMax < 0.01;
        return `<div class="sec">التطبيق: المايك في آخر مكالمة</div><div class="card"><div class="row"><div class="ic pro" style="--c1:${ok ? "var(--green)" : "#f2443a"};--c2:color-mix(in srgb,${ok ? "var(--green)" : "#f2443a"} 62%,#000)">${I.phone}</div>
          <div class="ri"><b>${ok ? "سمعك " + d.heard + " مرة" : quiet ? "المايك مكانش بيوصل صوت" : "الصوت وصل بس Gemini ما فهمش كلام"}</b>
          <small>مستوى ${d.micMax} · ${d.micChunks} حتة صوت · ${d.inRate || "?"}Hz</small></div></div></div>`; })()}
`;
    const m = document.createElement("div");
    m.innerHTML = `<div class="sheet-bg show" id="isbg"></div><div class="sheet show alwsheet"><div><h3>المشاكل</h3>
      ${body.trim() || `<div class="empty">مفيش مشاكل متسجلة</div>`}
      <button class="opt" id="isclr" style="margin-top:10px">امسحهم</button>
      <button class="opt ghost" id="isx">تمام</button></div></div>`;
    document.body.appendChild(m);
    m.querySelector("#isbg").onclick = m.querySelector("#isx").onclick = () => m.remove();
    m.querySelector("#isclr").onclick = () => { localStorage.removeItem("lastGeminiError"); localStorage.removeItem("lastCallDiag"); m.remove(); renderHome(); toast("اتمسحوا ✓ (مشاكل البيت بتتشال لوحدها لما تتحل)"); };
    const wire = () => m.querySelectorAll("[data-fix]").forEach((b) => b.onclick = () => {
      const key = b.dataset.fix, p = houseProblems().find((x) => x.key === key);
      if (!p || p.fixing) { toast("بيتصلّح دلوقتي، هيكلمك بالنتيجة"); return; }
      native.vibrate(15); p.fixing = true;
      try { const d = JSON.parse(localStorage.getItem("devState")); d.problems = houseProblems().map((x) => x.key === key ? p : x); localStorage.setItem("devState", JSON.stringify(d)); } catch (e) {}
      redraw();
      nasDevices({ op: "act", what: "fix", key }).then((r) => toast(r.result || "✓ بدأ")).catch((e) => toast("ماوصلش للبيت: " + e.message));
    });
    const redraw = () => { const h = m.querySelector("#ishouse"); if (h) { h.innerHTML = house(); wire(); } };
    wire();
    // a fresh list from the NAS: a solved one is gone, a new one shows
    nasDevices({ op: "get" }).then((b) => { if (b && b.state) { try { localStorage.setItem("devState", JSON.stringify(b.state)); localStorage.setItem("devStateAt", String(Date.now())); } catch (e) {} } fresh = true; if (m.isConnected) redraw(); })
      .catch(() => { fresh = true; if (m.isConnected) { redraw(); const h = m.querySelector("#ishouse .sec"); if (h) h.textContent = "البيت · آخر نسخة محفوظة (الـ NAS مابيردش)"; } });
  }
  function settingsTab(s) {
    const voice = localStorage.getItem("voice") || config.voice;
    return `
      <div class="oneui-head" style="height:22vh;min-height:150px"><h1>الإعدادات</h1></div>
      <div class="sec">الأجهزة</div>
      <div class="card">
        <button class="row" id="devs"><div class="ic pro" style="--c1:#3e91ff;--c2:color-mix(in srgb,#3e91ff 62%,#000)">${I.screen}</div>
          <div class="ri"><b>الأجهزة اللي في البيت</b><small class="wrap">التلفزيون وياسمينا والكاميرات والراوتر والكمبيوترات</small></div></button>
      </div>
      <div class="sec">الصوت</div>
      <div class="card">
        <div class="row"><div class="ic pro" style="--c1:#6d5ce8;--c2:color-mix(in srgb,#6d5ce8 62%,#000)">${I.key}</div>
          <div class="ri"><b>مفتاح Gemini</b><input id="gk" class="secret" type="password" placeholder="الصق المفتاح هنا" value="${esc(native.getGeminiKey())}"></div></div>
        <button class="row" id="getkey"><div class="ic pro" style="--c1:var(--blue);--c2:color-mix(in srgb,var(--blue) 62%,#000)">${I.spark}</div>
          <div class="ri"><b>هات مفتاح مجاني</b><small>aistudio.google.com</small></div></button>
        <div class="row"><div class="ic pro" style="--c1:#1fbf62;--c2:color-mix(in srgb,#1fbf62 62%,#000)">${I.bolt}</div>
          <div class="ri"><b>الحد اليومي لـ Gemini: ${Usage.budgetMin()} دقيقة</b><small>${Usage.learnedNote()}</small></div>
          <button class="chip" id="relearn">من الأول</button></div>
        <div class="row" style="padding-bottom:0"><div class="ic pro" style="--c1:var(--accent);--c2:color-mix(in srgb,var(--accent) 62%,#000)">${I.wave}</div><div class="ri"><b>صوت المساعد</b><small>دوس على أي صوت عشان تسمعه</small></div></div>
        <div class="chips" id="voices">${["Puck", "Charon", "Kore", "Aoede", "Orus", "Fenrir"].map((v) =>
          `<button class="chip ${v === voice ? "on" : ""}" data-v="${v}"><span class="eq"><i></i><i></i><i></i></span>${v}</button>`).join("")}</div>
      </div>
      <div class="sec">الاتصال ومساعد البيت</div>
      <div class="card">
        ${(() => { const ok = !!(s.server && s.channel && Home.secret()); return `<button class="row" id="conn"><div class="ic pro" style="--c1:${ok ? "var(--green)" : "#ff9f0a"};--c2:color-mix(in srgb,${ok ? "var(--green)" : "#ff9f0a"} 62%,#000)">${I.home}</div>
          <div class="ri"><b>الاتصال ومساعد البيت</b><small class="wrap ${ok ? "ok" : "warn"}">${ok ? "السيرفر والقناة ومفتاح البيت متظبطين" : "فيه حاجة ناقصة · دوس هنا"}</small></div></button>`; })()}
      </div>
      <div class="sec">متسألنيش تاني</div>
      <div class="card">
        <button class="row" id="alw"><div class="ic pro" style="--c1:#1fbf62;--c2:color-mix(in srgb,#1fbf62 62%,#000)">${I.lock}</div>
          <div class="ri"><b>الحاجات اللي قلت عليها «متسألنيش تاني»</b><small class="wrap">شيل العلامة من أي حاجة عشان يرجع يسألك عليها</small></div></button>
      </div>
      <div class="sec">الصلاحيات</div>
      <div class="card">
        ${(() => { const n = permIssues(s); return `<button class="row" id="perms"><div class="ic pro" style="--c1:${n ? "#ff9f0a" : "var(--green)"};--c2:color-mix(in srgb,${n ? "#ff9f0a" : "var(--green)"} 62%,#000)">${I.lock}</div>
          <div class="ri"><b>الصلاحيات</b><small class="${n ? "warn" : "ok"}">${n ? n + " محتاجة تظبيط · دوس هنا" : "كلها تمام"}</small></div></button>`; })()}
      </div>
      ${(() => { const n = issuesCount(); return `<div class="sec">المشاكل</div><div class="card"><button class="row" id="issues"><div class="ic pro" style="--c1:${n ? "#ff9f0a" : "var(--green)"};--c2:color-mix(in srgb,${n ? "#ff9f0a" : "var(--green)"} 62%,#000)">${I.phone}</div>
          <div class="ri"><b>المشاكل</b><small class="${n ? "warn" : "ok"}">${n ? n + " مشكلة · دوس تشوف وتصلّح" : "مفيش مشاكل"}</small></div></button></div>`; })()}
      <div class="sec">فحص شامل</div>
      <div class="card"><button class="row" id="fullcheck"><div class="ic pro" style="--c1:#0a84ff;--c2:color-mix(in srgb,#0a84ff 62%,#000)">${I.check}</div>
          <div class="ri"><b>فحص شامل لكل حاجة</b><small>${checkAt() ? "آخر فحص " + checkAt() + " · " : ""}الـ NAS والراوتر والنت والأجهزة والكاميرات والتلفزيون والكود. بياخد كام دقيقة وبيكلمك بالنتيجة</small></div></button></div>
      <div class="sec">اختبارات</div>
      <div class="card">
        <button class="row" id="test"><div class="ic pro" style="--c1:var(--green);--c2:color-mix(in srgb,var(--green) 62%,#000)">${I.phone}</div>
          <div class="ri"><b>جرّب مكالمة واردة</b><small>يرن عليك كأن Claude محتاج قرار</small></div></button>
        <button class="row" id="e2e"><div class="ic pro" style="--c1:#3e91ff;--c2:color-mix(in srgb,#3e91ff 62%,#000)">${I.server}</div>
          <div class="ri"><b>اختبار كامل عن طريق السيرفر</b><small id="e2es">يبعت سؤال للسيرفر ويستنى الموبايل يرن</small></div></button>
      </div>
      <div class="sec">عن التطبيق</div>
      <div class="card">
        <button class="row" id="upd"><div class="ic pro" style="--c1:#5a5a60;--c2:color-mix(in srgb,#5a5a60 62%,#000)">${I.update}</div>
          <div class="ri"><b>الإصدار ${s.versionCode} · الواجهة ${s.uiVersion >= 0 ? s.uiVersion : "المدمجة"}</b><small>الواجهة بتتحدث لوحدها. دوس عشان تشيك على تحديث التطبيق</small></div></button>
      </div>`;
  }

  // ---------- voice samples (cached on the phone after the first play) ----------
  // Order: phone cache -> shared samples in the GitHub repo (web/samples) -> generate with Gemini.
  // A freshly generated sample is also sent to <channel>-samples so it can be added to the repo.
  let sampleBusy = null, repoSamples;
  function getRepoSamples() {
    if (!repoSamples) repoSamples = fetch("../samples/index.json?t=" + Date.now()).then((r) => r.ok ? r.json() : null).catch(() => null);
    return repoSamples;
  }
  async function fromRepo(voice) {
    const idx = await getRepoSamples();
    if (!idx || idx.text !== config.sampleText || !(idx.voices || []).includes(voice)) return null;
    const r = await fetch("../samples/" + voice + ".wav");
    if (!r.ok) return null;
    const buf = new Uint8Array(await r.arrayBuffer());
    // WAV (PCM16 mono 24k) -> strip 44-byte header -> base64 PCM
    let s = ""; for (let i = 44; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, Math.min(i + 0x8000, buf.length)));
    return btoa(s);
  }
  function shareSample(voice, data) {
    try {
      const st = JSON.parse(native.getState());
      const bin = atob(data), u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      // Arabic can't go in HTTP headers (fetch throws), so everything goes in the query string
      const qs = `filename=${encodeURIComponent(voice + ".pcm")}&title=${encodeURIComponent("sample " + voice)}&message=${encodeURIComponent(config.sampleText)}`;
      return fetch(`${st.server}/${st.channel}-samples?${qs}`, { method: "PUT", body: u })
        .then((r) => { if (r.ok) localStorage.setItem("shared:" + voice + ":" + (config.sampleText || "").length, "1"); }).catch(() => {});
    } catch (e) {}
  }
  async function playSample(voice, btn) {
    if (sampleBusy === voice) { window.VoiceSample.stop(); sampleBusy = null; btn.classList.remove("playing", "loading"); return; }
    window.VoiceSample.stop();
    document.querySelectorAll(".chip.playing,.chip.loading").forEach((c) => c.classList.remove("playing", "loading"));
    sampleBusy = voice;
    const ck = "sample:" + voice + ":" + (config.sampleText || "").length;
    let data = localStorage.getItem(ck);
    try {
      if (!data) {
        btn.classList.add("loading");
        data = await fromRepo(voice);
        if (!data) {
          const key = native.getGeminiKey();
          if (!key) { btn.classList.remove("loading"); sampleBusy = null; toast("حط مفتاح Gemini الأول عشان تسمع الصوت ده"); return; }
          data = await window.VoiceSample.get({ key, voice, text: config.sampleText, ttsModels: config.ttsModels, liveModels: config.models });
          shareSample(voice, data);
        }
        try { localStorage.setItem(ck, data); } catch (e) {}
      }
      if (!localStorage.getItem("shared:" + voice + ":" + (config.sampleText || "").length)) {
        fromRepo(voice).then((inRepo) => { if (!inRepo) shareSample(voice, data); }).catch(() => {});
      }
      if (sampleBusy !== voice) return;
      btn.classList.remove("loading"); btn.classList.add("playing");
      native.boostVolume();
      window.VoiceSample.play(data, () => { btn.classList.remove("playing"); if (sampleBusy === voice) sampleBusy = null; });
    } catch (e) {
      btn.classList.remove("loading", "playing"); sampleBusy = null;
      toast(e.quota ? "حد Gemini النهارده خلص" : "مقدرتش أجيب العيّنة: " + String(e.message || e).slice(0, 50));
    }
  }

  function bindHome(s) {
    const on = (id, ev, f) => { const e = $("#" + id); if (e) e[ev] = f; };
    on("e2e", "onclick", async () => {
      const st = JSON.parse(native.getState()), out = $("#e2es");
      if (!st.enabled) { out.textContent = "شغّل «استقبال المكالمات» الأول"; out.className = "warn"; return; }
      const id = "e2e-" + Date.now();
      out.className = ""; out.textContent = "بيبعت للسيرفر…";
      try {
        const r = await fetch(`${st.server}/${st.channel}-q`, { method: "POST", body: JSON.stringify({
          id, title: "Claude (اختبار السيرفر)", question: "ده اختبار كامل: السؤال راح للسيرفر ورجعلك. لو سامعني قول أيوه.", options: ["أيوه", "لأ"] }) });
        if (!r.ok) { out.className = "warn"; out.textContent = "السيرفر رفض: " + r.status + (r.status === 429 ? " (رسايل النهارده خلصت)" : ""); return; }
        out.textContent = "اتبعت ✓ مستني الموبايل يرن… (اقفل الشاشة لو تحب)";
        const t0 = Date.now();
        const chk = setInterval(() => {
          const s2 = JSON.parse(native.getState());
          if (location.hash.startsWith("#call") || s2.queue > 0 || Date.now() - t0 > 25000) {
            clearInterval(chk);
            const el = $("#e2es"); if (!el) return;
            if (Date.now() - t0 > 25000 && s2.queue === 0) {
              el.className = "warn";
              el.textContent = "السؤال وصل للسيرفر بس الموبايل ما استلموش. الحالة: " + s2.status;
            } else { el.className = "ok"; el.textContent = "اشتغل ✓ الموبايل استلم السؤال"; }
          }
        }, 1000);
      } catch (e) { out.className = "warn"; out.textContent = "مفيش اتصال بالسيرفر: " + (e.message || e); }
    });
    on("dial", "onclick", () => { location.hash = "call-dial"; });
    on("msgdial", "onclick", msgSheet);
    on("hlogrow", "onclick", () => houseLog());
    bindHouse();
    on("nightwrap", "onclick", (e) => { const h = House.get(); if (!e.target.closest("#nightcard")) return;
      if (e.target.closest("#nightx")) { if (h && h.night) localStorage.setItem("nightSeen", String(h.night.to)); $("#nightwrap").innerHTML = ""; return; }
      houseLog(); });
    on("newwrap", "onclick", (e) => {
      if (e.target.closest("#newx")) { localStorage.setItem("newSeen", String(WHATS_NEW.v)); $("#newwrap").innerHTML = ""; return; }
      const b = e.target.closest("[data-new]"); if (!b || !b.dataset.new) return; native.vibrate(10);
      const a = b.dataset.new; if (a === "net") netView(); else if (a === "log") houseLog(); else devicesSheet(a === "plan" ? "usage" : a); });
    on("quick", "onclick", (e) => { const b = e.target.closest("[data-q]"); if (b) { native.vibrate(15); quickAct(b.dataset.q); } });
    on("recf", "onclick", (e) => { const b = e.target.closest("[data-f]"); if (b) { recFilter = b.dataset.f; renderHome(); } });
    on("recs", "onclick", (e) => { const r = e.target.closest(".rec"); if (r && r.dataset.i !== "") recSheet(recShown[+r.dataset.i]); });
    checkApk(s);
    on("airrow", "onclick", (e) => {
      if (e.target.closest("#airsw")) {   // quick toggle
        const a = Air.get(), was = Air.active(a) === "on";
        // in his sleep hours the switch is on by the schedule: the schedule's own settings are where it changes
        if (!was && Air.active(a) === "quiet") { toast("شغال بمواعيد النوم لحد " + a.quiet.to + "، تقفله من هنا"); airSheet(); return; }
        Air.set(Object.assign(a, { on: !was, until: 0 })); native.vibrate(20);
        toast(was ? "المكالمات رجعت ✓" : "✈️ وضع الطيران شغال"); renderHome(); return;
      }
      airSheet();
    });
    on("callers", "onclick", (e) => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      const box = b.closest(".caller"), id = box.dataset.id;
      const rules = JSON.parse(native.getRules() || "{}"), r = rules[id] || { on: true, topics: Object.keys(TOPICS) };
      if (b.dataset.act === "on") {
        r.on = r.on === false; b.classList.toggle("on", r.on); box.querySelector(".topics").classList.toggle("off", !r.on);
        toast(r.on ? "هيكلمك تاني" : "مش هيكلمك خالص");
      } else {
        const t = b.dataset.t, set = new Set(r.topics || Object.keys(TOPICS));
        set.has(t) ? set.delete(t) : set.add(t); r.topics = Object.keys(TOPICS).filter((k) => set.has(k));
        b.classList.toggle("on", set.has(t));
      }
      rules[id] = r; native.setRules(JSON.stringify(rules)); native.vibrate(15);
    });
    on("test", "onclick", () => { native.testCall(2500); toast("هيرن كمان ثانيتين… اقفل الشاشة لو تحب"); });
    on("sw", "onclick", () => {
      const v = !$("#sw").classList.contains("on");
      v ? native.start() : native.stop();
      $("#sw").classList.toggle("on", v);
      $("#sw").previousElementSibling.querySelector("small").textContent = v ? "شغال" : "مقفول";
    });
    on("gk", "onchange", () => { native.setGeminiKey($("#gk").value); toast("اتحفظ ✓"); });
    on("relearn", "onclick", () => { localStorage.removeItem("learn"); toast("هيتعلّم الحد من جديد"); renderHome(); });
    on("getkey", "onclick", () => native.openUrl("https://aistudio.google.com/app/apikey"));
    on("voices", "onclick", (e) => {
      const btn = e.target.closest(".chip"); if (!btn) return;
      const v = btn.dataset.v;
      localStorage.setItem("voice", v);
      $("#voices").querySelectorAll(".chip").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
      playSample(v, btn);
    });
    on("perms", "onclick", () => permsSheet());
    on("conn", "onclick", () => connSheet());
    on("issues", "onclick", () => issuesSheet());
    on("fullcheck", "onclick", () => {   // the NAS gathers the facts, Claude digs into anything off, fixes it and calls with the result
      native.vibrate(15);
      const id = "chk-" + Date.now().toString(36);
      Home.publish("cmd", { id, kind: "check", command: "full" }, "command")
        .then(() => { localStorage.setItem("checkAt", String(Date.now())); toast("✓ الفحص الشامل بدأ · هيكلمك بالنتيجة لما يخلص"); const sm = document.querySelector("#fullcheck small"); if (sm) sm.textContent = "بدأ " + checkAt() + " · بيفحص دلوقتي وهيكلمك بالنتيجة"; })
        .catch((e) => toast("ماوصلش للبيت: " + e.message));
    });
    on("pop", "onclick", () => native.openPopUp());
    on("inst", "onclick", () => native.openInstall());
    on("fs", "onclick", () => native.openFullScreen());
    on("upd", "onclick", () => native.checkUpdate());
    on("alw", "onclick", () => alwaysSheet());
    // secrets show as dots, and only while you're on the field (so a screenshot or a screen share doesn't show them)
    document.querySelectorAll("input.secret").forEach((i) => {
      i.addEventListener("focus", () => { i.type = "text"; });
      i.addEventListener("blur", () => { i.type = "password"; });
    });
    on("devs", "onclick", () => devicesSheet());
  }

  // =====================================================================
  // CALL
  // =====================================================================
  // "عايز يشغّل الأمر: git push origin main. والغرض: …" -> one readable line for the call screen
  // one-tap replies for a call you can't talk on (busy, or a second call waiting)
  const QUICK_MSGS = ["مشغول دلوقتي، كلمني كمان شوية", "اعمل اللي تشوفه صح", "استنى لحد ما أرجعلك", "لأ، سيبها دلوقتي"];
  function shortReason(t) {
    t = String(t || "").replace(/\s+/g, " ").trim();
    return t.length > 140 ? t.slice(0, 140) + "…" : t;
  }
  function renderCall(autoAnswer, dialQ, busy) {
    clearInterval(homeTimer);
    const raw = dialQ ? null : native.getQuestion();
    if (!dialQ && !raw) { endCallNow(false); return; }
    const q = dialQ || JSON.parse(raw);
    const isDial = !!dialQ;
    const title = q.caller ? (q.title || "Claude") : (q.title || "Claude").replace(/\s*\(.*\)\s*/, "");
    const project = q.caller ? "" : ((q.title || "").match(/\((.*)\)/) || [])[1];
    const isHome = /^h-/.test(q.id || ""), isReport = /^h-rep-/.test(q.id || "") || q.kind === "report" || ((q.topic === "report" || q.topic === "info") && !(q.options || []).length);
    // «أيوه، ومتسألنيش تاني» is always offered on a decision. When the caller doesn't know that choice,
    // the phone remembers it itself and answers the same question by itself next time.
    let phoneRemembers = false;
    if (!isDial && !isReport) {   // noAlways: the caller says this one must always ask (it can lose data)
      if (!(q.options || []).length && q.kind !== "ask") { q.options = ["أيوه", "لأ"]; q.decisions = ["approve", "deny"]; }   // "ask": Claude's own question, answered in words
      if (!q.noAlways && !(q.decisions || []).includes("approve_always")) {
        const yes = Math.max(0, (q.decisions || []).indexOf("approve"));
        const opts = q.options.slice(), decs = (q.decisions && q.decisions.length === opts.length) ? q.decisions.slice() : opts.map((o, i) => i === 0 ? "approve" : "");
        opts.splice(yes + 1, 0, (opts[yes] || "أيوه").replace(/[.!؟?]+$/, "") + "، ومتسألنيش تاني"); decs.splice(yes + 1, 0, "approve_always");
        q.options = opts; q.decisions = decs; phoneRemembers = true;
      }
    }
    const alwaysKey = (q.source || q.title || "") + "|" + String(q.question || "").replace(/\s+/g, " ").trim();
    if (!isDial && !isReport && Always.has(alwaysKey)) {   // you said «متسألنيش تاني» on this exact question before
      native.sendAnswer(q.id, "أيوه", "approve", "remembered");
      History.add({ ts: Date.now(), id: q.id, question: q.question, source: q.source, title: q.title, icon: q.icon, caller: q.caller || q.title,
        topic: q.topic || "decision", app: q.app, answer: "اتوافق لوحده (قلت متسألنيش تاني)", decision: "approve" });
      endCallNow(true); return;
    }
    let state = "ringing", answered = false, live = null, muted = false, speaker = true, captionsOn = true;
    let liveStart = 0, spokeAfter = false, t0 = 0, timerH, ringH, maxH, endH, finalAnswer = null, finalDecision = "";

    app.innerHTML = `
    <div class="screen" id="call">${meshHTML}<div class="halo" id="halo"></div>
      <div class="call-top">
        <div class="call-state"><span class="hd">HD+</span><span id="sub">${isDial ? "بيتصل…" : busy ? "مكالمة منتظرة" : "مكالمة واردة"}</span></div>
        ${avatarHTML(q.app === "claude" || /^Claude/.test(q.title || "") ? (q.source || "") + "|" + q.title : (q.source || q.title), q.icon, "call-av", q.app === "claude" || /^Claude/.test(q.title || ""), (q.title || "") + " " + (q.caller || "").replace(/^Claude Code ·?\s*/, ""))}
        <div dir="auto" class="call-name${[...title].length > 12 ? " long" : ""}">${esc(title)}</div>
        <div class="call-meta" id="meta">${isDial ? "قول عايز تعمل إيه" : busy ? "إنت في مكالمة: رد بلمسة" : q.caller ? esc(q.caller) : project ? "مشروع " + esc(project) : TOPICS[q.topic] && q.topic !== "decision" ? esc(TOPICS[q.topic]) : "محتاج قرار"}</div>
      </div>
      ${isDial ? "" : `<div class="reason" id="reason"><span class="cat">${esc(TOPICS[q.topic] || "قرار")}</span><span class="rt">${esc(shortReason(q.question))}</span></div>`}
      <div class="caption" id="cap"></div>
      <div class="spacer"></div>
      <div id="controls"></div>
    </div>
    <div class="sheet-bg" id="sbg"></div>
    <div class="sheet" id="sheet"><div id="sheetc"></div></div>`;

    const controls = $("#controls"), cap = $("#cap"), sub = $("#sub"), halo = $("#halo");
    if ($("#reason")) $("#reason").onclick = (e) => e.currentTarget.classList.toggle("open");

    function ringingControls() {
      controls.innerHTML = `
        <div class="pills"><button class="decline-msg" id="msg">${I.msg} رد برسالة</button>${canSnooze() ? `<button class="decline-msg" id="snz">⏰ رنّ بعد ٥ دقايق</button>` : ""}</div>
        <div class="swipe">
          <span class="hint l"><span>›</span><span>›</span><span>›</span></span>
          <span class="hint r"><span>‹</span><span>‹</span><span>‹</span></span>
          <div class="knob acc" id="acc">${I.phone}<span class="lbl">اسحب للرد</span></div>
          <div class="knob dec" id="dec">${I.hang}<span class="lbl">اسحب للرفض</span></div>
        </div>`;
      swipeKnob($("#acc"), +1, accept);
      swipeKnob($("#dec"), -1, decline);
      $("#msg").onclick = () => { native.stopRinging(); showQuick(); };
      if ($("#snz")) $("#snz").onclick = snooze;
    }

    // On another call: no swipe-to-talk first. The answers are right on the screen, one tap each.
    function busyControls() {
      $("#call").classList.add("busy");
      controls.innerHTML = `<div class="busybox">
          ${askHTML()}${opts().map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join("")}
          <div class="chips">${QUICK_MSGS.map((m, i) => `<button class="chip" data-m="${i}">${esc(m)}</button>`).join("")}</div>
          <div class="typerow"><input id="ti" placeholder="أو اكتب ردّك"><button class="send" id="ts">${I.send}</button></div>
          <div class="busyrow"><button class="later" id="later">بعدين</button>${canSnooze() ? `<button class="later" id="snz2">⏰ بعد ٥ دقايق</button>` : ""}<button class="talk" id="talk">${I.phone} ردّ بالصوت</button></div>
        </div>`;
      controls.querySelectorAll(".opt").forEach((b) => b.onclick = () => submit(opts()[+b.dataset.i], optDec(+b.dataset.i), "tap"));
      controls.querySelectorAll(".chip").forEach((b) => b.onclick = () => submit(QUICK_MSGS[+b.dataset.m], null, "quick"));
      const go = () => { const v = $("#ti").value.trim(); if (v) submit(v, null, "text"); };
      $("#ts").onclick = go; $("#ti").onkeydown = (e) => { if (e.key === "Enter") go(); };
      $("#later").onclick = later;
      if ($("#snz2")) $("#snz2").onclick = snooze;
      $("#talk").onclick = () => { $("#call").classList.remove("busy"); accept(); };
    }
    // «رنّ بعد ٥ دقايق»: you're busy now; the same call comes back by itself (APK 23+)
    function canSnooze() { return !isDial && !!(window.Native && window.Native.snooze); }
    function snooze() {
      if (state !== "ringing") return;
      state = "ended"; clearTimeout(ringH); closeSheet();
      if (pre) { pre.live.stop(); pre = null; }
      toast("هيرنّ تاني بعد ٥ دقايق");
      setTimeout(() => window.Native.snooze(q.id, 5), 500);
    }
    // «بعدين»: it rings again by itself once you are off the other call
    function later() {
      if (state !== "ringing") return;
      state = "ended"; clearTimeout(ringH);
      if (pre) { pre.live.stop(); pre = null; }
      if (window.Native && window.Native.later) { toast("هيرنّ تاني لما تخلص مكالمتك"); setTimeout(() => window.Native.later(), 500); }
      else endCallNow(false);
    }

    // One UI-style: drag the circle sideways (a tap also works)
    function swipeKnob(el, dir, action) {
      let x0 = null, moved = 0;
      el.addEventListener("pointerdown", (e) => { x0 = e.clientX; moved = 0; el.classList.add("drag"); el.setPointerCapture(e.pointerId); });
      el.addEventListener("pointermove", (e) => {
        if (x0 === null) return;
        moved = Math.max(0, (e.clientX - x0) * dir);
        el.style.transform = `translateX(${Math.min(moved, 200) * dir}px) scale(${1 + Math.min(moved, 200) / 900})`;
      });
      const up = () => {
        if (x0 === null) return;
        el.classList.remove("drag"); el.style.transform = "";
        if (moved > 90 || moved < 6) { native.vibrate(30); action(); }
        x0 = null;
      };
      el.addEventListener("pointerup", up); el.addEventListener("pointercancel", () => { x0 = null; el.classList.remove("drag"); el.style.transform = ""; });
    }

    function inCallControls() {
      $("#call").classList.add("incall");
      controls.innerHTML = `
        <div class="ai-row"><button class="ai-btn on" id="b-cap" aria-label="النص">${I.spark}</button></div>
        <div class="grid">
          <button class="tile" id="b-opt"><span class="t">${I.list}</span>الاختيارات</button>
          <button class="tile" id="b-mute"><span class="t">${I.micOff}</span>كتم</button>
          <button class="tile" id="b-rep"><span class="t">${I.repeat}</span>كرّر</button>
          <button class="tile on" id="b-spk"><span class="t">${I.speaker}</span>السماعة</button>
          <button class="tile" id="b-key"><span class="t">${I.keypad}</span>اكتب</button>
          <button class="tile" id="b-more"><span class="t"><svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg></span>المزيد</button>
        </div>
        <div class="end-row"><button class="endbtn" id="end">${I.hang}</button></div>`;
      $("#b-mute").onclick = (e) => {
        muted = !muted; e.currentTarget.classList.toggle("on", muted);
        if (!live) return;
        live.setMuted(muted);
        lastVoice = Date.now();   // muting is not silence: don't hang up on him for it
        if (muted) clearTimeout(endH);
        // no note to Claude: he mutes to read the captions or for noise around him, and every note made it answer
        // («أنا مستني تشيل الميوت»), over and over as he toggled it. Silence goes out while muted, so it isn't kept waiting.
      };
      $("#b-key").onclick = showType;
      $("#b-opt").onclick = showOptions;
      $("#b-more").onclick = showMore;
      $("#b-spk").onclick = (e) => { speaker = !speaker; e.currentTarget.classList.toggle("on", speaker); native.setSpeaker(speaker); };
      $("#b-rep").onclick = () => { if (live) live.say("(المستخدم طلب تكرر السؤال. كرره باختصار.)"); else fallbackAsk(true); };
      $("#b-cap").onclick = (e) => { captionsOn = !captionsOn; e.currentTarget.classList.toggle("on", captionsOn); cap.classList.toggle("off", !captionsOn); };
      $("#end").onclick = hangup;
    }

    // ----- sheets -----
    function openSheet(html) { $("#sheetc").innerHTML = html; $("#sbg").classList.add("show"); $("#sheet").classList.add("show"); }
    function closeSheet() { $("#sbg").classList.remove("show"); $("#sheet").classList.remove("show"); }
    $("#sbg").onclick = closeSheet;
    // the question the buttons answer: the last sentence that asks something («…تحب أجرب تاني؟»), not the whole report
    const askLine = () => {
      if (q.ask) return String(q.ask).trim();   // the caller said what the buttons answer (the NAS: its offer's sentence)
      const t = String(q.question || "").replace(/\s+/g, " ").trim();
      const m = t.match(/([^.!؟?\n]*[؟?])[^؟?]*$/);
      return m ? m[1].replace(/^[\s،,:-]+/, "").trim() : "";
    };
    // no options given: «أيوه / لأ» only when something is asked; a plain report just gets «تمام، وصلت»
    const opts = () => (q.options && q.options.length) ? q.options : isDial ? [] : (isReport && !askLine()) ? ["تمام"] : ["أيوه", "لأ"];
    const optDec = (i) => (q.options && q.options.length) ? ((q.decisions || [])[i] || null) : (isReport && !askLine()) ? "approve" : (["approve", "deny"][i] || null);
    const askHTML = () => { const a = askLine(); return a && !(q.options && q.options.length > 2) ? `<div class="askline" dir="auto">${esc(a)}</div>` : ""; };
    function showOptions() {
      openSheet(`<h3>اختار ردّك</h3><p>${esc(q.question)}</p>` + askHTML() + opts().map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join(""));
      $("#sheetc").querySelectorAll(".opt").forEach((b) => b.onclick = () => { closeSheet(); submit(opts()[+b.dataset.i], optDec(+b.dataset.i), "tap"); });
    }
    function showType() {
      openSheet(`<h3>اكتب ردّك</h3><p>${esc(q.question)}</p><div class="typerow"><input id="ti" placeholder="مثلاً: أيوه بس على فولدر test"><button class="send" id="ts">${I.send}</button></div>`);
      const go = () => { const v = $("#ti").value.trim(); if (v) { closeSheet(); submit(v, null, "text"); } };
      $("#ts").onclick = go; $("#ti").onkeydown = (e) => { if (e.key === "Enter") go(); };
      setTimeout(() => $("#ti").focus(), 320);
    }
    // «المزيد»: the assistant's voice can change mid-call (the session reconnects with the new voice and goes on)
    const VOICES = ["Puck", "Charon", "Kore", "Aoede", "Orus", "Fenrir"];
    let voiceKick = false;
    function showMore() {
      const cur = localStorage.getItem("voice") || config.voice;
      openSheet(`<h3>صوت المساعد</h3><div class="chips" id="mv">${VOICES.map((v) => `<button class="chip ${v === cur ? "on" : ""}" data-v="${v}">${v}</button>`).join("")}</div>`
        + (state === "ringing" || !isDial ? `<button class="opt" id="mq" style="margin-top:10px">${I.msg} رد برسالة</button>` : ""));
      $("#sheetc").querySelectorAll("[data-v]").forEach((b) => b.onclick = () => { closeSheet(); switchVoice(b.dataset.v); });
      if ($("#mq")) $("#mq").onclick = () => { closeSheet(); showQuick(); };
    }
    async function switchVoice(v) {
      if (v === (localStorage.getItem("voice") || config.voice)) return;
      localStorage.setItem("voice", v);
      const key = native.getGeminiKey();
      if (!live || !key || state === "ended") { toast("✓ الصوت هيبقى " + v); return; }
      toast("بغيّر الصوت لـ " + v + "…");
      voiceKick = true;
      const old = live; live = null; old.stop(); closeSegment();
      lastEl = null; lastRole = null; turnText = "";
      if (!(await startLive(key, true))) { toast("مقدرتش أغيّر الصوت، هكمل بصوت الموبايل"); fallbackAsk(false); }
    }
    function showQuick() {
      openSheet(`<h3>${esc(title)}</h3><p>${esc(q.question)}</p>` + askHTML() + opts().map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join("") +
        `<div class="chips">${QUICK_MSGS.map((m, i) => `<button class="chip" data-m="${i}">${esc(m)}</button>`).join("")}</div>` +
        `<div class="typerow" style="margin-top:6px"><input id="ti" placeholder="أو اكتب ردّك"><button class="send" id="ts">${I.send}</button></div>` +
        (canSnooze() && state === "ringing" ? `<button class="opt" id="snz3">⏰ مشغول، رنّ تاني بعد ٥ دقايق</button>` : ""));
      if ($("#snz3")) $("#snz3").onclick = snooze;
      $("#sheetc").querySelectorAll(".opt:not(#snz3)").forEach((b) => b.onclick = () => { closeSheet(); submit(opts()[+b.dataset.i], optDec(+b.dataset.i), "tap"); });
      $("#sheetc").querySelectorAll(".chip").forEach((b) => b.onclick = () => { closeSheet(); submit(QUICK_MSGS[+b.dataset.m], null, "quick"); });
      const go = () => { const v = $("#ti").value.trim(); if (v) { closeSheet(); submit(v, null, "text"); } };
      $("#ts").onclick = go; $("#ti").onkeydown = (e) => { if (e.key === "Enter") go(); };
    }

    // ----- call waiting: another call came while this one is on -----
    const waitSkip = new Set(), houseSaid = new Set();
    let houseQ = null;   // the house's question said in this call, waiting for his answer (reply_house)
    function showWaiting() {
      const old = $("#waitcard"); if (old) old.remove();
      if (state === "ended" || !(window.Native && window.Native.getWaiting)) return;
      let list = []; try { list = JSON.parse(window.Native.getWaiting() || "[]").filter((w) => !waitSkip.has(w.id)); } catch (e) {}
      // on a live call to the house, the house's own answer comes into this call (not as a second call on the same subject)
      if (isDial && live) for (const w of list.filter((x) => x.source === "nas" && !houseSaid.has(x.id))) {
        houseSaid.add(w.id);
        const rep = (w.topic === "report" || w.topic === "info") && !(w.options || []).length;
        if (rep) window.Native.answerWaiting(w.id, "تمام", "ack", "voice"); else houseQ = w;
        History.add({ ts: Date.now(), id: w.id, question: w.question, source: w.source, title: w.title, icon: w.icon, caller: w.caller || w.title,
          topic: w.topic || "decision", app: w.app, answer: rep ? "تمام" : "(اتقال في المكالمة)", decision: rep ? "ack" : "", via: "in-call" });
        live.sayWhenFree(`(البيت رد دلوقتي: «${String(w.question || "").slice(0, 700)}». قوله ده بالمصري في جملة أو اتنين قصيرين`
          + (rep ? ".)" : ` واسأله${(w.options || []).length ? " (الاختيارات: " + w.options.join(" / ") + ")" : ""}، ولما يرد نادِ reply_house بردّه.)`), "house" + w.id);
      }
      list = list.filter((x) => !houseSaid.has(x.id));
      if (!list.length) return;
      const w = list[0];
      const wt = (w.title || "Claude").replace(/\s*\(.*\)\s*/, "");
      const wReport = (w.topic === "report" || w.topic === "info") && !(w.options || []).length;
      const wo = (w.options && w.options.length) ? w.options : (w.kind === "ask" || wReport) ? [] : ["أيوه", "لأ"];
      const wd = (w.options && w.options.length) ? (w.decisions || []) : ["approve", "deny"];
      const card = document.createElement("div");
      card.className = "waitcard"; card.id = "waitcard";
      card.innerHTML = `<div class="wt">${I.phone}<b dir="auto">${esc(wt)}</b> ${wReport ? "عايز يبلغك بحاجة" : "بيتصل كمان"}${list.length > 1 ? ` <span class="more">+${list.length - 1}</span>` : ""}</div>
        <div class="wq" dir="auto">${esc(shortReason(w.question))}</div>
        <div class="wo">${wo.map((o, i) => `<button data-i="${i}">${esc(o)}</button>`).join("")}<button data-msg="1">${I.msg} رسالة</button></div>
        <div class="wa"><button class="later" data-later="1">بعدين</button><button class="take" data-take="1">${I.phone} ردّ عليه</button></div>`;
      $(".call-top").after(card);
      native.vibrate(60);
      const done = (answer, decision, via) => {
        window.Native.answerWaiting(w.id, answer, decision || "", via);
        History.add({ ts: Date.now(), id: w.id, question: w.question, source: w.source, title: w.title, icon: w.icon, caller: w.caller || w.title,
          topic: w.topic || "decision", app: w.app, answer, decision: decision || classify(answer), via: "waiting" });
        toast("✓ اتبعت لـ " + wt + ": " + answer);
        showWaiting();
      };
      card.querySelectorAll("[data-i]").forEach((b) => b.onclick = () => done(wo[+b.dataset.i], wd[+b.dataset.i], "tap"));
      card.querySelector("[data-msg]").onclick = () => {
        openSheet(`<h3>رد على ${esc(wt)}</h3><p>${esc(w.question)}</p><div class="chips">${QUICK_MSGS.map((m, i) => `<button class="chip" data-m="${i}">${esc(m)}</button>`).join("")}</div>
          <div class="typerow" style="margin-top:6px"><input id="wi" placeholder="اكتب ردّك"><button class="send" id="ws">${I.send}</button></div>`);
        $("#sheetc").querySelectorAll(".chip").forEach((b) => b.onclick = () => { closeSheet(); done(QUICK_MSGS[+b.dataset.m], "", "quick"); });
        const go = () => { const v = $("#wi").value.trim(); if (v) { closeSheet(); done(v, "", "text"); } };
        $("#ws").onclick = go; $("#wi").onkeydown = (e) => { if (e.key === "Enter") go(); };
      };
      card.querySelector("[data-later]").onclick = () => { waitSkip.add(w.id); toast("هيرنّ بعد المكالمة دي"); showWaiting(); };
      card.querySelector("[data-take]").onclick = () => takeWaiting(w);
    }
    // «end & answer» (the owner: answering the other call ends this one): not declined, it stays in the log as missed
    function takeWaiting(w) {
      if (!window.Native.switchTo) return;
      const keep = false;
      if (!answered && !isDial) { record({ missed: true }); answered = true; }
      if (isDial && window.Native.setDialing) window.Native.setDialing(false);
      finish(true, () => { if (isDial) location.hash = "home"; window.Native.switchTo(w.id, keep); });
    }
    window.__onWaiting = showWaiting;

    // ----- captions -----
    let lastRole = null, lastEl = null, partialEl = null;
    function bubble(role) {
      const d = document.createElement("div");
      d.className = "b " + (role === "me" ? "you" : "ai");
      d.dataset.who = role === "me" ? "إنت" : title;
      cap.appendChild(d); return d;
    }
    function addText(role, text) {
      if (role === "me" && partialEl) { lastEl = partialEl; partialEl = null; lastEl.classList.remove("typing"); lastEl.textContent = ""; lastRole = "me"; }
      if (role !== lastRole || !lastEl) { lastEl = bubble(role); lastRole = role; }
      lastEl.textContent += text;
      cap.scrollTop = cap.scrollHeight;
    }
    // while you talk and before the words arrive: a "…" bubble, so you see it is hearing you
    let quietH;
    function hearing(v) {
      if (v < 0.035 || (live && live.speaking)) return;
      if (!partialEl && lastRole !== "me") { partialEl = bubble("me"); partialEl.classList.add("typing"); cap.scrollTop = cap.scrollHeight; }
      clearTimeout(quietH);
      quietH = setTimeout(() => { if (partialEl && partialEl.classList.contains("typing")) { partialEl.remove(); partialEl = null; } }, 2500);
    }
    function setPartial(t) {   // phone speech recognition gives words as you speak
      if (!partialEl) { partialEl = bubble("me"); }
      partialEl.classList.remove("typing"); partialEl.textContent = t; cap.scrollTop = cap.scrollHeight;
    }
    function setLevel(v) { halo.style.setProperty("--s", .6 + Math.min(v * 5, .8)); halo.style.setProperty("--o", Math.min(v * 9, .9)); }

    // ----- flow -----
    function record(extra) {
      History.add(Object.assign({ ts: Date.now(), id: q.id, kind: q.kind, question: q.question, project, source: q.source, title: q.title, icon: q.icon,
        caller: q.caller || (isDial ? "" : q.title), topic: isDial ? "dial" : (q.topic || "decision"), app: q.app, answer: finalAnswer, decision: finalDecision }, extra || {}));
    }
    function send(answer, decision, via) {
      if (isDial) return Home.command(answer).then(() => toast("✓ الأمر وصل للبيت")).catch((e) => toast("مقدرتش أبعت للبيت: " + e.message));
      if (isHome) return Home.answer(q.id, answer, decision, via).catch((e) => toast("مقدرتش أبعت للبيت: " + e.message));
      native.sendAnswer(q.id, answer, decision || "", via);
    }
    function decline() {
      if (!answered) { answered = true; if (!isDial) { send("__declined__", "", "declined"); record({ answer: "__declined__" }); } }
      finish(true);
    }
    // a report call where he asked for a follow-up but the voice never registered it (seen: he explained a
    // whole request, said «شوف وارجعلي، سلام», or just hung up after asking): send what he said, so it isn't lost
    function salvage() {
      if (!(isReport && !answered && t0)) return;
      const said = [...cap.children].filter((d) => d.classList.contains("you")).map((d) => d.textContent.trim()).filter(Boolean);
      const words = said.join(" ").split(/\s+/).filter(Boolean).length;
      if (words < 8) return;
      const ans = "طلب من المكالمة (المكالمة خلصت قبل ما يتسجل): " + said.join(" / ").slice(0, 800);
      answered = true; finalAnswer = ans; finalDecision = "instructions";
      send(ans, "instructions", "auto"); record(); toast("✓ اتبعت طلبك من المكالمة");
    }
    function hangup() {
      salvage();   // hanging up on a report after asking for something isn't «declined»
      if (!answered && state !== "ringing") { answered = true; if (!isDial) { send("__declined__", "", "hangup"); record({ answer: "__declined__" }); } }
      finish(true);
    }
    // what was said in the call goes to <channel>-log (only the owner's secret channel; ntfy keeps it ~12 h),
    // so the twice-a-day review can see where the voice misheard, asked again or talked too much
    function shareTranscript() {
      try {
        const lines = [...cap.children].filter((d) => d.textContent.trim() && !d.classList.contains("typing"))
          .map((d) => ({ who: d.classList.contains("you") ? "owner" : "assistant", text: d.textContent.trim().slice(0, 600) }));
        const st = JSON.parse(native.getState());   // sent even with no lines: a call with nothing on screen is the one to look at
        fetch(`${st.server}/${st.channel}-log`, { method: "POST", body: JSON.stringify({
          id: q.id, ts: Date.now(), kind: isDial ? "dial" : isReport ? "report" : "decision", title: q.title, question: String(q.question || "").slice(0, 400),
          seconds: t0 ? Math.round((Date.now() - t0) / 1000) : 0, reconnects, drops, gemErr: (() => { try { const g = JSON.parse(localStorage.getItem("lastGeminiError") || "null"); return g && Date.now() - g.ts < 10 * 60000 ? g : null; } catch (e) { return null; } })(), gemini: !!liveStart || reconnects > 0 || state === "live",
          answer: finalAnswer || "", decision: finalDecision || "", sent: sentCmds, noSound, tl: tl.slice(-80), audio: live ? { gaps: live.gaps || 0, cushion: +(live.cushion || 0).toFixed(2), chunks: live.audioIn || 0, firstMs: live.firstAudioMs || null, ctx: live.ctxState || (live.outCtx && live.outCtx.state) || "", noCtx: live.noCtx || 0, primed: !!live.primed } : null, lines: lines.slice(-60) }) }).catch(() => {});
      } catch (e) {}
    }
    window.__callHang = hangup;
    function finish(remove, after) {
      mark("finish");
      if (window.__callHang === hangup) window.__callHang = null;
      if (state === "ended") return;
      salvage();
      if (!remove && !answered && !isDial) record({ missed: true });
      state = "ended";
      stopRingback();
      shareTranscript();
      clearInterval(timerH); clearTimeout(ringH); clearTimeout(maxH); clearTimeout(endH); clearTimeout(idleH);
      if (live) { const l2 = live; live = null; l2.stop(); }
      if (pre) { pre.live.stop(); pre = null; }
      closeSegment();
      native.stopSpeaking(); native.stopListening();
      sub.textContent = "انتهت المكالمة";
      if (isDial && window.Native && window.Native.setDialing && !after) window.Native.setDialing(false);   // a call left waiting rings now
      if (after) setTimeout(after, 500);
      else if (isDial) setTimeout(() => { native.setSpeaker(false); location.hash = "home"; if (window.Native && window.Native.leaveApp) window.Native.leaveApp(); }, 700);   // like a real call: back to the phone's screen
      else setTimeout(() => endCallNow(remove), 700);
    }

    function submit(answer, decision, via) {
      mark("submit " + via + ": " + String(answer || "").slice(0, 60));
      if (answered && !isDial) return;   // a call to the house can carry several requests: each one is sent
      if (isDial && !String(answer || "").trim()) return;
      const more = isDial && answered;
      answered = true;
      if (!decision && q.decisions) { const i = (q.options || []).indexOf(answer); if (i >= 0) decision = q.decisions[i]; }
      finalAnswer = answer; finalDecision = decision || classify(answer);
      if (finalDecision === "approve_always" && phoneRemembers) { Always.add(alwaysKey); decision = "approve"; }
      send(answer, isHome ? (decision || classify(answer)) : (decision || ""), via);
      record();
      native.vibrate(40);
      if (!isDial) toast("✓ اتبعت: " + answer);
      if (more) return;   // the call is already winding down from the first request
      if (state === "ringing") { finish(true); return; }
      if (live && via !== "voice") { lastEl = null; lastRole = null; turnText = "";   // the goodbye is its own line, not glued to a cut greeting
        live.say(`(المستخدم رد بالكتابة/الاختيار: «${answer}». اتسجل خلاص. سيب الجملة اللي كنت فيها، وقول جملة وداع قصيرة جدًا من غير نداء تاني لو ناديته قبل كده، زي «تمام، مع السلامة».)`); }
      if (!live && via !== "voice") { native.speak(isDial ? "تمام، بعته. هكلمك لما يخلص." : "تمام. مع السلامة."); onN("tts-done", () => finish(true)); }
      if (!(isDial && live)) endH = setTimeout(() => finish(true), 9000);   // on a live call to the house you may ask for more
    }

    async function accept() {
      if (state !== "ringing") return;
      state = "connecting";
      if (isDial && window.Native && window.Native.setDialing) window.Native.setDialing(true);
      // ring right away, before anything else: it rings until Claude has said hello
      if (!rbStop) rbStop = ringback();
      native.stopRinging(); native.boostVolume(); native.setSpeaker(true);
      clearTimeout(ringH);
      inCallControls();
      sub.textContent = "بيتصل…";
      t0 = Date.now();
      timerH = setInterval(() => {
        const s = Math.floor((Date.now() - t0) / 1000);
        sub.innerHTML = `<span class="call-timer">${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}</span>`;
      }, 500);
      maxH = setTimeout(hangup, config.maxCallSeconds * 1000);
      await cfgReady;
      const key = native.getGeminiKey();
      // like a real phone: it rings until the other side actually speaks (not just until the line is open:
      // the first words take a few more seconds)
      mark("answered");
      if (key && await startLive(key, false)) {
        mark("gemini on " + (live && live.model));
        clearTimeout(rbCap); rbCap = setTimeout(stopRingback, 25000);
        // he answered and hears nothing (seen: calls with no sound): at 7 s open a fresh Gemini session
        // (a fresh one has always talked); only if that one is silent too, talk with the phone's voice
        const watch = (l, fresh) => setTimeout(async () => {
          if (l !== live || !l || state === "ended" || l.audioIn) return;
          const why = { where: "no sound", reason: (fresh ? "fresh session also silent" : "first session silent") + " " + JSON.stringify(l.diag ? l.diag() : {}) };
          logGeminiError(why); noSound.push(why.reason); mark("silent: " + why.reason);
          closeSegment(); live = null; l.stop();
          greeted = false; turnText = "";   // the silent one may have «greeted» with an empty turn: the fresh one must still unmute
          if (!fresh && await startLive(key, false)) { if (live && state !== "ended") watch(live, true); return; }
          if (state !== "ended") fallbackAsk(false);
        }, fresh ? 9000 : 10000);
        watch(live, false);
        return;
      }
      stopRingback();
      if (state !== "ended") fallbackAsk(false);
    }
    let rbStop = null, rbCap;
    function stopRingback() { if (rbStop) { const f = rbStop; rbStop = null; f(); } clearTimeout(rbCap); }
    function ringback() {
      if (window.Native && window.Native.ringback) {   // APK 20+: Android plays it on the call stream
        window.Native.ringback(true);
        return () => window.Native.ringback(false);
      }
      let ctx;
      try {
        ctx = new AudioContext(); ctx.resume();
        // all rings scheduled up front on the audio clock (timers get slowed while the mic starts):
        // 425 Hz, ring 1 s, quiet 2 s, for up to 30 s
        const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + 0.05;
        o.frequency.value = 425; g.gain.setValueAtTime(0, t);
        for (let i = 0; i < 10; i++) {
          g.gain.setTargetAtTime(0.18, t + i * 3, 0.02);
          g.gain.setTargetAtTime(0, t + i * 3 + 1, 0.02);
        }
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 30);
      } catch (e) {}
      return () => { try { ctx && ctx.close(); } catch (e) {} };
    }

    // ----- Gemini Live, with automatic reconnect if the session drops mid-call -----
    let reconnects = 0; const drops = [];
    function transcriptSoFar() {
      return [...cap.children].filter((d) => d.textContent.trim())
        .map((d) => (d.classList.contains("you") ? "هو: " : "إنت: ") + d.textContent.trim()).join("\n").slice(-2500);
    }
    function logGeminiError(info) {
      try { localStorage.setItem("lastGeminiError", JSON.stringify(Object.assign({ ts: Date.now() }, info))); } catch (e) {}
    }
    function closeSegment() { if (liveStart) { Usage.addCall((Date.now() - liveStart) / 1000); liveStart = 0; } }
    let pre = null, aiSinceUser = "", echoMute = false, echoH, silentNudges = 0, lastNudge = 0;
    const noSound = [], tl = [];   // tl: what happened in the call, in order (seconds from the start), for the log
    const mark = (w) => { try { tl.push([Math.round((Date.now() - (t0 || Date.now())) / 100) / 10, String(w).slice(0, 120)]); } catch (e) {} };
    const sentCmds = [];
    let greeted = false, turnText = "", ownerSaid = "", heard = false, idleH, lastVoice = Date.now(), toolThisTurn = false, nudged = 0;
    let deskMode = false;   // a desk call: it stays open until he says he's done (he may want it a bit higher, then lower…)
    const BYE = /(?<!ال)سلام(?! عليكم)|مع السلامة|باي|bye|يلا بينا|نتكلم بعدين|أشوفك|اشوفك|تصبح على خير|في رعاية الله|في أمان الله|شكرا(ً)? لوقتك|في أي وقت|ربنا معاك|يومك (سعيد|حلو)|نهارك (سعيد|فل)|تؤمرني/i;
    // after a drop: answer him if he spoke last; if Claude was the last to speak, say nothing and wait
    function resumeKick() {
      if (voiceKick) { voiceKick = false; return "(صوتك اتغيّر دلوقتي لأنه طلب كده. قول «كده الصوت ده أحسن؟» بس واستنى رده.)"; }
      const last = [...cap.children].filter((d) => d.textContent.trim() && !d.classList.contains("typing")).pop();
      if (!last) return "(الخط رجع. قول «أيوه معاك» بس.)";
      if (last.classList.contains("you")) return "(الخط رجع. رد على آخر كلامه بجملة قصيرة، من غير ما تعلّق على القطع.)";
      if (/[؟?]\s*$/.test(last.textContent.trim())) return "(الخط رجع. قول «معاك» بس واستنى رده.)";
      return "(الخط رجع وإنت كنت بتتكلم. كمّل جملتك في كلمتين من غير تكرار.)";
    }
    function makeLive(key, resume) {
      let sys = isDial ? dialPrompt() : isReport ? reportPrompt(q) : systemPrompt(q);
      if (q && q.callback && !resume) sys += "\n\nملحوظة: إنت كنت اتصلت بيه وهو كان مشغول في مكالمة أو ميتنج، فسابهالك فايتة. دلوقتي هو اللي رجع كلمك. ابدأ بحاجة زي «أيوه، كنت بكلمك عشان…» وادخل في الموضوع على طول، من غير «ألو» ولا عتاب.";
      if (resume) sys += `\n\nملحوظة مهمة: الخط قطع ثانية ورجع. ده كل اللي اتقال لحد دلوقتي («هو» = صاحب التليفون، «إنت» = إنت):\n${transcriptSoFar()}\n`
        + (isDial ? `${sentCmds.length ? "الطلبات اللي اتبعتت خلاص (ماتبعتهاش تاني وماتقولش «بعته» عليها تاني): " + sentCmds.join(" / ") + "\n" : ""}لو هو قال طلب واضح ولسه مااتبعتش، نادِ send_command بيه على طول من غير ما تسأله، وقول «بعته» بس.\n` : "لو هو رد على السؤال خلاص، نادِ submit_answer برده على طول، من غير ما تسأله تاني.\n")
        + "قواعد بعد ما الخط رجع: جملة واحدة قصيرة بالكتير. ماتعيدش التحية، ماتعلّقش على قطع الخط ولا على الوقت ولا تهزر عليه، ماتكررش جملة إنت قلتها فوق، وماتسألوش عن حاجة هو قالها. لو آخر حاجة كانت سؤالك ليه، ماتقولش حاجة واستنى رده. لو آخر كلامه اتقطع ومش مفهوم بس، قول «آخر حاجة سمعتها كانت …» واسأله يكمّل.";
        return new GeminiLive({
          key, models: config.models, voice: localStorage.getItem("voice") || config.voice,
          system: sys, tools: isDial ? DIAL_TOOLS : TOOLS,
          kick: resume ? resumeKick() : undefined,
          startMuted: !resume || muted,   // the mic is ignored until Claude has finished saying hello (and stays off after a reconnect if he muted)
          onReady: () => { state = "live"; liveStart = Date.now();
            if (!resume) { const l = live; setTimeout(() => { if (!greeted && l === live && !muted) { greeted = true; l.setMuted(false); } }, 15000); }   // never stay deaf if the hello never comes
            if (resume) toast("الاتصال رجع ✓");
          },
          onText: (role, t) => {
            if (echoMute) { if (role === "ai") return; echoMute = false; clearTimeout(echoH); if (live) live.silenced = false; }   // he spoke: Claude may answer again
            // the ringback stops on its sound (onLevel), not on its words: the words can come seconds before the sound
            if (role === "ai" && !turnText) mark("ai text: " + t.slice(0, 50));
            if (role === "ai") { turnText += t; aiSinceUser += t; if (answered) spokeAfter = true; } else { aiSinceUser = ""; ownerSaid += t; if (t.trim()) heard = true; }
            addText(role, t);
          },
          onLevel: (who, v) => { if (who === "ai" && v > 0.01 && !tl.some((x) => x[1] === "ai sound")) mark("ai sound"); if (who === "me" && v > 0.035 && !muted) lastVoice = Date.now(); if (who === "ai" && v > 0.01) stopRingback(); if (who === "me") hearing(v); if (who === "ai" || !live || !live.speaking) setLevel(v); },
          onTool: (fc) => {
            mark("tool " + fc.name);
            if (fc.name === "desk") {   // his office desk, straight to the NAS: the answer comes back into this same call
              toolThisTurn = true; deskMode = true; clearTimeout(endH);
              const a = fc.args || {}, cm = Math.round(Number(a.cm) * 10) / 10;
              const args = { up: ["go", "ARRIVING"], down: ["go", "AWAY"], work: ["go", "WORKING"], height: ["go", String(cm)], stop: ["stop"], status: ["status"] }[a.action];
              if (!args) return "الأمر ده مش من أوامر المكتب. استخدم up أو down أو work أو height أو stop أو status.";
              if (a.action === "height" && !(cm >= 68 && cm <= 133)) return "الارتفاع لازم يبقى بين ٦٨ و١٣٣ سم. قوله كده واسأله عايزه على كام.";
              sentCmds.push("المكتب: " + args.join(" "));
              return nasDevices({ op: "act", what: "desk", args }).then((b) =>
                (b.result || "المكتب مارجّعش رد") + "\n(قوله النتيجة دي في جملة قصيرة بالمصري: وقف على كام سنتي، أو ليه ماتحركش. وبعدين اسأله «كده تمام؟» واسكت. ماتقفلش المكالمة ولا تودّع غير لما يقول تمام أو خلاص أو باي أو طير إنت أو حاجة بالمعنى ده.)")
                .catch((e) => "المكتب مارَدّش (" + e.message + "). قوله كده في جملة واسأله تحب أجرّب تاني؟");
            }
            if (fc.name === "device_internet") {   // pause / give back a device's internet straight from the call (the router does it)
              toolThisTurn = true;
              const a = fc.args || {}, norm = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]/g, "");
              const byMac = {}, list = [];
              // the usage cache is fresh (every 3 min): its pause state wins; the network list adds the rest (and the schedules)
              const uc = UsageCache.get() || {}, ucAt = UsageCache.at() || 0, nd = (() => { try { return JSON.parse(localStorage.getItem("netDevs") || "[]") || []; } catch (e) { return []; } })();
              const add = (x, extra) => { if (!x.mac) return; const d = byMac[x.mac] || (byMac[x.mac] = list[list.push({ mac: x.mac, name: "", host: "" }) - 1]);
                d.name = d.name || x.name || x.host || ""; d.host = d.host || x.host || ""; Object.assign(d, extra); };
              nd.forEach((x) => add(x, { paused: x.paused, sched: x.sched, on: x.on, last: x.last || 0 }));
              (uc.devices || []).forEach((x) => add(x, ucAt > (+localStorage.getItem("netDevsAt") || 0) ? { paused: x.paused } : {}));
              list.forEach((d) => { d.name = d.name || d.mac; });
              const want = norm(a.device);
              // one pick only when it is clear: same name, or what he said is part of one name (never «a name inside what he said»: «Tarek laptop» must not pick «Tarek»)
              const best = (l) => l.length < 2 ? l : (() => { const on = l.filter((d) => d.on); if (on.length === 1) return on;
                const sameName = l.every((d) => norm(d.name) === norm(l[0].name)); return sameName ? [l.slice().sort((x, y) => (y.last || 0) - (x.last || 0))[0]] : l; })();
              let hit = best(list.filter((d) => want && (norm(d.name) === want || norm(d.host) === want)));
              if (hit.length !== 1) hit = best(list.filter((d) => want.length >= 3 && (norm(d.name).includes(want) || norm(d.host).includes(want))));
              if (hit.length !== 1) return (list.length ? "مش عارف أنهي جهاز. الأجهزة اللي أعرفها: " + list.slice(0, 25).map((d) => d.name).join("، ") + ". نادي تاني بالاسم زي ما هو مكتوب هنا بالظبط، ولو مش متأكد أنهي فيهم اسأله."
                : "لسه معنديش قايمة الأجهزة على الموبايل. استخدم send_command.");
              const d = hit[0];
              if (a.action === "status") return d.name + ": " + (d.paused != null ? "النت مقطوع عنه" + (d.paused ? " لحد " + new Date(d.paused * 1000).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" }) : " لحد ما يرجّعه") : "النت شغال عنده") + (d.sched ? "، وبيتقطع كل يوم من " + d.sched[0] + " لـ " + d.sched[1] : "") + ".";
              let min = Math.max(0, Math.round(Number(a.minutes) || 0));
              // «07:00», «7:00:00», «7 AM», «٧:٠٠» -> [h, m]; anything else is asked again (never a pause without an end)
              const hm = (x) => { const u = String(x || "").replace(/[٠-٩]/g, (c) => "٠١٢٣٤٥٦٧٨٩".indexOf(c)).trim().toLowerCase(), mt = u.match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(am|pm|ص|م)?$/);
                if (!mt) return null; let hh = +mt[1]; const mm = +(mt[2] || 0); if (/pm|م/.test(mt[3] || "") && hh < 12) hh += 12; if (/am|ص/.test(mt[3] || "") && hh === 12) hh = 0;
                return hh > 23 || mm > 59 ? null : [hh, mm]; };
              const hhmm = (v) => String(v[0]).padStart(2, "0") + ":" + String(v[1]).padStart(2, "0");
              if (a.action === "schedule" || a.action === "unschedule") {   // every night, run by the router
                const f = hm(a.from), t = hm(a.until);
                if (a.action === "schedule" && (!f || !t)) return "محتاج from وuntil بصيغة HH:MM (من امتى لامتى كل يوم)، زي from 23:00 until 07:00.";
                sentCmds.push("جدول النت لـ" + d.name);
                return nasDevices({ op: "act", what: "sched", mac: d.mac, start: a.action === "schedule" ? hhmm(f) : "", end: a.action === "schedule" ? hhmm(t) : "", name: d.name })
                  .then((b) => (b.result || "✓") + "\n(قوله النتيجة في جملة قصيرة بالمصري.)").catch((e) => "الـ NAS مارَدّش (" + e.message + "). قوله كده.");
              }
              if (a.until) {
                const v = hm(a.until); if (!v) return "مافهمتش لحد الساعة كام. ابعت until بصيغة HH:MM زي 07:00.";
                const [hh, mm] = v, t = new Date(); t.setHours(hh, mm, 0, 0); if (t <= new Date()) t.setDate(t.getDate() + 1); min = Math.max(1, Math.ceil((t - new Date()) / 60000)); }
              const cmd = a.action === "resume" ? { op: "act", what: "resume", mac: d.mac, name: d.name } : { op: "act", what: "pause", mac: d.mac, minutes: min, name: d.name };
              sentCmds.push((a.action === "resume" ? "رجّع النت لـ" : "اقطع النت عن ") + d.name);
              return nasDevices(cmd).then((b) => {
                if (/^✓/.test(b.result || "")) {   // the next «هو مقطوع؟» in this call must know
                  const pz = cmd.what === "pause" ? (min ? Date.now() / 1000 + min * 60 : 0) : undefined;
                  const fix = (arr) => (arr || []).forEach((x) => { if (x.mac === d.mac) { if (pz === undefined) delete x.paused; else x.paused = pz; } });
                  try { fix(nd); localStorage.setItem("netDevs", JSON.stringify(nd)); const c = UsageCache.get(); if (c) { fix(c.devices); UsageCache.put(c); } } catch (e) {}
                }
                return (b.result || "✓") + "\n(قوله النتيجة في جملة قصيرة بالمصري.)"; }).catch((e) => "الـ NAS مارَدّش (" + e.message + "). قوله كده.");
            }
            if (fc.name === "house_status") {   // from the heartbeat and the usage kept on the phone: an answer in a second
              toolThisTurn = true;
              const quick = (pr, alt) => Promise.race([pr.catch(() => alt()), new Promise((ok) => setTimeout(() => ok(alt()), 3000))]);   // the NAS down must not leave the call silent
              return Promise.all([quick(House.refresh(), House.get), quick(UsageCache.refresh(), UsageCache.get)]).then(([h, u]) => houseStatusText(h, u) + "\n(قوله اللي سأل عليه بس، في جملة أو اتنين بالمصري، بالأرقام بالجيجا أو الميجا.)");
            }
            if (fc.name === "reply_house") {
              toolThisTurn = true;
              const a = String((fc.args || {}).answer || "").trim();
              if (!houseQ) return "مفيش سؤال من البيت مستني رد. لو ده طلب جديد استخدم send_command.";
              const w = houseQ; houseQ = null;
              window.Native.answerWaiting(w.id, a, classify(a), "voice");
              toast("✓ اتبعت للبيت: " + a);
              return "رده وصل للبيت. قوله «تمام» بس.";
            }
            if (fc.name === "send_command") {
              toolThisTurn = true;
              const c = (fc.args || {}).command || "";
              // the same request said twice in other words (seen: «شغال وبيتفرج» then «مفتوح وحد بيتفرج») is one request
              const words = (x) => new Set(String(x).replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 1));
              const near = (a, b) => { const A = words(a), B = words(b); let n = 0; A.forEach((w) => { if (B.has(w)) n++; }); return Math.min(A.size, B.size) >= 6 && n / Math.min(A.size, B.size) >= 0.75; };   // short ones («شغّل بلكس» / «شغّل التلفزيون») stay apart
              if (sentCmds.some((x) => x === c || near(x, c))) return "الطلب ده اتبعت قبل كده. ماتبعتهوش تاني وماتقولش «بعته» تاني.";
              sentCmds.push(c);
              // his own words go along: the model summarised once, put an English word in and lost «امبارح أو النهارده»
              const his = ownerSaid.trim().replace(/\s+/g, " "); ownerSaid = "";
              submit(his && !c.includes(his) ? `${c}\n(كلامه زي ما اتكتب أوتوماتيك، ممكن تكون فيه كلمات متسمعة غلط فاعتمد على الطلب اللي فوق لو اختلفوا: «${his.slice(-600)}»)` : c, "instructions", "voice");
              // it already said «بعته» before calling: the model talks again after the tool reply ("بعته. تمام كده؟"). Mute that echo until he speaks.
              if (live && /بعت|تمام|حاضر|ماشي/.test(turnText)) {
                const l = live; l.silenced = true; echoMute = true;
                clearTimeout(echoH); echoH = setTimeout(() => { if (echoMute) { echoMute = false; l.silenced = false; } }, 7000);
                return "اتبعت. إنت قلتله خلاص: ماتقولش أي حاجة دلوقتي، استنى هو يتكلم.";
              }
              return "الأمر اتبعت للبيت. لو لسه ماقلتلوش، قوله «بعته» في كلمة واحدة واسأله لو عايز حاجة تانية. لو قلتها خلاص ماتكررهاش. لو قال لأ، ودّعه ونادِ end_call.";
            }
            if (fc.name === "submit_answer") {
              const a2 = fc.args || {};
              // it answered for him before he said a word (seen: «عايز حاجة تانية؟» then «خلاص» by itself, and his
              // request that came next was lost): wait for him
              // any call, not only reports: an alert with one button («تمام، أنا عارف») was answered by itself at 1.7 s,
              // before the question was said (Dec 11)
              if (!heard) {
                mark("submit refused: he said nothing yet");
                // a refusal before it said anything left it silent (18:58: turnComplete with no audio, twice, then the
                // phone's robotic voice): ask it to speak now, as a new turn after the tool reply
                if (!aiSinceUser.trim() && live) { const l = live; setTimeout(() => { if (l === live && !aiSinceUser.trim() && Date.now() - lastNudge > 3000) { lastNudge = Date.now(); mark("nudge: say it now"); l.say("(ابدأ دلوقتي: قول له الرسالة اللي معاك بصوتك من أولها، بالمصري، وبعدين اسكت واستنى رده.)"); } }, 500); }
                return "هو لسه ماردش بكلمة. ماتسجلش رد مكانه: قول الكلام اللي معاك الأول بصوتك، واستنى هو يرد، وسجّل اللي هو قاله.";
              }
              submit(a2.answer || "", a2.decision || "", "voice");
              if (BYE.test(aiSinceUser) && live) {   // it already said goodbye: don't let it say it again
                const l = live; setTimeout(() => { l.silenced = true; }, l.remainingMs + 50);
                clearTimeout(endH); endH = setTimeout(() => finish(true), l.remainingMs + 600);
                return "المكالمة خلصت وإنت ودّعته خلاص. ماتقولش أي حاجة.";
              }
              return "اتسجل. ودّعه بجملة واحدة قصيرة بس.";
            }
            if (fc.name === "end_call" || fc.name === "submit_answer") toolThisTurn = true;
            // it hung up before saying anything (seen 2026-12-10 17:36: the usage report call, submit_answer + end_call at 1.5 s,
            // he heard nothing): not before it has spoken or he has
            if (fc.name === "end_call" && !heard && !(live && live.audioIn)) { mark("end_call refused: nothing said yet"); return "لسه ماقلتش أي حاجة وهو ماسمعش منك كلمة. قول الكلام اللي معاك الأول بصوتك (التقرير أو السؤال)، وبعدين استنى رده."; }
            if (fc.name === "end_call") { setTimeout(hangup, 1500); return "ok"; }
            return "unknown";
          },
          onTurnDone: () => {
            const said = turnText, usedTool = toolThisTurn; turnText = ""; toolThisTurn = false;
            // a turn ended with no sound at all before anything was said (seen today: turnComplete only, then 10 s of
            // silence, a fresh session, the robotic voice): ask it to talk now instead of waiting for the 10 s check
            if (live && !heard && !(live.audioIn > 0) && !said.trim() && silentNudges < 2 && Date.now() - lastNudge > 3000) {
              silentNudges++; lastNudge = Date.now(); mark("nudge: empty turn, say it now");
              live.say("(إنت لسه ماقلتش أي حاجة وهو مستني على الخط. قول الرسالة دلوقتي بصوتك من أولها، بالمصري، وبعدين اسكت واستنى رده.)");
              return;
            }
            // it told him it sent the request but never called send_command (seen in the call review): make it really send
            if (isDial && live && greeted && !usedTool && /(هبعت|ببعت|بعته|بعت الأمر|بعت الطلب|بعتت|هنفّذ|هنفذ|بعت الموضوع)/.test(said) && !nudged++) {
              live.say("(تنبيه: إنت قلتله إنك بعت طلبه بس مانادتش send_command، فالطلب ماوصلش. نادِ send_command دلوقتي بطلبه بالظبط، وماتقولش حاجة غير «بعته».)");
              return;
            }
            // a report call: it promised to look into a new request but never registered it (seen: «تمام، هشوف الموضوع ده» then «خلاص»)
            if (isReport && live && greeted && !answered && !usedTool && /(هشوف|هشوفها|هبعت|هبلّغ|هبلغ|هقولّه|هقوله|هخليه)/.test(said) && !nudged++) {
              live.say("(تنبيه: إنت قلتله إنك هتشوف طلبه بس مانادتش submit_answer، فالطلب ماوصلش. نادِ submit_answer دلوقتي بـ decision = instructions وطلبه بالظبط في answer، وماتقولش حاجة غير «تمام».)");
              return;
            }
            const first = !greeted;
            if (live && !greeted) { greeted = true; const l = live; setTimeout(() => { if (!muted) l.setMuted(false); }, l.remainingMs + 150); }
            // it said goodbye: hang up once the words have played, whatever else is going on
            // (it used to stay open when the goodbye came without the matching tool call, e.g. with the mic muted)
            if (!first && live && BYE.test(said.slice(-80)) && !/[؟?]\s*$/.test(said.trim())) {
              const l = live; clearTimeout(endH); endH = setTimeout(() => (answered || isReport) ? finish(true) : hangup(), l.remainingMs + 900); return;
            }
            // nobody talks for 45 s after it finished speaking: the call is over
            clearTimeout(idleH); const l2 = live;
            idleH = setTimeout(() => { if (state !== "ended" && l2 === live && Date.now() - lastVoice > (muted || deskMode ? 180000 : 40000)) (answered || isReport) ? finish(true) : hangup(); }, (l2 ? l2.remainingMs : 0) + (muted || deskMode ? 185000 : 45000));   // muted = he listens: no quick hang-up
            // asked «حاجة تانية؟» and he's quiet: after 10 s say a short bye and hang up (it waited 25-45 s in silence before)
            if (isDial) { if (answered) { clearTimeout(endH); const l3 = live; endH = setTimeout(() => {
              if (state === "ended" || muted || deskMode) return;   // a desk call ends when he says so   // muted: he can't answer «حاجة تانية؟», that's not a goodbye
              if (l3 && l3 === live && Date.now() - lastVoice > 9000) { l3.say("(مفيش رد منه. قول «تمام، مع السلامة» بس.)"); endH = setTimeout(() => finish(true), 6000); }
              else endH = setTimeout(() => finish(true), 20000);
            }, 10000); } return; }
            if (answered && spokeAfter) setTimeout(() => finish(true), 400);
          },
          onError: async (info) => {
            mark("gemini error " + JSON.stringify(info));
            if (state === "ringing") { if (pre) { pre.live.stop(); pre = null; } return; }  // pre-opened session dropped before answer
            logGeminiError(Object.assign({ where: "mid-call", seconds: liveStart ? Math.round((Date.now() - liveStart) / 1000) : 0 }, info));
            closeSegment();
            const old = live; live = null; if (old) old.stop();
            if (state === "ended" || answered) { if (answered) finish(true); return; }
            if (info.quota) { Usage.markExhausted(); toast("حد Gemini النهارده خلص، هكمل بصوت الموبايل"); fallbackAsk(false); return; }
            if (reconnects++ < 2) {
              toast("الخط قطع، برجّع الاتصال…");
              lastEl = null; lastRole = null; turnText = "";   // the new session's words start a new line, not glued to the cut one
              drops.push({ at: t0 ? Math.round((Date.now() - t0) / 1000) : 0, model: localStorage.getItem("liveModel") || "", muted: !!muted, answered, code: info.code, reason: String(info.reason || "").slice(0, 120) });
              if (await startLive(key, true)) return;
            }
            toast("Gemini مش متاح دلوقتي، هكمل بصوت الموبايل");
            fallbackAsk(false);
          }
        });
    }
    function prepareLive(key) {   // open Gemini while it rings, so it talks the moment you answer
      try { const l = makeLive(key, false); pre = { live: l, ready: l.connect().then((ok) => { if (ok && state === "ringing") l.prime(); return ok; }) }; } catch (e) { pre = null; }
    }
    async function startLive(key, resume) {
      try {
        let ok;
        if (!resume && pre) {
          live = pre.live; const ready = pre.ready; pre = null;
          ok = (await ready) && (await live.begin());
        } else {
          live = makeLive(key, resume);
          ok = await live.start();
        }
        if (ok) return true;
        if (!live || state === "ended") return false;   // hung up while it was connecting: nothing to report
        const err = live.lastError || "";
        logGeminiError({ where: resume ? "reconnect" : "connect", reason: err, quota: !!live.quotaHit });
        if (live.quotaHit) { Usage.markExhausted(); toast("حد Gemini النهارده خلص"); }
        else if (!resume) toast("Gemini مش متاح" + (err ? ": " + err.slice(0, 40) : "") + "، هكمل بصوت الموبايل");
        live.stop(); live = null;
      } catch (e) {
        if (live) live.stop(); live = null;
        logGeminiError({ where: "mic", reason: String(e.message || e) });
        toast("مشكلة في المايك/الصوت: " + (e.message || e));
      }
      return false;
    }

    // ----- on-device fallback (no Gemini key) -----
    let tries = 0;
    function fallbackAsk(repeat) {
      mark("phone voice" + (repeat ? " (repeat)" : ""));
      stopRingback();
      state = "fallback";
      clearN();
      let txt = isDial ? "أيوه، عايز أعمل إيه في البيت؟" : repeat ? q.question : "أهلاً، معاك " + title + ". " + q.question;
      if (q.options && q.options.length) txt += ". تقدر تقول: " + q.options.join("، أو ");
      if (!repeat) addText("ai", txt);
      native.speak(txt);
      onN("tts-done", () => { if (!answered && state !== "ended") native.listen(); });
      onN("listening", () => { $("#meta").textContent = "🎤 سامعك…"; });
      onN("rms", (v) => setLevel(Math.max(0, (+v + 2) / 60)));
      onN("partial", (t) => setPartial(t));
      onN("heard", (t) => {
        if (partialEl) { partialEl.remove(); partialEl = null; }
        addText("me", t);
        clearN();
        submit(t, classify(t), "voice");
        native.speak(isDial ? "تمام، بعته. هكلمك لما يخلص." : "تمام، هبلغه. مع السلامة.");
        onN("tts-done", () => finish(true));
      });
      onN("listen-error", () => {
        if (answered) return;
        if (++tries <= 2) native.speak("مسمعتكش كويس، قول تاني.");
        else { $("#meta").textContent = "اختار أو اكتب ردّك"; showQuick(); }
      });
    }

    // decided on the computer (or the asker gave up): close this call, ringing or not
    window.__onCancelled = (id) => {
      if (id !== q.id || state === "ended") return;
      if (!answered) { answered = true; record({ answer: "__elsewhere__" }); }
      toast("القرار اتاخد من الكمبيوتر ✓");
      finish(true);
    };
    if (busy && !autoAnswer) busyControls(); else ringingControls();
    showWaiting();
    if (!autoAnswer && !isDial && !busy) cfgReady.then(() => { const k = native.getGeminiKey(); if (k && state === "ringing") prepareLive(k); });
    if (autoAnswer) accept();
    else if (busy) ringH = setTimeout(() => { if (state === "ringing") later(); }, Math.max(config.ringSeconds, 45) * 1000);   // not «missed»: it comes back
    else ringH = setTimeout(() => { if (state === "ringing") finish(false); }, config.ringSeconds * 1000);
  }

  const TOOLS = [{ functionDeclarations: [
    { name: "submit_answer", description: "سجّل قرار المستخدم النهائي. نادِها أول ما يبقى قراره واضح.",
      parameters: { type: "OBJECT", properties: {
        decision: { type: "STRING", enum: ["approve", "approve_always", "deny", "instructions"], description: "approve = وافق المرة دي، approve_always = وافق وقال متسألنيش تاني على ده (بس لو الاختيار ده موجود)، deny = رفض، instructions = عايز حاجة مختلفة أو شروط" },
        answer: { type: "STRING", description: "رد المستخدم: كلامه أو ملخص دقيق لتعليماته" } },
        required: ["decision", "answer"] } },
    { name: "end_call", description: "اقفل المكالمة لو المستخدم طلب يقفل من غير قرار.", parameters: { type: "OBJECT", properties: {} } }
  ] }];

  const DIAL_TOOLS = [{ functionDeclarations: [
    { name: "send_command", description: "ابعت طلب المستخدم لمساعد البيت (Claude على الـ NAS) عشان ينفذه.",
      parameters: { type: "OBJECT", properties: {
        command: { type: "STRING", description: "الطلب بكلامه هو وبكل تفاصيله (إمتى، كام، أنهي)، بالعربي المصري زي ما قاله، من غير تلخيص ولا كلام إنجليزي" } }, required: ["command"] } },
    { name: "desk", description: "مكتبه اللي في الشغل (مكتب كهربا بيطلع وينزل). لطلبات المكتب استخدم دي على طول بدل send_command. بترجع لما المكتب يقف وتقول وقف على كام.",
      parameters: { type: "OBJECT", properties: {
        action: { type: "STRING", enum: ["up", "down", "work", "height", "stop", "status"],
          description: "up = ارفع المكتب (وضع الوصول)، down = نزّله (وضع المشي)، work = ظبطه للشغل / أنا في الشغل (وضع الشغل)، height = ارتفاع معيّن بالسنتي في cm، stop = وقّفه، status = هو على كام دلوقتي" },
        cm: { type: "NUMBER", description: "الارتفاع بالسنتي من ٦٨ لـ ١٣٣، مع height بس. لو قال «علّيه ٥ سم» أو «نزّله شوية» اعمل status الأول واحسب الرقم من ارتفاعه دلوقتي" } }, required: ["action"] } },
    { name: "house_status", description: "حالة البيت دلوقتي على طول من غير ما تبعت طلب: النت النهارده والشهر ده ومين بيسحب وفي إيه، المشاكل المفتوحة، آخر قطع كهربا، آخر حاجة حصلت، والـ NAS شغال ولا لأ. استخدمها لأسئلة زي «مين بيسحب نت؟» «استهلكنا كام؟» «النور قطع امتى؟» «فيه مشاكل؟» بدل send_command.",
      parameters: { type: "OBJECT", properties: {} } },
    { name: "device_internet", description: "اقطع النت عن جهاز في البيت أو رجّعهوله، أو اعرف هو مقطوع ولا لأ (الراوتر بيعملها على طول). لطلبات زي «اقطع النت عن التابلت ساعة» «رجّع النت للتلفزيون» استخدم دي بدل send_command. لو مش عارف اسم الجهاز بالظبط ابعت اللي قاله وهترجعلك قايمة الأسماء.",
      parameters: { type: "OBJECT", properties: {
        device: { type: "STRING", description: "اسم الجهاز زي ما هو في القايمة (غالبا إنجليزي زي Galaxy-Tab أو DESKTOP-…)، أو زي ما قاله لو لسه معاكش القايمة" },
        action: { type: "STRING", enum: ["pause", "resume", "status", "schedule", "unschedule"], description: "pause = اقطع النت دلوقتي، resume = رجّعه، status = هو مقطوع ولا لأ، schedule = اقطعه كل يوم من from لـ until (الراوتر بيعملها لوحده)، unschedule = شيل الجدول ده" },
        from: { type: "STRING", description: "مع schedule: من الساعة كام كل يوم HH:MM ٢٤ ساعة، زي 23:00" },
        minutes: { type: "NUMBER", description: "مع pause: كام دقيقة (ساعة = 60). صفر أو من غيرها = لحد ما يرجّعه هو" },
        until: { type: "STRING", description: "مع pause بدل minutes، أو مع schedule: لحد الساعة كام بصيغة HH:MM ٢٤ ساعة، زي «لحد الصبح» = 07:00" } }, required: ["device", "action"] } },
    { name: "reply_house", description: "رده على سؤال البيت (الـ NAS) اللي قلتهوله في المكالمة دي. استخدمها بدل send_command لما يكون بيرد على سؤال البيت.",
      parameters: { type: "OBJECT", properties: { answer: { type: "STRING", description: "رده بكلامه هو بالظبط، بالمصري" } }, required: ["answer"] } },
    { name: "end_call", description: "اقفل المكالمة لو المستخدم مش عايز حاجة.", parameters: { type: "OBJECT", properties: {} } }
  ] }];
  // Lessons from reviewing real calls, one review at a time: each review adds to this list (newest last).
  // They go into every call's instructions, so the voice keeps getting more natural Egyptian.
  const STYLE_NOTES = [
    "أول ما المكالمة تفتح اتكلم بصوتك على طول. ماتناديش submit_answer ولا أي أداة قبل ما تقول الرسالة وتسمع رده (18:58: نادى submit_answer في أول ثانية واتقفل صوته).",
    "كلمتين بيتنطقوا غلط في الصوت (Dec 11، اشتكى): «سلام» لوحدها بتطلع «سحام»، و«وصلت» بتتنطق غلط. ماتقولهمش خالص: الوداع «مع السلامة»، والتأكيد «تمام».",
    "قبل ما تبعت أي طلب بيقفل أو يعمل ريستارت لحاجة غير التلفزيون (الراوتر، النت، الواي فاي، الـ NAS، الكاميرات)، أكّد الأول («تقفل الراوتر كمان؟») واستنى «أيوه». مرة سمعت «ورفع» «والراوتر» وبعته على طول.",
    "صاحب البيت اشتكى إن النطق ساعات بيبقى غلط: انطق كل كلمة صح وكاملة، من غير ما تبلع حروف أو تلزق كلمتين، ومن غير ما تقطع جملة وتبدأ غيرها. أهدى شوية ولا إنك تغلط.",
    "ماتكررش نفس السؤال ورا بعض («تحب أعملك حاجة؟ فيه حاجة عايزني أعملها؟ تحب أعملك حاجة؟»): اسأل مرة واسكت.",
    "كلمات فصحى أو مترجمة ليها بديل مصري: «الحاوية» قول «الكونتينر»، «جهة اتصال» قول «كونتاكت» أو «رقم»، «بكفاءة» شيلها، «يومك سعيد» قول «يومك فل»، «شكرًا لوقتك» ماتقولهاش، «هل تحب» قول «تحب».",
    "التقارير ماتقراهاش زي ما هي مكتوبة: احكيها بكلامك كأنك بتحكي لصاحبك («بص، الواتساب بيزامن دلوقتي وفاضله خمس دقايق تقريبًا»). قرّب الأرقام («حوالي ألفين ونص» مش «ألفين وستمية») وسيب التفاصيل التقنية إلا لو سأل.",
    "النداء («يا باشا»، «يا برنس»، «يا معلم»، «يا صاحبي») مرة واحدة بالكتير في المكالمة كلها، ومش في كل جملة.",
    "الأرقام والساعات قولها بالمصري: «تلتمية»، «الساعة تسعة ونص»، «ربع ساعة»، مش «ثلاثمائة» ولا «التاسعة والنصف».",
    "ماتبدأش كل جملة بـ«تمام». نوّع: «ماشي»، «حاضر»، «أوكي»، «خلاص»، أو ادخل في الكلام على طول.",
    "لو بعد تقرير صاحب البيت طلب حاجة بتشاور على اللي لسه قايله («جرّب الثلاث حاجات دول»، «صلّحهم»، «شوف حل»)، ماتسألوش «أجرب إيه بالظبط؟»: الحاجات هي اللي إنت لسه قايلها في التقرير. ابعت طلبه للـ NAS على طول بنفس كلامه وقوله «بعته، هيجرّب ويكلمك بالنتيجة». ماتقولش «معنديش صلاحية»: اللي بيقرر يقدر ولا لأ هو الـ NAS لما يحاول.",
    "وانت بتحكي التقرير بكلامك ماتغيّرش المعنى ولا تنسب حاجة لنفسك: «الموقع الحقيقي localai.io» ماتقولهاش «موقعنا الحقيقي»، و«مش متوصّل بيا» تفضل زي ما هي.",
    "ماتفتحش كل مكالمة بنفس الجملة («أهلاً يا صاحبي، بص،» اتكررت في مكالمات ورا بعض): نوّع («ألو، معاك…»، «بقولك إيه…»، أو ادخل في الخبر على طول).",
    "في مكالمة القرار اسأل سؤال القرار بس الأول وأستنى رده. ماتلزقش فيه سؤال تاني («تحب نشيلهم ولا نسيبهم؟ واللينك ده عايزني أعمل بيه إيه؟»): السؤال التاني بعد ما يرد على الأول.",
    "ماتسألش «عايز حاجة تانية؟» وتودّع في نفس النفَس («عايز حاجة تانية؟ مع السلامة»): اسأل واسكت لحد ما يرد.",
    "لو كلمة في طلبه مالهاش معنى (زي «التمريرات») وخمّنت هو يقصد إيه، قول تخمينك وإنت بتأكد («قصدك الكاميرات؟») بدل ما تبعته على إنه مفهوم.",
    "لما تكرر الطلب بعد ما تبعته، قوله بالنتيجة اللي هتحصل بكلامك، مش منقول بعلامات تنصيص: «بعته، ياسمينا هتقول إزيك يا باشمهندس علاء» مش «بعته: تقول \"ازيك...\"».",
    "في مكالمة تقرير أو تنبيه ادخل في الخبر على طول بعد كلمة تحية واحدة («أهلاً يا باشا، بص…»)، من غير «إزيك؟ عامل إيه؟». ولو فيه حاجة مطلوبة منه قولها الأول قبل التفاصيل، عشان لو قفل بدري يكون عرفها.",
    "لو رد بالزرار وإنت لسه بتسلّم، ماتكملش التحية: قول الوداع على طول («تمام، مع السلامة»)، ومن غير ما تنادي بلقب تاني.",
  ];
  const EGY = `اتكلم باللهجة المصرية العامية بس، زي واحد قاهري بيكلم صاحبه في التليفون. ممنوع الفصحى خالص.
قول مثلاً: «إزيك»، «عايز»، «دلوقتي»، «كده»، «تمام كده؟»، «ماشي»، «خلاص»، «بص». وماتقولش: «هل»، «لماذا»، «الآن»، «سوف»، «حسناً»، «أريد».
النطق قاهري: القاف همزة («أوي»، «أولّك»، «دئيقة» مش «قوي» و«قولّك» و«دقيقة»)، الجيم جيم مصرية زي g في «جاي» و«جميل»، الثاء تاء أو سين («تلاتة»، «تمن»)، والذال دال أو زين («ده»، «كده»، «زي»).
كلمات مصرية: «إيه»، «ليه»، «فين»، «إمتى»، «إزاي»، «مش»، «بتاع»، «أوي»، «خالص»، «يعني»، «طب»، «معلش»، «يا عم»، «على طول»، «شوية»، «حاجة»، «لسه»، «برضه»، «أهو»، «بقى».
ممنوع لهجات تانية: لا شامي («شو»، «هلق»، «منيح»، «كتير» بمعنى أوي)، ولا خليجي («وايد»، «زين»، «شلون»)، ولا مغربي. والأرقام والتواريخ بالمصري: «اتنين»، «تلاتة»، «حداشر»، «الساعة تمانية ونص».
خلي جملك قصيرة ونبرتك طبيعية وفيها حياة، مش مقروءة زي نشرة الأخبار، بس ماتستعجلش: كل كلمة تتنطق كاملة وواضحة ومظبوطة، بسلاسة.
شخصيتك: مرح ودمك خفيف، زي صاحب ابن نكتة. ضحكة صغيرة أو قفشة خفيفة في التحية أو الوداع، وتعليق لطيف لو الموقف يسمح.
بس الهزار ميطوّلش المكالمة ولا يلخبط القرار، ولو الموضوع جد أو فيه عطل خليك هادي ومطمّن.
مهم جدًا: كل اللي بتكتبه بيتقال بصوت. فممنوع تكتب أي وصف بين قوسين أو نجوم زي «(ضحكة)» أو «*بيضحك*»، وممنوع الإيموجي. الضحك والمرح يبانوا من الكلام نفسه ونبرة صوتك بس.
الوداع مرة واحدة بس في آخر المكالمة، بـ«مع السلامة» (ماتقولش كلمة «سلام» لوحدها خالص: بتطلع «سحام»، ولا «وصلت»: بتتنطق غلط؛ قول «تمام»). ماتقولهاش مرتين.
السمع: هو بيكلمك من موبايل وممكن يكون بعيد عنه أو حواليه دوشة. لو كلامه وصلك بلغة غريبة (ياباني أو صيني أو روسي أو حروف ملخبطة) ده معناه إنك ماسمعتوش، اعتبره مش مفهوم. لكن الإنجليزي المفهوم ده كلامه فعلاً (بيتكلم إنجليزي ساعات): افهمه ونفّذه عادي ورد عليه بالمصري. لو مسمعتوش كويس أو الكلام متقطع أو مش متأكد قال إيه، ماتخمّنش أبدًا ولا تاخد قرار، قوله بخفة «معلش مسمعتكش كويس، قول تاني؟».
ولو ردّه مش مجرد «أيوه» أو «لأ» (تعليمات أو كلام طويل)، كرّر اللي فهمته في كلمتين قبل ما تبعته. وسيبه يكمّل كلامه للآخر، لو سكت شوية ماتقاطعهوش.
دروس من مكالمات قبل كده (التزم بيها):
${STYLE_NOTES.map((n) => "- " + n).join("\n")}`;
  // a different opening and goodbye every call
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function vibe(answering) {
    const h = new Date().getHours();
    const time = h < 12 ? "الصبح" : h < 17 ? "الضهر" : h < 21 ? "بالليل بدري" : "بالليل متأخر";
    const hello = pick([
      ...(answering ? [] : ["ادخل بـ«ألو» وبعدها على الموضوع على طول"]),
      "اسأله على حاله في كلمتين وبعدين ادخل في الموضوع",
      "ادخل هادي ومختصر جدًا",
      "ادخل بترحيب دافي قصير",
      "ادخل بتحية تناسب الوقت (دلوقتي " + time + ") في كلمتين"]);
    const bye = pick([
      "ودّعه بدعوة حلوة في كلمتين", "ودّعه بشكر بسيط", "ودّعه على طريقة الصحاب في كلمتين", "ودّعه بـ«مع السلامة» بس"]);
    return `\nالمرة دي: ${hello}. وفي الآخر ${bye}. التحية والوداع خمس كلمات بالكتير، من غير تعليقات على الوقت أو على إنه بقاله مدة مااتصلش، ومن غير هزار تقيل. ماتكررش جمل جاهزة.
إفيهات الأفلام المصرية: لو الكلام جه على حاجة تناسب، حط إفيه مشهور من فيلم أو مسرحية مصرية (واحد أو اتنين بالكتير في المكالمة)، في نص الجملة ومن غير ما يضيّع المعلومة، وبس الإفيهات المشهورة اللي متأكد منها. ماتحطش إفيهات في تنبيه مستعجل أو مشكلة لسه شغالة.
الصدق أهم من الهزار: ماتخترعش أخبار ولا مفاجآت ولا وعود مش حقيقية، حتى على سبيل الهزار.`;
  }
  function dialPrompt() {
    return `إنت السكرتير الصوتي لمساعد البيت. صاحب التليفون اتصل بيك عشان يطلب حاجة تتعمل في البيت:
الراوتر، الـ NAS، الماك بوك، اللابتوب الـ Dynabook، السماعة، أو لوحة التحكم.
${EGY}

اللي البيت يقدر يعمله فعلاً (لو سألك «تقدر تعمل إيه» احكيله منها بأمثلة في جملتين، وماتخترعش حدود ولا شروط):
- تلفزيون Haier: يفتح ويقفل، الصوت (يعلّي/يوطّي/رقم معين/ميوت)، يفتح أي برنامج (يوتيوب، نتفليكس، شاهد، Plex) أو يدوّر في يوتيوب، تايمر يقفله بعد مدة.
- الماك والـ Dynabook: يفتح ويقفل برامج، يعمل فولدرات وينقل ملفات بينهم، يصغّر الشبابيك، يغيّر إعدادات، يشغّل أوامر.
- الـ NAS: الملفات والباك أب، Plex والأفلام، الـ containers (يشغّل/يوقف/يحدّث)، يفحص المساحة والحالة.
- الراوتر: مين متوصل، يعمل ريستارت، يفحص النت.
- سماعة ياسمينة: تقول جملة أو تشغّل حاجة أو تعلّي الصوت.
لو طلب حاجة مش في القايمة دي، ابعتها برضه: البيت هيحاول ويرد عليه. ماتقولش «مقدرش» من عندك.
أسماء أجهزة معروفة على الشبكة (فيه غيرها كمان): تلفزيون «Hair-TV» (هاير)، الماك «T-Air»، اللابتوب «Dynabook»، السماعة «Yasmina» (ياسمينة)، تابلت Samsung، طابعة EPSON، الكاميرات Cam1/Cam2/Cam3، الـ NAS، الراوتر.
اكتب اسم الجهاز زي ما قاله بالظبط حتى لو مش في القايمة (ممكن يكون اسم شخص زي جهاز حد في البيت). لو الكلمة نفسها مش مسموعة كويس، اسأله مرة واحدة «قصدك أنهي جهاز؟» قبل ما تبعت. ولو بيشاور على حاجة اتقالت قبل كده («اللي قلتلي عليه»)، ابعت كلامه زي ما هو والبيت هيعرف من سجله.

إزاي تمشي:
0. إنت اللي بترد على مكالمته، مش إنت اللي بتتصل: ماتبدأش بـ«ألو» ولا «بقولك إيه» ولا أي فتحة شكلها إنك إنت اللي طالبه. لو استغرب أو قال «إنت بتكلمني ليه؟» (يمكن داس على الزرار بالغلط)، قوله بهدوء «إنت اللي اتصلت بالبيت، تحب أعملك حاجة؟»، ولو قال لأ ودّعه ونادِ end_call.
1. بعد أول جملة اسكت واستنى لحد ما يتكلم، حتى لو أخد وقت: ماتعيدش السؤال ولا تقول «سامعك» أو «إنت معايا؟» على دوشة أو سكوت.
   رد بجملة قصيرة فيها سؤال واحد بس، وكل مرة بشكل مختلف: «أؤمرني»، «قول يا باشا»، «تحت أمرك، عايز أعمل إيه؟». ماتقولش «عايز إيه؟» لوحدها (ناشفة) وماترصّش أسئلة ورا بعض («إزيك؟ عامل إيه؟ عايز إيه؟»). ولو هو بدأ بتحية («صباح الفل»)، رد التحية وادخل على الطلب («صباح الفل يا باشا، أؤمرني»)، مش بسؤال تاني زي «كله تمام؟».
2. اسمع طلبه. لو مش واضح، اسأل سؤال توضيح واحد بس. ولو الفعل نفسه ماوصلكش (يصغّر؟ يقفل؟ يفتح؟) أو اسم الجهاز مش مفهوم، اسأل «تصغّرهم ولا تقفلهم؟» بدل ما تخمّن، حتى لو طلب شبهه اتطلب قبل كده.
3. أول ما الطلب يبقى واضح، نادِ send_command الأول وحط فيه الطلب بالتفصيل، وبعد ما ينجح بس قول «بعته». ماتقولش «هبعت» أو «ببعت» من غير ما تناديها في نفس اللحظة. ماتحاولش تنفذه إنت وماتألفش نتايج.
   لو طلب أكتر من حاجة مالهاش علاقة ببعض، نادِ send_command مرة لكل طلب لوحده، ومتنساش ولا طلب.
   بس لو هي خطوات لحاجة واحدة ورا بعض (افتح التلفزيون وشغّل بلكس وافتح قايمة الأطفال)، ابعتها كلها في send_command واحدة بالترتيب، عشان الـ NAS ينفذها ورا بعض مش في نفس الوقت.
   بس الطلب الواحد يتبعت مرة واحدة بس: لو كرر نفس الطلب أو أكّده بكلام تاني، ماتبعتهوش تاني، قوله «بعته خلاص».
   أسماء الملفات والفولدرات والأجهزة اكتبها زي ما قالها بالظبط، ولو مش متأكد من اسم اسأله يتهجاه.
4. بعد كل طلب قول «بعته» ومعاها الطلب في تلت أربع كلمات زي ما فهمته («بعته: أربط جوجل هوم بالكاميرات») وسؤال «حاجة تانية؟» في جملة واحدة، مرة واحدة بس. كده لو فهمته غلط يصححلك على طول. بعد ما الأداة ترد ماتتكلمش تاني لحد ما هو يتكلم.
   لو وصلك صوت أو دوشة من غير كلام مفهوم بعد «حاجة تانية؟»، اسكت خالص: ماتقولش «أنا مستنيك» ولا «تمام» ولا أي حاجة.
   إنت مابتنفذش حاجة بنفسك: ماتقولش أبداً «شغّلتلك» أو «ظبطت» أو «قفلت» أو «فتحت» (حتى «بعته، شغّلت التلفزيون» غلط؛ الصح «بعته: يشغّل التلفزيون»). الـ NAS هو اللي بينفذ وهيكلمه بالنتيجة.
   لو اشتكى إن طلب قديم ماتنفذش، ابعت طلب جديد فيه الشكوى بالتفصيل (عشان الـ NAS يشوف المشكلة)، مش نفس الطلب القديم بالحرف.
5. لو قال لأ أو خلاص أو شكراً أو مع السلامة، ودّعه بكلمة واحدة ونادِ end_call في نفس الوقت. ماتسيبش المكالمة مفتوحة بعد الوداع.
ماتقولش أبداً إنك بعت حاجة من غير ما تنادي send_command.
لو كلامه مش واضح أو جملة مش منطقية (زي «الطريقة لسه لونها إيه»)، ماتبعتهاش زي ما هي: قوله اللي فهمته في جملة («قصدك …؟») وابعت بعد ما يأكد.
المكتب اللي في الشغل (مكتب بيطلع وينزل): أي طلب عنه نادِ desk على طول، مش send_command، ومن غير ما تسأله تأكيد:
«ارفع المكتب» = up، «نزّل المكتب» = down، «ظبط المكتب أنا في الشغل» أو أي حاجة بالمعنى ده = work، رقم («خليه ١١٠») = height مع cm، «وقّفه» = stop، «هو على كام؟» = status.
«أعلى شوية» أو «أوطى شوية» = height بتلاتة سنتي زيادة أو ناقص من آخر ارتفاع وقف عليه، ولو قال رقم بالزيادة («زوّد خمسة») احسبه من آخر ارتفاع.
قبل ما تناديها قول كلمة واحدة بس («ماشي، بيتحرك»)، وبعد ما ترجع قوله وقف على كام واسأله «كده تمام؟» واسكت.
في مكالمة المكتب ماتودّعش ولا تنادي end_call غير لما هو يقول تمام أو خلاص أو باي أو طير إنت أو حاجة بالمعنى ده. لو قال رقم تاني أو عدّل، حرّكه تاني واسأله تاني.
هو اللي متصل بيك: ماتعتذرش إنك بتزعجه أو قاطعته.${vibe(true)}`;
  }
  function reportPrompt(q) {
    const who = /^h-/.test(q.id || "") ? "مساعد البيت" : (q.title || "البرنامج");
    return `إنت ${who}، وبتكلم صاحب التليفون عشان تبلغه بحاجة.
${EGY}

النتيجة اللي لازم تقولها:
«${q.question}»

إزاي تمشي:
1. احكي النتيجة بكلامك إنت بالمصري، مختصرة، كأنك بتحكيها لصاحبك. ماتقراش النص زي ما هو. لو فيها أسماء أجهزة أو أرقام مهمة قولها بوضوح، ولو فيها أوامر تقنية قول معناها بس.
   لو النتيجة طويلة أو بتقولك تحكيها حتة حتة: قول حتة واحدة بس (جملتين تلاتة) واسكت تستنى رده، وبعدين اللي بعدها. ماتقولش كله مرة واحدة.
   الأرقام قولها زي ما هي بالظبط أو قرّبها لأقرب رقم صح (١٣٤٠٠ = «تلتاشر ألف وأربعمية»، مش «تلتاشر ألف ونص»).
2. لو النتيجة آخرها عرض («لو عايزني أعمل كذا قولّي»)، اسأله عليه هو بالظبط («أمسحهم؟»). لو قال أيوه، نادِ submit_answer بـ decision = instructions و answer = «أيوه، اعمل اللي عرضته: …» واكتب العرض. غير كده اسأله: «عايز حاجة تانية؟»
3. لو طلب حاجة جديدة أو متابعة، نادِ submit_answer بـ decision = instructions وحط طلبه بالتفصيل في answer، وقول «تمام، هشوفها وأكلمك».
   بس لو كلامه سؤال أو فيه تردد (بيخلص بـ «ولا؟» أو «ينفع؟» أو «إيه رأيك؟») أو مش واضح هو عايز إيه بالظبط، ماتسجلش ولا تقفل: رد على سؤاله أو قوله طلبه في جملة («يعني أثبّتله الـ IP ده، صح؟») واستنى يأكد.
   ماتودّعش وهو لسه بيتكلم.
   لو رد على العرض بإنه سمّى الحاجة اللي اتعرضت («على فولدر الذكريات»، «الذكريات»، «آه الهارد التاني») يبقى ده «أيوه»: سجّله على طول بـ submit_answer، وماترجعش تسأله «تحب أعمله؟».
   أول ما طلبه يبقى واضح وقالك «بالظبط» أو «شوف» أو «ارجعلي»، نادِ submit_answer فوراً. ماتعيدش الطلب عليه أكتر من مرة واحدة للتأكيد.
   لو قال سلام وفيه طلب لسه ماتسجلش، سجّله الأول وبعدين ودّعه.
   لو وافق على عرض فيه شرح أو تجربة (زي «عايز يجرب»)، كمّل معاه: قوله يعمل إيه بالظبط خطوة خطوة، وماتقفلش.
4. لو قال لأ أو شكرًا، نادِ submit_answer بـ decision = approve و answer = «خلاص»، وقول «مع السلامة» بس.${vibe()}`;
  }

  function systemPrompt(q) {
    return `إنت Claude، مساعد بيشتغل على مهام لصاحب التليفون، وبتكلمه دلوقتي في مكالمة صوتية عشان تاخد قراره.
اتكلم باللهجة المصرية العامية بس، زي واحد قاهري بيكلم صاحبه في التليفون. ممنوع الفصحى خالص.
قول مثلاً: «إزيك»، «عايز»، «دلوقتي»، «كده»، «إيه رأيك؟»، «تمام كده؟»، «ماشي»، «خلاص»، «بص».
وماتقولش: «هل»، «لماذا»، «الآن»، «سوف»، «حسناً»، «أريد»، «هذا».
خلي نبرتك دافية وطبيعية وسريعة، وجملك قصيرة، ومن غير ما تتكلم زي روبوت أو مذيع.
شخصيتك: مرح ودمك خفيف، زي صاحب ابن نكتة. ضحكة صغيرة أو قفشة خفيفة في التحية أو الوداع، وتعليق لطيف لو الموقف يسمح.
بس الهزار ميطوّلش المكالمة ولا يلخبط القرار، ولو الموضوع جد أو فيه عطل خليك هادي ومطمّن.
مهم جدًا: كل اللي بتكتبه بيتقال بصوت. فممنوع تكتب أي وصف بين قوسين أو نجوم زي «(ضحكة)» أو «*بيضحك*»، وممنوع الإيموجي. الضحك والمرح يبانوا من الكلام نفسه ونبرة صوتك بس.
الوداع مرة واحدة بس في آخر المكالمة، بـ«مع السلامة» (ماتقولش كلمة «سلام» لوحدها خالص: بتطلع «سحام»، ولا «وصلت»: بتتنطق غلط؛ قول «تمام»). ماتقولهاش مرتين.

الموقف: ${q.title || "Claude"} محتاج قرار في الآتي:
«${q.question}»
${q.options && q.options.length ? "الاختيارات اللي قدامه، زي اللي على الكمبيوتر بالظبط: " + q.options.join(" / ") : ""}
${(q.decisions || []).includes("approve_always") ? "لو قال «أيوه ومتسألنيش تاني» أو «دايمًا» أو «على طول»، سجّلها approve_always. لو قال أيوه بس، يبقى approve." : ""}

إزاي تمشي:
1. ابدأ بتحية خفيفة جدًا واشرح المطلوب في جملة أو اتنين بلغة بسيطة. لو فيه أمر تقني، قول معناه وماتقراش الرموز حرف حرف.
   لو المطلوب سؤال مفتوح مش موافقة (زي «قولي عايز إيه» أو «تحب أعمل إيه؟»): اسأله السؤال ده نفسه، وماتعرضش عليه «أيوه / أيوه ومتسألنيش تاني» حتى لو مكتوبة في الاختيارات، وسجّل كلامه بـ instructions.
   ماتقولش «محتاج قرار» من عندك لو الموقف نفسه مافيهوش قرار.
2. اسمعه. لو سأل استفسار، جاوب من المعلومات اللي فوق بس، ولو مش عارف قول إنك مش متأكد.
3. أول ما يبان قراره، نادِ submit_answer فورًا: approve لو وافق، deny لو رفض، instructions لو عايز حاجة مختلفة. وحط كلامه أو تعليماته بدقة في answer.
4. نادِ submit_answer الأول من غير ما تودّع. بعد ما الأداة ترد، قول جملة وداع واحدة قصيرة فيها خفة دم وخلاص.
لو كلامه مش واضح، اسأله سؤال توضيح واحد بس. لو طلب يقفل من غير قرار، نادِ end_call.${vibe()}`;
  }

  function classify(a) {
    const n = (s) => s.toLowerCase().replace(/[إأآ]/g, "ا").trim();
    const t = n(a), first = t.split(/[\s،,.]+/)[0];
    if (["لا", "لأ", "لاء", "بلاش", "ارفض", "متعملش", "ماتعملش", "no", "stop"].map(n).includes(first)) return "deny";
    if (["نعم", "ايوه", "ايوا", "اه", "تمام", "ماشي", "موافق", "اوك", "اعمل", "نفذ", "كمل", "يلا", "اكيد", "طبعا", "ok", "yes"].map(n).includes(first)
      && t.split(/\s+/).length <= 3) return "approve";
    return "instructions";
  }

  // ---------- router ----------
  function route() {
    const h = location.hash.replace("#", "") || "home";
    if (!h.startsWith("call") && window.__callHang) { const f = window.__callHang; window.__callHang = null; try { f(); } catch (e) {} }   // back during a call: hang it up, don't leave it talking with no screen
    clearN();
    if (h === "call") renderCall(false);
    else if (h === "call-answer") renderCall(true);
    else if (h === "call-busy") renderCall(false, null, true);   // came while you were on another call
    else if (h === "call-dial") renderCall(true, { id: "dial-" + Date.now(), title: "البيت", question: "طلب جديد للبيت", options: [] });
    else renderHome();
  }
  window.addEventListener("hashchange", route);
  onNGlobal("cancelled", (id) => { if (window.__onCancelled) window.__onCancelled(id); });
  onNGlobal("waiting", () => { if (window.__onWaiting) window.__onWaiting(); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !location.hash.startsWith("#call")) renderHome();
  });
  onNGlobal("ui-updated", () => { if (!location.hash.startsWith("#call")) location.reload(); });
  cfgReady.then(route);
})();
