# حاجات خدت وقت لحد ما اتعرفت (ما تدوّرش عليها تاني)

## Breakthroughs (things that took long to find; don't search again)
- A Farida page test that depends on the time of day must set `FaridaPlug.clock`: the real clock can fall inside a
  prayer's 3 calm minutes (build 9's gift test failed at 05:13 Cairo, just after Fajr) (Dec 20).
- Farida's eyes "racing" (Dec 20): an explicit spring step of up to 50 ms is unstable for her stiff gaze springs once
  frames are ≥ ~37 ms apart (a busy tablet after an update): the swing grows every frame. Sub-step springs (≤ 8 ms).
- A WebView bridge method (`@JavascriptInterface`) blocks the page's JS thread until it returns: never a network call or
  a LAN scan in one; cache in the background and return the cached value (Dec 20).
- "On Wi-Fi" is not "home": an office or café Wi-Fi has a private /24 too. Home = the network whose /24 is the NAS's
  LAN address (the NAS tells her) and where the NAS last answered over the LAN (Dec 20).
- The LG 47LA7400 can't be re-flashed / "formatted to a better system" (he asked Dec 18): locked bootloader, signed LG
  firmware, no webOS/Android/Linux image exists for its chip; a reset restores the same NetCast. Don't chase it again.
- LG NetCast (2013) is a hardware dead end: no webOS/Android, 04.28.18 is the final firmware, every root tool is
  webOS-only (Dec 18, verified). Don't re-research "upgrade the LG TV's OS"; work with its browser + DLNA + UDAP.
- The LG TV is on the LAN by its Wi-Fi MAC (10:08:c1:…), not the wired MAC shown on its screen (CC:2D:…) (Dec 18).
- NetCast's UDAP `AppExecute` can't point the browser at a URL — only its home page — so the portal must be set as the
  browser home page; launching the browser is the whole "open the portal" trick (Dec 18).
- The TV's black screen = the video format, not the TV or VLC settings: baseline H.264 plays (Dec 12).
- The TV screenshot is reliable for "is there a picture" (Dec 12).
- ntfy.sh allows 250 posts a day per address: the NAS counts and shares them (`ntfy.SPARE`), the house talks on the
  Wi-Fi first (Dec 12).
- A Python name defined twice silently replaces the first: guarded by `test_no_shadow.py` (Dec 13).
- The NAS's «Microsoft (حاجات تانية)» (Dec 16 «ليه الناس ساحب من مايكروسوفت و جوجل»: 394 MB by noon, 1.2 GB the day
  before) was its own updates: each home-agent commit took GitHub's tarball of the whole repo (58 MB, the APKs in
  dist/) twice (`_verify` here, `_deploy` on the NAS), on GitHub's Azure addresses. Now `_stage` takes home-agent's
  top-level files only, by git hash (`/data/agent_src`, a file that didn't change is never downloaded again), into
  `/data/agent_stage`; the NAS copies them from there and keeps what they replaced in `.prev/` (the way back); the
  whole tarball only if the staged files can't be read. ~0.6 MB the first time, then a few KB. Test
  `UpdateTakesOnlyItsFiles`. Never download the whole repo from the NAS again (dist/ holds the APKs).
- The NAS doesn't update while one of its Claude jobs runs (`JOBS[0]` in `nas_update`): a fix can wait for it.
