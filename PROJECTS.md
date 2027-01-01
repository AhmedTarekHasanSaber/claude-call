# Projects (one thread each; see CLAUDE.md «Projects and threads»)

| Project | Owns (may change) | Tests that must pass |
|---|---|---|
| farida-devices (he said Jan 1: the thread «فريدة · التابلت» merges into «Farida . بقيه الموبيلات»: every device but the admin's phone and the car; starts at `notes/devices/STATUS.md`) | the five rows marked «devices» below, and `home-agent/farida_places.py`, `farida_kidapp.py`, `farida_one.py`, `farida_phone_usb.py`, `kid_ui.py`, `dist/farida-phone*`, `dist/farida-ui.*` | `farida/tests/kid_ui.js`, `test_farida_kid.py`, `test_farida_more.py`, `test_farida_one.py`, `test_kid_ui.py`, and the rows' own |
| devices: farida-tablet | `farida/`, `dist/farida.apk`, `dist/farida-version.json`; in agent.py the `farida_*` / `/farida/*` code and EARS_PY; `home-agent/farida_apps.py`, `farida_meet.py`, `farida_voice.py`, `voiceprint.py` | `farida/tests/page_ui.js` («no errors»), `test_farida2.py` |
| farida-mobile (phone app) | `web/`, `android/`, `dist/claude-call.apk`, `dist/version.json`, `tools/i18n_*` | `sh web/tests/run.sh` |
| farida-naughty-board | `home-agent/farida_board.py`, `farida/app/src/main/assets/board.js`, `sfx/yay-1.ogg`, `sfx/aww-1.ogg`; the phone's `boardOpen` / `FaridaTab.board` in `web/app/app.js` and its `.fboard` CSS; in agent.py the `farida_board` op / route lines; one `<script>` line in her index.html; `home-agent/farida_board_tv.py`, the `/boardtv/` route, tv.sh `board`, `tv/` BoardActivity + assets/board | `test_farida_board.py`, `test_farida_board_tv.py`, `farida/tests/board_ui.js`, `web/tests/board_ui.js` |
| devices: farida-heba → now in «Farida . بقيه الموبيلات» (he said Dec 31: the thread «Farida Heba» is archived, its work merged there; from now on ONE APK for all the other phones, their features switched from his phone in «أماكني») | `board-phone/` (Heba's «فريدة» app, until her phone moves to the one Farida app), dist/board*; in `farida_board.py` its «second phone» part; the `/board/*` routes (`_board_get` / `_board_post` / `_board_level`) in agent.py. Its handoff: STATUS.md «Heba's app: handoff (Dec 31)» | `board-phone/tests/page_ui.js`, `board-phone/tests/only_ui.js`, `OtherPhone` + `test_her_row_switch_decides_the_board` in `test_farida_board.py` |
| devices: farida-layan | `layan-phone/` (the «فريدة» app on Layan's phone, Dec 29 its own thread «Farida Layan», made from `board-phone/`), dist/layan*; nothing on the NAS | `layan-phone/tests/page_ui.js` |
| devices: farida-tablet, its part for the young ones' phones | `farida/pal/` (her eyes, voice and talk; the shells `koky-phone/`, `layan-phone/` copy it at build time), `farida_pal.py` | `farida/pal/tests/pal_ui.js`, `test_farida_pal.py` |
| devices: farida-koky | `koky-phone/` (the «فريدة» app on Koky's phone, Dec 29, thread «Farida Koky»; board-phone is its template, never changed from here), dist/koky*; the young ones' read of their own stars in `_board_get` (told to farida-heba) | `koky-phone/tests/page_ui.js`, `test_farida_kid.py` |
| farida-car | `farida-car/` (notes, tests, the car build's own files), `dist/farida-car*`; nothing in `farida/` (asked for in «Farida . بقيه الموبيلات») | `farida-car/tests/*` (to come) |
| cameras | agent.py: cameras, clips, ring / memory, split screens, live view, events; `tv/` LiveActivity / ClipsActivity | `test_agent.py` camera / clip classes |
| network | `home-agent/router_scripts.py`; agent.py: usage, names, blocks, pauses, lines, router health, Wi-Fi | `test_agent.py`, `test_ntfy_budget.py`, `test_router.sh` |
| desk | `home-agent/desk.py`; agent.py desk act | desk tests in `test_agent.py` |
| screensaver | `tv/` PhotoShow / PhotoDream / PhotoActivity, `dist/tv-version.json` (shared with tvs); agent.py `_photos_*`, `photos_*`, weather | `PhotosScreensaver` in `test_agent.py` |
| tvs | `tv/` the rest, `home-agent/tv_stream.py`, `tv_portal.py`, `tv_assets.py`; agent.py TV / LG code | `LgTv*`, TV classes in `test_agent.py` |
| nas-core | agent.py update / rollback / watchdog / heartbeat / ntfy, `entrypoint.sh`, `mcp_server.py` | the whole NAS suite |

Shared: `home-agent/agent.py` (one file): edit only your project's functions, run the whole NAS suite
(`python3.11 -m unittest discover home-agent/tests`) before pushing. `web/app/voice-core.js` is shared by
farida-mobile and farida-tablet (the tablet copies it at build time): change it only from farida-mobile, with
`prompt_snap_ui.js` / `tool_ui.js` and the tablet's `voice_ui.js` passing. `tv/` builds one APK for screensaver and tvs:
bump `dist/tv-version.json` from the thread that ships, after both projects' tests pass.
