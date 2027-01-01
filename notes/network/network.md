# الشبكة وخطوط النت والاستهلاك

## Usage names he can read and block (he asked Dec 15: unclear or missing names; blocking what pulls is very useful to him)
- The NAS is one device: it has two network cards (…:13 / …:14); the router's totals landed on one, our names on the
  other. `_siblings` / `_boxes` merge cards with the same maker block and a number within 3 (never random phone
  addresses) into the card with the most bytes (`macs` in the view, `d14` summed); a block on it goes on both cards
  (cc-block `mac+mac`). Test `OneMachineTwoCards`.
- Unclear names (`_unclear`: Cloudflare / Microsoft / Google «other», Akamai, AWS, Fastly, «مش معروف», «مش واضح»): their
  addresses are kept per day and device (`usage_names.json` `gip`, 3 days) so a better name can be put on them.
  `unames_probe_once` (`/data/unames_probe_1215`, -diag probe «unames») reads who asks DNS elsewhere than the router,
  DoH, Traffic Analyzer's own app names today, the NAS cards, and the evidence behind unclear names.
- What it found (Dec 15): «Netutils (مش واضح)» 725 MB on the Dynabook = what the router itself calls «Web File Transfer»
  (a file site on a rented server); «Microsoft (other)» 413 MB on the NAS = GitHub (20.26.156.x, Microsoft's address);
  Koki Phone asks 8.8.8.8:853 and T-Air 1.1.1.1:853 (Private DNS / DoT): dnsmasq never sees their names, and a block by
  name misses them. So:
  - `usage_snapshot` keeps Traffic Analyzer's specific app names per day and device (`usage.json` `apps`; «SSL/TLS»,
    «General», «QUIC»… skipped, `TA_VAGUE`); `_usage_view` puts them on our unclear names per day (`_ta_relabel`: only
    what the router counted beyond our clear name, taken from the unclear name nearest in size, never adding bytes;
    `_ta_label`, Arabic names in `TA_NAMES` / `TA_CAT_AR`). Such a name has no site to block (`TA_ONLY`): «اوقفه» says so.
  - GitHub's own addresses (`api.github.com/meta`, daily, `/data/github_nets.json`) are «GitHub» whatever owns them.
  - Netskope (a work laptop's security proxy) has its name.
  - Devices that ask DNS elsewhere are noted every 3 min (`_own_dns_note`, `/data/own_dns.json`); the usage page says it
    under the device with the fix (Private DNS «تلقائي»), and «اوقفه» warns the block will miss it.
  Tests `ClearerUsageNames`, `colors_ui.js`.
- What each item took is a box at the start of its line, in its kind's colour, sized to the words (he asked Dec 15
  «استهلاك كل نوع فاول السطر فمربع»: `.usamt`). Test `colors_ui.js`.

## Internet lines and plans
- **The GB left, not only the %** (Dec 15 «مش بس اشوف ال %… عدد ال GB اللي باقيه زي ابلكيشن اتصالات»): each line's bar
  (home and the usage page) says «باقي 222.17 جيجا» and under it «من 225 · 98٪» (`leftHtml`, two decimals rounded
  down like the %). Tests `lines_ui.js`, `roll_ui.js`.
- Two lines: 140 GB (wan0) and 225 GB (wan1); the router fails over when one runs out. Each line shows a bar of what
  is left and «باقي N٪» only, no long text (he said «عك»). Left = what he typed from the line's app, counted down
  by what the router saw since; **no guess** from a month the router didn't count whole (Dec 13 the guessed bars
  were wrong). `_lines_view`, `lineLeft` / `lineBar` / `homeLines`. Test: `lines_ui.js`.
