# تلفزيون LG القديم

## The old LG TV, made useful without new hardware (he asked Dec 18)
He sent his LG 47LA7400 (NetCast, 2013, SW 04.28.18) and said: make it modern, software only, no android stick; then
build it a portal «زي الـ native appz» that shows up first thing, and run the cameras and more from it.
- The verdict (a verified research pass + a live probe, Dec 18): NetCast **cannot** become webOS or Android — different
  silicon, no official or community path, and 04.28.18 is already the last firmware (LG ended NetCast ~2016). Rooting
  tools (RootMyTV, DejaVuln, the Homebrew Channel) are webOS-only and say so; OpenLGTV was for 2009-11 Broadcom sets.
  So "modernize" can only mean working **with** NetCast. It gives us three real handles, all on-prem: its 2012 WebKit
  browser, a DLNA MediaRenderer (NetCast 4.0 DMRplus), and the legacy UDAP remote API on :8080. The whole plan uses
  those. It is on the LAN by its **Wi-Fi** MAC `10:08:c1:50:31:29` (the CC:2D:… on its screen is the wired one), so
  `_lgtv_ip` matches both MACs + the router name `LG-TV`, newest-online first, else the last IP (`/data/lgtv_ip`).
- The portal = a plain-HTTP page the NAS serves on the LAN at `http://<NAS>:FACE_PORT/tv` (`home-agent/tv_portal.py`,
  `PORTAL_HTML`). Plain HTTP because the TV's TLS is frozen at 2012 (modern HTTPS fails); written to 2012 web standards
  (ES5 only — var/function, XMLHttpRequest not fetch, CSS 2.1 table layout, 1280×720, driven by the remote's arrows +
  OK). The cameras show as JPEGs refreshed ~1.3 s (the browser can't play HLS): each is made on demand by the NAS from
  the last seconds it keeps in RAM (`_cam_jpeg`, `/cam/<name>.jpg`), written to tmpfs, never the NVMe, and only while
  someone is actually looking. `/cams.json` lists them. These three routes answer on the LAN face only — the outside
  door (OUT_PORT) never serves them (test `LgTvPortal`). A camera name is stripped to letters/digits (no path escape).
- "Native, first-thing" (NetCast can't deep-link the browser to a URL — `AppExecute` only opens it on its home page):
  so set the browser's **home page** to the portal URL once, pair the NAS with the TV once, then the NAS opens the
  browser by itself the moment the TV comes on (`watch_lgtv`: off→on edge, 8-23 only like the other TV, once per
  power-on). Off until he has done the setup and turned it on (`house lgtv autolaunch on`); state kept in
  `/data/lgtv_power.json`, written only on an on/off edge so the NVMe stays quiet.
- Pairing (one time, survives reboots, never a key typed in chat): `house lgtv pair` → a 6-digit key shows on the TV →
  he reads it to me → `house lgtv pair <code>`. Kept on the NAS only (`/data/lgtv_key`). Then `house lgtv`: `key <n>`
  (any remote key), `apps`, `browser` (open the portal), `url` (the address to type + set as home page),
  `autolaunch on|off`. Reading a stored key before each burst (`_udap_ready`, cached 90 s).
- Casting still works too (`house lgtv play <url>` / `clip`): it is a DLNA renderer. Dec 18 it set the URI but dropped
  to STOPPED — fixed by sending the DLNA contentFeatures on the protocolInfo and giving Play a longer timeout (NetCast
  delays the Play response while it buffers).
- DLNA port discovery (Dec 18): NetCast serves its UPnP device description on a port that **changes between boots**
  (seen :1521, then :1717 / :1807), so the old hardcoded `:1521` made casting and volume fail the moment the TV
  rebooted onto another port. Now `_lgtv_dlna_urls(ip)` reads the description URL from the SSDP `LOCATION` header,
  fetches it (reading enough bytes, `n=20000`, to reach the service list — `_http_peek` gained an `n` budget),
  and `_dlna_services_from` pulls the AVTransport / RenderingControl `controlURL`s out of it (made absolute against the
  description's host:port); `:1521` is only a last-resort fallback when no SSDP answer comes. Cached 10 min. Tests:
  `LgTvDlnaDiscovery`.
- The «LG TV» tile (Dec 18, in «الأجهزة»): its own tile next to «Haier TV», with everything he can do to the set —
  افتح الشكل الجديد (`lgtv browser`, opens `/tv2`), ابعت آخر كليب (`clip`), صوت أوطى / أعلى (relative: the NAS reads the
  volume over DLNA then nudges ±4, since NetCast has no step verb), خلّيه يفتح لوحده / بطّل الفتح التلقائي
  (`autolaunch on|off`), وقّف العرض (`stop`). Each button sends `devices act what=lgtv v=<verb> [arg=…]`, routed through
  `lgtv_cmd` on the NAS (relative volume handled in the act branch). Test: `LgTvAct`.
- The old Haier Android TV tile is renamed «Haier TV» everywhere (the tile, both its on/off menus, and the home
  «Haier TV» shortcut) now that there are two TVs — a device's name is one name everywhere. Tests: `LgTvProbe`,
  `LgTvDlna`, `LgTvPortal`, `LgTvUdap`.
- He wasn't happy with the plain portal and asked (Dec 18): can't we format it and put a better system? No — the set is
  locked (signed firmware, locked bootloader, no OS exists for its chip; a factory reset only restores the same NetCast).
  I laid out the real trilemma (pick two of software-only / modern-looking / snappy) and **he chose: the NAS renders a
  modern interface and streams it to the TV as video.** So the brain moves to the NAS; the TV is just a screen + remote.
- The live dashboard (`home-agent/tv_stream.py` + `_TvHub` in `agent.py`, route `/tv2`, served Dec 18): ONE ffmpeg
  composites the cameras (real, smooth video) into a modern dark frame and keeps the latest JPEG in RAM. The frame's
  modern look (rounded camera windows, soft shadows, header/footer bars) is a **pre-rendered PNG with transparent camera
  holes**, overlaid on the video by ffmpeg — so the NAS needs no browser and no SVG/Arabic fonts. Those PNGs are baked
  base64 in `tv_assets.py` (the container image ships only *.py; the Dockerfile `COPY *.py` and the self-update both skip
  binaries), regenerated offline by `tools/tv_chrome_gen.py` (which rasterises SVG→PNG with a librsvg ffmpeg the NAS
  doesn't have). The TV's ES5 page shows the stream full-screen (polls `/tv2/frame.jpg`, guaranteed; or multipart
  `/tv2/stream.mjpg` with `?s=1`, smoother if the 2012 WebKit supports `x-mixed-replace`) and draws the clock, labels,
  hints and **selection highlight** on top as HTML — so Arabic renders in the browser and the highlight moves instantly
  with no round-trip. Arrows move the highlight (browser-side), OK → one camera full / Back → grid (`POST /tv2/view`
  switches the ffmpeg layout). ffmpeg runs **only while the TV is fetching** (stops 12 s after, spares the CPU) and
  restarts itself if it dies. Everything is in RAM (frames) or the ring tmpfs (chrome); nothing is written to the NVMe.
  LAN face only (the outside door serves none). The old portal (`/tv`) stays as a fallback; pressing **٢** on it jumps to
  `/tv2`. Layout maths and the chrome are shared so the PNG windows always line up with the ffmpeg overlay. Test `LgTvStream`.
- Why not headless Chromium on the NAS (the obvious "render a web app and stream it")? The container is `node:22-bookworm-slim`
  + apt ffmpeg — no browser, no Pillow, and the .py-only update path can't add system binaries. ffmpeg-composites-a-PNG
  gives a modern look with what's already there, and true smooth video for the cameras (a browser screenshot loop wouldn't).
