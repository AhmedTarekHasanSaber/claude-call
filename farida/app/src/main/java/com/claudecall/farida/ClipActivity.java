package com.claudecall.farida;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;
import org.videolan.libvlc.LibVLC;
import org.videolan.libvlc.Media;
import org.videolan.libvlc.MediaPlayer;
import org.videolan.libvlc.util.VLCVideoLayout;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Who the house's cameras saw, as VIDEO on Farida's screen while she is at home (build 22; he asked Dec 20: «وانا بره
 * البيت لو تم رصد شخص فريده توريني صوره من الكاميرا عالشاشه للحظه اللي فيها الشخص / ولو جوه البيت تعرضلي الفيديو»).
 * The page (seen.js) hands over up to 3 of the NAS's person events (FaridaNative.clip); each event's clip comes from the
 * NAS on the home Wi-Fi ONLY (never over Tailscale: the NAS refuses it there too) into her cache on one download thread,
 * the next while one plays, and plays from..till with libVLC like CamsActivity: one VLCVideoLayout, one MediaPlayer,
 * MUTED unless he taps the speaker (and never while she is silent, «شششش»). How it went waits in lastResult for the page
 * (FaridaNative.clipResult(), read when she resumes): nothing played = the page shows the still instead. Never logged:
 * the key, a link, a clip's name.
 * Build 73 (Dec 23 «الكاميرات بتظهر كلها سوا»): one item with "all" = the whole event on ONE split screen, every camera on one
 * clock (/farida/event/<id>-all.mp4, the very file the TV gets), played whole.
 */
public class ClipActivity extends Activity {
    static final String TAG = "Farida";
    static final long CAP_MS = 4 * 60 * 1000;               // the whole show: 4 minutes at most
    static final long CAP_ALL_MS = 10 * 60 * 1000;          // a whole event on one split screen: 10
    static final long MAX_BYTES = 120L * 1024 * 1024;       // one clip: 120 MB at most
    static final Pattern ID = Pattern.compile("^[0-9a-f]{12}$");

    @SuppressLint("StaticFieldLeak")            // (cleared in onDestroy, like CamsActivity.live)
    static volatile ClipActivity live;          // the open one (the bridge: busy / silent / close)
    static volatile String lastResult = "";     // how the last one ended, for the page ("" until one did)
    static volatile long startAt;               // the bridge started one a moment ago (not live yet)
    static final Object FILES = new Object();   // her ev-*.mp4 files: only the newest player touches them
    static int runs;                            // (guarded by FILES)

    /** one event of the page's list */
    static final class Item {
        final String id, label, time;
        final double from, till;                // seconds into its clip
        boolean all;                            // every camera on one split screen (the whole event)
        volatile File file;                     // down (null: not yet, or skipped)
        volatile boolean done;                  // its download is over, one way or the other
        volatile String err;                    // why it was skipped
        boolean shown;                          // its picture showed (main thread)
        Item(String id, String label, String time, double from, double till) {
            this.id = id; this.label = label; this.time = time; this.from = from; this.till = till;
        }
    }

    final Handler h = new Handler(Looper.getMainLooper());
    final List<Item> items = new ArrayList<>();
    LibVLC vlc;
    MediaPlayer p;
    VLCVideoLayout video;
    FrameLayout root;
    TextView msg, caption, tip;
    Speaker speaker;
    boolean loud;               // he tapped the speaker (it starts muted)
    Item playing;               // on the screen now
    int next, played, fails, me;
    String why = "", failWhy = "";   // the last item that didn't play: why (failWhy: the last real failure)
    boolean over;              // lastResult is written: nothing more plays
    Thread dl;
    volatile boolean stopDl;
    volatile HttpURLConnection conn;   // the download now (onDestroy cuts it)

    final Runnable cap = () -> end("time");
    final Runnable stuck = () -> { Item it = playing; if (it != null && !it.shown) over(it, "no picture"); };
    final Runnable tooLong = () -> { Item it = playing; if (it != null) over(it, null); };
    final Runnable untip = () -> { if (tip != null) tip.setVisibility(View.GONE); };