- Usage is charged to the line that carried it (he said Dec 15: «لو لاي سبب الراوتر غير الخطوط يبقي تخصم الاستهلاك من
  الخط اللي بيتم استعماله»). `cc-wan.sh` on the router counts each line's own interface (in + out) every minute, so a
  switch moves the charging with it by itself. Dec 15 check against the operator's app: 225 line 224.13 there, 224.01
  ours; 140 line 140 both. Test `Lines.test_lines` (the standby line's bytes go to it alone).
- The % left never rounds up (`pcLeft`): Dec 15 0.99 GB used of 225 showed «باقي 100٪» and he asked why the line in
  use wasn't charged. It was charged; the rounding hid it. Near the top it shows one decimal («باقي 99.5٪»).
- The house plan and top-up use `_plan_gb` (it was `_plan`, see rule 4).
- **The bill day renews everything by itself (he said Dec 15: «المفروض دي يحصلها reset automatic مع كل bill cycle يوم
  ١٥»).** On the 15th each line is its whole plan again and the month starts at 0 from 15/12, with nothing typed. NAS:
  `_cycle` / `_cycle_from` / `_bill_start` start on the 15th, and an anchor from the month before is dropped (test
  `test_the_15th_renews_by_itself`). App: numbers kept on the phone from before the new day / week / month are shown as 0
  and the lines as full (`rollUsage` / `rollHB` in `UsageCache.get` / `House.get`), even with no internet and the NAS
  silent; the page says «اتصفّرت لوحدها مع الشهر الجديد». Test: `roll_ui.js`. (Dec 15 the house had no internet at
  midnight and the app kept the 14th's «خلص» and 42 GB.) The router's Traffic Analyzer page ends on the 14th, the
  month's last day (round `r21-ta-14th`): «the next 15th» showed 16/12-15/1 on the 15th, all 0.
  The week starts again on the bill day too (he said Dec 15: «لما الباقه تتجدد يبقي برضو فالاستهلاك تصفر الاسبوع و
  الشهر»): the week runs from Sunday or the 15th, whichever is later (NAS `_usage_view` `wk0 = max(wk0, m0)`, app
  `rollUsage` `w0`), and its tile says «من تجديد الباقة 15/12» instead of «من الحد». Test: `roll_ui.js`.
- **The router counts more than the company** (Dec 16, the 225 line's app 210.38 GB left while ours said 208.95:
  «في فروقات… مع الوقت هتعمل deviation عالي»): the router counts every byte on the line's cable (frame headers, the
  VPN's packets, its pings), the company 14.62 GB where the router counted 16.05 (0.911). Each reading he types from a
  line's app teaches the ratio (`factor` per line in quota.json, the mean of the last and the new one, 0.7-1.15, not
  from a recharge, needs 1.5 GB counted), and what is left counts down with it (`_lines_view`, `_line_counted`).
  `lines_seed_1216` set his Dec 16 reading. Test `LineFactor`.
- When the plans run out (he asked Dec 21: «سطر يوضح ان بنفس معدل الاستهلاك ده مجموع الباقات هيكفي لحد يوم كام»):
  under the lines in «الشبكة» (not on the home card), `linesPace`: all the lines' «باقي» together ÷ the pace since the
  bill day = the day they run out; before the next renewal = amber «بالمعدل ده الباقات هتخلص يوم …، قبل التجديد بـ … يوم»,
  else green «هتكفّي لحد التجديد يوم … ويفضل حوالي … جيجا». The pace is what the lines lost (plan − left; his numbers
  from the operator's app are the truest, he sends them to make it exact), the router's house count only when a plan
  is unknown. Test: `web/tests/lpace_ui.js`. Dec 22: the same line under the lines in the usage page (`planBar`), test `uschart_ui.js`.
- The daily report says per line when it runs out (he asked Dec 21 by voice: «لو فضلت بنفس المعدل الباقة هتخلص يوم كام»):
  `_line_runout` in `watch_usage` (19:00 «استهلاك النت»): left, pace (last up to 7 complete days of the cycle × factor, 2 days
  at least), the day it runs out or «هتكفّي لحد التجديد»; a standby line under 0.5 GB/day is skipped. Test `LineRunout`.
- The usage chart (he said Dec 21: «شيل كلمه Nas … اشد الرسمه يمين و شمال عشان اجيب ال history … علم علامه عند كل بداية شهر»):
  no device name over it; it drags left/right through every day the NAS keeps (62, `_usage_view` `daysall` /
  `houseall` / `dall`), opens on today and keeps where he dragged across refreshes; a dashed line + «باقة جديدة» and the date
  on each bill day (Dec 22 he asked: the 15th, not the 1st; the day comes from the month's `from`); under each bar the day of
  the month, not the weekday letter (Dec 22), and the bars leave room on top so the bill-day label never covers the max label. Tests: `web/tests/uschart_ui.js`, `OneMachineTwoCards.test_chart_reaches_back_two_months`.
- Each device in the usage page shows its IP next to its name (he said Dec 22 «عايز كل جهاز يظهر جنبه ال ip بتاعه»):
  `_usage_view` adds `ip` from the NAS's `net_devices.json` (the router's leases / ARP, read only, no new writes).
  Tests: `uschart_ui.js`, `OneMachineTwoCards.test_each_device_has_its_ip`.
- A switch «الأجهزة / البرامج» in the usage page (he said Dec 23 «عايز زرار يخليني اعمل سويتش بين استهلاك الاجهزه و ال apps»):
  «البرامج» sums every device's items by name for the chosen period (biggest first, «لسه مش متصنف» last); a tap shows
  which devices used it, each with «اوقفه». The choice is kept (`localStorage useView`). Test: `uschart_ui.js`.
- Clearer usage names (he said Dec 23 «ال TOP 4 اصلا مش واضحين … ابذل مجهود اكبر فتصنيف الاستهلاك»): measured first
  (`usage_why_probe_once`, `house diag usage_why`): of 11 GB unclear in 2 days, 4.5 GB were Google addresses, mostly its
  video caches (reverse names «lclhra-…/pnlhra-…-in-fN.1e100.net») = YouTube (`GVIDEO_PTR`); 0.9 GB a day of
  «Microsoft» on the work laptop = Teams' relays 52.112/14, 52.122/15 (`TEAMS_NETS`); registry.npmjs.org was named by its
  network («Cloudflare») — a real DNS name now beats a big network's owner. The last 3 days moved once
  (`usage_relabel_1223_once`); older days keep their names. Still unclear: a rented server at Limestone Networks (1.4 GB on
  the Macbook, the router calls it «Web File Transfer»), Netutils (0.7 GB on the Dynabook). Tests `ClearerUsageNames`.
  Dec 24 he asked again (the month view): the old days' big ones (Heba Dec 18: «Legend Next» 7 GB; Macbook: NovaCloudHosting
  4 GB, Limestone) are rented servers no device reached by any site name (no DNS, no reverse name, no router guess) = a VPN /
  proxy app on that device; named «X (سيرفر مأجر، غالباً VPN)» (`HOSTED_VPN`, `usage_vpn_names_1224_once`). The addresses
  of days before Dec 22 weren't kept, so their «Google (حاجات تانية)» can't be split any more.
  Same day he corrected: no VPN on the phone or the Macbook, the VPN is the router's only (ProtonVPN UK, OpenVPN
  client 1, every device through it; the router's conntrack still shows the real destinations). So they read «X (سيرفر
  مأجر)». And «مهم جدا توصل لاسم كل حاجه بتروح فين… خصوصا ال top10»: an address with no site name is named by its own TLS
  certificate (`_cert_name`: one handshake from the NAS, the certificate's names read, placeholders like default.domain
  dropped; `cert_names_loop` every 2 h, the top unclear addresses of the kept days + those of the month's unclear owners;
  bytes move on the kept days, an owner whose addresses all say one thing is named that in old days too, «(من شهادته)»).
  Test `CertificateNames`.
