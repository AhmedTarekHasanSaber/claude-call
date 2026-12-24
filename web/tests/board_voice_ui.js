// Dec 24 (he gave a star in a call and nothing reached the board): stars_board in a call. Plans and answers, word for word
// where they matter: «اتضافت» only after the NAS answered; «عشان إيه؟» asked once; remove by kind / by its reason / the last.
const fs = require('fs'), vm = require('vm');
const ctx = { window: {}, console }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../app/voice-core.js', 'utf8'), ctx);
const FV = ctx.window.FaridaVoice, errs = [];
const B = { name: 'Kid', star: 2, x: 1, items: [{ id: 'a', k: 'star', why: 'ساعدت ماما', at: 1 }, { id: 'b', k: 'x', why: 'زعقت لأخوها', at: 2 }, { id: 'c', k: 'star', why: 'خلصت الواجب', at: 3 }] };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) errs.push(m + ': ' + JSON.stringify(a)); };
let p = FV.boardPlan(null, { action: 'add', kind: 'star', why: 'بتسمع الكلام' }); eq(p.op, { op: 'farida_board_add', k: 'star', why: 'بتسمع الكلام' }, 'add');
p = FV.boardPlan(null, { action: 'add', kind: 'star' }); if (!p.ask || p.op) errs.push('no reason: must ask once');
p = FV.boardPlan(null, { action: 'add', kind: 'star' }, true); eq(p.op && p.op.why, 'من غير سبب', 'asked already: added anyway');
p = FV.boardPlan(B, { action: 'remove', kind: 'x' }); eq(p.op, { op: 'farida_board_del', iid: 'b' }, 'remove the X');
p = FV.boardPlan(B, { action: 'remove', kind: 'star' }); eq(p.op, { op: 'farida_board_del', iid: 'c' }, 'remove the last star');
p = FV.boardPlan(B, { action: 'remove', why: 'بتاع ماما' }); eq(p.op, { op: 'farida_board_del', iid: 'a' }, 'remove by its reason');
p = FV.boardPlan(B, { action: 'remove', why: 'الكورة' }); if (p.op || !/مالقيتش/.test(p.say)) errs.push('a reason not on the board must not delete anything');
p = FV.boardPlan({ items: [] }, { action: 'remove', kind: 'x' }); if (p.op) errs.push('nothing to remove');
p = FV.boardPlan(B, { action: 'count' }); if (!/Kid عندها ٢ نجوم و١ إكس/.test(p.say) || !/ساعدت ماما/.test(p.say)) errs.push('count: ' + p.say);
p = FV.boardPlan(B, { action: 'remove', why: 'الإكس بتاع الزعيق لأخوها' }); eq(p.op, { op: 'farida_board_del', iid: 'b' }, 'remove the X by its reason (stop words, ال)');
p = FV.boardPlan({ items: [{ id: 'm', k: 'x', why: 'ضربت أخوها', at: 1 }] }, { action: 'remove', why: 'الضرب' }); eq(p.op, { op: 'farida_board_del', iid: 'm' }, 'a word root finds it');
p = FV.boardPlan({ items: [{ id: 'm', k: 'star', why: 'رتبت أوضتها', at: 1 }, { id: 'n', k: 'star', why: 'رتبت لعبها', at: 2 }] }, { action: 'remove', why: 'رتبت' }); if (p.op || !/أكتر من واحدة/.test(p.say)) errs.push('a tie must ask which: ' + JSON.stringify(p));
if (!/مليانة/.test(FV.boardError(new Error('اللوحة مليانة الأسبوع ده'))) || !/البيت ماردش/.test(FV.boardError(new Error('مش لاقي الـ NAS دلوقتي')))) errs.push('errors said as they are');
const r = FV.boardResult({ op: { op: 'farida_board_add', k: 'star', why: 'x' } }, Object.assign({}, B, { star: 3 }));
if (!/^✓ النجمة اتضافت/.test(r) || !/٣ نجوم/.test(r)) errs.push('result: ' + r);
if (!/ماتعملتش/.test(FV.boardResult({ op: { op: 'farida_board_add', k: 'star' } }, null))) errs.push('no answer must not say done');
if (!/ماتعملتش/.test(FV.boardError(new Error('x'))) || /✓/.test(FV.boardError(new Error('x')))) errs.push('error must not say done');
const decl = ctx.window.FaridaVoice.DIAL_TOOLS[0].functionDeclarations.find((d) => d.name === 'stars_board');
if (!decl) errs.push('stars_board not a call tool');
console.log(errs.join('\n') || 'no errors');
