# الموبايل: المكالمات

## من «Internet lines and plans» في الدفتر القديم
- A call he couldn't take, again from «السجل» (Dec 25, «من السجل لما اضغط على اي مكالمه ما تردش عليها او فائتها او كنسلتها … اعرف
  اتواصل تاني بخصوص نفس القصه»): a tap on any call in the log → «كلّمني تاني: كانت عن إيه؟» → a call (`#call-back`, the question
  kept in the log entry's `cb`) where the voice starts «أيوه، كنت بكلمك عشان…» with the topic and what it needs from him, and goes
  on as if it called (`FV.callbackLogNote`, how long ago said). It never touches the phone's queue (no endCall, nothing rings over
  it); his late answer goes to the house as a request with the question, and to Claude too if it still waits. Test `callback_ui.js`.

## Calls
- ONE CALLER PER CONVERSATION, ONLY FARIDA RINGS (he said Dec 27 «بيجيلي مكالمات كتيره اوي من نفس ال chat conversation. المفروض اللي
  يكلمني فريده فقط مش اي محادثه تانيه علي كلود. و حتي لو هتكلمني يبقي كل محادثه ليها متصل واحد فقط مش كل قرار بحد منفصل. بحيث اعملها
  بلوك لو عايز»): `call_phone` takes `chat` = the conversation's fixed name (the same on every call; every Farida thread passes its own
  title, the main chat «Farida - فريده») and `title` = this call's topic. `mcp_server.call`: source `claude-chat:c:<chat>`, else the MCP
  session (`Mcp-Session-Id` given at initialize, `s:<sid>`), never the topic; caller = the chat. A chat whose name doesn't START with «فريدة…/Farida…»
  carries `ask_first`: the phone (APK 48, `CallRules.allow`) keeps it OFF until he switches it on in «مين يكلمني» (it answers «blocked»,
  the request stays on the computer, the log says «مارنّتش»). The rows read «فريدة · <chat>», one switch blocks the whole chat; the old
  per-topic rows are one row «مكالمات قديمة من محادثات Claude». Tests: `test_mcp_callers.py`, `chat_callers_ui.js`.
- **The call's top says «فريدة»** (Dec 15 «لما حد يتصل بيا يبقي اسم فريد او فريده ظاهر و تحته ايكون اللي بيتصل و اسمه
- One call once (Dec 16 «المكالمات بتيجي متكررة»: the power call rang with «+1» of itself): `power_flow` keeps one id
  for all its tries (right after a cut the internet is down and each try was kept for the phone on the Wi-Fi with a
  new id), `ntfy.keep` keeps one copy per call id (q only; st repeats ids on purpose), and the phone answers a waiting
  call with the very words of the call on screen as the same call (`showWaiting`, «dup»). Test `OneCallPerId`.
  بخط اصغر»): `aiName()` big (فريد with a male voice, changes with the voice mid-call), under it the caller's icon
  (small `call-av sm`) and name, then the topic. Test `callhead_ui.js`.
  When he dials, no «قول عايز تعمل إيه» under it (he said Dec 15 «لما بتصل شيل كلمه قول عايز تعمل إيه»): empty.
- A call rings only once Claude's greeting is ready (APK 37 `pendingRing` + `Native.helloReady`).
- **The answers on a call are one look and fit the call** (Dec 15, on a usage call's «رد برسالة»: «الزراير دي مش
  متناسقه و كمان الردود المفروض تختلف علي حسب الرسايل»): every answer (the call's own options, the replies, the
  input, «رنّ تاني بعد ٥ دقايق») is one `.qr` box (same height, corners, width; options filled, replies lighter with
  a message mark), Phosphor clock instead of ⏰ (`replyHTML`). The replies come from `quickFor(q)`: the NAS's own
  `replies` ([text, decision]) first, else by the call: usage (`h-hog-`) «ده أنا، بحمّل حاجة» / «اوقف أكتر حاجة بتسحب
  عليه» / «شوف بيعمل إيه وقولّي», waste, service / camera down, reports, Claude's question; the general four only for
  Claude's decisions; never one that repeats an option. A usage call has no «ومتسألنيش تاني» (`noAlways`: any
  answer already quiets it 6 h); a reply there that asks for something goes to Claude on the NAS with the device and
  what it pulled (block that item only, never the whole MAC). Tests `replies_ui.js`, `HogReplies`.
