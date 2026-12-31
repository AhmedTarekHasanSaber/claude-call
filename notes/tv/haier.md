# تلفزيون Haier

## The TV's menu (he said Dec 15)
- «زرار الصوت مش بيعلي و يوطي، بيعرض بس الحاله»: `tv vol N` checks the set. When the TV didn't take it, `tv vol N`
  presses the remote's volume keys for the difference, a few first, so a TV that ignores them isn't flooded.
  `tv_vol_set` answers with what the TV really is after. A set that landed by the keys or didn't land goes to the
  cameras log as «tv volume: asked N, now V (…)». Tests: `test_tv_sh.py` (a pretend TV) and `TvFromTheApp`.
- «شيل الحجات اللي ليها علاقه بالكاميرا»: the TV's menus (on, off and the home shortcut) have no camera items.
  «كليبات الحركة على التلفزيون» moved to «الكاميرات» (`#cmclips`).
- His apps are glossy discs in the TV's menu: Plex, Prime Video, شاهد and YouTube (`TV_APP_ICONS`; the row
  `tvapps` is arrangeable). A tap sends act `tv_app`. `tv_app_open` turns the TV on first when it is off, opens the
  app by its package (`tv_apps`, from `tv pkgs`, kept a day in `/data/tv_pkgs.json`), checks it came to the front, and
  logs «tv app X (pkg): up». A live camera view on the TV stops first. The state's `tv_apps` lists only the apps the TV
  has.
- While the NAS hasn't answered yet, a tap on the TV opens its menu at once: on, pause, apps, off. Before this he was
  stuck on «بجيب حالته» with no menu.
- «كمّل اللي كنت بتتفرج عليه» (he asked Dec 15: the last things he watched, as on the TV's home screen; a tap turns
  the TV on and goes on from where he stopped). The TV doesn't give its «continue watching» to adb: probe «tv-recent»
  got no rows for watch_next or preview. So it comes from his Plex server on the NAS. `plex_recent` reads its
  Continue Watching (small posters as data: URIs) for devices op `tv_recent`. Act `tv_resume` calls `plex_resume`:
  it turns the TV on, opens Plex, makes a play queue and sends playMedia at his offset to the TV's Plex app (the
  companion port 32500). It checks that the server's sessions show the item. When no player answers, it opens the
  item's page (`tv openuri plex://server://…`) and says to press play. Logged as «plex resume N: playing (by remote
  …)». The token is read once from Plex's Preferences.xml over `ssh nas` into `/data/plex.json` (0600) and never
  logged. Probe «plex» (`house diag` + mac `plex`). Prime Video, Shahid and YouTube keep their history inside their
  apps with no way in from outside, so they only have the app icons. UI: posters with a progress bar under the apps
  in every TV menu (`tvrecent`, arrangeable). Tests: `PlexGoesOn` and `tvtile_ui.js`.
  Dec 15 22:43 his taps didn't play: the TV's Plex app doesn't answer as a player on port 32500. Now `plex_resume`
  opens the item with the app's own link (`tv openuri <link> <pkg>`: plex://server://…, then app.plex.tv), presses
  play (then OK for a «resume?» question), and checks the server's sessions. Each step is logged with what came to the
  front; when it stops, the words on the screen are logged too (`tv ui`).
- Prime Video («ناقص prime»): its «continue watching» is only on the TV's home screen. `tv_home_probe_once` reads
  the home screen app, Plex's and Prime's links, and the home screen's cards as words with their places
  (`tv ui`, read-only, the first time the TV is on its home screen anyway). Probe «tv-home».
