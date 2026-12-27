// his_test.js: what is his alone (his.js, build 141), in a made-up house. node farida/tests/his_test.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = fs.readFileSync(path.join(__dirname, "../app/src/main/assets/his.js"), "utf8");
let bad = 0, n = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log("FAIL " + t); } };
function home(o) {
  const now = Date.now(), win = {
    FaridaPlug: { lastSeen: () => (o.him == null ? 0 : now - o.him), present: () => (o.others || []).map((a) => ({ who: "known", pid: "k", last: now - a })) },
    Faces: { people: [{ id: "me", role: "owner" }, { id: "kid", role: "family" }], S: { tracks: (o.tracks || []).map((pid) => ({ pid })) } },
    FaridaVoices: o.v === undefined ? undefined : { whose: () => o.v, pending: () => !!o.pend && Date.now() - now < o.pend }, FaridaCar: { on: !!o.car } };
  vm.runInNewContext(SRC, { window: win, Date, setTimeout }); return win.FaridaHis;
}
(async () => {
  for (const [o, a, b, t] of [
    [{ him: 2000 }, true, true, "he alone"], [{}, false, false, "nobody seen"], [{ others: [1000] }, false, false, "a child alone"], [{ him: 2000, others: [1000] }, false, false, "both, the voice unknown"],
    [{ him: 2000, tracks: ["kid"] }, false, false, "her eyes follow a child beside him"], [{ him: 40000 }, false, false, "he stepped out of the picture"], [{ him: 90000 }, false, false, "long gone"],
    [{ him: 2000, others: [1000], v: { id: "me" } }, false, true, "both, his voice"], [{ him: 2000, v: { id: "kid" } }, true, false, "he in front, his child's voice"], [{ him: 2000, v: { kid: true } }, true, false, "he in front, some child's voice"],
    [{ v: { id: "me" } }, false, true, "his voice, not seen"], [{ others: [1000], car: true }, true, true, "his car: its own rules"] ]) {
    const H = home(o); ok(H.alone() === a, t + ": alone"); ok(H.asks({}) === b, t + ": asks"); ok((await H.asked({})) === b, t + ": asked"); }
  ok(home({ him: 1000 }).news({}) && !home({ him: 1000, v: { kid: true } }).news({}) && !home({ him: 1000, v: { id: "kid" } }).news({}) && !home({ him: 1000, others: [500] }).news({}), "the house's own news: he alone, no other voice");
  const slow = home({ him: 1000, v: {}, pend: 300 }), t0 = Date.now(); await slow.asked({}); ok(Date.now() - t0 >= 250, "the voice's answer is waited for");
  const H = home({});
  for (const t of ["النت النهارده 1.5 جيجا", "خط الإنترنت الأول فصل", "مين متوصل دلوقتي", "فيه مشاكل في البيت", "14 جهاز متصلين", "الأجهزة كلها شغالة", "خط We فصل", "الراوتر اتصلح", "مين على الشبكة؟", "الواي فاي وقع", "the router is back", "استهلاكنا كام", "بالنت"]) ok(H.priv(t), "his: " + t);
  for (const t of ["التلفزيون اشتغل", "الدفاية اتطفت", "بنتي نتيجتها حلوة", "الجو حلو", "حد على الباب"]) ok(!H.priv(t), "anybody's: " + t);
  ok(H.asksPriv("مين بيسحب نت كتير") && H.asksPriv("النت شغال ولا لأ") && !H.asksPriv("اقطعي النت عن التابلت") && !H.asksPriv("شغلي التلفزيون") && !H.asksPriv("اعملي ريستارت للراوتر") && !H.asksPriv("امنعي النت عن التابلت"), "a question about it, not an order");
  for (const t of ["اقطعي النت عن التابلت", "رجعي النت للتلفزيون", "اعملي ريستارت للراوتر", "restart the router", "افصلي الواي فاي"]) ok(H.netOrder(t), "his to order: " + t);
  for (const t of ["شغلي التلفزيون", "اطفي النور", "اطفي الأجهزة كلها", "شغلي يوتيوب"]) ok(!H.netOrder(t), "anybody's order: " + t);
  ok(H.clean(["عندنا خطين نت", "بيحبوا الكشري"]).join() === "بيحبوا الكشري", "her setup holds nothing of it");
  const talk = fs.readFileSync(path.join(__dirname, "../app/src/main/assets/talk.js"), "utf8"), html = fs.readFileSync(path.join(__dirname, "../app/src/main/assets/index.html"), "utf8");
  ok(html.includes('src="his.js"') && html.indexOf('src="his.js"') < html.indexOf('src="talk.js"'), "it is there before her talk"); ok((talk.match(/His1\.no\(\)/g) || []).length === 3 && (talk.match(/His1\.noOrder\(\)/g) || []).length === 2, "the tools ask");
  console.log(bad ? bad + " of " + n + " failed" : "no errors (" + n + " checks)"); process.exit(bad ? 1 : 0);
})();
