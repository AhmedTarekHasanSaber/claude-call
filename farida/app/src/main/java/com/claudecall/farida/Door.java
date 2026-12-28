package com.claudecall.farida;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.RectF;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;

/**
 * The way out of everything that isn't her page, and her eyes with it (build 148, Dec 28: «أي حاجة تفتح … زرار فوق على اليمين خالص X
 * عشان أعرف أطلع منها … ودايمًا لازم عينيها تفضل موجودة في جزء من الشاشة»). door.js is the same thing in her page: the same corner, the same ✕.
 *  - in a screen of hers (the cameras, a clip): add();
 *  - over the tablet's other apps (Plex, YouTube, a settings page…): over(), two small windows that Away puts up and takes away. Her eyes let every
 *    touch through; only the ✕ takes one. A few seconds with no touch and both turn faint, so a film is seen; a touch brings them back.
 */
final class Door {
    static final int SIZE = 72, OVER = 56, EDGE = 16, GAP = 10;   // dp
    static final long CLEAR = 5000;
    static final float FAINT = .38f;

    private Door() { }

    private static int dp(Context c, float v) { return Math.round(v * c.getResources().getDisplayMetrics().density); }

    /** the ✕, drawn (a letter of a font sits where it likes) */
    static View cross(Context c, Runnable out) {
        View v = new View(c) {
            private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            @Override protected void onDraw(Canvas g) {
                float w = getWidth(), r = w * .17f, m = w / 2f;
                p.setColor(0xFFFFFFFF); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeWidth(w * .075f);
                g.drawLine(m - r, m - r, m + r, m + r, p); g.drawLine(m - r, m + r, m + r, m - r, p);
            }
        };
        GradientDrawable b = new GradientDrawable(); b.setShape(GradientDrawable.OVAL); b.setColor(0xDB0A0E14); b.setStroke(Math.max(2, dp(c, 2)), 0xBFFFFFFF);
        v.setBackground(b); v.setContentDescription("اقفل"); v.setOnClickListener(x -> out.run());
        return v;
    }

    /** her two eyes, small: her cyan (orange while she is silent), a blink and a glance now and then. Drawn only while they move */
    static final class Eyes extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG), back = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF r = new RectF();
        private long blinkAt; private float look, from, to; private long lookAt;
        private final Runnable next = new Runnable() { @Override public void run() {
            long now = SystemClock.uptimeMillis(); blinkAt = now;
            from = look; to = Math.random() < .5 ? 0 : (float) (Math.random() * 2 - 1); lookAt = now;
            invalidate(); postDelayed(this, 3000 + (long) (Math.random() * 4000));
        } };
        Eyes(Context c) { super(c); back.setColor(0xB80A0E14); }
        @Override protected void onAttachedToWindow() { super.onAttachedToWindow(); removeCallbacks(next); postDelayed(next, 900); }
        @Override protected void onDetachedFromWindow() { removeCallbacks(next); super.onDetachedFromWindow(); }
        @Override protected void onDraw(Canvas g) {
            long now = SystemClock.uptimeMillis(); float w = getWidth(), h = getHeight();
            float b = blinkAt == 0 ? 1 : Math.min(1, (now - blinkAt) / 240f), open = Math.max(.08f, Math.abs(1 - 2 * b)), k = Math.min(1, (now - lookAt) / 300f);
            look = from + (to - from) * k * (2 - k);
            r.set(0, 0, w, h); g.drawRoundRect(r, h / 2, h / 2, back);
            p.setColor(MainActivity.silent ? 0xFFFF8A00 : 0xFF3CF2E6);
            float ew = h * .36f, eh = h * .56f * open, gap = h * .42f, cx = w / 2 + look * h * .14f, cy = h / 2;
            for (int s = -1; s <= 1; s += 2) { r.set(cx + s * gap - ew / 2, cy - eh / 2, cx + s * gap + ew / 2, cy + eh / 2); g.drawRoundRect(r, Math.min(ew, eh) * .38f, Math.min(ew, eh) * .38f, p); }
            if (b < 1 || k < 1) postInvalidateOnAnimation();
        }
    }

    /** in a screen of hers: the ✕ in the corner, her eyes beside it (skip = dp of a button that already stands there). → both, to bring to the front */
    static View[] add(FrameLayout root, int skip, Runnable out) {
        Context c = root.getContext(); int s = dp(c, SIZE), e = dp(c, EDGE), w = dp(c, SIZE * 2);
        View x = cross(c, out); FrameLayout.LayoutParams a = new FrameLayout.LayoutParams(s, s, Gravity.TOP | Gravity.RIGHT);
        a.topMargin = e; a.rightMargin = e; root.addView(x, a);
        Eyes y = new Eyes(c); FrameLayout.LayoutParams b = new FrameLayout.LayoutParams(w, s, Gravity.TOP | Gravity.RIGHT);
        b.topMargin = e; b.rightMargin = e + s + dp(c, GAP + skip); root.addView(y, b);
        return new View[]{x, y};
    }

    // ---- over the other apps (Away: main thread only)
    private static View cross, eyes;
    private static final Runnable faint = () -> alpha(FAINT);
    private static void alpha(float a) { for (View v : new View[]{cross, eyes}) if (v != null) v.animate().alpha(a).setDuration(a < 1 ? 600 : 120).start(); }
    /** somebody touched the app under them: they are clear again for a moment */
    static void touched() { View v = eyes; if (v == null) return; v.removeCallbacks(faint); alpha(1); v.postDelayed(faint, CLEAR); }

    static void over(Context c, boolean on, Runnable out) {
        WindowManager wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
        if (!on) { for (View v : new View[]{cross, eyes}) if (v != null) try { wm.removeView(v); } catch (Throwable ignored) { } cross = eyes = null; return; }
        if (cross != null || Build.VERSION.SDK_INT < 26 || !Settings.canDrawOverlays(c)) return;
        try {
            int s = dp(c, OVER), e = dp(c, EDGE);
            // a view inside a box, so its fade is the view's own, never the window's
            FrameLayout a = new FrameLayout(c), b = new FrameLayout(c);
            a.addView(cross(c, out), new FrameLayout.LayoutParams(-1, -1)); b.addView(new Eyes(c), new FrameLayout.LayoutParams(-1, -1));
            wm.addView(a, at(s, s, e, e, 0)); cross = a;
            wm.addView(b, at(s * 2, s, e + s + dp(c, GAP), e, WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE)); eyes = b;
            touched();
        } catch (Throwable t) { Diag.add("her eyes over an app: " + t.getClass().getSimpleName()); over(c, false, null); }
    }
    private static WindowManager.LayoutParams at(int w, int h, int right, int top, int more) {
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(w, h, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | more, PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.RIGHT; p.x = right; p.y = top;
        return p;
    }
}