- Reply in Egyptian colloquial Arabic; the voice never says «سلام» alone or «وصلت».
- **He can show the voice something in a call** (Dec 13): «الكاميرا» and «الشاشة» buttons on the call screen send a
  picture about once a second (`GeminiLive.sendImage`); the two buttons sit with the captions one in one centred row of three equal icons, no words under them (Dec 13); the screen share is native (`ScreenShare`, APK 38) and keeps
  the mic so he is heard from another app. Test: `show_ui.js`.
- **His words on the screen are written from his own sound** (Dec 17, «ال live transcript اللي بيتكتب بصوتي عالشاشه…
  معظم الوقت بيكون غلط»): the live voice model's transcript is weak on Egyptian Arabic, so `GeminiLive._keep` keeps his
  sound from the end of Claude's talk (not while Claude's own voice plays) and hands it over when Claude starts answering
  or calls a tool (`onUtterance`); `betterWords` sends it as WAV to `Words.MODELS` (Dec 23: the 2.5 text models
  answer 404; now gemini-flash-latest → flash-lite-latest → 3.5-flash-lite, thinkingLevel "minimal", a 400 retries with no
  thinking setting; temperature 0) with the last two lines for names, and replaces his line (`dataset.fixed`: the live words stop adding to
  it). A failure leaves the live words; 3 failures stop it for the call. Logged: tl «words from his sound: N ms» / «words
  failed: …», the -log `words` {n, fail, last}. Test: `words_ui.js`.
- **Said twice** (Dec 17, «لسه في كلام بيتعاد فالمكالمه»): a submit_answer refused because he hadn't spoken yet answered
  «say what you have first» even when the held hello had already said it all, so it said the whole message again. Now:
  already said = «don't repeat it, wait for his reply». The NAS's `house calls` shows each call's lines (last 24) to find
  any other repeat. The calls' lines showed a second one: an English report call said «Alright, shutting it down.
  Have a good day!» before submit_answer and the same again after the tool's «ودّعه»: once it has answered him after his
  words (≥ 15 characters, or a goodbye; `BYE` knows English goodbyes now) the submit ends the call when its words have
  played and tells it to say nothing.
- **Said twice, again** (Dec 21, call mcp-d2a5568e00cc4eed, 139 s): the model called submit_answer at 18.5 s before he said a
  word; the refusal text «don't repeat» was not enough, Gemini repeated the whole message. Now `app.js` (the `!onlyBye()`
  refusal): once what is queued has played, `live.silenced` + `echoMute` hold the model's further sound and words until he
  speaks (his transcription unmutes; 25 s at most). `live.js`, a tool call while the hello is held: real speech already
  held → «you said it, wait for him», and what the model says after it (a repeat) is dropped, never joins the held hello
  (`repeatsDropped` in `diag()`); nothing said yet keeps «say it from the start». Test `twice_ui.js`.
  Known, not changed: the call logs show «words failed: 404» (a gemini-2.5 model used for his words is gone; fixed Dec 23, UI 311).
- **The goodbye 9 times** (Dec 23, «استهلاك النت» 18:04): «تسلم يا معلم، مع السلامة» then submit_answer before he spoke, again
  after each refusal; the mute waited for what was queued, and each repeat pushed it further (muted at 17 s). Now
  (`refusedN`): once it already said goodbye, or from the 2nd refusal, the mute starts at once (what is queued still
  plays; tl «repeat muted at once»); his words reset it. Test `bye_repeat_ui.js` (fails on the old code: 9 goodbyes).
