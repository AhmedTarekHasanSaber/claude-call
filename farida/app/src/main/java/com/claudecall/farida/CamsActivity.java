package com.claudecall.farida;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.util.TypedValue;
import android.view.GestureDetector;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;
import org.videolan.libvlc.LibVLC;
import org.videolan.libvlc.Media;
import org.videolan.libvlc.MediaPlayer;
import org.videolan.libvlc.util.VLCVideoLayout;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * The house's cameras live on Farida's screen (he asked Dec 19: «تعرضلي الكاميرات»), the way Claude TV shows them:
 * each camera straight over RTSP through the NAS's relay with libVLC, under a second behind, in a grid. Touch: a tap
 * = that camera alone in its better stream with its sound, a tap again = the grid, a swipe on one camera = the next,
 * × = back to her clock (also by itself after 10 minutes untouched). The links come from the NAS only for this paired
 * tablet (they can carry a camera's password): never logged.
 *
 * Build 73 (Dec 23, he said «الكاميرات مش بتطلع علي farida tablet زي التلفزيون / انا عايزها تبقي بنفس الطريقه / الكاميرات بتظهر
 * كلها سوا»): opened by an EVENT too (seen.js → FaridaNative.camsEvent, the moment the NAS says one is on), every camera at
 * once, muted, and closed when the event is over, by the TV's own times: the NAS says when, asked from here every 3 s, so
 * the cameras never stay up because her page is stuck. A touch makes it his looking: it stays until two minutes after his
 * last touch too. How it went waits in lastResult for the page (FaridaNative.camsResult()).
 *
 * Build 146 (Dec 28, he said «مش بيتعرضوا كلهم مع بعض وفي تقطيع والكاميرات مش بتحمل بسرعة … اعرف اغير مكانها»): the grid's
 * tiles carry no sound (five muted sounds were decoded and kept the pictures waiting), one of them takes a hardware decoder
 * and the others the processor (the TV hung past two; the second is the enlarged one's), and the Wi-Fi has 0.7 s to be late instead of 0.3. A tap enlarges the picture
 * that is already there, its better stream comes over it when it has a picture; the others go on beside the screen, so the
 * way back is at once. A long press lifts a camera: dropped on another one they change places, and the house keeps the order.
 * Build 159 (Dec 30, he said «التابلت لما بيعرض الكاميرات بيعرضها من غير صوت»): every camera of the grid is heard, together, each
 * at the house's own level for it (`vol`); one alone = only that one. A camera whose picture failed twice comes without its sound first.
 */
public class CamsActivity extends Activity {
    static final String TAG = "Farida";
    static final int CACHE_MS = 700, HW_MAX = 1, STUCK_MS = 7000;
    static final long IDLE_MS = 10 * 60 * 1000, ON_MS = 3 * 60 * 60 * 1000;   // ON: his phone's button put them on, they stay until it puts them off (3 h at most)

    final Handler h = new Handler(Looper.getMainLooper());
    final List<Tile> tiles = new ArrayList<>();
    LibVLC vlc;
    FrameLayout root;
    TextView msg;
    volatile int full = -1;
    final Runnable idle = () -> end("long");
    static volatile CamsActivity live;   // the open one, so the page can close it by voice

    // ---- an event's view (build 73)
    static final long ASK_MS = 3000, NO_NAS_MS = 60_000, NO_PIC_MS = 25_000, TOUCH_MS = 120_000, EVENT_MS = 30 * 60_000;
    static volatile String lastResult = "";   // how the last event's view ended ("" until one did)
    static volatile long startAt;             // the bridge started one a moment ago (not live yet)
    final List<String> events = new ArrayList<>();   // the event's window(s) it shows (none: he asked for the cameras)
    volatile boolean over;                             // lastResult is written
    volatile boolean his;                              // he asked for the cameras while it was up: it doesn't close with the event
    volatile boolean on;                               // put on by his phone's button (Dec 23, build 78)
    volatile boolean stay;                    // build 105: his face opened them (camkey.js): they stay until HE leaves them
    long t0, firstAt, touchAt, nasAt;         // elapsedRealtime: opened, the first camera's picture, his last touch, the NAS's last word
    volatile int shown;                                // cameras whose picture came

    /** the cameras are up, or the bridge started them a moment ago */
    static boolean busy() { return live != null || (startAt != 0 && SystemClock.elapsedRealtime() - startAt < 5000); }

    class Tile {
        String name, label, lo, hi, now;
        int vol = 100, delay; boolean hw; long openAt, ms = -1;
        FrameLayout box; VLCVideoLayout video; TextView tag, status;
        MediaPlayer p; boolean seen, ever; int fails;
        final Runnable retry = () -> open(now);
        final Runnable stuck = () -> { if (!seen) again("no picture in 7 s"); };

        void open(String url) {
            now = url;
            release();
            p = new MediaPlayer(vlc);
            p.attachViews(video, null, false, false);
            p.setVideoScale(MediaPlayer.ScaleType.SURFACE_BEST_FIT);
            Media m = new Media(vlc, Uri.parse(url));
            int used = 0;
            for (Tile t : tiles) if (t != this && t.hw && t.p != null) used++;
            hw = fails < 1 && used < HW_MAX;   // (the others, and one that didn't come: the processor; a sub stream is 768x432)
            m.setHWDecoderEnabled(hw, hw);
            m.addOption(":network-caching=" + (CACHE_MS + delay));
            if (fails > 1) m.addOption(":no-audio");   // build 159: all of them are heard; the picture goes first for one that doesn't come
            openAt = SystemClock.elapsedRealtime();
            m.addOption(":rtsp-tcp");
            p.setMedia(m);
            m.release();
            final MediaPlayer me = p;
            p.setEventListener(ev -> {
                if (me != p) return;
                switch (ev.type) {
                    case MediaPlayer.Event.Vout:
                        if (ev.getVoutCount() > 0 && !seen) {
                            seen = true; fails = 0; sound(); status.setVisibility(View.GONE); h.removeCallbacks(stuck);
                            ms = SystemClock.elapsedRealtime() - openAt;
                            if (!ever) { ever = true; if (++shown == 1) firstAt = SystemClock.elapsedRealtime(); }
                            Log.i(TAG, "picture " + name);
                        }
                        break;
                    case MediaPlayer.Event.Playing:
                    case MediaPlayer.Event.ESAdded: sound(); break;   // (its sound begins after play(): the level is set again then)
                    case MediaPlayer.Event.EncounteredError: again("VLC error"); break;
                    case MediaPlayer.Event.EndReached: again("the stream ended"); break;
                }
            });
            p.play(); sound();
            for (int k = 1; k <= 5; k++) h.postDelayed(CamsActivity.this::sound, 1500L * k);
            h.removeCallbacks(stuck); h.postDelayed(stuck, STUCK_MS);
        }

        void again(String why) {
            fails++; seen = false;
            Log.w(TAG, "no picture " + name + ": " + why + " (try " + fails + ")");
            say(fails > 2 ? "الكاميرا مش بترد، بحاول تاني…" : "بيوصل…");
            h.removeCallbacks(retry); h.removeCallbacks(stuck);
            h.postDelayed(retry, Math.min(15000, 2000L * fails));
        }

        void say(String s) { status.setText(s); status.setVisibility(View.VISIBLE); }
        void release() {
            h.removeCallbacks(retry); h.removeCallbacks(stuck);
            if (p != null) { MediaPlayer o = p; p = null; o.setEventListener(null); o.stop(); o.detachViews(); o.release(); }
        }
    }

    /** the enlarged camera's better stream, with its sound: it opens beside the screen and comes over the small one's picture only when it has one of its own */
    class Big {
        final Tile t; final VLCVideoLayout video; MediaPlayer p; boolean up; int fails;
        final Runnable retry = this::open, stuck = () -> { if (!up) again(); };
        Big(Tile t) { this.t = t; video = new VLCVideoLayout(CamsActivity.this); root.addView(video, 0, side(root.getWidth(), root.getHeight())); video.setClickable(false); root.post(this::open); }
        void open() {
            if (big != this) return;
            stop();
            p = new MediaPlayer(vlc);
            p.attachViews(video, null, false, false);
            p.setVideoScale(MediaPlayer.ScaleType.SURFACE_BEST_FIT);
            Media m = new Media(vlc, Uri.parse(t.hi));
            m.setHWDecoderEnabled(fails < 2, fails < 1);
            m.addOption(":network-caching=" + (CACHE_MS + t.delay));
            m.addOption(":rtsp-tcp");
            p.setMedia(m); m.release();
            final MediaPlayer me = p;
            p.setEventListener(ev -> {
                if (me != p) return;
                if (ev.type == MediaPlayer.Event.Vout && ev.getVoutCount() > 0 && !up) { up = true; fails = 0; h.removeCallbacks(stuck); sound(); h.postDelayed(() -> { if (big == this) layout(); }, 350); }
                else if (ev.type == MediaPlayer.Event.Playing || ev.type == MediaPlayer.Event.ESAdded) sound();
                else if (ev.type == MediaPlayer.Event.EncounteredError || ev.type == MediaPlayer.Event.EndReached) again();
            });
            p.play(); sound();
            for (int k = 1; k <= 5; k++) h.postDelayed(CamsActivity.this::sound, 1500L * k);
            h.removeCallbacks(stuck); h.postDelayed(stuck, 12000);
        }
        void again() { fails++; if (up) { up = false; layout(); sound(); } h.removeCallbacks(retry); h.removeCallbacks(stuck); h.postDelayed(retry, Math.min(15000, 2000L * fails)); }   // (the small one's picture stays meanwhile)
        void stop() { h.removeCallbacks(retry); h.removeCallbacks(stuck); if (p != null) { MediaPlayer o = p; p = null; o.setEventListener(null); o.stop(); o.detachViews(); o.release(); } }
        void close() { stop(); root.removeView(video); }
    }
    Big big;
    void big(Tile t) { if (big != null) { Big o = big; big = null; o.close(); } if (t != null) big = new Big(t); sound(); }
    /** a place beside the screen: what is there goes on playing, unseen (two pictures over each other have no sure order) */
    FrameLayout.LayoutParams side(int w, int hh) { FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(w, hh); lp.gravity = Gravity.TOP | Gravity.LEFT; lp.leftMargin = root.getWidth() + dp(20); return lp; }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Meet.on()) { over = true; startAt = 0; finish(); return; }   // build 85: nothing covers a meeting (it began while these were opening)
        live = this;
        startAt = 0;
        String ev = getIntent() != null ? getIntent().getStringExtra("event") : null;
        on = getIntent() != null && getIntent().getBooleanExtra("on", false);
        stay = getIntent() != null && getIntent().getBooleanExtra("stay", false);
        if (ev != null && ClipActivity.ID.matcher(ev).matches()) events.add(ev);
        t0 = nasAt = SystemClock.elapsedRealtime();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        WindowManager.LayoutParams wl = getWindow().getAttributes();   // her screen is at full brightness, always
        wl.screenBrightness = 1f;
        getWindow().setAttributes(wl);
        overLock();   // build 22: on Android 10 only the top activity keeps a lock screen covered (like ClipActivity)
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        List<String> base = Arrays.asList("--vout=android_display,any", "--rtsp-tcp", "--network-caching=" + CACHE_MS,
                "--clock-jitter=0", "--clock-synchro=0", "--drop-late-frames", "--skip-frames", "--no-stats", "--no-sub-autodetect-file");
        List<String> loud = new ArrayList<>(base);   // the cameras' microphones are quiet: levelled and raised like on the TV
        loud.addAll(Arrays.asList("--gain=2.5", "--audio-filter=compressor", "--compressor-threshold=-30", "--compressor-ratio=6",
                "--compressor-knee=6", "--compressor-attack=10", "--compressor-release=150", "--compressor-makeup-gain=18"));
        try { vlc = new LibVLC(this, new ArrayList<>(loud)); }
        catch (Throwable t) {
            List<String> g = new ArrayList<>(base); g.add("--gain=4");
            vlc = new LibVLC(this, new ArrayList<>(g));
        }
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        setContentView(root);
        hideBars();
        root.addOnLayoutChangeListener((v, l, t, r, bt, ol, ot, or, ob) -> { if (r - l != or - ol || bt - t != ob - ot) layout(); });
        msg = text("بجيب الكاميرات من البيت…", 24, false);
        root.addView(msg, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
        addClose();
        poke();
        new Thread(() -> {
            Nas.Res r = Nas.fetch(this, "farida/cams.json", 10000, true);
            String why = r.code == 0 ? "مش لاقية الـ NAS على الواي فاي"
                    : r.code == 403 && r.ts ? "الكاميرات بتتفتح على واي فاي البيت بس"   // out of the house (Tailscale): LAN only
                    : r.code == 403 ? "البيت لسه مش عارف التابلت ده: قول لـ Claude «افتح اقتران فريدة»"
                    : r.code != 200 ? "الـ NAS ماردش بالكاميرات (" + r.code + ")" : null;
            JSONArray a = null;
            if (why == null) {
                try { a = new JSONObject(r.text()).optJSONArray("cams"); } catch (Exception e) { why = "قايمة الكاميرات وصلت بايظة"; }
            }
            final JSONArray cams = a; final String w = why;
            h.post(() -> {
                if (isFinishing()) return;
                if (cams == null || cams.length() == 0) {
                    if (!events.isEmpty()) { end(w != null ? "no cameras (" + r.code + ")" : "no cameras"); return; }
                    msg.setText(w != null ? w : "مفيش كاميرات في البيت لسه"); return;
                }
                msg.setVisibility(View.GONE);
                build(cams); new Thread(this::speaker, "farida-speaker").start();
            });
        }).start();
        if (!events.isEmpty()) {
            h.postDelayed(() -> { if (shown == 0) end("no picture"); }, NO_PIC_MS);
            new Thread(this::ask, "farida-event").start();
        }
    }

    // ---- an event's view: open while the event is on

    /** the NAS's word every 3 s (its own thread): is an event on now? (the feed with no old items) */
    void ask() {
        while (!over && live == this) {
            SystemClock.sleep(ASK_MS);
            if (over || live != this) return;
            Nas.Res r = Nas.fetch(getApplicationContext(), "farida/events?since=100000000000", 5000, true);
            String on = null;   // null = no word
            if (r.code == 200 && !r.ts) {
                try {
                    JSONObject l = new JSONObject(r.text()).optJSONObject("live");
                    on = l == null ? "" : l.optString("id");
                } catch (Exception ignored) { }
            }
            final String w = on;
            h.post(() -> word(w));
        }
    }

    void word(String on) {
        if (over) return;
        long now = SystemClock.elapsedRealtime();
        if (on != null) nasAt = now;
        if (on != null && !on.isEmpty()) {   // still on (or the next one started before this one closed: the same view goes on)
            if (!events.contains(on) && events.size() < 20) events.add(on);
            return;
        }
        if (on == null && now - nasAt < NO_NAS_MS) return;
        if (his || (touchAt > 0 && now - touchAt < TOUCH_MS)) return;
        end(on == null ? "no nas" : "over");
    }

    void end(String why) { result(why); if (!isFinishing()) finish(); }

    /** lastResult, once: {"ids": the event's windows it showed, "his": 1 when he opened it himself (then no ids), "ok": a
     *  picture came, "n" of "of" cameras, "why": over | closed (he did) | no picture | …, "s": how long it was up, "ms": till the first picture, "at"}.
     *  Written before this screen goes, like the clip player's. */
    void result(String why) {
        if (over) return;
        over = true;
        long s = (SystemClock.elapsedRealtime() - t0) / 1000;
        try {
            lastResult = new JSONObject().put("ids", new JSONArray(events)).put("his", events.isEmpty() ? 1 : 0).put("free", stay || on ? 1 : 0).put("ok", shown > 0).put("n", shown).put("of", tiles.size())
                    .put("why", why).put("q", quality()).put("s", s).put("ms", firstAt > 0 ? firstAt - t0 : -1).put("at", System.currentTimeMillis()).toString();
        } catch (Exception e) { lastResult = ""; }
        if (events.isEmpty()) return;
        Log.i(TAG, "event cameras: " + shown + " of " + tiles.size() + ", " + why + " after " + s + " s");
        if (shown == 0 && s >= 10 && !"closed".equals(why) && !"stopped".equals(why) && !"off".equals(why)) Diag.add("event cameras: no picture (" + why + ", " + tiles.size() + " cameras)");
    }

    /** for the house's log, numbers only: each camera's time to its picture in ms (-1 none), h = a hardware decoder, s = its sound came */
    String quality() { StringBuilder q = new StringBuilder(); for (Tile t : tiles) q.append(q.length() > 0 ? " " : "").append(t.ms).append(t.hw ? "h" : "").append(heard(t) ? "s" : ""); return q.toString(); }

    static boolean heard(Tile t) { try { return t.p != null && t.p.getAudioTracksCount() > 0; } catch (Throwable e) { return false; } }

    /** he turned the screen off: nothing of hers stays up */
    void off() { end("off"); }

    /** «وريني الكاميرات» while an event's view is up: his now */
    void mine() { his = true; poke(); }

    @Override public void finish() { result("closed"); super.finish(); }   // ✕, back, «اقفلي الكاميرات»: he closed it

    @Override protected void onUserLeaveHint() { super.onUserLeaveHint(); if (!events.isEmpty()) end("closed"); }   // HOME: her face

    void hideBars() {
        root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    /** Any touch keeps the cameras up another 10 minutes. What his face opened (build 105, `stay`) has no such clock: ✕, back, his word, his phone, a meeting or the screen off close it. */
    void poke() { h.removeCallbacks(idle); if (stay) return; h.postDelayed(idle, on ? ON_MS : events.isEmpty() || his ? IDLE_MS : EVENT_MS); }   // (an event's view closes with the event)

    @Override public boolean dispatchTouchEvent(MotionEvent e) { poke(); touchAt = SystemClock.elapsedRealtime(); return super.dispatchTouchEvent(e); }

    /** build 148: the same ✕ and her eyes as over everything else (Door.java) */
    void addClose() { door = Door.add(root, 0, this::finish); }
    View[] door;

    void build(JSONArray a) {
        big(null);
        for (Tile t : tiles) t.release();
        tiles.clear(); full = -1;
        double lagSum = 0; int lagN = 0;
        for (int k = 0; k < a.length() && k < 9; k++) {
            JSONObject o = a.optJSONObject(k);
            if (o == null || o.optString("lo").isEmpty()) continue;
            Tile t = new Tile();
            t.name = o.optString("n", "Cam"); t.label = o.optString("l", t.name);
            t.vol = Math.max(10, Math.min(200, o.optInt("vol", 100))); t.delay = Math.max(0, Math.min(3000, o.optInt("wait", 0)));
            t.lo = o.optString("lo"); t.hi = o.optString("hi", t.lo); if (t.hi.isEmpty()) t.hi = t.lo;
            double lg = o.optDouble("lag", 0); if (lg > 0 && lg < 150) { lagSum += lg; lagN++; }
            t.box = new FrameLayout(this);
            t.box.setBackgroundColor(Color.rgb(19, 18, 9));
            t.video = new VLCVideoLayout(this);
            t.box.addView(t.video, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
            t.tag = new TextView(this);
            t.tag.setText(title(t.name, t.label));
            t.tag.setTextColor(Color.WHITE); t.tag.setTypeface(Typeface.DEFAULT_BOLD); t.tag.setBackgroundColor(0x80000000);
            t.tag.setTextDirection(View.TEXT_DIRECTION_LTR); t.tag.setIncludeFontPadding(false);
            t.box.addView(t.tag, new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.LEFT));
            t.status = text("بيوصل…", 20, false);
            t.box.addView(t.status, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
            final Tile me = t;
            final GestureDetector g = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
                @Override public boolean onDown(MotionEvent e) { return true; }
                @Override public boolean onSingleTapUp(MotionEvent e) { toggle(tiles.indexOf(me)); return true; }
                @Override public void onLongPress(MotionEvent e) { if (full < 0 && tiles.size() > 1) lift(me, e.getRawX(), e.getRawY()); }
                @Override public boolean onFling(MotionEvent e1, MotionEvent e2, float vx, float vy) {
                    if (full < 0 || Math.abs(vx) < Math.abs(vy) * 1.5f || Math.abs(vx) < 800) return false;
                    step(vx < 0 ? 1 : -1); return true;
                }
            });
            t.box.setOnTouchListener((v, e) -> held != null ? drag(e) : g.onTouchEvent(e));
            tiles.add(t);
            root.addView(t.box, 0);
        }
        lagMs = lagN > 0 ? Math.round(lagSum / lagN * 1000) + CACHE_MS - 300 : 0;
        // «LIVE», a red dot that blinks with the clock, and the cameras' own time (the relay's lag taken off), like the TV
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL); bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        bar.setPadding(dp(14), 0, 0, 0); bar.setBackground(round(0x99000000, 0, 12));
        dot = new View(this);
        GradientDrawable red = new GradientDrawable(); red.setShape(GradientDrawable.OVAL); red.setColor(0xFFE5322D);
        dot.setBackground(red);
        LinearLayout.LayoutParams dl = new LinearLayout.LayoutParams(dp(12), dp(12)); dl.rightMargin = dp(8);
        bar.addView(dot, dl);
        TextView live = new TextView(this);
        live.setText("LIVE"); live.setTextColor(Color.WHITE); live.setTextSize(18); live.setTypeface(Typeface.DEFAULT_BOLD);
        live.setLetterSpacing(0.08f);
        bar.addView(live);
        clock = new TextView(this);
        clock.setTextColor(Color.WHITE); clock.setTextSize(18); clock.setTypeface(Typeface.DEFAULT_BOLD);
        clock.setPadding(dp(10), dp(4), dp(14), dp(4));
        bar.addView(clock);
        FrameLayout.LayoutParams cl = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        cl.bottomMargin = dp(14);
        root.addView(bar, cl);
        h.removeCallbacks(blink); h.post(blink);
        if (door != null) for (View v : door) v.bringToFront();
        StringBuilder names = new StringBuilder();
        for (Tile t : tiles) names.append(t.name).append(' ');
        Log.i(TAG, "showing " + tiles.size() + " camera(s): " + names.toString().trim());
        layout();
        root.post(() -> { for (Tile t : tiles) t.open(t.lo); });
    }

    /** Dec 28 («Car Cam · Car Cam 1» was two names): a label that holds the camera's name is enough by itself, as on the TV and the clips */
    static String title(String name, String label) {
        if (label == null || label.isEmpty()) return name;
        return label.toLowerCase(java.util.Locale.ROOT).contains(name.toLowerCase(java.util.Locale.ROOT)) ? label : name + " · " + label;
    }

    void tagFit(Tile t, int bw, int bh) {
        int ph = Math.min(bh, bw * 9 / 16), pw = ph * 16 / 9;
        float k = ph / 360f;
        t.tag.setTextSize(TypedValue.COMPLEX_UNIT_PX, 24 * k);
        int pad = Math.round(7 * k);
        t.tag.setPadding(pad, pad, pad, pad);
        FrameLayout.LayoutParams tl = (FrameLayout.LayoutParams) t.tag.getLayoutParams();
        tl.gravity = Gravity.TOP | Gravity.LEFT;
        tl.leftMargin = (bw - pw) / 2 + Math.round(12 * k) - pad; tl.topMargin = (bh - ph) / 2 + Math.round(12 * k) - pad;
        t.tag.setLayoutParams(tl);
    }

    /** the free places of the grid, where the next cameras will go (build 144, he said Dec 27: «المربعات … تبقى تحت بعض، وكأن في مربع فاضي لكاميرا جديدة»), like the TV */
    final List<View> spares = new ArrayList<>();
    void spares(int want) {
        while (spares.size() > want) root.removeView(spares.remove(spares.size() - 1));
        while (spares.size() < want) {
            TextView sp = text("كاميرا جديدة", 20, false);
            sp.setTextColor(0x66FFFFFF); sp.setGravity(Gravity.CENTER);
            GradientDrawable g = new GradientDrawable(); g.setColor(0x0AFFFFFF); g.setStroke(dp(1), 0x33FFFFFF);
            sp.setBackground(g);
            root.addView(sp, 0); spares.add(sp);
        }
    }

    /** 16:9 boxes as big as the screen allows: 1 = whole screen, 2 = side by side, 3-4 = 2×2, up to 3×3; full rows, one under the other. */
    void layout() {
        int W = root.getWidth(), H = root.getHeight();
        if (W == 0 || H == 0) { root.post(this::layout); return; }
        int n = tiles.size();
        if (n == 0) return;
        if (full >= 0) {
            spares(0);
            for (int k = 0; k < n; k++) {
                Tile t = tiles.get(k);
                boolean under = k == full && big != null && big.up;   // its better stream has a picture: that one is on the screen
                FrameLayout.LayoutParams lp = k == full && !under ? new FrameLayout.LayoutParams(W, H) : side(Math.max(2, t.box.getWidth()), Math.max(2, t.box.getHeight()));
                t.box.setLayoutParams(lp);
                if (k == full) tagFit(t, W, H);
            }
            if (big != null) big.video.setLayoutParams(big.up ? new FrameLayout.LayoutParams(W, H) : side(W, H));
            return;
        }
        int cols = n == 1 ? 1 : n <= 4 ? 2 : 3, rows = (n + cols - 1) / cols, gap = n == 1 ? 0 : dp(4);
        int cw = (W - gap * (cols - 1)) / cols, ch = cw * 9 / 16;
        if (ch * rows + gap * (rows - 1) > H) { ch = (H - gap * (rows - 1)) / rows; cw = ch * 16 / 9; }
        if (n == 1) { cw = W; ch = H; }
        int x0 = (W - cols * cw - gap * (cols - 1)) / 2, y0 = (H - rows * ch - gap * (rows - 1)) / 2;
        spares(rows * cols - n);
        for (int k = 0; k < rows * cols; k++) {
            int r = k / cols, c = k % cols;
            FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(cw, ch);
            lp.leftMargin = x0 + c * (cw + gap); lp.topMargin = y0 + r * (ch + gap);
            if (k >= n) { spares.get(k - n).setLayoutParams(lp); continue; }
            Tile t = tiles.get(k);
            t.box.setLayoutParams(lp);
            tagFit(t, cw, ch);
        }
    }

    void toggle(int k) {
        if (k < 0 || k >= tiles.size()) return;
        Tile t = tiles.get(k);
        if (full < 0) {
            full = k; tapped = true;
            layout();
            big(t);
        } else {
            full = -1; tapped = false;
            big(null);
            layout();
        }
    }

    /** One camera alone: a swipe shows the next (or the one before). */
    void step(int d) {
        int n = tiles.size();
        if (full < 0 || n < 2) return;
        full = (full + d + n) % n;
        big(null);
        layout();
        big(tiles.get(full));
    }

    /** build 160 (Dec 30, he said «لو في ميوت معمول وأنا دوست على كاميرا أكبرها الصوت يشتغل حتى لو أنا عامل ميوت»): his finger enlarged this one: it is heard over «silent», till it is small again or he says «silent» anew */
    volatile boolean tapped;
    /** build 163 (Dec 30, he said «صوت الكاميرات كلها شغال وحاجة تتكلم الصوت بيتكلم مرتين او 3 مرات … زي ايكو»): the grid plays ONE camera's sound, the one the house hears somebody
     *  at (farida/speaker, asked every 0.6 s while the grid is up; the house stops listening by itself 12 s after the last question). No word yet = the first one; no word any more = the one it was */
    volatile String spk = "";
    void speaker() {
        while (!over && !isFinishing() && !isDestroyed()) {
            long t0 = SystemClock.elapsedRealtime(); boolean bad = false;
            if (full < 0 && shown > 1 && !MainActivity.silent) {
                Nas.Res r = Nas.fetch(getApplicationContext(), "farida/speaker", 3000, true); bad = r.code != 200;
                if (!bad) try { String c = new JSONObject(r.text()).optString("cam"); if (!c.isEmpty() && !c.equals(spk)) h.post(() -> { for (Tile t : tiles) if (t.name.equals(c)) { spk = c; sound(); } }); } catch (Exception ignored) { }
            }
            SystemClock.sleep(Math.max(100, (bad ? 4000 : 600) - (SystemClock.elapsedRealtime() - t0)));
        }
    }
    /** who is heard: the grid = one of them, the one somebody speaks at; one alone = that one, from its better stream once that has a picture, never twice */
    void sound() {
        boolean no = MainActivity.silent && !(full >= 0 && tapped);
        Tile one = null; for (Tile t : tiles) if (t.name.equals(spk)) one = t;
        if (one == null) for (Tile t : tiles) if (one == null && t.p != null && t.seen) one = t;   // no word yet: the first one with a picture
        for (Tile t : tiles) if (t.p != null) t.p.setVolume(!no && (full < 0 ? t == one : t == tiles.get(full) && !(big != null && big.up)) ? t.vol : 0);
        if (big != null && big.p != null) big.p.setVolume(!no && big.up ? big.t.vol : 0);
    }

    // ---- a long press lifts a camera; dropped on another they change places (the house keeps the order: the TV and his phone follow it)
    Tile held; TextView ghost; int over0 = -1; float gx, gy;
    void lift(Tile t, float x, float y) {
        held = t; over0 = tiles.indexOf(t);
        ghost = text(title(t.name, t.label), 22, true);
        ghost.setBackground(round(0x66203040, 0xFFFFFFFF, 14));
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(t.box.getWidth(), t.box.getHeight()); lp.gravity = Gravity.TOP | Gravity.LEFT;
        root.addView(ghost, lp);
        ghost.setTranslationX(t.box.getLeft()); ghost.setTranslationY(t.box.getTop()); gx = x - t.box.getLeft(); gy = y - t.box.getTop();
        ghost.animate().scaleX(1.05f).scaleY(1.05f).setDuration(160).start();
        t.video.setAlpha(.4f); t.box.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS);
    }
    int at(float x, float y) { for (int k = 0; k < tiles.size(); k++) { View b = tiles.get(k).box; if (x >= b.getLeft() && x < b.getRight() && y >= b.getTop() && y < b.getBottom()) return k; } return -1; }
    boolean drag(MotionEvent e) {
        int a = e.getActionMasked();
        if (a == MotionEvent.ACTION_MOVE) {
            ghost.setTranslationX(e.getRawX() - gx); ghost.setTranslationY(e.getRawY() - gy);
            int k = at(e.getRawX(), e.getRawY());
            if (k != over0) { over0 = k; for (int j = 0; j < tiles.size(); j++) tiles.get(j).tag.setBackgroundColor(j == k && tiles.get(j) != held ? 0xE01A73E8 : 0x80000000); }
        } else if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) {
            int from = tiles.indexOf(held), to = a == MotionEvent.ACTION_UP ? at(e.getRawX(), e.getRawY()) : -1;
            for (Tile t : tiles) t.tag.setBackgroundColor(0x80000000);
            held.video.setAlpha(1f); root.removeView(ghost); ghost = null; held = null;
            if (to >= 0 && from >= 0 && to != from) { java.util.Collections.swap(tiles, from, to); layout(); keepOrder(); }
        }
        return true;
    }
    void keepOrder() {
        JSONArray ids = new JSONArray(); for (Tile t : tiles) ids.put(t.name);
        final String body;
        try { body = new JSONObject().put("op", "set").put("order", new JSONObject().put("key", "camorder").put("ids", ids).put("at", System.currentTimeMillis())).toString(); } catch (Exception e) { return; }
        new Thread(() -> { Nas.Res r = Nas.post(getApplicationContext(), "farida/devices", body, 30000); if (r.code != 200) { Diag.add("the cameras' order wasn't kept (" + r.code + ")"); h.post(() -> { if (!isFinishing()) android.widget.Toast.makeText(this, "الترتيب ماتحفظش في البيت، جرّب تاني", android.widget.Toast.LENGTH_LONG).show(); }); } }, "farida-order").start();
    }

    @Override public void onBackPressed() {
        if (full >= 0) { toggle(full); return; }
        super.onBackPressed();
    }

    @Override protected void onResume() { super.onResume(); hideBars(); }

    @Override protected void onStop() {   // off the screen = nothing pulls the cameras
        super.onStop();
        result("stopped");
        big(null);
        for (Tile t : tiles) t.release();
        if (!isFinishing()) finish();
        Away.look(this);   // (an app came over them, or she opened one: her page is told)
    }

    View dot; TextView clock; long lagMs;
    final java.text.SimpleDateFormat hms = new java.text.SimpleDateFormat("h:mm:ss a", java.util.Locale.US);
    final Runnable blink = new Runnable() { @Override public void run() {
        long now = System.currentTimeMillis() - lagMs, ms = now % 1000;
        if (clock != null) clock.setText(hms.format(new java.util.Date(now)));
        if (dot != null) dot.setVisibility(ms < 500 ? View.VISIBLE : View.INVISIBLE);
        h.postDelayed(this, (ms < 500 ? 500 : 1000) - ms + 5);
    } };

    @Override protected void onDestroy() {
        if (live == this) live = null;
        result("stopped");
        h.removeCallbacksAndMessages(null);
        super.onDestroy();
        big(null);
        for (Tile t : tiles) t.release();
        if (vlc != null) { vlc.release(); vlc = null; }
    }

    int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    TextView text(String s, int sp, boolean bold) {
        TextView v = new TextView(this);
        v.setText(s); v.setTextColor(Color.WHITE); v.setTextSize(sp);
        if (bold) v.setTypeface(Typeface.DEFAULT_BOLD);
        v.setPadding(dp(14), dp(6), dp(14), dp(6));
        v.setShadowLayer(4, 0, 1, Color.BLACK);
        v.setGravity(Gravity.CENTER);
        return v;
    }

    static GradientDrawable round(int fill, int stroke, int radius) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(fill); g.setCornerRadius(radius);
        if (stroke != 0) g.setStroke(2, stroke);
        return g;
    }

    @SuppressWarnings("deprecation")   // FLAG_SHOW_WHEN_LOCKED: only before Android 8.1 (setShowWhenLocked is 27+)
    void overLock() {
        if (android.os.Build.VERSION.SDK_INT >= 27) setShowWhenLocked(true);
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
    }
}