- Dec 29 ACTIVE / STANDBY, SWAPPED BY HIS HOLD (he said «ضيف لي feature في فريدة موبايل إن الخطين … واحد فيهم شغال active والتاني
  stand by، ولو عملت hold على أي واحد فيهم … يقلبوا مكان بعض … لازم تكون بتsync مع الراوتر»): each line shows «شغال» / «احتياطي» from the
  router's own state (home card, usage page, the lines page). A LONG PRESS ON A LINE'S OWN ROW (`[data-hold="line"]`, Arrange skips it; the
  rest of a card stays Arrange's) asks «تبدّل الخطين؟», then «بيبدّل…» until the router confirms; a failure says why in words with the
  router's real roles. The house (`wan_swap`, his phone only, home Wi-Fi / Tailscale) does it the router's own way (its Network Map,
  probe r28-wanline): `wans_mode=fo` (failover WITHOUT failback, so his choice stays) + `restart_wan_if <unit>`; FAILOVER STAYS ON
  (the new line dies → the router moves to the other). The script runs on the router by itself (`/tmp/ccwanswap.sh`, a lock, one at a
  time): no internet through the new line's own interface in 90 s → everything back (the old line is never restarted while it still
  works); the router not moving at all → «مارضيش يقلب» with nothing cut. The VPN client must answer through its tunnel; if not in a
  minute it is restarted (the VPN is never dropped). Logbook «بدّلت الخطين: … بقى الشغال». Only his hold swaps: nothing flips by
  itself. After a router reboot line 0 (the 140) is the active one again, with fo kept. Fable read it (14 points, all done). Tests
  `web/tests/lnswap_ui.js`, `home-agent/tests/test_wanswap.py` (busybox, fake router).
  HIS SWAPS (Dec 29 15:34, 15:47, 16:29, to the 140 line = unit 1: his names are by unit, `quota.json`) WENT BACK («جربت … وما اشتغلتش»); the third cut the
  whole house 3 min (so the line carried nothing for anyone, not only the check's ping). The 140 line is a COLD standby (`wans_standby=0`,
  not connected until needed: state 0), it connected only after the 90 s, and the VPN wasn't checked on the way back (`vpn=0`).
  Fixed (Fable read it, 7 points done): a line that was down gets 3 minutes BY THE CLOCK (one that was up keeps 90 s; its state is
  read before anything restarts); the VPN is checked on EVERY way out (done, back, noswitch) and restarted, then once more a minute
  later (`vfix2`); still down = «الـ VPN مارجعش بعد تبديل الخطين» in «المشاكل» (`wan_swap_vpn`); the answer carries a timeline
  (`tl=`: seconds, primary, the line's state) so a failure says why; the way back commits the old settings; the lock is stale only
  after 20 min; the NAS waits 16 min, the phone 17.
  THE REAL CAUSE (probe r30-swaplog, the router's own log of 16:27): the 140 line got its address in 8 s, but the router sends ALL
  traffic through the VPN with a kill switch (`vpn_client1_rgw=1`, `enforce=1`, rule `from all lookup ovpnc1`), its own check
  pings too: nothing passes until the VPN is back over the new line (~60 s, more on a new line), and the 90 s gave up first. So:
  a line counts as carrying the house when its own interface answers OR the VPN answers through its tunnel; every swap gets 3
  minutes; the timeline says the VPN's state too (`v2` = up). Test `test_the_vpn_back_over_the_new_line_counts_as_internet`. Probe `r29-swapwhy` (read-only, addresses cut) reads what the router did. Tests
  `test_a_cold_line_gets_three_minutes`, `test_the_vpn_comes_back_after_a_rollback_too`.
  HIS WAY (Dec 29 ~20:00, a picture of the router's own Dual WAN page: «المفروض ان اللي يتقلب ال Wan مكان eth1»; told it
  reboots the router, ~3 min without internet, he answered «أيوه اعمله كده»): a swap is the router's OWN setting, the order of
  `wans_dualwan` («wan lan» ⇄ «lan wan»: Primary WAN = the line he held), then a reboot, as the page's Apply does
  (`WANORDER_SH`, `_wan_swap_run`). The mode (fo / fb) is his and left alone. The router numbers its lines by that order
  (unit 0 = the primary), so everything kept by unit moves with the line: each line's own settings (wan0_/wan1_ proto, DNS,
  MAC clone, PPPoE login …, swapped on the router, never printed), the days cc-wan.sh counted (/jffs/ccwan.days, .log), and
  on the NAS its days and his names / plans (`_wan_order_follow`). After the reboot the VPN waits for the router's clock
  (r30: line up in 20 s, VPN 10 min later) and its kill switch holds the internet: a line up as primary is never flipped
  back for that (the VPN is pushed at 4 min, told as a problem at 15); a line not up in 6 min = the order flipped back
  (another reboot). One swap at a time, a NAS restart finishes it (`wan_swap_resume`), the health loop rests meanwhile;
  no day is counted before the router's clock syncs (cc-wan tick waits for ntp_ready). Fable read it first (12 points, done).
  Tests: `test_wanswap.py`. A hold on the line that is already first in the order (unit 0, left only by a failover) says so.
  HIS VPN SWITCH (Dec 30 morning, to the mobile thread: «ضيفي لي اوبشن في الصفحه بتاعه الشبكه على الموبايل … ان انا اقدر انيبل
  او ديسيبل الفي بي ان»; on the phone to this thread: «نظبط يا فريد … فاهمه صح»; then with a picture of the router's VPN Client page:
  «الزرار اللي اسمه سيرفيس ستيت … نفس الزرار»): the old «the VPN is never dropped» became «only HE turns it off or on». The
  phone's switch IS that page's «Service state» of client 1: `{op:"vpn", set:bool}` = service start / stop_vpnclient1 only;
  «Automatic start at boot» and the kill switch stay his settings, untouched (so a reboot, a swap's too, starts it again).
  After a stop the house must have internet: if the kill switch's route (prohibit default, table ovpnc1) still holds it, only
  that route is lifted till the next start. `look` = {on (state 1/2), state, say, why?, op}. His phone only, never Farida;
  the house never switches it by itself. Tests: `VpnSwitch` in `test_wanswap.py`.
  IT WORKED ON THE REAL ROUTER (Dec 30 08:51, his hold): order «wan lan» → «lan wan», reboot, internet back on the 140 line at
  08:54:54 (under 4 min), the VPN up, his names / plans / days moved with their units (diag «wan order … moved»).
- (اتغيّر: الـ VPN هو بس اللي يقفله ويفتحه، شوف «HIS VPN SWITCH» تحت.)

## «الشبكة» tab; «الأجهزة» keeps only the house's devices (he said Dec 16)
- «شيل بقه من اجهزه البيت الكاميرات، واعملي tab برضو بحجات الشبكه كلها و شيلها برضو من الاجهزه، زي الراوتر، الشبكة،
  الاستهلاك»: the tabs are الرئيسية · السجل · الكاميرات · الشبكة · المتصلين · الإعدادات (narrower buttons so six fit).
- (اتغيّر: «الأجهزة» بقت تاب لوحدها (Dec 18)، شوف «The app's tabs» في `mobile/rules.md`.)
- «الشبكة» (`netTab` / `bindNet`): the internet lines' bars (`homeLines`), خط النت (`devicesSheet("netq")`), على الشبكة
  (`netView`), استهلاك النت (`devicesSheet("usage")`), الراوتر (`hostMenu("router")`), الحاجات الممنوعة (`blocksSheet`,
  moved here from the settings); arrangeable (key `netrows`).
- Each row moves on its own (Dec 18 «عايز اعرف ارتب كل واحده من دول فالشاشه لوحدها بدل ماهما 2 category ولازم احركه
  كله علي بعضه bulk»، then «لا شيل ال titles خالص و خليهم كلهم 1 layer»): no titles on this tab; the lines card and
  each row (`.nrow`, ids line / net / usage / router / blocks) are items of `#netarr`, and the rows show as one card
  (CSS `:has(+.nrow)` squares the joined corners). While arranging, the box gets room at the bottom so the «تم» bar
  never covers the last row. Test `nettab_ui.js`.
- «الأجهزة» has no camera tiles (live, clips, cameras) and no network tiles (usage, on the network, the line, the router):
  TV, Yasmina, power, desk, tags, the computers. Their pages still open through `devicesSheet(then)` from the tabs and
  home; a page that needs the state and has none saved opens when it comes (`waitThen`). Tests: `tvtile_ui.js`
  (none of them in «الأجهزة»), `net_ui.js`, `netq_ui.js`, `blocks_ui.js`, `cams_tab_ui.js`.

## A device's name is one name everywhere (he said Dec 17)
- «لما ادوس دوسه طويله علي اسم اي جهاز اقدر اعمله rename و الاسم ده يسمع برضو عالراوتر … و يسمع ف شيت الاكسيل … fully
  sync … ميعملهاش كانها جهاز جديد». A long press on any device row («على الشبكة», «استهلاك النت»: `Rename.on`, `[data-mac]` /
  `[data-dev]`, 550 ms, the finger still) opens `renameSheet`; a plain tap still opens the row's menu. Devices act `rename`.
- The NAS keeps his names by MAC in `/data/dev_names.json` (`rename_device`, `dev_names()`, `_names_over`): every view's
  names (usage, network, hog calls, blocks, the 19:00 call) take his name over the router's. Everything else is kept by MAC,
  so a device's history (usage days, first seen, blocks, pauses) stays its own: a rename never makes a new device.
- Router: `_router_name_cmd` sets the device's name in `custom_clientlist` (the router's own client list; added when it
  isn't there) and, when it has an address reservation, its host name in `dhcp_staticlist` (letters, digits, -; dnsmasq
  restarted), `nvram commit`. A name he changes on the router's page comes back (`_router_names_check`, every 15 min from
  `watch_names` and hourly from `_usage_names`; `_router` = what was last seen there, a device the router newly lists is
  only remembered); a name the router missed is sent again. Names with < > " ' ` $ \ | ; & are refused (nvram / shell).
- His sheet «Home Network Devices» (a Claude Sheet: claude.ai/artifact/WUv9GgEDKFvRGF3wLL3vzF, column B = Device, C = MAC):
  the NAS can't reach it, so a Claude session syncs it with the `house` tool: `names` (every device, his names, and
  `sheet_last_sync` = what the sheet had last time), `rename` (by = sheet: a name he typed in the sheet), `sheet_seen` (the
  sheet's names after the sync). Rule: a sheet cell that differs from `sheet_last_sync` was changed in the sheet → it goes to
  the NAS (and so the router); otherwise the NAS's name is written into the sheet. A scheduled task does it (see «Where
  things stand» in CLAUDE.md). Tests: `DeviceNames`, `rename_ui.js`.