- **Words he never heard were not said** (Dec 27 17:17, «البيت»: he ended it with «الصوت زفت»): the first session sent words with no
  sound and was cut 1.1 s after them; the fresh one was then muted as «already said it» because of those words, and the call
  fell to the phone's voice. Now: words coming = 3 s more for their sound (once); a silent session's words, refusals and
  mute are cleared; only sound that arrived (`live.audioIn`) counts as said. The log's `gemErr` is this call's own only (one
  error was blamed on the three calls after it), and says what was sent last before a drop (`after`). Test `silent_ui.js`.
  Open: Google's 1007 «CONTENT_TYPE_AUDIO» mid-call (twice Dec 27, came back in 9-12 s), cause not known yet: read `after`.
  Dec 28: the 1007 came from the opening sent as `clientContent` after the mic was on; it goes as realtime text now (`live_opts_ui.js`).
- **A call with messages but no sound (Dec 28 19:07, «استهلاك النت», ended in the phone's voice)**: two sessions, the first with 22 messages and
  no sound. Likely cause (not proven: that log didn't say what the messages held): the 2.5 voices think before they speak; the tablet
  tells them `thinkingBudget: 0`, the phone didn't. Now it does, for every session (`setupExtra` in `makeLive`), and `noSound` says `txt` = letters
  that came as text with no sound. Silent again with a big `txt` = still thinking; with `txt 0` = look elsewhere. Test: `silent_ui.js` (its silent session is really silent again: it had been talking since the opening became realtime text).

## The phone's own problems clear like the house's (he said Dec 15)
- «لا بيتمسحوا و لا بيتحولوا لاخضر ولا بيعملوا اي حاجه» about «Gemini 1011» and «المايك مكانش بيوصل صوت» in
  «المشاكل»: `PhoneIssues` in app.js. A later call that got Claude's voice (`lastGeminiOk`) or heard him turns one green
  «اتحلت لوحدها» for a day, then it goes; each has «سيبها»; an unsolved Gemini one goes after 3 days. A session whose mic
  never opened (a hello held while it rang and nobody answered, a report answered by a button) no longer writes
  `lastCallDiag` (live.js `stop`): that was the stuck «المايك مكانش بيوصل صوت». The mic counts as a problem only when it
  was open and silent ≥ 5 s, or he talked ≥ 20 s and nothing was understood (`micBad`). Test: `phone_issues_ui.js`.
- Dec 30 (calls review): a Gemini drop AFTER he answered (only the goodbye cut) is no problem, in «المشاكل» or the call's log;
  before his answer it still is. After noon the call's prompt says no «صباح…» (`vibe`). Test: `goodbye_drop_ui.js`.
- Dec 31 (calls review): once he has ANSWERED a question / report call, muting no longer cancels its hang-up (9 s at most): he tapped
  «تمام», muted, and the call hung on till Google's line broke. Before his answer a mute still keeps it open. Test: `mute_after_answer_ui.js`.
- Jan 1 (calls review): five calls in one day broke with Google's 1011, each just where `submit_answer` is called (or at the goodbye). On the tablet's bench
  the word `required` in a tool brought that (24.86), so `submit_answer` has none now and the page fills in a missing field (his own last line).
  Likely, not proven on the phone: read the next calls' `drops`. The second 1011 in one call goes to the next voice model. The dial tools still have `required`.
  In the same review: «<noise>» in the transcript counted as his word and «تمام، أنا عارف» was sent for him; a noise is no word now. Test: `noise_answer_ui.js`.

## Callers' colours (he said Dec 17)
- Each caller's icon has its own colour (`CallerHue`: the least-used of 12 hues, not red / green, kept in
  localStorage callerHue); the topic chips under a caller (قرارات / أعطال / تقارير / تنبيهات) are quiet outlined pills
  with a light tint when on, so they don't drown the caller's colour.
