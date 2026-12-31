// scribe.js: what he said, written down while he talks (Dec 22 «سعات كتير ترد غلط … المودل مختلف تماما عن فريده اللي
// عالموبايل»). Measured with made-up sentences (home-agent/live_bench.py): her voice, the phone's one that he chose,
// answers well and fast what reaches it in WRITING (1.1-1.9 s), but a small child or a far mic reaches it as noise, even
// with the phone's own setup. So his turns (turn.js) go to Google's live transcription, and his words go to her voice as
// text (talk.js). One light session beside hers; nothing is sent on it but his turns and the moment her name was heard in.
//   A turn = a job: its sound comes from her ears' ring (frames of 20 ms), so a line that was late or broke loses nothing.
//   The words so far (hints) come while he speaks; the final ones, 0.3-0.6 s after his turn, are the better ones («تعبت» where
//   the hint said «كتبت»). One turn at a time: a second one started before the first one's final words is not written well
//   or not at all (measured), so it waits in the ring till they come.
//   Dec 23, the first real morning of it (answers after 7-10 s): a turn with no word in it (a cough, a hum, a TV far away) was closed
//   at Google like any other, and then what he said NEXT had no final words, or none at all (measured: 8 of 8). Left open, what
//   comes after it, even minutes later, is written whole in 0.2-0.3 s (7 of 7). So a turn is closed only once a word of it was
//   written; else it stays open and the next one goes on in it. And one line lasts: a call that wasn't for her (120 in that
//   morning) doesn't make a new one each time.
//   The same words twice in a row («يا فريدة»، «يا فريدة»): Google sends no final ones the second time, or without the part it
//   wrote already (measured: 8 of 8): the hint counts then, and the next turn gets a new line.
// Pure of the page (everything comes in `o`): farida/tests/scribe_test.js and engine_test.js run it on a made-up clock.
(function (root) {
  "use strict";
  const URL0 = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=";
  const C = { model: "gemini-transcribe-live-1",
    lifeMs: 8 * 60000,      // Google closes one after 10 min: a new one before that, between two turns
    beatMs: 50000,          // a tiny silence so that a waiting one isn't closed (2 min without a word)
    openMs: 3 * 60000,      // a turn left open with nothing in it (measured to 150 s): a new line after that
    wordsMs: 1800,          // his turn is over and some of its words came: the final ones are waited for this long
    sameMs: 900,            // … when it is what he said just before: they hardly ever come
    noneMs: 1300,           // its sound goes as he speaks and not a word showed for so long: nobody speaks in it (the first word shows after 0.6-1.2 s; a job's own `wait` instead: a far voice took 2.5)
    dropMs: 900,            // the final words of a turn nobody needs any more, while another turn waits for them
    proveMs: 3000,          // a word of ours, sent to see whether the line writes at all, didn't come back (0.5-1.4 s, measured)
    setupMs: 5000, tries: 2, restMs: [2000, 10000, 60000, 300000] };
  const b64 = (pcm) => { const u = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };

  const clean = (t) => String(t || "").replace(/\s+/g, " ").trim();
  // Google's line writes its own thoughts after his words now and then («…. * *Context:* The user is asking…», twice in one talk of Dec 23: she read
  // them out loud), and names what is no word («noise»): neither is his. An Egyptian sentence has no star in it
  const OWN = /\*|\b(?:the user|the speaker|constraint|transcri\w+)\b/i, NOWORD = /[\[(<]?\b(?:noise|silence|inaudible|unintelligible|applause|laughter)\b[\])>]?/gi;
  const his = (t) => { const s = String(t || "").replace(NOWORD, " "), i = s.search(OWN); return i < 0 ? s : s.slice(0, i); };
  /** the letters alone, one way of writing each */
  const bare = (t) => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
  /** her own kept «أيوه؟ أنا هنا.» (kept.js), said while this turn goes to Google, comes back through the room and is written like his words (Dec 23, 14:56: her sentence, and he had «said» it):
   *  j.echo = its words, j.echoTill = by when the last of them is written. Till then two and more of them in their order are hers, and one of them (or a scrap) when there is nothing else. What was
   *  hers stays out of that turn at Google for as long as it is open (j.hers: where it stood); whatever he says after that is his own, though it be her very words («أنا هنا يا فريدة») */
  const SCRAP = /^(?:ا?يوه|ايوا|ايه|اه|ها|هاه|اي|نعم|انا|اهو|هنا|يا)$/;
  function notHers(j, t) {
    if (!j.echo || !t) return t; const e = j.echo, l = t.split(" "), w = l.map(bare), near = (a, b) => a === b || (a.length > 3 && b.length > 3 && Math.abs(a.length - b.length) < 2 && (begins(a, b) || begins(b, a)));
    if (Date.now() < j.echoTill) {
      j.hers = []; for (let i = 0; i < l.length;) { let m = 0; for (let k = 0; k < e.length; k++) { let x = 0; while (i + x < l.length && k + x < e.length && near(w[i + x], e[k + x])) x++; m = Math.max(m, x); } if (m >= (j.echoMin || 2)) j.hers.push([i, w.slice(i, i + m)]); i += Math.max(1, m); }
      if (!j.echoMin) {   // (she speaks on softly, talk.js softEcho: a child's one word that is also hers («وردة») is the child's)
      const left = w.filter((x, i) => x && !j.hers.some((r) => i >= r[0] && i < r[0] + r[1].length)); if (left.length === 1 && (j.hers.length ? SCRAP.test(left[0]) : e.some((x) => near(left[0], x)))) j.hers = [[0, w]];
      }
    }
    const out = l.slice(); for (const r of j.hers || []) for (let i = 0; i <= Math.min(r[0] + 2, l.length - r[1].length); i++) if (r[1].every((x, k) => out[i + k] != null && near(w[i + k], x))) { out.fill(null, i, i + r[1].length); break; }
    return out.filter((x) => x != null).join(" ");
  }
  /** does b begin with a, but for a letter or two? */
  function begins(b, a) {
    if (!a || b.length < a.length - 1) return false; let i = 0, k = 0, bad = 0;
    while (i < a.length && k < b.length) { if (a[i] === b[k]) { i++; k++; } else { bad++; if (a[i + 1] === b[k]) i++; else if (a[i] === b[k + 1]) k++; else { i++; k++; } } }
    return bad + Math.max(0, a.length - i - 1) <= (a.length < 4 ? 0 : Math.max(1, a.length * .12));
  }
  // the messages come as bytes and are read here and now, in their order (a Blob is read by another process of this WebView, each in its own time)
  const DEC = typeof TextDecoder === "undefined" ? null : new TextDecoder(), read = (d) => (typeof d === "string" ? d : DEC ? DEC.decode(d) : "");
  /** o: key() · setup() → {inputAudioTranscription, …} · frames(a, b) → Int16Array · oldest() / now() → the oldest / newest frame ·
   *  onHint(job, text): his words so far, the last ones may still change · onDone(job, text): the final ones, "" = nobody
   *  spoke · onFail(job, why): no way to write this turn · log(line) · word() → Int16Array or null: a short clip of ours with words in it */
  class Scribe {
    constructor(o) {
      this.o = o; this.ws = null; this.ready = false; this.wants = false; this.jobs = []; this.cur = null;
      this._fresh();
      this.at = 0; this.sentAt = 0; this.restTo = 0; this.fails = 0; this.tries = 0; this.quota = false; this.seq = 0; this.wordBad = 0; this.wordMs = -1;
      this.made = 0; this.lost = 0; this.late = 0; this.ms = []; this.ups = []; this.upMax = 0; this.code = "-";   // for her heartbeat: sessions, broken ones, turns whose final words never came, how long those took, why the last one broke
    }
    /** a new line: no turn is open at Google (on), none was left open with no words in it (idle, since noneAt), it is not known to write
     *  (spoke), these were its last final words (said), and it is still good (tired = the next turn gets a new one) */
    _fresh() { this.on = false; this.idle = null; this.noneAt = 0; this.spoke = false; this.said = ""; this.wasHint = ""; this.saidAt = 0; this.tired = false; }
    /** it can't write now: his turns go to a voice that hears by itself (talk.js) */
    get down() { return this.fails >= 2 && Date.now() < this.restTo; }

    // ---- the line
    open() {
      if (this.ws) return; const key = this.o.key(); if (!key) return;
      let ws; try { ws = new WebSocket(URL0 + encodeURIComponent(key)); } catch (e) { return this._broke(this.ws, "no socket"); }
      this.ws = ws; this.ready = false; this._fresh(); this.made++; this.at = this.sentAt = Date.now(); if (DEC) ws.binaryType = "arraybuffer";
      ws.onopen = () => { try { ws.send(JSON.stringify({ setup: Object.assign({ model: "models/" + C.model, generationConfig: { responseModalities: ["TEXT"] },
        realtimeInputConfig: { automaticActivityDetection: { disabled: true } } }, this.o.setup()) })); } catch (e) { this._broke(ws, "setup"); } };
      ws.onmessage = (ev) => {
        if (ws !== this.ws) return;
        let m; try { m = JSON.parse(read(ev.data)); } catch (e) { return; }
        this._got(m);
      };
      ws.onclose = (e) => this._broke(ws, (e && (e.code + " " + (e.reason || ""))) || "closed");
      ws.onerror = () => {};
    }
    shut() { const ws = this.ws; this.ws = null; this.ready = false; this._fresh(); if (ws) { try { ws.onclose = null; ws.close(); } catch (e) {} } }
    _broke(ws, why) {
      if (ws !== this.ws) return;
      const was = this.ready, now = Date.now(), quiet = this.idle, at = this.noneAt, ours = this.jobs.some((j) => j.pcm), mute = this.wordBad > 1;
      this.ws = null; this.ready = false; this._fresh(); this.quota = /quota|exhaust|429|limit/i.test(why);
      this.jobs = this.jobs.filter((j) => !j.pcm && !j.dropped);
      if (ours && was && quiet && !quiet.dropped && now - at < 8000) { quiet.was = true; this.jobs.unshift(quiet); }   // it never wrote at all: what was taken for a cough on it goes again on a new one
      if (this.jobs.length || !was || ours) {
        this.lost++; this.fails++; this.code = this.quota ? "q" : (String(why).match(/^\d+/) || [String(why).replace(/\W+/g, "").slice(0, 5) || "x"])[0];
        this.restTo = now + (this.quota ? 60000 : mute ? Math.min(300000, 15000 * Math.pow(2, this.wordBad - 1)) : C.restMs[Math.min(this.fails, C.restMs.length) - 1]); if (mute) this.fails = Math.max(2, this.fails); this.o.log && this.o.log("her ears at Google broke (" + String(why).slice(0, 80) + ")");
      }
      if (!this.jobs.length) return;   // nobody waits: tick() opens the next one
      this._again();
      if (this.quota || mute || ++this.tries >= C.tries) return this._giveUp(why);
      this.open();
    }
    /** the turns that wait go again, from their first frames */
    _again() { for (const j of this.jobs) { j.sent = j.from; j.began = j.closed = j.same = false; j.own = false; j.bornAt = j.flowAt = j.runAt = j.allAt = j.at = j.newAt = j.newN = 0; j.hint = j.text = ""; } }
    _giveUp(why) { const l = this.jobs; this.jobs = []; this.cur = null; this.fails = Math.max(2, this.fails); this.restTo = Math.max(this.restTo, Date.now() + 10000); for (const j of l) if (!j.was) this.o.onFail(j, String(why || "")); }
    _send(m) { try { if (this.ready && this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(m)); this.sentAt = Date.now(); return true; } } catch (e) {} return false; }
    _sound(pcm) { return this._send({ realtimeInput: { audio: { data: b64(pcm), mimeType: "audio/pcm;rate=16000" } } }); }
    /** several times a second: is one needed, is it old, do the final words take too long? */
    tick(want) {
      const now = Date.now(); this.wants = !!want;
      if (this.ws && !this.ready && now - this.at > C.setupMs) { const ws = this.ws; try { ws.onclose = null; ws.close(); } catch (e) {} this._broke(ws, "setup: no answer"); }
      if (this.jobs.length) return this._late(now);
      if (!want) { if (this.ws) this.shut(); return; }
      if (!this.ws) { if (now >= this.restTo) this.open(); return; }
      if (!this.ready) return;
      if (this.tired || now - this.at > C.lifeMs || (this.idle && now - this.noneAt > C.openMs)) { this.shut(); this.open(); return; }
      if (!this.spoke && this.noneAt && now - this.noneAt > 1500 && this._prove()) return;
      if (now - this.sentAt > C.beatMs) this._sound(new Int16Array(1600));
    }
    /** a turn with no words on a line that never wrote one (or he was loud in it): the room or the line? A word of ours goes into it: it
     *  comes back written, or the line is a dead one and what was said goes to a new one */
    _prove() {
      const pcm = this.o.word ? this.o.word() : null; if (!pcm || !pcm.length) return false;
      this.jobs.unshift(Object.assign(this._job(0), { pcm })); this.push(this.o.now()); return true;
    }

    // ---- his turns
    _job(from) { return { id: ++this.seq, from, to: null, sent: from, began: false, bornAt: 0, closed: false, same: false, wait: 0, flowAt: 0, runAt: 0, allAt: 0, hint: "", hintAt: 0, newAt: 0, newN: 0, lagN: 0, text: "", at: 0 }; }
    /** a turn starts at that frame */
    begin(from) { if (this.tired && !this.jobs.length && this.ws) this.shut();   // (that line still owes an old turn's words: they aren't this one's)
      for (const x of this.jobs) if (x.to == null && !x.pcm) x.to = Math.max(x.sent, from);   // (only the newest one is open: an older one left open would hold up every one behind it for good)
      const j = this._job(from); this.jobs.push(j); this.cur = j; this.tries = 0; if (!this.ws) this.open(); return j; }
    /** build 87 (Dec 23, children in the room: a noise in bursts): that piece of his turn goes on. Nothing of it is written yet, so what comes now is more of it, in the same open turn at Google, at
     *  once. (Till then each burst was a job of its own that waited 1.3-2.6 s for the one before it to be given up, and what he said behind them waited for them all.) → false: it can't, begin a new one */
    more(j, from) {
      if (!j || j.pcm || j.dropped || j.closed || j.hint || j.text || j.spoken) return false;
      if (this.idle === j && this.on && !this.jobs.length && !this.tired) { this.idle = null; j.was = false; this.jobs.push(j); } else if (this.jobs[this.jobs.length - 1] !== j) return false;
      if (j.to != null && j.sent >= j.to) j.sent = Math.max(j.sent, from || 0);
      j.to = null; j.allAt = 0; if (j.flowAt) j.runAt = Date.now(); this.cur = j; return true;
    }
    /** the newest frame is n: what is new of his turn goes (all that waited, if the line came late). → frames sent now */
    push(n) {
      const j = this.jobs[0]; let k = 0; if (!this.ready || !j || j.closed) return 0;
      if (!j.began) { if (!this.on) { if (!this._send({ realtimeInput: { activityStart: {} } })) return 0; j.bornAt = Date.now(); } else if (this.idle && this.idle.echo && !j.echo) { j.echo = this.idle.echo; j.echoTill = this.idle.echoTill; j.hers = this.idle.hers; } j.began = this.on = true; if (!j.pcm) this.idle = null; }
      if (j.pcm) { for (let i = 0; i < j.pcm.length; i += 8000) if (!this._sound(j.pcm.subarray(i, i + 8000))) return 0; this._end(j); return 0; }
      const to = j.to == null ? n : Math.min(n, j.to); if (j.sent < this.o.oldest()) j.sent = this.o.oldest();
      while (j.sent < to) {
        const left = to - j.sent, m = j.to == null && left < 5 ? 0 : left > 30 ? 25 : Math.min(5, left); if (!m) break;   // behind: bigger bites
        if (!this._sound(this.o.frames(j.sent, j.sent + m))) return k;
        j.sent += m; k += m;
      }
      if (!j.flowAt && j.to == null && to - j.sent < 10) j.flowAt = Date.now();   // its sound goes as he speaks from here on
      if (j.to != null && j.sent >= j.to) { if (!j.allAt) j.allAt = Date.now(); if (j.hint || j.text || j.spoken) this._end(j); }
      return k;
    }
    /** Google is told that the turn is over: only one with words in it (see the top; j.spoken: her name was heard in it, so there are, and it is closed at
     *  once: 24 real phrases sent whole and closed at once came back whole in 0.7-1.25 s) */
    _end(j) {
      if (j.closed || !this._send({ realtimeInput: { activityEnd: {} } })) return;
      j.closed = true; this.on = false; j.at = Date.now(); j.same = this._same(j);
    }
    /** what he says is what he said just before, or its end again («فريدة الساعة كام» … «الساعة كام»)? */
    _same(j) {
      const h = bare(j.hint), l = this.said.split(" "); if (!h) return false; if (begins(bare(this.said), h)) return true;
      for (let k = l.length - 1; k > 0; k--) { const w = bare(l.slice(k).join(" ")); if (w.length > h.length + 1) break; if (w.length >= h.length - 1 && begins(w, h)) return true; }
      return false;
    }
    /** its sound has gone out for a while and not a word of it shows */
    _still(j, now, ms) { const t = j && (j.runAt || j.flowAt || (j.allAt ? j.allAt - 200 : 0)); return !!t && !j.hint && !j.text && !j.closed && this.ready && this.jobs[0] === j && now - t > (ms || j.wait || C.noneMs); }
    /** the turn that goes on now: is there nobody speaking in it? (ms: a far voice's first word takes longer) */
    mum(j, ms) { return this._still(j, Date.now(), ms); }
    /** nobody spoke in it: it stays open at Google, what he says next goes on in it. (loudMs, talk.js: somebody was loud in it) */
    _none(j) { this.jobs = this.jobs.filter((x) => x !== j); this.idle = j; this.noneAt = Date.now(); if (j.loudMs >= 800) this.spoke = false; if (this.jobs.length) this.push(this.o.now()); }
    /** his turn is over at frame n (its words: the job's `text`, or its `hint` till then). → true = nobody spoke in it: over at once */
    end(n) {
      const j = this.cur; if (!j) return false; j.to = n; this.cur = null; this.push(n);
      if (!this._still(j, Date.now())) return false;
      this._none(j); return true;
    }
    /** that turn is nobody's and the talk goes on without it: it stays open at Google, what he says next goes on in it */
    leave(j) {
      if (this.cur === j) this.cur = null; if (!this.jobs.includes(j)) return; j.to = j.sent; j.allAt = j.allAt || Date.now();
      if (j.hint || j.text) this._end(j); else if (j.closed) return; else if (j.began) this._none(j); else this.jobs = this.jobs.filter((x) => x !== j);   // (closed: its final words are on their way, and a turn begun before they are here is never written: the next one waits)
    }
    /** nothing of these turns is waited for any more (the talk closed, or the call wasn't for her). The line stays */
    drop() {
      this.cur = null; const l = this.jobs; this.jobs = [];
      for (const j of l) {
        if (j.pcm) { this.jobs.push(j); continue; }
        if (!j.began) continue;
        j.dropped = true; j.to = j.sent; j.allAt = j.allAt || Date.now(); if (j.hint || j.text) this._end(j);
        if (j.closed) this.jobs.push(j); else { this.idle = j; this.noneAt = Date.now(); }   // closed: its final words are on their way, the next turn waits for them, nobody hears of them
      }
    }

    // ---- what comes back
    _got(m) {
      if (m.setupComplete) { const k = Date.now() - this.at; this.ups.push(k); if (this.ups.length > 9) this.ups.shift(); this.upMax = Math.max(this.upMax, k); this.ready = true; this.at = Date.now(); this.fails = 0; this.restTo = 0; this.quota = false; if (this.jobs.length) this.push(this.o.now()); return; }
      if (m.goAway) { if (this.jobs.length) this.tired = true; else { this.shut(); if (this.wants) this.open(); } return; }
      const sc = m.serverContent; if (!sc) return;
      let hint = clean(his(sc.interimInputTranscription && sc.interimInputTranscription.text)); const text = sc.inputTranscription && sc.inputTranscription.text;
      if (hint && !this.jobs.length && this.idle && this.on) { const i = this.idle; this.idle = null; i.was = !i.dropped; this.jobs.push(i); }   // words after all: closed now, its final ones come
      const j = this.jobs[0]; if (!j) return;
      if (hint && !j.hint && j.bornAt && Date.now() - j.bornAt < 250 && Date.now() - this.saidAt < 3500 && (begins(bare(this.said), bare(hint)) || begins(this.wasHint, bare(hint)))) hint = "";   // the words of the turn before it, on their way when this one began: no word is written that soon (they were asked twice in one sentence)
      if (hint || text) { this.spoke = true; this.wordBad = 0; }
      const h = hint ? notHers(j, clean(j.text + " " + hint)) : "";
      if (h) {
        j.hintAt = Date.now(); if (h !== j.hint) { if (!j.hint) j.lagN = j.flowAt ? Math.round((j.hintAt - (j.runAt || j.flowAt)) / 20) : 0; j.hint = h; j.newAt = j.hintAt; j.newN = j.sent; if (!j.dropped && !j.pcm) this.o.onHint(j, h); }   // it comes again and again, also with nothing new in it
        if (j.closed) j.same = this._same(j); else if (j.allAt) this._end(j);   // (they go on coming after its end, till the final ones)
      }
      if (text) {
        if (!j.own) { const t = his(text); j.own = OWN.test(text); j.text = clean(j.text + " " + t); }   // (what comes after its own thoughts is more of them)
        if (j.closed) { if (!j.text) j.text = j.hint; this._done(j); }
      }
    }
    /** its final words are here (late = they never came: the ones so far count) */
    _done(j, late) {
      const now = Date.now(); this.jobs = this.jobs.filter((x) => x !== j);
      this.wasHint = bare(j.hint); this.saidAt = now; if (j.pcm) { this.wordMs = now - j.at; this.said = j.text; this.idle = null; }
      else {
        if (late) { j.text = j.hint || j.text; this.said = j.text; this.tired = true; if (!j.same) this.late++; }   // what comes next would get this one's words too, or none: a new line
        else { this.ms.push(now - j.at); if (this.ms.length > 12) this.ms.shift(); j.text = this._whole(j); this.said = j.text; }
        if (!j.dropped) { j.text = notHers(j, j.text); this.o.onDone(j, j.text); }
      }
      if (!this.jobs.length) return;
      if (this.tired) { this.shut(); this._again(); this.open(); return; }
      this.push(this.o.now());   // the turn that waited for this one's words
    }
    /** Google leaves out of a turn's final words what the one before it ended with, when he starts with just that («يا فريدة»، then
     *  «يا فريدة الساعة كام» → «، الساعة كام»: measured 9 of 9). The words so far have it: it is put back */
    _whole(j) {
      const h = bare(j.hint), t = bare(j.text), l = this.said.split(" ").filter(bare); if (!h) return j.text;
      for (let k = 0; k < l.length; k++) {   // the longest end of the one before that this one starts with
        const x = l.slice(k).join(" "), w = bare(x); if (w.length < 3) break; if (!begins(h, w)) continue;
        const all = clean(x.replace(/[\s،,.!؟?]+$/, "") + " " + j.text.replace(/^[\s،,.!؟?]+/, ""));
        return !begins(t, w) && Math.abs(bare(all).length - h.length) < Math.abs(t.length - h.length) ? all : j.text;
      }
      return j.text;
    }
    /** what waits too long: a turn with no words, final words that don't come, our own word on a dead line */
    _late(now) {
      const j = this.jobs[0]; if (!this.ready) { if (!this.ws && now >= this.restTo) this.open(); return; }
      if (j.pcm) {
        if (!j.closed || now - j.at < C.proveMs) return;
        this.wordBad++; const ws = this.ws; try { ws.onclose = null; ws.close(); } catch (e) {}
        return this._broke(ws, "mute: never a word from it");   // two in a row: Google writes nothing at all now, a voice that hears by itself takes over for a while (down)
      }
      if (!j.closed) { if (j.allAt && j.spoken) return this._end(j); if (j.to != null && this._still(j, now)) { this._none(j); if (!j.was && !j.dropped) this.o.onDone(j, ""); } return; }
      if (now - j.at >= (j.same ? C.sameMs : j.dropped && this.jobs.length > 1 ? C.dropMs : C.wordsMs)) this._done(j, true);
    }
    /** how long this line takes to open (ms, the middle one of the last nine) */
    upMs() { const s = this.ups.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : -1; }
    /** her heartbeat: sessions.broken.late.how long the final words took (ms, the middle one).why the last one broke.how long our own word took */
    beat() { const s = this.ms.slice().sort((a, b) => a - b); return [this.made, this.lost, this.late, s.length ? s[Math.floor(s.length / 2)] : -1, this.code, this.wordMs].join(".").slice(0, 24); }
  }
  root.FaridaScribe = Scribe; Scribe.C = C;
})(typeof window !== "undefined" ? window : globalThis);
