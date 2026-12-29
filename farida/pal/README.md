# Farida talks on a young one's own phone

One part for every such app (`koky-phone`, `layan-phone`), owned by the farida-tablet thread. Dec 29 he asked for a Farida who talks and jokes with each of them «بشخصية حد كبير», the
same person as on the tablet, with one memory at home; no games, no stars. His yes on the phone the same evening.

- `pal.js` + `pal.css`: the page part. The eyes are `farida/app/src/main/assets/face.js`, the voice is `web/app/live.js`: copied at build time, never into git.
- `home-agent/farida_pal.py`: what the house answers. GET `/pal/me.json`, POST `/pal/talk`, POST `/pal/note`, by the same key as `/board/fix` (`X-Board-Key`), home Wi-Fi or Tailscale.
- The mic opens by a tap alone. A minute of silence, a second tap, a goodbye or leaving the app ends the talk. No camera, no order to the house.

## What an app's shell adds

1. `app/build.gradle`:

```groovy
def palOut = layout.buildDirectory.dir('generated/pal-assets')
tasks.register('copyPal', Copy) {
    from(file('../../farida/pal')) { include 'pal.js', 'pal.css' }
    from(file('../../farida/app/src/main/assets')) { include 'face.js', 'rings.js', 'car-controls.js' }
    from(file('../../web/app')) { include 'live.js' }
    into(palOut.map { it.dir('pal') })
}
android.sourceSets.main.assets.srcDir(palOut)
preBuild.dependsOn 'copyPal'
```

2. Manifest: `RECORD_AUDIO` and `MODIFY_AUDIO_SETTINGS`. No camera.
3. `MainActivity`:
   - THE PAGE MUST NOT BE OPENED FROM `file:///android_asset/`: there the mic opens but Chromium refuses the voice's sound module («Failed to load worklet module script», measured
     Dec 29), so she would hear nothing. Load `https://farida.app/index.html` and answer every address of `https://farida.app/` from the app's assets in `shouldInterceptRequest`
     (`farida/app/.../MainActivity.java` does it; a missing file = a 404 of your own, never `null`, so nothing of it reaches the internet; `..` refused). Scripts as
     `application/javascript`. The page's localStorage starts empty under the new address: what must last is already in the prefs. Keep the WebView from leaving that address.
   - `s.setMediaPlaybackRequiresUserGesture(false)`.
   - `WebChromeClient.onPermissionRequest`: grant `RESOURCE_AUDIO_CAPTURE` alone, only to the app's own page, after Android's `RECORD_AUDIO` was given (ask for it there, answer the
     request in `onRequestPermissionsResult`); everything else `deny()`.
   - `Bridge.req`: let these pass beside `/board/pair`, with the exact method: GET `/pal/me.json`, POST `/pal/talk`, POST `/pal/note`.
   - a bridge call `awake(boolean)`: `FLAG_KEEP_SCREEN_ON` while she talks.
   - `net()` → a String: the bytes this app used today (`TrafficStats.getUidRxBytes + getUidTxBytes` of its uid with a baseline per local day: `Diag.allToday` / `today` in `farida/app`).
   - `quit()`: `finishAndRemoveTask()` on the UI thread (the off button, two taps).
   - `onStop`: `window.Pal&&Pal.stop()`.
   - the updater must not install while `Pal.on`.
4. `Nas.http`: the key's header for `/pal/` as for `/board/`. A GET answer up to 512 KB is enough.
5. The page, once the phone is linked:

```html
<link rel="stylesheet" href="pal/pal.css">
<canvas id="face"></canvas><div id="pal"></div>
<script src="pal/face.js"></script><script src="pal/rings.js"></script><script src="pal/car-controls.js"></script><script src="pal/live.js"></script><script src="pal/pal.js"></script>
<script>Pal.start({ root: document.getElementById("pal"), awake: (on) => Nas.awake(on), net: () => +Nas.net(), quit: () => Nas.quit(), nas: (method, path, body) => /* the page's own req → {code, text} */ })</script>
```

   His rule 9 (Dec 29): the part itself draws the tablet's three buttons top left (off, mic, sound) and its two rings bottom left (her minutes, the internet). Leave those two corners
   free; the build number goes beside the rings or elsewhere, and a tap on it looks for a new build (his rule 8, the shell's).

   `#face` covers the whole screen at `z-index: 0`: the app's own rows (the place's notice, the build number) stay above it, and start it only on the linked screen.

6. The house files a phone's talk only under the young one whose name in «أماكني» is also a name among the people on the tablet (counts: the diag lines «farida pal: …»); it teaches Farida about that one alone, and it never enters the hourly review of the tablet's talks.

## Tests

`node farida/pal/tests/pal_ui.js` («no errors») and `test_farida_pal.py` in the NAS suite. On a real phone: the mic permission, the first hello, her voice not heard back by the mic.