- The sheet's other columns show in the same sheet (he said Dec 18: «لما اعمل rename الاقي باقية ال fields اللي فال شيت
  ظاهره زي drop down menu for status»): «الحالة» (MAC type, D) and «القرار» (Decision, F) as dropdowns with the sheet's own
  options and colours, «الـ IP المحجوز» (A), «ملاحظات» (Issue, H), and live whether it is on now + its IP now (E / G).
  Kept by MAC on the NAS (`dev_fields`, `set_dev_fields`, `dev_info`; devices op `devinfo`, act `devfields`; a rename keeps
  them); synced with the sheet by the same rule as the name (`house` `names` gives `f` per device and `sheet_last_sync` per
  column, `fields` sets them from the sheet, `sheet_seen` takes {MAC: {name, ip, type, decision, issue}} + `_opts`). A
  decision is only written down: it does nothing on the router by itself. Tests: `test_sheet_columns_kept_by_mac`, `rename_ui.js`.
- The phone keeps a copy of every device's columns (he said Dec 18: «اعمل cach لبيانات الشيت و كل شويه sync»): `DevInfo`
  in app.js (localStorage `devInfo`, devices op `devinfos` = `dev_infos()`), refreshed 8 s after the app opens and every
  15 min; the rename sheet fills from it at once and then takes the NAS's fresh answer for what he hasn't touched.

