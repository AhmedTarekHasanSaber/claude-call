package com.claudecall.tv;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.media.AudioManager;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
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
 * Every camera live on the TV at once, straight from the cameras (RTSP, no NAS in between), so the picture is
 * under a second behind (he asked Dec 13: «باقل letency و فشاشات مقسومه»; VLC on the NAS's HLS was ~8 s behind).
 * The NAS opens it over adb: am start -n com.claudecall.tv/.LiveActivity --es cams <base64 of
 * [{"n":"Cam2","l":"البوابة","lo":"rtsp://…sub…","hi":"rtsp://…main…"}]>; --es stop 1 closes it.
 * Remote: arrows pick a camera (its sound plays), OK = that camera full screen in the better stream, back = the grid
 * again, back on the grid = out. Logs (tag ClaudeTV, names only, never a link: they carry the camera's password)
 * say which camera shows a picture, for the NAS to check.
 */
public class LiveActivity extends Activity {
    static final String TAG = "ClaudeTV";
    static final int CACHE_MS = 300;   // what VLC holds before showing: the delay behind the camera

    final Handler h = new Handler(Looper.getMainLooper());
    final List<Tile> tiles = new ArrayList<>();
    static final int HW_MAX = 2;   // the Haier TV's hardware video decoders (Dec 26: the 3rd and 4th tiles hung on «بيوصل…»)
    LibVLC vlc;
    FrameLayout root;
    TextView empty;
    int full = -1;   // the camera shown alone, -1 = the grid

    class Tile {
        String name, label, lo, hi, now;
        FrameLayout box; VLCVideoLayout video; TextView tag, status;
        MediaPlayer p; boolean seen, hw; int fails;
        int vol = 100;   // the NAS's level for this camera (Dec 27 he heard Car Cam much louder: it was never applied)
        int delay = 0;   // ms of extra caching so a camera ahead of the others waits for them (same moment on every tile)
        final Runnable retry = () -> open(now);
        final Runnable stuck = () -> { if (!seen) again("no picture in 12 s"); };
        // (Jan 2) he filmed the grid with the tiles seconds apart (Car Cam 1 five seconds behind Car Cam 2, the same camera):
        // a tile that stalls, or decodes slower than real time, never catches up by itself. Its own clock is watched: the
        // wall time since its first picture minus the stream time it played; past 1.2 s behind, it opens again at the live edge.
        long t0, pt0, lastCatch; int catches;   // (3 at most a view: a decoder always too slow isn't reopened for ever)
        final Runnable drift = new Runnable() { @Override public void run() {
            h.removeCallbacks(this);
            if (p == null || !seen) return;
            h.postDelayed(this, 3000);
            long now = android.os.SystemClock.elapsedRealtime(), pt = p.getTime();
            if (pt <= 0) return;
            if (pt0 <= 0) { t0 = now; pt0 = pt; return; }
            long behind = (now - t0) - (pt - pt0);
            int act = driftAct(behind, now - lastCatch, catches);
            if (act == 2) { catches++; Log.w(TAG, "catch up " + name + ": still " + behind + " ms behind after 3 tries, left as it is"); }
            if (act == 1) {
                lastCatch = now; catches++;
                Log.i(TAG, "catch up " + name + ": " + behind + " ms behind the live edge" + (hw ? "" : " (software decoding)"));
                seen = false; open(now());   // (a second of «بيوصل» on that tile, then live)
            }
        } };
        String now() { return now; }

        long openAt;   // (Jan 2) when it was opened: the time to its first picture is logged, to tell a slow start from a stall
        void open(String url) {
            now = url; openAt = android.os.SystemClock.elapsedRealtime();
            release();
            p = new MediaPlayer(vlc);
            p.attachViews(video, null, false, false);
            p.setVideoScale(MediaPlayer.ScaleType.SURFACE_BEST_FIT);   // as big as fits, never stretched
            Media m = new Media(vlc, Uri.parse(url));
            // the decoder's own frames straight to the TV's video plane, like VLC (Dec 16 «الالوان ف vlc احلي بكتير»: the
            // TV showed our tiles as 957x538 sRGB pictures drawn by OpenGL and stretched to 4K, VLC's as 1280x720 BT.709
            // video the TV's picture engine works on). Forced for the first tries; a camera the decoder refuses falls back.
            // Dec 26 (from the cameras thread, he filmed it 4 times 23:10-23:15): with 4 cameras only 2 showed, a different
            // 2 each time: this TV has two hardware video decoders. At most HW_MAX tiles take one; the others, and a tile
            // that failed twice, decode in software (the sub streams are 768x432, light for the CPU).
            int hwUsed = 0;
            for (Tile t : tiles) if (t != this && t.hw && t.p != null) hwUsed++;
            hw = fails < 2 && hwUsed < HW_MAX;
            if (hw) m.setHWDecoderEnabled(true, true);
            else m.setHWDecoderEnabled(false, false);
            m.addOption(":network-caching=" + (CACHE_MS + delay));
            m.addOption(":rtsp-tcp");
            p.setMedia(m);
            m.release();
            final MediaPlayer me = p;
            p.setEventListener(ev -> {
                if (me != p) return;
                switch (ev.type) {
                    case MediaPlayer.Event.Vout:
                        if (ev.getVoutCount() > 0 && !seen) {
                            seen = true; fails = 0; status.setVisibility(View.GONE); h.removeCallbacks(stuck);
                            TvStats.opened(LiveActivity.this, true);   // (its first picture)
                            t0 = 0; pt0 = 0; h.removeCallbacks(drift); h.postDelayed(drift, 4000);
                            Log.i(TAG, "picture " + name + (url.equals(hi) && !hi.equals(lo) ? " (full)" : "") + " after "
                                    + (android.os.SystemClock.elapsedRealtime() - openAt) + " ms (wait " + delay + ", " + (hw ? "hw" : "sw") + ")");
                        }
                        break;
                    case MediaPlayer.Event.Playing:
                    case MediaPlayer.Event.ESAdded:   // the sound starts later than play(): its volume is set again then
                        sound(); break;
                    case MediaPlayer.Event.EncounteredError: again("VLC error"); break;
                    case MediaPlayer.Event.EndReached: again("the stream ended"); break;
                }
            });
            p.play();
            p.setVolume(isLoud() ? vol : 0);   // ignored by libVLC until its audio output exists: again below and on ESAdded
            for (int k = 1; k <= 5; k++) h.postDelayed(LiveActivity.this::sound, 1500L * k);
            h.removeCallbacks(stuck); h.postDelayed(stuck, 12000);
        }

        void again(String why) {
            fails++; seen = false;
            Log.w(TAG, "no picture " + name + ": " + why + " (try " + fails + ")");
            say(fails > 2 ? "الكاميرا مش بترد، بحاول تاني…" : "بيوصل…");
            h.removeCallbacks(retry); h.removeCallbacks(stuck);
            h.postDelayed(retry, Math.min(15000, 2000L * fails));
        }

        void say(String s) { status.setText(s); status.setVisibility(View.VISIBLE); }

        boolean isLoud() {
            int i = tiles.indexOf(this);
            if (full >= 0) return i == full;
            // Dec 30 (TV 34): the camera somebody speaks at, named by the NAS (one sound at a time: two cameras = an echo);
            // the remote's own pick wins for 20 s after he moved
            if (speaker != null && !speaker.isEmpty() && System.currentTimeMillis() - pickedAt > 20000 && hasTile(speaker)) return name.equals(speaker);
            return box.hasFocus() || (focused() < 0 && i == 0);
        }

        void release() {
            h.removeCallbacks(retry); h.removeCallbacks(stuck); h.removeCallbacks(drift);
            if (p != null) { MediaPlayer o = p; p = null; o.setEventListener(null); o.stop(); o.detachViews(); o.release(); }
        }
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        List<String> base = Arrays.asList("--vout=android_display,any", "--rtsp-tcp", "--network-caching=" + CACHE_MS,
                "--clock-jitter=0", "--clock-synchro=0", "--drop-late-frames", "--skip-frames", "--no-stats", "--no-sub-autodetect-file");
        // the cameras' microphones are quiet (he said Dec 15 «الصوت برضو واطي مع ال live… اسمع اللي حصل مش اشوف بس»):
        // quiet sound is raised and levelled (compressor + makeup gain) and the whole of it louder; a libVLC without the
        // compressor gets the plain gain
        List<String> loud = new ArrayList<>(base);
        loud.addAll(Arrays.asList("--gain=2.5", "--audio-filter=compressor", "--compressor-threshold=-30", "--compressor-ratio=6",
                "--compressor-knee=6", "--compressor-attack=10", "--compressor-release=150", "--compressor-makeup-gain=18"));
        try { vlc = new LibVLC(this, new ArrayList<>(loud)); }
        catch (Throwable t) {
            Log.w(TAG, "no compressor: " + t);
            List<String> g = new ArrayList<>(base); g.add("--gain=4");
            vlc = new LibVLC(this, new ArrayList<>(g));
        }
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        setContentView(root);
        hideBars();
        root.addOnLayoutChangeListener((v, l, t, r, bt, ol, ot, or, ob) -> { if (r - l != or - ol || bt - t != ob - ot) layout(); });
        start(getIntent());
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); start(i); }

    void hideBars() {
        root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    void start(Intent i) {
        if (i != null && i.hasExtra("stop")) { Log.i(TAG, "closed by the house"); finish(); return; }
        TvStats.opening(this);   // (did the cameras come up, and how fast — TvStats)
        String cams = i == null ? null : i.getStringExtra("cams");
        if (cams != null) freshGen++;
        SharedPreferences sp = getSharedPreferences("tv", MODE_PRIVATE);
        try {
            String js;
            if (cams != null) { js = new String(Base64.decode(cams, Base64.DEFAULT), "UTF-8"); sp.edit().putString("cams", js).apply(); }
            else js = sp.getString("cams", "[]");   // opened from the TV's home: the cameras the house sent last
            JSONArray arr = new JSONArray(js);
            // the NAS's clips address rides with the cameras (for «كليبات الكاميرات»)
            for (int k = 0; k < arr.length(); k++) {
                JSONObject o = arr.optJSONObject(k); String nas = o == null ? "" : o.optString("nas");
                if (nas.startsWith("http")) {
                    if (nas.endsWith("/")) nas = nas.substring(0, nas.length() - 1);
                    if (!nas.equals(sp.getString("nas", null))) sp.edit().putString("nas", nas).apply();
                    break;
                }
            }
            why = "";
            if (cams != null) build(arr); else fresh(sp, arr);
        } catch (Exception e) {
            Log.e(TAG, "bad camera list: " + e.getClass().getSimpleName());
            if (cams != null) build(new JSONArray()); else fresh(sp, new JSONArray());
        }
    }

    /** Dec 27 (TV 29): opened from the TV's own menu it showed the cameras of the last live view the house sent (4 of 5:
     *  Husky, added since, was missing). Now it asks the NAS for every camera at once and shows the new list if it differs.
     *  Jan 2, 2027: the house is asked first and the list it had waits for the answer (a home Wi-Fi's moment): what he shut on
     *  the TV from his phone isn't shown from an old list. The house away: the old list, as before. */
    void fresh(SharedPreferences sp, JSONArray had) {
        final int gen = ++freshGen;
        if (!sp.getString("nas", "").startsWith("http")) { build(had); return; }
        new Thread(() -> {
            House.Res r = House.get(this, "/live.json", 2500, 4000); String no = House.no(r); JSONArray arr = had;
            if (r.code == 200) try {
                JSONArray got = new JSONArray(r.text);
                if (got.length() > 0) { arr = got; sp.edit().putString("cams", r.text).apply(); }
            } catch (Exception e) { Log.i(TAG, "fresh list: " + e.getClass().getSimpleName()); }
            if (no.equals("gone")) House.gone(this); else if (no.equals("cams")) sp.edit().putString("cams", "[]").apply();
            final JSONArray l = no.isEmpty() ? arr : new JSONArray();
            Log.i(TAG, "fresh list: " + r.code + (no.isEmpty() ? "" : " " + no) + ", " + l.length() + " camera(s)");
            h.post(() -> { if (gen == freshGen && !isFinishing() && !stopped) { why = no; build(l); } });
        }).start();
    }
    String why = "";   // why the screen has no camera: "cams" = shut from his phone, "gone" = the TV's link was undone, "" = none came yet
    boolean stopped;
    /** the house's word every few seconds (Upd): he moved the cameras' switch of the TV while this is on the screen */
    void house(JSONObject j) {
        boolean open = j.optInt("cams", 1) == 1;
        if (open != why.equals("cams")) return;
        Log.i(TAG, "the cameras were " + (open ? "opened" : "shut") + " from his phone");
        fresh(getSharedPreferences("tv", MODE_PRIVATE), new JSONArray());
    }

    int freshGen = 0;

    void build(JSONArray a) {
        for (Tile t : tiles) t.release();
        tiles.clear(); root.removeAllViews(); full = -1;
        lagSum = 0; lagN = 0;
        for (int k = 0; k < a.length() && k < 9; k++) {
            JSONObject o = a.optJSONObject(k);
            if (o == null || o.optString("lo").isEmpty()) continue;
            Tile t = new Tile();
            t.name = o.optString("n", "Cam"); t.label = o.optString("l", t.name);
            t.lo = o.optString("lo"); t.hi = o.optString("hi", t.lo); if (t.hi.isEmpty()) t.hi = t.lo;
            double lg = o.optDouble("lag", 0); if (lg > 0 && lg < 150) { lagSum += lg; lagN++; }
            t.vol = Math.max(10, Math.min(200, o.optInt("vol", 100)));
            t.delay = Math.max(0, Math.min(3000, o.optInt("wait", 0)));
            t.box = new FrameLayout(this);
            t.box.setFocusable(true);
            t.box.setBackgroundColor(Color.rgb(19, 18, 9));
            t.video = new VLCVideoLayout(this);
            t.box.addView(t.video, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
            // the camera's name like on the clips (he said Dec 15: «رقم الكاميرات مش بيتكتب زي فالكليبات… يمين مش شمال»):
            // «Cam2 · Indoor», top left, white DejaVu Sans Bold on half-black, sized to the tile (`tagFit`)
            t.tag = new TextView(this);
            // one name (Dec 27 «Car Cam · Car Cam 1» was two): the label alone when it already holds the name
            t.tag.setText(t.label.isEmpty() || t.label.equalsIgnoreCase(t.name) ? t.name
                    : t.label.toLowerCase().contains(t.name.toLowerCase()) ? t.label : t.name + " · " + t.label);
            t.tag.setTextColor(Color.WHITE); t.tag.setTypeface(tagFont()); t.tag.setBackgroundColor(0x80000000);
            t.tag.setTextDirection(View.TEXT_DIRECTION_LTR); t.tag.setIncludeFontPadding(false);
            t.box.addView(t.tag, new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.LEFT));
            t.status = text("بيوصل…", 24, false);
            t.box.addView(t.status, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
            final Tile me = t;
            t.box.setOnFocusChangeListener((v, f) -> {
                v.setForeground(f && tiles.size() > 1 && full < 0 ? round(0, 0xFFFFFFFF) : null);
                sound();
            });
            t.box.setOnClickListener(v -> toggle(tiles.indexOf(me)));
            tiles.add(t);
            root.addView(t.box);
        }
        // Dec 27 he asked «المربعات … تبقى تحت بعض، وكأن في مربع فاضي لكاميرا جديدة»: the grid is always full rows, a free
        // place drawn as an empty box (dim frame, «كاميرا جديدة») where the next camera will go, never a centred last row
        spare.clear();
        int nT = tiles.size(), colsT = nT == 1 ? 1 : nT <= 4 ? 2 : 3, slotsT = nT <= 1 ? nT : ((nT + colsT - 1) / colsT) * colsT;
        for (int k = nT; k < slotsT; k++) {
            TextView sp = new TextView(this);
            sp.setText("كاميرا جديدة"); sp.setTextColor(0x66FFFFFF); sp.setGravity(Gravity.CENTER);
            sp.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18); sp.setTypeface(tagFont());
            sp.setBackground(round(0x12FFFFFF, 0x33FFFFFF)); sp.setFocusable(false);
            spare.add(sp); root.addView(sp);
        }
        // the clock shows the time the cameras print (he said Dec 15 «ال timer اللي تحت مش synced مع الكاميرات»): the
        // relay runs behind what the cameras film by a lag the NAS measures (`lag` per camera), so the clock runs that late too
        lagMs = lagN > 0 ? Math.round(lagSum / lagN * 1000) : 0;
        Log.i(TAG, "clock " + (lagMs / 1000.0) + " s behind the wall clock (the cameras' delay)");
        TextView clock = new TextView(this); this.clock = clock;
        clock.setTextColor(Color.WHITE); clock.setTextSize(24); clock.setTypeface(Typeface.DEFAULT_BOLD);
        clock.setPadding(14, 6, 18, 6);
        // «LIVE» and a red dot that lights and goes out with the clock (he asked Dec 15: «كلمه live و نقطه حمرا بتنور
        // و تطفي مع ال timer»): on for the first half of every second, from the moment the clock's second changes
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL); bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        bar.setPadding(18, 0, 0, 0); bar.setBackground(round(0x99000000, 0));
        dot = new View(this);
        GradientDrawable red = new GradientDrawable(); red.setShape(GradientDrawable.OVAL); red.setColor(0xFFE5322D);
        dot.setBackground(red);
        LinearLayout.LayoutParams dl = new LinearLayout.LayoutParams(22, 22); dl.rightMargin = 10;
        bar.addView(dot, dl);
        TextView live = new TextView(this);
        live.setText("LIVE"); live.setTextColor(Color.WHITE); live.setTextSize(24); live.setTypeface(Typeface.DEFAULT_BOLD);
        live.setLetterSpacing(0.08f);
        bar.addView(live);
        bar.addView(clock);
        FrameLayout.LayoutParams cl = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        cl.bottomMargin = 20;
        root.addView(bar, cl);
        h.removeCallbacks(blink); if (tiles.isEmpty()) bar.setVisibility(View.GONE); else h.post(blink);   // (no camera: nothing is live)
        // «الكليبات» on the screen itself (he said Dec 17 «مش بعرف بالريموت اجيب الشاشه اللي فيها list الكليبات»: his
        // remote has no MENU / INFO key): bottom right, ⬇ from the lowest cameras reaches it, OK opens the clips
        clipsBtn = text("الكليبات  ▸", 22, true);
        clipsBtn.setFocusable(true); clipsBtn.setClickable(true);
        clipsBtn.setBackground(round(0x99000000, 0)); clipsBtn.setPadding(22, 10, 22, 10);
        clipsBtn.setOnFocusChangeListener((v, f) -> {
            v.setBackground(round(f ? 0xF2FFFFFF : 0x99000000, 0));
            ((TextView) v).setTextColor(f ? Color.BLACK : Color.WHITE); ((TextView) v).setShadowLayer(f ? 0 : 4, 0, 1, Color.BLACK);
        });
        clipsBtn.setOnClickListener(v -> openClips("the on-screen button"));
        FrameLayout.LayoutParams bl = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.RIGHT);
        bl.bottomMargin = 20; bl.rightMargin = 24;
        root.addView(clipsBtn, bl);
        // «الإصدار N» (Jan 2, 2027, his rule for every app): bottom left, ⬅ from «الكليبات» reaches it, OK looks for a newer one at once
        verBtn = text("الإصدار " + Upd.mine(this), 18, false);
        verBtn.setFocusable(true); verBtn.setClickable(true);
        verBtn.setBackground(round(0x99000000, 0)); verBtn.setPadding(22, 10, 22, 10);
        verBtn.setOnFocusChangeListener((v, f) -> {
            v.setBackground(round(f ? 0xF2FFFFFF : 0x99000000, 0));
            ((TextView) v).setTextColor(f ? Color.BLACK : Color.WHITE); ((TextView) v).setShadowLayer(f ? 0 : 4, 0, 1, Color.BLACK);
        });
        verBtn.setOnClickListener(v -> upd.look());
        FrameLayout.LayoutParams vl = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.LEFT);
        vl.bottomMargin = 20; vl.leftMargin = 24;
        root.addView(verBtn, vl);
        empty = text(why.equals("cams") ? "الكاميرات مقفولة على التلفزيون من الموبايل" : why.equals("gone") ? "التلفزيون اتفك ربطه من الموبايل: افتح فريدة تاني واكتب كود جديد" : "مفيش كاميرات لسه: افتح البث الحي من تطبيق فريدة", 28, false);
        empty.setVisibility(tiles.isEmpty() ? View.VISIBLE : View.GONE);
        root.addView(empty, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
        StringBuilder names = new StringBuilder();
        for (Tile t : tiles) names.append(t.name).append(' ');
        Log.i(TAG, "showing " + tiles.size() + " camera(s): " + names.toString().trim());
        layout();
        root.post(() -> { for (Tile t : tiles) t.open(t.lo); });   // after the boxes have their size
        if (!tiles.isEmpty()) tiles.get(0).box.requestFocus(); else clipsBtn.requestFocus();
    }

    TextView clipsBtn, verBtn; int lastTile;
    final Upd upd = new Upd(this, () -> empty != null && tiles.isEmpty(), this::house);   // (cameras on the screen: nothing comes over them by itself)
    @Override public boolean dispatchKeyEvent(KeyEvent e) { return upd.key(e) || super.dispatchKeyEvent(e); }
    final List<View> spare = new ArrayList<>();   // the empty boxes that fill the grid's last row

    void openClips(String how) {
        Log.i(TAG, "clips opened from the live view (" + how + ")");
        startActivity(new Intent(this, ClipsActivity.class));
    }

    /** Is camera k in the grid's lowest row (the same columns `layout` uses)? */
    boolean lowestRow(int k) {
        int n = tiles.size(), cols = n == 1 ? 1 : n <= 4 ? 2 : 3;
        return k >= 0 && k / cols == (n - 1) / cols;
    }

    Typeface font;
    Typeface tagFont() {
        if (font == null) {
            try { font = Typeface.createFromAsset(getAssets(), "DejaVuSans-Bold.ttf"); }
            catch (RuntimeException e) { font = Typeface.DEFAULT_BOLD; }
        }
        return font;
    }

    /** The name the size the clips draw it: 24 px text, a 7 px box border and 12 px from the corner on a 640×360 tile,
     *  scaled to this tile's picture (16:9 inside the box). */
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

    /** A grid of 16:9 boxes as big as the screen allows: 1 = whole screen, 2 = side by side, 3-4 = 2×2, up to 3×3. */
    void layout() {
        int W = root.getWidth(), H = root.getHeight();
        if (W == 0 || H == 0) { root.post(this::layout); return; }
        int n = tiles.size();
        if (n == 0) return;
        for (View v : spare) v.setVisibility(full >= 0 ? View.GONE : View.VISIBLE);
        if (full >= 0) {
            for (int k = 0; k < n; k++) {
                Tile t = tiles.get(k);
                t.box.setVisibility(k == full ? View.VISIBLE : View.GONE);
                if (k == full) { t.box.setLayoutParams(new FrameLayout.LayoutParams(W, H)); tagFit(t, W, H); }
            }
            return;
        }
        int cols = n == 1 ? 1 : n <= 4 ? 2 : 3, rows = (n + cols - 1) / cols, gap = n == 1 ? 0 : 6;
        int cw = (W - gap * (cols - 1)) / cols, ch = cw * 9 / 16;
        if (ch * rows + gap * (rows - 1) > H) { ch = (H - gap * (rows - 1)) / rows; cw = ch * 16 / 9; }
        if (n == 1) { cw = W; ch = H; }
        int x0 = (W - cols * cw - gap * (cols - 1)) / 2, y0 = (H - rows * ch - gap * (rows - 1)) / 2;
        for (int k = 0; k < n; k++) {
            int r = k / cols, c = k % cols;   // full rows, under each other (Dec 27): no centred last row
            FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(cw, ch);
            lp.leftMargin = x0 + c * (cw + gap); lp.topMargin = y0 + r * (ch + gap);
            Tile t = tiles.get(k);
            t.box.setVisibility(View.VISIBLE);
            t.box.setLayoutParams(lp);
            tagFit(t, cw, ch);
        }
        for (int j = 0; j < spare.size(); j++) {   // the free places after the last camera
            int k = n + j, r = k / cols, c = k % cols;
            FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(cw, ch);
            lp.leftMargin = x0 + c * (cw + gap); lp.topMargin = y0 + r * (ch + gap);
            spare.get(j).setLayoutParams(lp);
        }
    }

    void toggle(int k) {
        if (k < 0 || k >= tiles.size() || tiles.size() < 2 && full < 0) return;
        Tile t = tiles.get(k);
        if (full < 0) {
            full = k; t.box.setForeground(null);
            for (int j = 0; j < tiles.size(); j++) if (j != k) tiles.get(j).release();
            layout();
            if (!t.hi.equals(t.lo)) { t.seen = false; t.say("بيوصل…"); t.box.post(() -> t.open(t.hi)); }   // alone = the better stream
        } else {
            full = -1;
            layout();
            root.post(() -> { for (Tile o : tiles) if (o != t || !t.now.equals(t.lo)) o.open(o.lo); });
        }
        sound();
        t.box.requestFocus();
    }

    /** 1 = open the tile again at the live edge, 2 = give up (said once), 0 = nothing. */
    static int driftAct(long behind, long sinceLast, int catches) {
        if (behind <= 1200 || sinceLast <= 15000) return 0;
        return catches < 3 ? 1 : catches == 3 ? 2 : 0;
    }

    int focused() { for (int k = 0; k < tiles.size(); k++) if (tiles.get(k).box.hasFocus()) return k; return -1; }

    volatile String speaker = null; long pickedAt = 0; boolean asking = false;
    boolean hasTile(String n) { for (Tile t : tiles) if (t.name.equals(n)) return true; return false; }
    /** Every ~600 ms while the grid shows more than one camera: which one's sound to play (the NAS's `/live/speaker`). */
    final Runnable ask = new Runnable() { @Override public void run() {
        h.removeCallbacks(this);
        if (isFinishing()) return;
        h.postDelayed(this, 600);
        if (asking || tiles.size() < 2 || full >= 0) return;
        String nas = getSharedPreferences("tv", MODE_PRIVATE).getString("nas", null);
        if (nas == null || !nas.startsWith("http")) return;
        asking = true;
        new Thread(() -> {
            String who = null; House.Res r = House.get(LiveActivity.this, "/live/speaker", 1500, 1500);
            try { if (r.code == 200) who = new JSONObject(r.text).optString("cam", ""); } catch (Exception e) { /* the NAS away: the old way (the remote's pick) */ }
            final String w = who;
            h.post(() -> {
                asking = false;
                if (w != null && !w.isEmpty() && !w.equals(speaker)) { speaker = w; Log.i(TAG, "sound from " + w); sound(); }
            });
        }).start();
    } };

    void sound() { for (Tile t : tiles) if (t.p != null) t.p.setVolume(t.isLoud() ? t.vol : 0); }

    /** The remote's volume keys (he said Dec 15 «زرار الصوت فالبرنامج بتاع التلفزيون مش بيشتغل»): the TV's own
     *  volume up / down / mute here, with its bar on the screen, whatever the cameras' players do. */
    boolean volumeKey(int code) {
        AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
        if (am == null) return false;
        int dir = code == KeyEvent.KEYCODE_VOLUME_UP ? AudioManager.ADJUST_RAISE
                : code == KeyEvent.KEYCODE_VOLUME_DOWN ? AudioManager.ADJUST_LOWER : AudioManager.ADJUST_TOGGLE_MUTE;
        am.adjustStreamVolume(AudioManager.STREAM_MUSIC, dir, AudioManager.FLAG_SHOW_UI);
        Log.i(TAG, "volume key " + code + ": " + am.getStreamVolume(AudioManager.STREAM_MUSIC));
        sound();
        return true;
    }

    @Override public boolean onKeyDown(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_DPAD_UP || code == KeyEvent.KEYCODE_DPAD_DOWN || code == KeyEvent.KEYCODE_DPAD_LEFT || code == KeyEvent.KEYCODE_DPAD_RIGHT)
            { pickedAt = System.currentTimeMillis(); h.post(this::sound); }   // he picks the sound himself for 20 s
        if (code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN || code == KeyEvent.KEYCODE_VOLUME_MUTE
                || code == KeyEvent.KEYCODE_MUTE) return volumeKey(code);
        if (code == KeyEvent.KEYCODE_MENU || code == KeyEvent.KEYCODE_INFO || code == KeyEvent.KEYCODE_GUIDE) {
            openClips("key " + code);
            return true;
        }
        if (verBtn != null && verBtn.hasFocus()) {   // her number: ⬆ the camera it came from, ➡ the clips, OK looks for a newer build
            if (code == KeyEvent.KEYCODE_DPAD_UP && !tiles.isEmpty()) { tiles.get(Math.min(lastTile, tiles.size() - 1)).box.requestFocus(); return true; }
            if (code == KeyEvent.KEYCODE_DPAD_RIGHT) { clipsBtn.requestFocus(); return true; }
            if (code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_ENTER || code == KeyEvent.KEYCODE_NUMPAD_ENTER) { if (e.getRepeatCount() == 0) upd.look(); return true; }
            if (code >= KeyEvent.KEYCODE_DPAD_UP && code <= KeyEvent.KEYCODE_DPAD_RIGHT) return true;
        }
        if (clipsBtn != null && clipsBtn.hasFocus()) {   // from the button: ⬆ back to the camera it came from, ⬅ her number
            if (code == KeyEvent.KEYCODE_DPAD_LEFT && verBtn != null) { verBtn.requestFocus(); return true; }
            if (code == KeyEvent.KEYCODE_DPAD_UP && !tiles.isEmpty()) {
                tiles.get(Math.min(lastTile, tiles.size() - 1)).box.requestFocus(); return true;
            }
            if (code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_ENTER || code == KeyEvent.KEYCODE_NUMPAD_ENTER) {
                openClips("the on-screen button"); return true;
            }
        }
        if (code == KeyEvent.KEYCODE_DPAD_DOWN && full < 0 && clipsBtn != null) {
            int k = focused();
            if (k < 0 || lowestRow(k)) { lastTile = Math.max(k, 0); clipsBtn.requestFocus(); return true; }
        }
        if (code == KeyEvent.KEYCODE_DPAD_CENTER && e.getRepeatCount() > 0) { openClips("a long OK"); return true; }
        if (code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_ENTER || code == KeyEvent.KEYCODE_NUMPAD_ENTER) {
            int k = full >= 0 ? full : focused();
            if (k >= 0) { toggle(k); return true; }
        }
        return super.onKeyDown(code, e);
    }

    @Override public void onBackPressed() {
        if (full >= 0) { toggle(full); return; }
        Log.i(TAG, "closed with back");
        super.onBackPressed();
    }

    @Override protected void onResume() { super.onResume(); hideBars(); h.post(ask); upd.resume(); }
    @Override protected void onPause() { super.onPause(); upd.pause(); }
    @Override protected void onStart() { super.onStart(); stopped = false; }

    @Override protected void onStop() {   // off the screen = nothing pulls the cameras
        super.onStop(); stopped = true;
        TvStats.opened(this, false);   // (gone before any picture)
        h.removeCallbacks(ask);
        for (Tile t : tiles) t.release();
        if (!isFinishing()) { Log.i(TAG, "left the screen"); finish(); }
    }

    View dot; TextView clock; double lagSum; int lagN; long lagMs;
    final java.text.SimpleDateFormat hms = new java.text.SimpleDateFormat("HH:mm:ss", java.util.Locale.US);
    /** The clock and its dot: the cameras' time (wall clock minus their delay), the dot lit at each new second, out at its half. */
    final Runnable blink = new Runnable() { @Override public void run() {
        long now = System.currentTimeMillis() - lagMs, ms = now % 1000;
        if (clock != null) clock.setText(hms.format(new java.util.Date(now)));
        if (dot != null) dot.setVisibility(ms < 500 ? View.VISIBLE : View.INVISIBLE);
        h.postDelayed(this, (ms < 500 ? 500 : 1000) - ms + 5);
    } };

    @Override protected void onDestroy() {
        h.removeCallbacks(blink);
        super.onDestroy();
        for (Tile t : tiles) t.release();
        if (vlc != null) { vlc.release(); vlc = null; }
    }

    TextView text(String s, int sp, boolean bold) {
        TextView v = new TextView(this);
        v.setText(s); v.setTextColor(Color.WHITE); v.setTextSize(sp);
        if (bold) v.setTypeface(Typeface.DEFAULT_BOLD);
        v.setPadding(16, 6, 16, 6);
        v.setShadowLayer(4, 0, 1, Color.BLACK);
        return v;
    }

    static GradientDrawable round(int fill, int stroke) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(fill); g.setCornerRadius(10);
        if (stroke != 0) g.setStroke(5, stroke);
        return g;
    }
}