    /** the player's word on the item now playing (VLCObject posts them on the main thread) */
    final MediaPlayer.EventListener events = ev -> {
        Item it = playing;
        if (it == null) return;
        switch (ev.type) {
            case MediaPlayer.Event.Playing:
            case MediaPlayer.Event.ESAdded:
                sound();
                break;
            case MediaPlayer.Event.Vout:
                if (ev.getVoutCount() > 0) seen(it);
                break;
            case MediaPlayer.Event.TimeChanged: {
                long t = ev.getTimeChanged();
                if (t >= ms(it.from) + Math.min(1000, ms(it.till - it.from) / 2)) seen(it);
                if (t >= ms(it.till) + 1500) over(it, null);   // its stop-time didn't stop it
                break;
            }
            case MediaPlayer.Event.EndReached:
            case MediaPlayer.Event.Stopped:   // (its stop-time reached)
                over(it, null);
                break;
            case MediaPlayer.Event.EncounteredError:
                over(it, "player error");
                break;
            default:
                break;
        }
    };

    /** The page's request ({"items": [{"id", "label", "time", "from", "till"}, ...], "sound"}) → its items (1..3), or
     *  null when anything is off (the bridge answers "bad"): each id 12 lowercase hex, 0 <= from < till <= 3600,
     *  label / time strings (or none) on one line, ≤ 60 characters. The same id twice plays once. */
    static List<Item> parse(String json) {
        try {
            JSONArray a = new JSONObject(json).optJSONArray("items");
            if (a == null || a.length() < 1 || a.length() > 3) return null;
            List<Item> out = new ArrayList<>();
            for (int k = 0; k < a.length(); k++) {
                JSONObject x = a.optJSONObject(k);
                if (x == null) return null;
                Object id = x.opt("id"), f = x.opt("from"), t = x.opt("till");
                if (!(id instanceof String) || !ID.matcher((String) id).matches()) return null;
                if (!(f instanceof Number) || !(t instanceof Number)) return null;
                double from = ((Number) f).doubleValue(), till = ((Number) t).doubleValue();
                if (!(from >= 0) || !(till > from) || !(till <= 3600)) return null;
                String label = line(x.opt("label")), time = line(x.opt("time"));
                if (label == null || time == null) return null;
                boolean twice = false;
                for (Item o : out) if (o.id.equals(id)) twice = true;
                if (!twice) out.add(new Item((String) id, label, time, from, till));
                if (x.optBoolean("all", false)) { if (a.length() != 1) return null; out.get(0).all = true; }
            }
            return out;
        } catch (Exception e) { return null; }
    }

    /** a label / a time: a string (or nothing), one line, ≤ 60 characters; null = not a string */
    static String line(Object v) {
        if (v == null || v == JSONObject.NULL) return "";
        if (!(v instanceof String)) return null;
        String s = ((String) v).replaceAll("[\\p{Cntrl}\\u2028\\u2029]+", " ").trim();
        if (s.length() > 60) s = s.substring(0, Character.isHighSurrogate(s.charAt(59)) ? 59 : 60).trim();
        return s;
    }

    /** the saved home-LAN NAS, and she is on its Wi-Fi now: the clips never go over Tailscale */
    static boolean home(Context c, String base) {
        return base != null && !base.isEmpty() && !Nas.viaTs(base) && Nas.onNetOf(c, base);
    }

    /** a player is open, or the bridge started one a moment ago */
    static boolean busy() { return live != null || (startAt != 0 && SystemClock.elapsedRealtime() - startAt < 5000); }