## The ping over the period picked (he said Dec 18: «رسم ال ping فوق خليه يتحرك مع ال شهور»)
- «خط النت»: the chart follows the week / month / 3 months buttons: each step's usual ping (2 h / 6 h / a day) as the line,
  its highest as the faint area, the cuts as red bands; «بيتسجل من …» while the history is shorter than the period. The NAS
  sums each hour (`_ping_keep` → `/data/ping_hist.json`, written once an hour, 93 days; the hour in progress stays in
  memory) and sends `netq.hist` (`_ping_view`). Until there are two steps the last 20 minutes show as before.
  Tests: `test_ping_kept_by_hour_for_the_months`, `netq_ui.js`.
- A light timeline under it (he said Dec 18: «عايز timeline خفيف كده يظهرلي البينج كده امتي»): faint lines and marks by
  the span (every 5 min on the last minutes, day names on the week, Saturdays' dates on the month, month names on 3
  months), and a finger on the chart shows a thin line and «when · ms · highest» there (`pingSvg`, `scrub`; the sheet
  doesn't take that drag). Both charts (last minutes and the periods) share it.

## A dated chart over the power buttons (he said Dec 18: «اعملي رسم بياني فوق زراير الكهربا بالتواريخ زي اللي في الـ ping»)
- «الكهربا» now draws, above its week / month / 3 months buttons, a bar chart of the outages on a dated day timeline, so
  he sees at a glance how long each cut took (`cutsChart` in `powerView`): one bar per cut, its height = how long the cut
  lasted, placed on the same day axis as the ping chart; tap a bar and it tells him when that cut was and how long it
  lasted (`scrub`'s `at(e)` snaps to the nearest outage: «<date/time> · <duration>»). A caption says «دوس على أي عمود
  يقولك الانقطاع ده كان إمتى وأخد وقت قد إيه». It reuses the ping chart's timeline and scrub so both pages feel the same.
- He also said: «خلّي الانقطاعات في أي رسم بياني باللون الأحمر». Outages are red everywhere now — the ping chart's cut
  bands (`.pingchart.per rect.cut`, a clearer `rgba(242,68,58,.42)`) and this chart's bars (`.pingchart.cuts rect.cutbar`,
  solid `--red #f2443a`). `--red` is the one red used; traffic-kind hues never clash with it.
