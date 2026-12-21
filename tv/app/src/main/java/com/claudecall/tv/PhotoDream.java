package com.claudecall.tv;

import android.service.dreams.DreamService;
import android.view.KeyEvent;

/**
 * The Android screensaver (DreamService) that shows the NAS photo album. The NAS sets it as the TV's active screensaver
 * over adb (Google TV's own menu only offers Google Photos / Art Gallery / Custom AI art, so a third-party screensaver
 * has to be set from outside). All the work is in {@link PhotoShow}: local pictures from the NAS, random with no repeat
 * until the whole album has shown, a soft cross-fade, and a small clock + date.
 */
public class PhotoDream extends DreamService {
    PhotoShow show;

    @Override public void onAttachedToWindow() {
        super.onAttachedToWindow();
        setInteractive(true);         // ⬅/➡ browse the photos; every other key leaves the screensaver (see dispatchKeyEvent)
        setFullscreen(true);
        setScreenBright(true);        // he wants to SEE the photos (a photo frame), not a dimmed screen
        show = new PhotoShow(this);
        setContentView(show);
    }

    // the remote: ➡ next photo, ⬅ previous (he asked Dec 18) — these don't leave the screensaver; anything else does
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int code = e.getKeyCode();
        if (code == KeyEvent.KEYCODE_DPAD_RIGHT || code == KeyEvent.KEYCODE_DPAD_LEFT) {
            if (e.getAction() == KeyEvent.ACTION_DOWN && show != null) {
                if (code == KeyEvent.KEYCODE_DPAD_RIGHT) show.next(); else show.prev();
            }
            return true;   // consume down and up so the screensaver stays up
        }
        // 0 = hide this photo for good, the screensaver stays (he asked Dec 21); OK and the rest leave, as before
        if (show != null && show.blockKey(e)) return true;
        if (code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN
                || code == KeyEvent.KEYCODE_VOLUME_MUTE || code == KeyEvent.KEYCODE_MUTE) {
            return super.dispatchKeyEvent(e);   // volume keeps working
        }
        if (e.getAction() == KeyEvent.ACTION_UP) finish();   // any other key leaves the screensaver
        return true;
    }

    @Override public void onDreamingStarted() {
        super.onDreamingStarted();
        if (show != null) show.start();
    }

    @Override public void onDreamingStopped() {
        if (show != null) show.stop();
        super.onDreamingStopped();
    }

    @Override public void onDetachedFromWindow() {
        if (show != null) { show.stop(); show = null; }
        super.onDetachedFromWindow();
    }
}
