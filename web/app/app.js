// Claude Call web UI. Loaded from GitHub Pages so it updates without a new APK.
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const app = $("#app");

  // ---------- Native bridge (with a mock for desktop preview) ----------
  const N = window.Native || (function mock() {
    const st = { server: "https://ntfy.sh", channel: "cc-preview1234567890ab", enabled: true, status: "متصل ومستني أسئلة ✅",
      hasGeminiKey: false, versionCode: 2, batteryOk: false, fullScreenOk: true, queue: 0 };
    let key = "";
    return {
      getState: () => JSON.stringify(Object.assign(st, { hasGeminiKey: !!key })),
      saveSettings: (s, c) => { st.server = s; st.channel = c; }, getGeminiKey: () => key, setGeminiKey: (k) => { key = k; },
      start: () => { st.enabled = true; }, stop: () => { st.enabled = false; }, copy: () => {}, openBattery: () => {},
      openFullScreen: () => {}, openUrl: (u) => window.open(u), checkUpdate: () => {}, testCall: () => { location.hash = "call"; },
      getQuestion: () => JSON.stringify({ id: "demo", title: "Claude (tarekdesk)",
        question: "عايز يشغّل الأمر: git push origin main. والغرض: رفع تعديلات الواجهة الجديدة. توافق؟", options: ["أيوه", "لأ"] }),
      stopRinging: () => {}, sendAnswer: (...a) => console.log("answer", a), endCall: () => { location.hash = "home"; },
      vibrate: () => {}, setSpeaker: () => {}, boostVolume: () => {}, speak: (t) => setTimeout(() => window.onNative("tts-done", "ok"), 1500),
      stopSpeaking: () => {}, listen: () => {}, stopListening: () => {}
    };
  })();
  const native = window.Native ? new Proxy({}, { get: (_, k) => (...a) => window.Native[k](...a) }) : N;

  let config = { models: ["gemini-2.5-flash-native-audio-preview-12-2025"], voice: "Puck", ringSeconds: 45, maxCallSeconds: 240 };
  const cfgReady = fetch("config.json?t=" + Date.now()).then((r) => r.json()).then((c) => { config = Object.assign(config, c); }).catch(() => {});

  const nativeHandlers = {};
  window.onNative = (type, data) => { (nativeHandlers[type] || []).forEach((f) => f(data)); };
  const onN = (t, f) => { (nativeHandlers[t] = nativeHandlers[t] || []).push(f); };
  const clearN = () => { for (const k in nativeHandlers) delete nativeHandlers[k]; };

  // ---------- icons ----------
  const I = {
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
  const avatarHTML = '<div class="avatar">' + I.spark + "</div>";
  const posterHTML = '<div class="poster"><div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div></div>';
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function toast(msg) {
    let t = $(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2200);
  }

  // =====================================================================
  // HOME
  // =====================================================================
  let homeTimer;
  function renderHome() {
    const s = JSON.parse(native.getState());
    const voice = localStorage.getItem("voice") || config.voice;
    app.innerHTML = `
    <div class="home">
      <div class="large-title">Claude Call</div>
      <div class="hero">${posterHTML}
        <div class="hero-in">${avatarHTML}
          <div><h2>Claude</h2><p id="st"><span class="dot"></span>…</p></div>
        </div>
        <button class="big" id="test">${I.phone.replace("<svg", '<svg fill="#000"')} جرّب مكالمة</button>
      </div>

      <div class="sec-title">الخدمة</div>
      <div class="group">
        <div class="row"><div class="ico" style="background:#34c759">${I.phone}</div><div class="lbl">استقبال المكالمات</div>
          <button class="switch ${s.enabled ? "on" : ""}" id="sw"></button></div>
      </div>
      <div class="foot">لما تكون شغالة، أي حاجة محتاجة قرارك هترن عليك زي المكالمة.</div>

      <div class="sec-title">الصوت</div>
      <div class="group">
        <div class="row"><div class="ico" style="background:#5e5ce6">${I.key}</div><div class="lbl">مفتاح Gemini</div>
          <input id="gk" type="password" placeholder="الصق المفتاح" value="${esc(native.getGeminiKey())}"></div>
        <button class="row" id="getkey"><div class="ico" style="background:#0a84ff">${I.spark}</div><div class="lbl">هات مفتاح مجاني</div><span class="chev">›</span></button>
      </div>
      <div class="sec-title" style="margin-top:14px">صوت المساعد</div>
      <div class="seg" id="voices">${["Puck", "Charon", "Kore", "Aoede", "Orus"].map((v) =>
        `<button data-v="${v}" class="${v === voice ? "on" : ""}">${v}</button>`).join("")}</div>
      <div class="foot">بالمفتاح، المكالمة بتبقى محادثة طبيعية زي ChatGPT. من غيره، التطبيق بيستخدم صوت الموبايل العادي.</div>

      <div class="sec-title">الاتصال</div>
      <div class="group">
        <div class="row"><div class="ico" style="background:#8e8e93">${I.server}</div><div class="lbl">السيرفر</div>
          <input id="srv" value="${esc(s.server)}"></div>
        <div class="row"><div class="ico" style="background:#ff9f0a">${I.lock}</div><div class="lbl">القناة</div>
          <input id="ch" value="${esc(s.channel)}"></div>
        <button class="row" id="copy"><div class="ico" style="background:#30b0c7">${I.copy}</div><div class="lbl">انسخ إعدادات الكمبيوتر</div><span class="chev">›</span></button>
      </div>
      <div class="foot">اسم القناة هو الباسورد بتاعك، متشاركوش مع حد.</div>

      <div class="sec-title">الصلاحيات</div>
      <div class="group">
        <button class="row" id="bat"><div class="ico" style="background:#34c759">${I.battery}</div><div class="lbl">تشغيل في الخلفية</div>
          <span id="batv" class="${s.batteryOk ? "ok-badge" : "warn-badge"}">${s.batteryOk ? "✓ تمام" : "اظبطها"}</span></button>
        <button class="row" id="fs"><div class="ico" style="background:#ff375f">${I.screen}</div><div class="lbl">الرن على الشاشة المقفولة</div>
          <span id="fsv" class="${s.fullScreenOk ? "ok-badge" : "warn-badge"}">${s.fullScreenOk ? "✓ تمام" : "اظبطها"}</span></button>
      </div>

      <div class="sec-title" style="margin-top:22px">عن التطبيق</div>
      <div class="group">
        <div class="row"><div class="ico" style="background:#636366">${I.bolt}</div><div class="lbl">الإصدار</div><span class="val">${s.versionCode}</span></div>
        <button class="row" id="upd"><div class="ico" style="background:#0a84ff">${I.update}</div><div class="lbl">تشيك على تحديث</div><span class="chev">›</span></button>
      </div>
      <div class="foot">الواجهة بتتحدث لوحدها، والتطبيق نفسه بيحدّث نفسه في الخلفية.</div>
    </div>`;

    const saveConn = () => { native.saveSettings($("#srv").value, $("#ch").value); };
    $("#srv").onchange = saveConn; $("#ch").onchange = saveConn;
    $("#gk").onchange = () => { native.setGeminiKey($("#gk").value); toast("اتحفظ ✓"); };
    $("#getkey").onclick = () => native.openUrl("https://aistudio.google.com/app/apikey");
    $("#voices").onclick = (e) => {
      const v = e.target.dataset.v; if (!v) return;
      localStorage.setItem("voice", v);
      [...$("#voices").children].forEach((b) => b.classList.toggle("on", b.dataset.v === v));
    };
    $("#sw").onclick = () => {
      const on = !$("#sw").classList.contains("on");
      saveConn(); on ? native.start() : native.stop();
      $("#sw").classList.toggle("on", on);
    };
    $("#test").onclick = () => { native.testCall(2500); toast("هيرن كمان ثانيتين…"); };
    $("#copy").onclick = () => {
      saveConn();
      native.copy(`export CLAUDE_CALL_SERVER=${$("#srv").value}\nexport CLAUDE_CALL_CHANNEL=${$("#ch").value}`);
      toast("اتنسخ ✓");
    };
    $("#bat").onclick = () => native.openBattery();
    $("#fs").onclick = () => native.openFullScreen();
    $("#upd").onclick = () => native.checkUpdate();

    const refresh = () => {
      const st = JSON.parse(native.getState());
      const ok = st.enabled && st.status.indexOf("✅") >= 0;
      $("#st").innerHTML = `<span class="dot ${ok ? "ok" : st.enabled ? "warn" : ""}"></span>${esc(st.status.replace(" ✅", ""))}`;
      $("#batv").className = st.batteryOk ? "ok-badge" : "warn-badge"; $("#batv").textContent = st.batteryOk ? "✓ تمام" : "اظبطها";
      $("#fsv").className = st.fullScreenOk ? "ok-badge" : "warn-badge"; $("#fsv").textContent = st.fullScreenOk ? "✓ تمام" : "اظبطها";
    };
    refresh(); clearInterval(homeTimer); homeTimer = setInterval(refresh, 1500);
  }

  // =====================================================================
  // CALL
  // =====================================================================
  function renderCall(autoAnswer) {
    clearInterval(homeTimer);
    const raw = native.getQuestion();
    if (!raw) { native.endCall(false); return; }
    const q = JSON.parse(raw);
    const title = (q.title || "Claude").replace(/\s*\(.*\)\s*/, "");
    const project = ((q.title || "").match(/\((.*)\)/) || [])[1];
    let state = "ringing", answered = false, live = null, muted = false, speaker = true, captionsOn = true;
    let spokeAfter = false, t0 = 0, timerH, ringH, maxH, endH;

    app.innerHTML = `
    <div class="screen" id="call">${posterHTML}
      <div class="call-top">
        <div class="call-sub" id="sub">${project ? esc(project) + " · " : ""}مكالمة صوتية…</div>
        <div class="call-name">${esc(title)}</div>
        <div class="call-timer" id="timer"></div>
      </div>
      <div class="avatar-wrap ringing" id="av"><div class="ring"></div><div class="ring r2"></div><div class="ring r3"></div>${avatarHTML}</div>
      <div class="caption" id="cap"></div>
      <div class="spacer"></div>
      <div id="controls"></div>
    </div>
    <div class="sheet-bg" id="sbg"></div>
    <div class="sheet" id="sheet"><div class="grab"></div><div id="sheetc"></div></div>`;

    const controls = $("#controls"), cap = $("#cap"), sub = $("#sub"), av = $("#av");

    function ringingControls() {
      controls.innerHTML = `
        <div class="ring-extras">
          <button class="mini" id="opts"><span class="ic">${I.list.replace("<svg", '<svg fill="#fff" width="26"')}</span>الاختيارات</button>
          <button class="mini" id="msg"><span class="ic">${I.msg.replace("<svg", '<svg fill="#fff" width="26"')}</span>رسالة</button>
        </div>
        <div class="ring-btns">
          <button class="cbtn" id="dec"><span class="c red">${I.hang}</span>رفض</button>
          <button class="cbtn accept" id="acc"><span class="c green">${I.phone}</span>ردّ</button>
        </div>`;
      $("#dec").onclick = decline; $("#acc").onclick = accept;
      $("#opts").onclick = () => { native.stopRinging(); showOptions(); };
      $("#msg").onclick = () => { native.stopRinging(); showType(); };
    }

    function inCallControls() {
      controls.innerHTML = `
        <div class="grid">
          <button class="gbtn" id="b-mute"><span class="c">${I.micOff}</span>كتم</button>
          <button class="gbtn" id="b-key"><span class="c">${I.keypad}</span>اكتب</button>
          <button class="gbtn on" id="b-spk"><span class="c">${I.speaker}</span>السماعة</button>
          <button class="gbtn" id="b-opt"><span class="c">${I.list}</span>الاختيارات</button>
          <button class="gbtn" id="b-rep"><span class="c">${I.repeat}</span>كرّر</button>
          <button class="gbtn on" id="b-cap"><span class="c">${I.text}</span>النص</button>
        </div>
        <div class="end-row"><button class="cbtn" id="end"><span class="c red">${I.hang}</span></button></div>`;
      $("#b-mute").onclick = (e) => { muted = !muted; e.currentTarget.classList.toggle("on", muted); live && live.setMuted(muted); };
      $("#b-key").onclick = showType;
      $("#b-opt").onclick = showOptions;
      $("#b-spk").onclick = (e) => { speaker = !speaker; e.currentTarget.classList.toggle("on", speaker); native.setSpeaker(speaker); };
      $("#b-rep").onclick = () => {
        if (live) live.say("(المستخدم طلب تكرر السؤال. كرره باختصار.)");
        else fallbackAsk(true);
      };
      $("#b-cap").onclick = (e) => { captionsOn = !captionsOn; e.currentTarget.classList.toggle("on", captionsOn); cap.style.visibility = captionsOn ? "" : "hidden"; };
      $("#end").onclick = hangup;
    }

    // ----- sheets -----
    function openSheet(html) { $("#sheetc").innerHTML = html; $("#sbg").classList.add("show"); $("#sheet").classList.add("show"); }
    function closeSheet() { $("#sbg").classList.remove("show"); $("#sheet").classList.remove("show"); }
    $("#sbg").onclick = closeSheet;
    function showOptions() {
      const opts = (q.options && q.options.length) ? q.options : ["أيوه", "لأ"];
      openSheet(`<h3>${esc(q.question)}</h3>` + opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join(""));
      $("#sheetc").querySelectorAll(".opt").forEach((b) => b.onclick = () => { closeSheet(); submit(opts[+b.dataset.i], null, "tap"); });
    }
    function showType() {
      openSheet(`<h3>اكتب ردّك</h3><div class="typerow"><input id="ti" placeholder="مثلاً: أيوه بس على فولدر test"><button class="send" id="ts">${I.send}</button></div>`);
      const go = () => { const v = $("#ti").value.trim(); if (v) { closeSheet(); submit(v, null, "text"); } };
      $("#ts").onclick = go; $("#ti").onkeydown = (e) => { if (e.key === "Enter") go(); };
      setTimeout(() => $("#ti").focus(), 300);
    }

    // ----- captions -----
    let lastRole = null, lastEl = null;
    function addText(role, text) {
      if (role !== lastRole || !lastEl) {
        lastEl = document.createElement("div"); if (role === "me") lastEl.className = "you";
        cap.appendChild(lastEl); lastRole = role;
      }
      lastEl.textContent += text;
      cap.scrollTop = cap.scrollHeight;
    }
    function setLevel(v) { av.querySelectorAll(".ring").forEach((r, i) => { r.style.setProperty("--s", 1 + Math.min(v * 6, .9) * (1 + i * .25)); r.style.setProperty("--o", Math.min(v * 8, .7)); }); }

    // ----- flow -----
    function decline() {
      if (!answered) { answered = true; native.sendAnswer(q.id, "__declined__", "", "declined"); }
      finish(true);
    }
    function hangup() {
      if (!answered && state !== "ringing") { answered = true; native.sendAnswer(q.id, "__declined__", "", "hangup"); }
      finish(true);
    }
    function finish(remove) {
      state = "ended";
      clearInterval(timerH); clearTimeout(ringH); clearTimeout(maxH); clearTimeout(endH);
      if (live) live.stop();
      native.stopSpeaking(); native.stopListening();
      sub.textContent = "انتهت المكالمة";
      setTimeout(() => native.endCall(remove), 600);
    }

    function submit(answer, decision, via) {
      if (answered) return;
      answered = true;
      native.sendAnswer(q.id, answer, decision || "", via);
      native.vibrate(40);
      toast("✓ اتبعت: " + answer);
      if (state === "ringing") { finish(true); return; }
      if (live && via !== "voice") live.say(`(المستخدم رد بالكتابة/الاختيار: «${answer}». اتسجل خلاص. قول جملة وداع قصيرة جدًا.)`);
      if (!live && via !== "voice") { native.speak("تمام، وصلت. مع السلامة."); onN("tts-done", () => finish(true)); }
      endH = setTimeout(() => finish(true), 9000); // safety
    }

    async function accept() {
      if (state !== "ringing") return;
      state = "connecting";
      native.stopRinging(); native.boostVolume(); native.setSpeaker(true);
      clearTimeout(ringH);
      av.classList.remove("ringing"); $("#call").classList.add("incall");
      inCallControls();
      sub.textContent = "بيتصل…";
      t0 = Date.now();
      timerH = setInterval(() => {
        const s = Math.floor((Date.now() - t0) / 1000);
        $("#timer").textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
      }, 500);
      maxH = setTimeout(hangup, config.maxCallSeconds * 1000);
      await cfgReady;
      const key = native.getGeminiKey();
      if (key) {
        try {
          live = new GeminiLive({
            key, models: config.models, voice: localStorage.getItem("voice") || config.voice,
            system: systemPrompt(q), tools: TOOLS,
            onReady: () => { sub.textContent = project || "Claude"; state = "live"; },
            onText: (role, t) => { if (answered && role === "ai") spokeAfter = true; addText(role, t); },
            onLevel: (who, v) => { if (who === "ai" || !live.speaking) setLevel(v); },
            onTool: (fc) => {
              if (fc.name === "submit_answer") {
                const a = fc.args || {};
                submit(a.answer || "", a.decision || "", "voice");
                return "تم تسجيل القرار. قول وداع قصير جدًا وبس.";
              }
              if (fc.name === "end_call") { setTimeout(hangup, 1500); return "ok"; }
              return "unknown";
            },
            onTurnDone: () => { if (answered && spokeAfter) setTimeout(() => finish(true), 400); },
            onError: (m) => { if (state !== "ended") { toast("انقطع الاتصال، هكمل بصوت الموبايل"); live.stop(); live = null; fallbackAsk(false); } }
          });
          const ok = await live.start();
          if (ok) return;
          const err = live.lastError || "";
          live.stop(); live = null;
          toast("Gemini مش متاح" + (err ? ": " + err.slice(0, 40) : "") + "، هكمل بصوت الموبايل");
        } catch (e) {
          if (live) live.stop(); live = null;
          toast("مشكلة في المايك/الصوت: " + (e.message || e));
        }
      }
      if (state !== "ended") fallbackAsk(false);
    }

    // ----- on-device fallback (no Gemini key) -----
    let tries = 0;
    function fallbackAsk(repeat) {
      state = "fallback";
      sub.textContent = project || "Claude";
      clearN();
      let txt = repeat ? q.question : "أهلاً، معاك " + title + ". " + q.question;
      if (q.options && q.options.length) txt += ". تقدر تقول: " + q.options.join("، أو ");
      if (!repeat) addText("ai", txt);
      native.speak(txt);
      onN("tts-done", () => { if (!answered && state !== "ended") native.listen(); });
      onN("listening", () => { sub.textContent = "🎤 سامعك…"; });
      onN("rms", (v) => setLevel(Math.max(0, (+v + 2) / 60)));
      onN("partial", (t) => { sub.textContent = t; });
      onN("heard", (t) => {
        addText("me", t);
        clearN();
        submit(t, classify(t), "voice");
        native.speak("تمام، هبلغه. مع السلامة.");
        onN("tts-done", () => finish(true));
      });
      onN("listen-error", () => {
        if (answered) return;
        if (++tries <= 2) native.speak("مسمعتكش كويس، قول تاني.");
        else { sub.textContent = "اختار أو اكتب ردّك"; showOptions(); }
      });
    }

    ringingControls();
    if (autoAnswer) accept();
    else ringH = setTimeout(() => { if (state === "ringing") finish(false); }, config.ringSeconds * 1000);
  }

  const TOOLS = [{ functionDeclarations: [
    { name: "submit_answer", description: "سجّل قرار المستخدم النهائي. نادِها أول ما يبقى قراره واضح.",
      parameters: { type: "OBJECT", properties: {
        decision: { type: "STRING", enum: ["approve", "deny", "instructions"], description: "approve = وافق، deny = رفض، instructions = عايز حاجة مختلفة أو شروط" },
        answer: { type: "STRING", description: "رد المستخدم: كلامه أو ملخص دقيق لتعليماته" } },
        required: ["decision", "answer"] } },
    { name: "end_call", description: "اقفل المكالمة لو المستخدم طلب يقفل من غير قرار.", parameters: { type: "OBJECT", properties: {} } }
  ] }];

  function systemPrompt(q) {
    return `إنت Claude، مساعد بيشتغل على مهام لصاحب التليفون، وبتكلمه دلوقتي في مكالمة صوتية عشان تاخد قراره.
اتكلم عامية مصرية طبيعية ودافية وسريعة، زي واحد صاحبه بيكلمه، مش زي روبوت ولا مذيع. جمل قصيرة.

الموقف: ${q.title || "Claude"} محتاج قرار في الآتي:
«${q.question}»
${q.options && q.options.length ? "الاختيارات المقترحة: " + q.options.join(" / ") : ""}

إزاي تمشي:
1. ابدأ بتحية خفيفة جدًا واشرح المطلوب في جملة أو اتنين بلغة بسيطة. لو فيه أمر تقني، قول معناه وماتقراش الرموز حرف حرف.
2. اسمعه. لو سأل استفسار، جاوب من المعلومات اللي فوق بس، ولو مش عارف قول إنك مش متأكد.
3. أول ما يبان قراره، نادِ submit_answer فورًا: approve لو وافق، deny لو رفض، instructions لو عايز حاجة مختلفة. وحط كلامه أو تعليماته بدقة في answer.
4. بعد ما تسجّل، قول جملة وداع قصيرة جدًا، زي «تمام، هبلغه. سلام».
لو كلامه مش واضح، اسأله سؤال توضيح واحد بس. لو طلب يقفل من غير قرار، نادِ end_call.`;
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
    clearN();
    if (h === "call") renderCall(false);
    else if (h === "call-answer") renderCall(true);
    else renderHome();
  }
  window.addEventListener("hashchange", route);
  cfgReady.then(route);
})();
