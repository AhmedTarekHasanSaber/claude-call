// The made-up Google Live of the UI suites, one copy for all of them (Dec 22). Runs inside the page:
//   await page.addInitScript(require('./fake_live.js'))
// window.__ws = every socket: url, sent (what she sent), recv(message), shut(code, reason), waiting = a ready session nobody spoke
// into. __ws.talk() = the socket of the talk (the last one that got his voice or a kick; a ready one waits beside it).
// window.__wsMode = ok | 1011 (Google's limit) | daily (the day's) | dead (answers nothing).
// window.__live = how it answers: auto (his turn, a kick, a tool's answer that isn't quiet → an answer), heard = what it writes
// down of his words, said = what she says, ms = how long her sound is, wait = after how long.
// window.__starts = when each piece of her sound was started
module.exports = () => {
  window.__ws = []; window.__wsMode = window.__wsMode || 'ok';
  window.__live = Object.assign({ auto: true, heard: 'يا فريدة', said: 'حاضر', ms: 300, wait: 60 }, window.__live || {});
  const tone = (ms) => { const n = Math.round(24 * ms), a = new Int16Array(n); for (let i = 0; i < n; i++) a[i] = 5000 * Math.sin(i * 2 * Math.PI * 220 / 24000);
    const u = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
  class FakeWS {
    constructor(url) { this.url = url; this.sent = []; this.waiting = true; this.readyState = 0; this.at = Date.now(); window.__ws.push(this);
      setTimeout(() => { this.readyState = 1; if (this.onopen) this.onopen(); }, 10); }
    send(d) {
      const m = JSON.parse(d); this.sent.push(m);
      if (m.setup) {
        setTimeout(() => {
          if (window.__wsMode === 'ok') this.recv({ setupComplete: {} });
          else if (window.__wsMode !== 'dead') this.shut(1011, window.__wsMode === 'daily' ? 'Quota exceeded for metric: requests per day' : 'You exceeded your current quota, please check your plan');
        }, 15); return;
      }
      const r = m.realtimeInput || {}, c = m.clientContent;
      if (r.activityStart || r.audio || (c && c.turnComplete)) { if (this.waiting) { this.waiting = false; this.taken = Date.now(); } }
      if (!window.__live.auto || window.__wsMode === 'dead') return;
      if (r.activityEnd) this.answer(window.__live.heard);
      else if ((c && c.turnComplete) || r.text) this.answer('');
      else if (m.toolResponse && m.toolResponse.functionResponses.some((x) => x.scheduling !== 'SILENT')) this.answer('');
    }
    /** one answer: his words written down, her sound, her words, the end of the turn */
    answer(heard, o) {
      const L = Object.assign({}, window.__live, o || {});
      setTimeout(() => { if (this.readyState !== 1) return;
        if (heard) this.recv({ serverContent: { inputTranscription: { text: heard } } });
        if (L.said) { this.recv({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: tone(L.ms) } }] } } }); this.recv({ serverContent: { outputTranscription: { text: L.said } } }); }
        this.recv({ serverContent: { generationComplete: true } }); this.recv({ serverContent: { turnComplete: true } });
      }, L.wait);
    }
    recv(m) { if (this.onmessage) this.onmessage({ data: JSON.stringify(m) }); }
    shut(code, reason) { this.readyState = 3; if (this.onclose) this.onclose({ code, reason }); }
    close() { if (this.readyState !== 3) this.shut(1000, ''); }
  }
  window.WebSocket = FakeWS;
  window.__ws.talk = () => { const l = window.__ws.filter((w) => !w.waiting); return l.sort((a, b) => a.taken - b.taken)[l.length - 1] || null; };
  /** what a socket was told (texts of its clientContent and realtimeInput.text), one string */
  window.__ws.told = (w) => (w ? w.sent : []).map((m) => (m.clientContent ? m.clientContent.turns.map((t) => t.parts.map((p) => p.text || (p.inlineData ? '[' + p.inlineData.mimeType + ']' : '')).join(' ')).join(' ') : m.realtimeInput && m.realtimeInput.text) || '').filter(Boolean).join('\n');
  window.__starts = [];
  const st0 = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when) { window.__starts.push(when || 0); return st0.apply(this, arguments); };
};
