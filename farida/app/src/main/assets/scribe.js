// scribe.js: what he said, written down while he talks (Dec 22 «سعات كتير ترد غلط … المودل مختلف تماما عن فريده اللي
// عالموبايل»). Measured with made-up sentences (home-agent/live_bench.py): her voice, the phone's one that he chose,
// answers well and fast what reaches it in WRITING (1.1-1.9 s), but a small child or a far mic reaches it as noise, even
// with the phone's own setup. So his turns (turn.js) go to Google's live transcription, and his words go to her voice as
// text (talk.js). One light session beside hers; nothing is sent on it outside his turns.
//   A turn = a job: its sound comes from her ears' ring (frames of 20 ms), so a line that was late or broke loses nothing.
//   The words so far (hints) come while he speaks and are whole a moment before his turn is over (measured), so nobody
//   waits for the final ones. One turn at a time: a second one started before the first one's final words is never
//   written (measured), so it waits in the ring till they come.
// Pure of the page (everything comes in `o`): farida/tests/scribe_test.js and engine_test.js run it on a made-up clock.
(function (root) {
  "use strict";
  const URL0 = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=";
  const C = { model: "gemini-transcribe-live-1",
    lifeMs: 8 * 60000,      // Google closes one after 10 min: a new one before that, between two turns
    beatMs: 50000,          // a tiny silence so that a waiting one isn't closed (2 min without a word)
    wordsMs: 1800,          // his turn is over and some of its words came: the final ones are waited for this long
    nothingMs: 1000,        // … and nothing at all came: nobody spoke in it
    noneMs: 900,            // it went as he spoke and not a word showed for so long: nobody spoke in it
    setupMs: 5000, tries: 2, restMs: [2000, 10000, 60000, 300000] };
  const b64 = (pcm) => { const u = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };

  const clean = (t) => String(t || "").replace(/\s+/g, " ").trim();
  /** o: key() · setup() → {inputAudioTranscription, …} · frames(a, b) → Int16Array · oldest() / now() → the oldest / newest frame ·
   *  onHint(job, text): his words so far, the last ones may still change · onDone(job, text): the final ones, "" = nobody
   *  spoke · onFail(job, why): no way to write this turn · log(line) */
  class Scribe {
    constructor(o) {
      this.o = o; this.ws = null; this.ready = false; this.wants = false; this.jobs = []; this.cur = null;
      this.on = false; this.idle = null;   // a turn is open at Google / the empty one it was left open by
      this.at = 0; this.sentAt = 0; this.restTo = 0; this.fails = 0; this.tries = 0; this.quota = false; this.seq = 0;
      this.made = 0; this.lost = 0; this.late = 0; this.ms = [];   // for her heartbeat: sessions, broken ones, turns whose final words never came, how long those took
    }
    /** it can't write now: his turns go to a voice that hears by itself (talk.js) */
    get down() { return this.fails >= 2 && Date.now() < this.restTo; }

    // ---- the line
    open() {
      if (this.ws) return; const key = this.o.key(); if (!key) return;
      let ws; try { ws = new WebSocket(URL0 + encodeURIComponent(key)); } catch (e) { return this._broke(this.ws, "no socket"); }
      this.ws = ws; this.ready = false; this.spoke = false; this.on = false; this.idle = null; this.made++; this.at = this.sentAt = Date.now();
      ws.onopen = () => { try { ws.send(JSON.stringify({ setup: Object.assign({ model: "models/" + C.model, generationConfig: { responseModalities: ["TEXT"] },
        realtimeInputConfig: { automaticActivityDetection: { disabled: true } } }, this.o.setup()) })); } catch (e) { this._broke(ws, "setup"); } };
      ws.onmessage = async (ev) => {
        const txt = typeof ev.data === "string" ? ev.data : await ev.data.text(); if (ws !== this.ws) return;
        let m; try { m = JSON.parse(txt); } catch (e) { return; }
        this._got(m);
      };
      ws.onclose = (e) => this._broke(ws, (e && (e.code + " " + (e.reason || ""))) || "closed");
      ws.onerror = () => {};
    }
    shut() { const ws = this.ws; this.ws = null; this.ready = false; if (ws) { try { ws.onclose = null; ws.close(); } catch (e) {} } }
    _broke(ws, why) {
      if (ws !== this.ws) return;
      const was = this.ready, now = Date.now(); this.ws = null; this.ready = false; this.quota = /quota|exhaust|429|limit/i.test(why);
      if (this.jobs.length || !was) { this.lost++; this.fails++; this.restTo = now + (this.quota ? 60000 : C.restMs[Math.min(this.fails, C.restMs.length) - 1]); this.o.log && this.o.log("her ears at Google broke (" + String(why).slice(0, 80) + ")"); }
      if (!this.jobs.length) return;   // nobody waits: tick() opens the next one
      for (const j of this.jobs) { j.sent = j.from; j.began = j.closed = false; j.flowAt = 0; j.hint = ""; }   // his turns again from their first frames
      if (this.quota || ++this.tries >= C.tries) return this._giveUp(why);
      this.open();
    }
    _giveUp(why) { const l = this.jobs; this.jobs = []; this.cur = null; this.fails = Math.max(2, this.fails); this.restTo = Math.max(this.restTo, Date.now() + 10000); for (const j of l) this.o.onFail(j, String(why || "")); }
    _send(m) { try { if (this.ready && this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(m)); this.sentAt = Date.now(); return true; } } catch (e) {} return false; }
    _sound(pcm) { return this._send({ realtimeInput: { audio: { data: b64(pcm), mimeType: "audio/pcm;rate=16000" } } }); }
    /** several times a second: is one needed, is it old, do the final words take too long? */
    tick(want) {
      const now = Date.now(); this.wants = !!want;
      if (this.ws && !this.ready && now - this.at > C.setupMs) { const ws = this.ws; try { ws.onclose = null; ws.close(); } catch (e) {} this._broke(ws, "no answer to its setup"); }
      if (this.jobs.length) return this._late(now);
      if (!want) { if (this.ws) this.shut(); return; }
      if (!this.ws) { if (now >= this.restTo) this.open(); return; }
      if (!this.ready) return;
      if (now - this.at > C.lifeMs) { this.shut(); this.open(); return; }
      if (now - this.sentAt > C.beatMs) this._sound(new Int16Array(1600));
    }

    // ---- his turns
    /** a turn starts at that frame */
    begin(from) {
      const j = { id: ++this.seq, from, to: null, sent: from, began: false, closed: false, flowAt: 0, hint: "", hintAt: 0, text: "", at: 0 };
      this.jobs.push(j); this.cur = j; this.tries = 0; if (!this.ws) this.open(); return j;
    }
    /** the newest frame is n: what is new of his turn goes (all that waited, if the line came late). → frames sent now */
    push(n) {
      const j = this.jobs[0]; let k = 0; if (!this.ready || !j || j.closed) return 0;
      const to = j.to == null ? n : Math.min(n, j.to); if (j.sent < this.o.oldest()) j.sent = this.o.oldest();
      if (!j.began) { if (!this.on && !this._send({ realtimeInput: { activityStart: {} } })) return 0; j.began = this.on = true; this.idle = null; }
      while (j.sent < to) {
        const left = to - j.sent, m = j.to == null && left < 5 ? 0 : left > 30 ? 25 : Math.min(5, left); if (!m) break;   // behind: bigger bites
        if (!this._sound(this.o.frames(j.sent, j.sent + m))) return k;
        j.sent += m; k += m;
      }
      if (!j.flowAt && j.to == null && to - j.sent < 10) j.flowAt = Date.now();   // its sound goes as he speaks from here on: words of his would show within half a second
      if (j.to != null && j.sent >= j.to && !j.none && this._send({ realtimeInput: { activityEnd: {} } })) { j.closed = true; this.on = false; j.at = Date.now(); }
      return k;
    }
    /** his turn is over at frame n (its words: the job's `text`, or its `hint` till then). → true = nobody spoke in it (on a line
     *  that is known to write: else it may be the line): over at once, and it stays open at Google (measured: closed with nothing in it, the next turn is written only after a second,
     *  and its final words never come): what he says next just goes on in it */
    end(n) {
      const j = this.cur; if (!j) return false; j.to = n; this.cur = null;
      j.none = this.jobs[0] === j && this.ready && this.spoke && !j.hint && !!j.flowAt && Date.now() - j.flowAt > C.noneMs; this.push(n);
      if (j.none) { this.jobs = this.jobs.filter((x) => x !== j); this.idle = j; if (this.jobs.length) this.push(n); }
      return j.none;
    }
    /** the talk closed: nothing of it is waited for any more */
    drop() { const busy = this.on || this.jobs.some((j) => j.began); this.jobs = []; this.cur = null; if (busy) this.shut(); }

    // ---- what comes back
    _got(m) {
      if (m.setupComplete) { this.ready = true; this.at = Date.now(); this.fails = 0; this.restTo = 0; this.quota = false; if (this.jobs.length) this.push(this.o.now()); return; }
      if (m.goAway) { if (!this.jobs.length) { this.shut(); if (this.wants) this.open(); } return; }
      const sc = m.serverContent; if (!sc) return;
      const hint = sc.interimInputTranscription && sc.interimInputTranscription.text, text = sc.inputTranscription && sc.inputTranscription.text;
      if (hint && !this.jobs.length && this.idle && this.on) { const i = this.idle; this.idle = null; i.none = false; i.was = true; this.jobs.push(i); this.push(this.o.now()); }   // words after all: closed now, its final ones come
      const j = this.jobs[0]; if (!j) return;
      if (hint || text) this.spoke = true;
      if (hint) { const h = clean(j.text + " " + hint); j.hintAt = Date.now(); if (h !== j.hint) { j.hint = h; this.o.onHint(j, h); } }   // it comes again and again, also with nothing new in it
      if (text) { j.text = clean(j.text + " " + text); if (j.closed) this._done(j); }
    }
    _done(j) {
      if (j.at) { this.ms.push(Date.now() - j.at); if (this.ms.length > 12) this.ms.shift(); }
      this.jobs = this.jobs.filter((x) => x !== j); this.o.onDone(j, j.text);
      if (this.jobs.length) this.push(this.o.now());   // the turn that waited for this one's words
    }
    /** his turn is closed and its final words don't come: what was heard so far counts, or nobody spoke in it */
    _late(now) {
      const j = this.jobs[0]; if (!j.closed) { if (!this.ws && now >= this.restTo) this.open(); return; }
      if (now - j.at < (j.hint || j.text ? C.wordsMs : C.nothingMs)) return;
      if (j.hint || j.text) { this.late++; j.text = j.hint || j.text; }
      else if (!this.spoke && !j.twice) { j.twice = true; const ws = this.ws; try { ws.onclose = null; ws.close(); } catch (e) {} this._broke(ws, "never a word from it"); return; }   // a dead line, not a quiet room: once more on a new one
      this._done(j);
    }
    /** her heartbeat: sessions.broken.late.how long the final words took (ms, the middle one) */
    beat() { const s = this.ms.slice().sort((a, b) => a - b); return [this.made, this.lost, this.late, s.length ? s[Math.floor(s.length / 2)] : -1].join("."); }
  }
  root.FaridaScribe = Scribe; Scribe.C = C;
})(typeof window !== "undefined" ? window : globalThis);