    static void starting() { startAt = SystemClock.elapsedRealtime(); }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Meet.on()) { over = true; startAt = 0; finish(); return; }   // build 85: nothing covers a meeting (it began while this was opening)
        live = this;
        startAt = 0;
        synchronized (FILES) { me = ++runs; }
        String json = getIntent() != null ? getIntent().getStringExtra("json") : null;
        List<Item> l = parse(json);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        overLock();
        WindowManager.LayoutParams wl = getWindow().getAttributes();   // her screen is at full brightness, always
        wl.screenBrightness = 1f;
        getWindow().setAttributes(wl);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        root.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);   // ✕ and the speaker top-right in any language, like the cameras' ✕
        setContentView(root);
        hideBars();
        if (l == null) { end("bad"); return; }   // (the bridge checked it already)
        items.addAll(l);
        try { loud = new JSONObject(json).optBoolean("sound", false); } catch (Exception ignored) { }
        try {
            vlc = newVlc();
            video = new VLCVideoLayout(this);
            root.addView(video, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
            p = new MediaPlayer(vlc);
            p.setVolume(0);   // muted from its very first sound (sound() says it again at each clip)
            p.attachViews(video, null, false, false);
            p.setVideoScale(MediaPlayer.ScaleType.SURFACE_BEST_FIT);
        } catch (Throwable t) {
            Log.w(TAG, "clip player: " + t.getClass().getSimpleName());
            end("no player");
            return;
        }
        msg = text("بجيب الفيديو من البيت…", 24, false);
        root.addView(msg, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
        caption = text("", 22, true);   // the camera's label and the time, under the picture
        caption.setTextDirection(View.TEXT_DIRECTION_RTL);
        caption.setBackground(CamsActivity.round(0x99000000, 0, 12));
        caption.setVisibility(View.GONE);
        FrameLayout.LayoutParams cl = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        cl.bottomMargin = dp(18);
        root.addView(caption, cl);
        tip = text("", 20, false);
        tip.setBackground(CamsActivity.round(0x99000000, 0, 12));
        tip.setVisibility(View.GONE);
        FrameLayout.LayoutParams tl = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        tl.topMargin = dp(24);
        root.addView(tip, tl);
        addButtons();
        label(items.get(0));
        sound();
        Item one = items.get(0);
        h.postDelayed(cap, one.all ? Math.min(CAP_ALL_MS, Math.max(CAP_MS, ms(one.till - one.from) + 60_000)) : CAP_MS);
        dl = new Thread(this::fetchAll, "farida-clips");
        dl.start();
    }

    /** the same libVLC as the cameras (CamsActivity), without its live-stream options: the cameras' microphones are
     *  quiet, so their sound is levelled and raised the same way */
    LibVLC newVlc() {
        List<String> base = Arrays.asList("--vout=android_display,any", "--drop-late-frames", "--skip-frames", "--no-stats",
                "--no-sub-autodetect-file");
        List<String> lev = new ArrayList<>(base);
        lev.addAll(Arrays.asList("--gain=2.5", "--audio-filter=compressor", "--compressor-threshold=-30", "--compressor-ratio=6",
                "--compressor-knee=6", "--compressor-attack=10", "--compressor-release=150", "--compressor-makeup-gain=18"));
        try { return new LibVLC(this, lev); }
        catch (Throwable t) {
            List<String> g = new ArrayList<>(base);
            g.add("--gain=4");
            return new LibVLC(this, g);
        }
    }

    /** over the lock screen, like her own page (MainActivity shows when locked: Huawei refused the device owner, so the
     *  lock screen can stay under her after a restart). Only the TOP activity keeps the lock screen covered: a player that
     *  can't show there would bring the lock screen back over itself, be stopped at once and never play. */
    @SuppressWarnings("deprecation")   // FLAG_SHOW_WHEN_LOCKED: only before Android 8.1 (setShowWhenLocked is 27+)
    void overLock() {
        if (Build.VERSION.SDK_INT >= 27) setShowWhenLocked(true);
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
    }

    @SuppressWarnings("deprecation")   // the tablet runs Android 10: WindowInsetsController is 11+
    void hideBars() {
        root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    void addButtons() {
        int s = dp(52);
        TextView x = text("✕", 26, true);   // like the cameras' ×
        x.setGravity(Gravity.CENTER);
        x.setBackground(CamsActivity.round(0x88000000, 0x55FFFFFF, 999));
        x.setContentDescription("اقفل");
        x.setOnClickListener(v -> end("closed"));
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(s, s, Gravity.TOP | Gravity.END);
        lp.topMargin = dp(16); lp.rightMargin = dp(16);
        root.addView(x, lp);
        speaker = new Speaker(this);
        speaker.setBackground(CamsActivity.round(0x88000000, 0x55FFFFFF, 999));
        speaker.setContentDescription("الصوت");
        speaker.setOnClickListener(v -> tapSound());
        FrameLayout.LayoutParams sl = new FrameLayout.LayoutParams(s, s, Gravity.TOP | Gravity.END);
        sl.topMargin = dp(16); sl.rightMargin = dp(16) + s + dp(12);
        root.addView(speaker, sl);
    }

    /** the speaker: sound on / off; while she is silent it stays off */
    void tapSound() {
        if (MainActivity.silent) { loud = false; say("الصوت مقفول: أنا ساكتة دلوقتي"); }
        else loud = !loud;
        sound();
    }

    /** muted unless he tapped the speaker, and never while she is silent (Bridge.silent calls this too) */
    void sound() {
        boolean on = loud && !MainActivity.silent;
        if (p != null) p.setVolume(on ? 100 : 0);
        if (speaker != null) speaker.set(on);
    }

    void say(String s) {
        tip.setText(s);
        tip.setVisibility(View.VISIBLE);
        h.removeCallbacks(untip);
        h.postDelayed(untip, 2500);
    }

    /** the caption: the camera's label and the time, «١ من ٣» when there are more */
    void label(Item it) {
        String s = it.label;
        if (!it.time.isEmpty()) s = s.isEmpty() ? it.time : s + " · " + it.time;
        if (items.size() > 1) s = (s.isEmpty() ? "" : s + " · ") + ar(items.indexOf(it) + 1) + " من " + ar(items.size());
        caption.setText(s);
        caption.setVisibility(s.isEmpty() ? View.GONE : View.VISIBLE);
    }

    // ---- the clips, one after the other

    /** the next clip that is down plays; one still coming = wait for it; none left = the end */
    void step() {
        if (over || playing != null || p == null) return;
        while (next < items.size()) {
            Item it = items.get(next);
            if (!it.done) { waiting(it); return; }   // its download goes on: the thread calls step() again
            next++;
            if (it.file != null) { play(it); return; }
            skip(it, it.err == null ? "no file" : it.err);
        }
        end("");
    }

    void waiting(Item it) {
        label(it);
        msg.setText(next == 0 ? "بجيب الفيديو من البيت…" : "بجيب اللي بعده…");
        msg.setVisibility(View.VISIBLE);
    }

    void play(Item it) {
        playing = it;
        label(it);
        msg.setVisibility(View.GONE);
        try {
            Media m = new Media(vlc, Uri.fromFile(it.file));
            m.setHWDecoderEnabled(true, false);
            m.addOption(String.format(Locale.US, ":start-time=%.3f", it.from));
            m.addOption(String.format(Locale.US, ":stop-time=%.3f", it.till));
            p.setEventListener(null);   // what the clip before still had to say is dropped (VLCObject empties its queue)
            p.setMedia(m);
            m.release();
            p.setEventListener(events);
            p.play();
        } catch (Throwable t) {
            Log.w(TAG, "clip play: " + t.getClass().getSimpleName());
            over(it, "player error");
            return;
        }
        sound();
        for (int k = 1; k <= 5; k++) h.postDelayed(this::sound, 600L * k);
        h.removeCallbacks(stuck); h.postDelayed(stuck, 12_000);
        h.removeCallbacks(tooLong); h.postDelayed(tooLong, ms(it.till - it.from) + 10_000);
    }

    void seen(Item it) {
        if (it.shown) return;
        it.shown = true;
        h.removeCallbacks(stuck);
        msg.setVisibility(View.GONE);
    }

    /** this item is over (its end, an error, no picture): the next one */
    void over(Item it, String err) {
        if (it != playing) return;   // (an older item's late word)
        playing = null;
        h.removeCallbacks(stuck); h.removeCallbacks(tooLong);
        if (it.shown) played++;
        else skip(it, err != null ? err : "no picture");
        h.post(this::step);
    }

    void skip(Item it, String w) {
        why = w;
        if (fault(w)) { fails++; failWhy = w; }
        Log.w(TAG, "clip " + (items.indexOf(it) + 1) + "/" + items.size() + ": " + w);
    }

    /** a reason that is a failure of hers (not his close, the screen going, nor the house's Wi-Fi left behind) */
    static boolean fault(String w) {
        return !(w.isEmpty() || "closed".equals(w) || "stopped".equals(w) || "not home".equals(w));
    }

    /** the end: how it went, for the page (once), then back to her */
    void end(String reason) {
        result(reason);
        if (!isFinishing()) finish();
    }

    /** lastResult, once: {"ids", "ok": a clip played, "why": what stopped it ("" when ok), "played", "at"}. Written
     *  before this screen goes: her page asks for it at MainActivity.onResume, which comes before this one's onStop. */
    void result(String reason) {
        if (over) return;
        over = true;
        stopDl = true;   // nothing more is needed
        Item it = playing;
        playing = null;
        if (it != null && it.shown) played++;   // the one on the screen counts
        h.removeCallbacks(cap); h.removeCallbacks(stuck); h.removeCallbacks(tooLong);
        if (p != null) p.setVolume(0);
        String w = played > 0 ? "" : !reason.isEmpty() ? reason : !why.isEmpty() ? why : "nothing played";
        JSONArray ids = new JSONArray();
        for (Item x : items) ids.put(x.id);
        try {
            lastResult = new JSONObject().put("ids", ids).put("ok", played > 0).put("why", w).put("played", played)
                    .put("at", System.currentTimeMillis()).toString();
        } catch (Exception e) {
            lastResult = "{\"ids\":[],\"ok\":false,\"why\":\"err\",\"played\":0,\"at\":" + System.currentTimeMillis() + "}";
        }
        Log.w(TAG, "clips: " + played + " of " + items.size() + " played" + (w.isEmpty() ? "" : " (" + w + ")"));
        if (fails > 0 || fault(w)) Diag.add("clips: " + played + " of " + items.size() + " played (" + (fault(w) ? w : failWhy) + ")");
    }

    // ---- the downloads (one thread, in order: the player starts on the first while the next comes)

    void fetchAll() {
        Context c = getApplicationContext();
        synchronized (FILES) {   // older ev-*.mp4 go first (a player that never got to clean up)
            if (me != runs) return;
            File[] l = getCacheDir().listFiles();
            if (l != null) for (File f : l) if (f.getName().startsWith("ev-") && f.getName().endsWith(".mp4")) f.delete();
        }
        String base = Nas.prefs(c).getString("nas", "");
        if (!home(c, base)) { h.post(() -> end("not home")); return; }
        String key = Nas.key(c);
        for (Item it : items) {
            if (stopDl) return;
            it.err = home(c, base) ? get(base, key, it) : "not home";   // (she may have left the house's Wi-Fi meanwhile)
            it.done = true;
            h.post(this::step);
        }
    }

    static String name(Item it) { return "ev-" + it.id + (it.all ? "-all" : "") + ".mp4"; }

    /** one clip → getCacheDir()/ev-<id>.mp4; null = it is down, else a short why (the item is skipped) */
    String get(String base, String key, Item it) {
        File f = new File(getCacheDir(), name(it));
        HttpURLConnection c = null;
        boolean ok = false;
        try {
            c = (HttpURLConnection) new URL(base + "/farida/event/" + it.id + (it.all ? "-all" : "") + ".mp4").openConnection();
            conn = c;
            if (stopDl) return "stopped";
            c.setConnectTimeout(4000);
            c.setReadTimeout(20000);
            c.setUseCaches(false);
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("X-Farida-Key", key);
            int code = c.getResponseCode();
            if (code != 200) return code == 404 ? "gone" : code == 403 ? "refused" : "nas " + code;
            long len = c.getContentLengthLong(), got = 0;
            if (len > MAX_BYTES) return "too big";
            try (InputStream in = c.getInputStream(); OutputStream out = open(f)) {
                byte[] buf = new byte[1 << 16];
                int n;
                while ((n = in.read(buf)) > 0) {
                    if (stopDl) return "stopped";
                    got += n;
                    if (got > MAX_BYTES) return "too big";
                    out.write(buf, 0, n);
                }
            }
            if (got == 0 || (len > 0 && got != len)) return "cut";
            ok = true;
            it.file = f;
            Log.w(TAG, "clip " + (items.indexOf(it) + 1) + "/" + items.size() + " down: " + (got >> 20) + " MB");
            return null;
        } catch (Exception e) {
            return stopDl ? "stopped" : e instanceof java.io.FileNotFoundException ? "disk" : "no answer";
        } finally {
            conn = null;
            if (c != null) c.disconnect();
            if (!ok) synchronized (FILES) { if (me == runs) f.delete(); }
        }
    }

    /** the file, only while this is the newest player (an old player's late thread never writes over a new one's) */
    OutputStream open(File f) throws java.io.IOException {
        synchronized (FILES) {
            if (me != runs || stopDl) throw new java.io.InterruptedIOException("stopped");
            return new FileOutputStream(f);
        }
    }

    // ---- its life

    @Override public void finish() {   // ✕, back, «اقفل» by voice (Bridge.camsClose): he closed it
        result("closed");
        super.finish();
    }

    @Override protected void onUserLeaveHint() {   // HOME: her page comes back at once and asks how it went
        super.onUserLeaveHint();
        end("closed");
    }

    @Override protected void onResume() { super.onResume(); hideBars(); }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) hideBars(); }

    @Override protected void onStop() {   // off the screen = nothing plays (like the cameras)
        super.onStop();
        if (!isFinishing()) end("stopped");
        release(); Away.look(this);
    }

    void release() {
        h.removeCallbacks(stuck); h.removeCallbacks(tooLong);
        if (p != null) { MediaPlayer o = p; p = null; o.setEventListener(null); o.stop(); o.detachViews(); o.release(); }
    }

    @Override protected void onDestroy() {
        if (live == this) live = null;
        result("stopped");
        stopDl = true;
        h.removeCallbacksAndMessages(null);
        super.onDestroy();
        release();
        if (vlc != null) { vlc.release(); vlc = null; }
        final HttpURLConnection c = conn;   // a download still going: cut, off the main thread
        if (c != null) new Thread(() -> { try { c.disconnect(); } catch (Throwable ignored) { } }).start();
        if (dl != null) dl.interrupt();
        synchronized (FILES) { if (me == runs) for (Item it : items) new File(getCacheDir(), name(it)).delete(); }
    }

    // ---- helpers

    static long ms(double s) { return (long) (s * 1000); }

    /** 1 → «١» */
    static String ar(int n) {
        StringBuilder b = new StringBuilder();
        for (char ch : Integer.toString(n).toCharArray()) b.append(ch >= '0' && ch <= '9' ? (char) ('\u0660' + (ch - '0')) : ch);
        return b.toString();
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

    /** the speaker button's icon, drawn (no emoji): its waves while the sound is on, a cross while it is off */
    static final class Speaker extends View {
        boolean on;
        final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG), stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Path cone = new Path();

        Speaker(Context c) {
            super(c);
            fill.setColor(Color.WHITE);
            stroke.setColor(Color.WHITE);
            stroke.setStyle(Paint.Style.STROKE);
            stroke.setStrokeCap(Paint.Cap.ROUND);
        }

        void set(boolean v) { if (on != v) { on = v; invalidate(); } }

        @Override protected void onDraw(Canvas c) {
            super.onDraw(c);
            float s = Math.min(getWidth(), getHeight()) * 0.44f;           // the drawing's size
            float x = getWidth() / 2f - s * 0.5f, y = getHeight() / 2f;    // its left edge, its middle
            stroke.setStrokeWidth(Math.max(2f, s * 0.1f));
            cone.reset();
            cone.moveTo(x, y - s * 0.17f);
            cone.lineTo(x + s * 0.2f, y - s * 0.17f);
            cone.lineTo(x + s * 0.5f, y - s * 0.45f);
            cone.lineTo(x + s * 0.5f, y + s * 0.45f);
            cone.lineTo(x + s * 0.2f, y + s * 0.17f);
            cone.lineTo(x, y + s * 0.17f);
            cone.close();
            c.drawPath(cone, fill);
            float cx = x + s * 0.5f;
            if (on) {
                for (int k = 1; k <= 2; k++) {
                    float r = s * (0.05f + 0.25f * k);
                    c.drawArc(cx - r, y - r, cx + r, y + r, -50, 100, false, stroke);
                }
            } else {
                float a = cx + s * 0.16f, d = s * 0.19f;
                c.drawLine(a, y - d, a + 2 * d, y + d, stroke);
                c.drawLine(a, y + d, a + 2 * d, y - d, stroke);
            }
        }
    }
}
