// node farida/tests/ear_test.js: her ear (ear.js, build 78). He said, Dec 23: «لما فريده تسمع اسمها تعمل علامه ودن كانها بتحاول تسمع الكلام
// اللي هيتقالها». When it is there, when it isn't. How it looks and where it sits: eyes_ui.js (the real page).
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), code = fs.readFileSync(path.join(__dirname, "..", "app", "src", "main", "assets", "ear.js"), "utf8");
const bad = []; let n = 0, now = 1e12; const eq = (a, b, t) => { n++; if (a !== b) bad.push(t + ": " + JSON.stringify(a) + ", not " + JSON.stringify(b)); };
const w = { Talk: { S: {} }, Face: { state: "idle" }, Ears: { level: .001, floor: .01, speaking: false }, Fx: { playing: [] }, FaridaMoves: { list: { kiss: {} } }, setTimeout: () => 0, clearTimeout() {}, console }; w.window = w;
vm.createContext(w); vm.runInContext("Date.now = () => __t()", Object.assign(w, { __t: () => now })); vm.runInContext(code, w, { filename: "ear.js" });
const E = w.EarSign, S = w.Talk.S, st = (o, face) => { for (const k in S) delete S[k]; Object.assign(S, { state: "idle", awake: false, hunch: null, answers: 0, answers0: 0, turn: null }, o); w.Face.state = face || "idle"; return E.want(); };

eq(st({}), "", "nobody called her");
// her name
E.look(true); eq(st({ hunch: { shown: true } }), "ear", "maybe her name, in a quiet home: at once"); eq(st({}), "ear", "the talk opens in a moment"); now += 1600;
eq(st({}), "", "not her name after all: gone"); eq(st({ hunch: { shown: false } }), "", "maybe her name in a TV's talk: nothing yet"); eq(st({ hunch: { shown: false, sure: "nas" } }), "ear", "sure now (silent: she writes his words down): the ear");
E.look(true); eq(st({ state: "opening", awake: true }, "idle"), "ear", "the line opens"); eq(st({ state: "open", awake: true }, "attentive"), "ear", "she waits for his words"); now += 6000; eq(st({ state: "open", awake: true, turn: {} }, "attentive"), "ear", "he talks");
eq(st({ state: "open", awake: true }, "thinking"), "", "he stopped, she thinks: no ear"); eq(st({ state: "open", awake: true }, "speaking"), "", "she speaks: no ear");
eq(st({ state: "open", awake: true, answers: 1 }, "attentive"), "calm", "after her answer: a small one, go on without her name"); eq(st({ state: "open", awake: true, answers: 1, turn: {} }, "attentive"), "ear", "he goes on: the hand too");
eq(st({ state: "open", awake: true, answers: 4, answers0: 4 }, "attentive"), "ear", "a new talk after four answers in others"); now += 40000; eq(st({ state: "open", awake: true, answers: 4, answers0: 4 }, "attentive"), "calm", "called long ago and nothing said: small");
eq(st({ state: "open", awake: false, gated: true }, "idle"), "", "a line that only listens for her name: nothing");
// what keeps it away
const talk = { state: "open", awake: true, turn: {} };
w.FaridaAsleep = true; eq(st(talk, "attentive"), "", "his power button"); w.FaridaAsleep = false; w.FaridaRec = {}; eq(st(talk, "attentive"), "", "her name is being recorded"); w.FaridaRec = null; eq(st(Object.assign({ test: {} }, talk), "attentive"), "", "a self test");
w.FaridaMeet = { on: true }; eq(st(talk, "attentive"), "", "a meeting"); w.FaridaMeet = null; w.Fx.playing = [{ name: "kiss" }]; eq(st(talk, "attentive"), "", "one of her moves has the place"); w.Fx.playing = [{ name: "drop" }]; eq(st(talk, "attentive"), "ear", "a small look of hers doesn't"); w.Fx.playing = [];
// no internet: her own house writes his words down once he stops
E.look(true); now += 3000; w.Ears.speaking = true; eq(st({ netDown: true }), "ear", "no internet, he talks: the ear stays till he stops"); w.Ears.speaking = false; eq(st({ netDown: true }), "", "he stopped"); eq(st({}), "", "with it: the usual");
// her mic is closed by hand (build 79): crossed out whatever she does, by day asleep too; not in the dark, not with her screen off
w.Ears.muted = true; eq(st({}), "shut", "mic closed: the crossed ear"); eq(st(talk, "attentive"), "shut", "in a talk she started too"); eq(st({ hunch: { sure: "nas" } }), "shut", "never the open ear"); w.Fx.playing = [{ name: "kiss" }]; eq(st({}), "shut", "one of her moves doesn't take it away"); w.Fx.playing = [];
eq(st({ asleep: true }), "shut", "asleep by day"); w.Lamp = { dark: true }; eq(st({ asleep: true }), "", "asleep in the dark: nothing shines"); eq(st({}), "", "the lamp is off because her eyes fell asleep by themselves"); w.Lamp = { dark: false };
w.FaridaPlug = { night: () => true }; eq(st({ asleep: true }), "", "asleep at night"); w.Face.sleeping = true; eq(st({}), "", "her eyes closed at night"); w.Face.sleeping = false; eq(st({}), "shut", "awake at night"); w.FaridaPlug = null;
w.FaridaAsleep = true; eq(st({}), "", "her screen is off");
{ // hidden for a while, the mic still closed: it comes back by itself, nobody has to call it
  let next = null; w.setTimeout = (f, ms) => { next = ms === 900 ? f : next; return 7; }; E.look(true); eq(E.S.last, "", "hidden with her screen"); eq(typeof next, "function", "and she keeps looking"); w.FaridaAsleep = false; { const f = next; next = null; f(); } eq(E.S.last, "shut", "his power button again: it is back");
  eq(typeof next, "function", "still looking"); w.Lamp = { dark: true }; { const f = next; next = null; f(); } eq(E.S.last, "", "her sleep's dark"); w.Lamp = null; next && next(); eq(E.S.last, "shut", "morning: it is back"); next = null; now += 5000; w.Ears.muted = false; E.look(); eq(E.S.last, "", "opened: gone at once"); eq(next, null, "and no looking any more"); w.setTimeout = () => 0; }
eq(st({}), "", "opened: gone");
// his voice
w.Ears.level = .001; eq(E.level(), 0, "quiet: no words fly"); w.Ears.level = .2; w.Ears.speaking = true; n++; if (!(E.level() > .6)) bad.push("loud: " + E.level()); w.Ears = null; eq(E.level(), 0, "no mic: no error");
// broken things around it never throw out of it
w.Talk = null; eq(E.want(), "", "no talk part"); w.Face = null; E.look(true); eq(E.want(), "", "no face");
console.log(bad.length ? bad.map((x) => " - " + x).join("\n") + "\n" + bad.length + " of " + n + " failed" : "no errors (" + n + " checks)"); process.exit(bad.length ? 1 : 0);
