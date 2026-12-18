package com.claudecall.tv;

import android.service.dreams.DreamService;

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
        setInteractive(false);        // it's a screensaver: any key/touch wakes the TV out of it
        setFullscreen(true);
        setScreenBright(true);        // he wants to SEE the photos (a photo frame), not a dimmed screen
        show = new PhotoShow(this);
        setContentView(show);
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
