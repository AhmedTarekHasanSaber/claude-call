package com.claudecall.tv;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioManager;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;
import org.videolan.libvlc.LibVLC;
import org.videolan.libvlc.Media;
import org.videolan.libvlc.MediaPlayer;
import org.videolan.libvlc.util.VLCVideoLayout;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * The cameras' clips on the TV (he asked Dec 16: «ضيفلي حته فبرنامج claude tv يبقي فيها الكليبات زي اللي فالموبايل …
 * select و شمس و قمر … بطريقه ماتكلش كتير من حجم الكليبات فالعرض»).
 * Two ways in:
 *  - VIEW http://<nas>:8973/<clip>.mp4 (the NAS plays a clip here like in VLC: tv.sh clipwith com.claudecall.tv <url>):
 *    that clip full screen, back to what was before when it ends. A media session says PLAYING / PAUSED and the
 *    position, so the NAS's `tv playing` / `tv pos` see it.
 *  - The TV's home («كليبات الكاميرات») or MENU in the live view: the list by day (sun / moon, length, cameras),
 *    on the right, over the video. OK picks a clip (its number in the line; 1 plays now), OK again takes it out,
 *    OK on the playing one stops it and the next plays. While a clip plays it has the whole screen: the list hides
 *    5 s after the last key and any key brings it back over the video. Only clips.json (a few KB) is fetched; a clip
 *    streams from the NAS only while it plays, nothing is downloaded or kept.
 */
public class ClipsActivity extends Activity {
    static final String TAG = "ClaudeTV";
    static final int HIDE_MS = 5000;

    final Handler h = new Handler(Looper.getMainLooper());
    LibVLC vlc;
    MediaPlayer p;
    MediaSession session;
    FrameLayout root;
    VLCVideoLayout video;
    LinearLayout panel, list;
    ScrollView scroll;
    TextView msg, now, title;
    boolean viewMode, panelShown = true;
    String nas;

    static class Clip { String name; long t; int dur, cams; boolean night; }
    final List<Clip> clips = new ArrayList<>();
    final List<String> line = new ArrayList<>();   // picked, in play order; line[0] plays when `playing` is set
    String playing;   // the clip on the screen now (name), null = nothing
    String viewUrl;   // VIEW mode: the one clip
    // his bulletin on the TV (he said Dec 31): the remote drives it. RIGHT = the story before, LEFT = the next one,
    // UP = 👍 more of this kind, DOWN = 👎 none of this kind again, OK = more about this story, OK again = back to the line.
    // The house answers each key {seek: ms | play: url | say: text}; a «more» film ends back where the line stopped.
    String newsKey, mainUrl, mainName;
    long mainPos = -1;   // >= 0: a «more» film is on, the line waits at this ms
    long startAt;        // where the next play starts (ms)
    boolean waiting, reseek;   // waiting: the house is still making «more» (the line paused at mainPos); reseek: the line was just played again
    final Runnable askOn = () -> { if (mainPos >= 0 && waiting) ask("on", mainPos); };
    TextView note;
    long playStartT;  // the playing clip's start (epoch s), for the clock
    int tries;
    final Map<String, LinearLayout> rows = new HashMap<>();
    final Map<String, TextView> badges = new HashMap<>();

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        // the decoder's frames straight to the TV's video plane, like the live view and VLC (the TV's picture engine
        // works on them: «الالوان ف vlc احلي»). The clips' sound is already levelled by the NAS (its TV volume follows
        // each clip's loudness), so no extra gain here.
        List<String> opts = Arrays.asList("--vout=android_display,any", "--network-caching=1200", "--no-stats", "--no-sub-autodetect-file");
        vlc = new LibVLC(this, new ArrayList<>(opts));
        nas = getSharedPreferences("tv", MODE_PRIVATE).getString("nas", null);

        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        setContentView(root);
        video = new VLCVideoLayout(this);
        root.addView(video, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));

        msg = text("", 28, false);
        msg.setGravity(Gravity.CENTER);
        root.addView(msg, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));

        // the list: on the right (Arabic), about 30 % of the width, over the video
        panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        panel.setBackground(round(0xD9141414, 0, 24));
        panel.setPadding(18, 18, 18, 18);
        title = text("الكليبات", 30, true);
        title.setGravity(Gravity.RIGHT);
        panel.addView(title, new LinearLayout.LayoutParams(-1, -2));
        TextView hint = text("OK يختار · OK تاني يشيله · OK على اللي شغال يوقفه", 16, false);
        hint.setTextColor(0xB3FFFFFF); hint.setGravity(Gravity.RIGHT);
        panel.addView(hint, new LinearLayout.LayoutParams(-1, -2));
        scroll = new ScrollView(this);
        scroll.setVerticalScrollBarEnabled(false);
        list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        scroll.addView(list, new FrameLayout.LayoutParams(-1, -2));
        LinearLayout.LayoutParams sl = new LinearLayout.LayoutParams(-1, 0, 1f); sl.topMargin = 10;
        panel.addView(scroll, sl);
        FrameLayout.LayoutParams pl = new FrameLayout.LayoutParams(-1, -1, Gravity.RIGHT | Gravity.TOP);
        pl.setMargins(0, 30, 30, 30);
        root.addView(panel, pl);
        root.addOnLayoutChangeListener((v, l, t, r, bt, ol, ot, or, ob) -> {
            if (r - l != or - ol) { FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) panel.getLayoutParams(); lp.width = Math.round((r - l) * 0.30f); panel.setLayoutParams(lp); }
        });

        // the playing clip's own time, at the bottom while the list shows
        now = text("", 22, true);
        now.setBackground(round(0x99000000, 0, 10));
        now.setVisibility(View.GONE);
        FrameLayout.LayoutParams nl = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        nl.bottomMargin = 24;
        root.addView(now, nl);

        session = new MediaSession(this, "ClaudeTV clips");
        session.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS | MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { if (p != null) { p.play(); state(); } }
            @Override public void onPause() { if (p != null) { p.pause(); state(); } }
            @Override public void onStop() { stopNow(); }
        });
        session.setActive(true);
        state();
        hideBars();
        start(getIntent());
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); start(i); }

    void hideBars() {
        root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    void start(Intent i) {
        if (i != null && i.hasExtra("stop")) { Log.i(TAG, "clips closed by the house"); finish(); return; }
        TvStats.opening(this);   // (the house asked for a screen: did it come up, and how fast — TvStats)
        Uri d = i == null ? null : i.getData();
        if (d != null && d.getScheme() != null && d.getScheme().startsWith("http")) {
            String base = d.getScheme() + "://" + d.getAuthority();
            if (!base.equals(nas)) { nas = base; getSharedPreferences("tv", MODE_PRIVATE).edit().putString("nas", base).apply(); }
            viewMode = true; viewUrl = d.toString();
            java.util.regex.Matcher nm = java.util.regex.Pattern.compile("/newstv/([0-9a-f]{32})\\.mp4").matcher(viewUrl);
            newsKey = nm.find() ? nm.group(1) : null; mainPos = -1; startAt = 0;
            if (newsKey != null) { mainUrl = viewUrl; mainName = d.getLastPathSegment(); }
            line.clear(); h.removeCallbacks(refresh);
            panel.setVisibility(View.GONE); panelShown = false; msg.setVisibility(View.GONE);
            String n = d.getLastPathSegment();
            Log.i(TAG, "clip from the house: " + n);
            tries = 0; play(n, viewUrl, 0);
            return;
        }
        viewMode = false;
        showPanel();
        load();
    }

    // ---------------- the list ----------------

    final Runnable refresh = () -> load();

    void load() {
        h.removeCallbacks(refresh);
        if (nas == null) {
            msg.setText("افتح البث الحي مرة من تطبيق فريدة عشان أعرف الـ NAS");
            msg.setVisibility(View.VISIBLE); panel.setVisibility(View.GONE);
            return;
        }
        new Thread(() -> {
            House.Res r = House.get(this, "/clips.json", 5000, 8000);
            if (r.code != 200) Log.w(TAG, "clips list: " + r.code);
            final String got = r.code == 200 ? r.text : null; final boolean no = House.no(r).equals("cams");
            h.post(() -> { if (isFinishing() || isDestroyed()) return; if (no) shut(); else shown(got); h.removeCallbacks(refresh); h.postDelayed(refresh, no ? 15000 : 60000); });
        }).start();
    }

    /** Jan 2, 2027: he shut the cameras on the TV from his phone: no list, and a camera's clip that plays from it stops */
    void shut() {
        if (viewMode) return;
        clips.clear(); line.clear(); if (playing != null) next();
        build(null); msg.setText("الكاميرات وكليباتها مقفولة على التلفزيون من الموبايل"); msg.setVisibility(View.VISIBLE);
    }

    final Upd upd = new Upd(this, () -> !viewMode && playing == null, null);   // (a clip, a film or his bulletin on the screen: nothing comes over it)

    void shown(String js) {
        if (viewMode) return;
        if (js == null) {
            if (clips.isEmpty()) { msg.setText("الـ NAS مش بيرد دلوقتي، بحاول تاني…"); msg.setVisibility(View.VISIBLE); }
            return;
        }
        List<Clip> got = new ArrayList<>();
        try {
            JSONArray a = new JSONObject(js).optJSONArray("clips");
            for (int k = 0; a != null && k < a.length(); k++) {
                JSONObject o = a.optJSONObject(k); if (o == null) continue;
                Clip c = new Clip();
                c.name = o.optString("name"); if (c.name.isEmpty()) continue;
                c.t = o.optLong("t"); c.dur = o.optInt("dur"); c.night = o.optBoolean("night");
                JSONArray cm = o.optJSONArray("cams"); c.cams = cm == null ? 0 : cm.length();
                got.add(c);
            }
        } catch (Exception e) { Log.w(TAG, "clips list: bad json"); return; }
        String focus = null;
        View f = getCurrentFocus();
        for (Map.Entry<String, LinearLayout> e : rows.entrySet()) if (e.getValue() == f) focus = e.getKey();
        clips.clear(); clips.addAll(got);
        build(focus);
    }

    static final String[] DAYS = {"الحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"};

    String dayName(long t) {
        Calendar c = Calendar.getInstance(); c.setTimeInMillis(t * 1000);
        Calendar n = Calendar.getInstance();
        int dd = (int) ((startOfDay(n) - startOfDay(c)) / 86400000L);
        String dm = new SimpleDateFormat("dd/MM", Locale.US).format(new Date(t * 1000));
        if (dd == 0) return "النهارده · " + dm;
        if (dd == 1) return "امبارح · " + dm;
        return DAYS[c.get(Calendar.DAY_OF_WEEK) - 1] + " · " + dm;
    }

    static long startOfDay(Calendar c) {
        Calendar k = (Calendar) c.clone();
        k.set(Calendar.HOUR_OF_DAY, 0); k.set(Calendar.MINUTE, 0); k.set(Calendar.SECOND, 0); k.set(Calendar.MILLISECOND, 0);
        return k.getTimeInMillis();
    }

    void build(String focus) {
        list.removeAllViews(); rows.clear(); badges.clear();
        // a picked clip that's gone from the NAS leaves the line (not the one playing)
        for (int k = line.size() - 1; k >= 0; k--) { String n = line.get(k); if (!n.equals(playing) && find(n) == null) line.remove(k); }
        msg.setVisibility(clips.isEmpty() ? View.VISIBLE : View.GONE);
        if (clips.isEmpty()) msg.setText("مفيش كليبات الأسبوع ده");
        String day = null; TextView head = null; int count = 0;
        View first = null;
        for (Clip c : clips) {
            String dn = dayName(c.t);
            if (!dn.equals(day)) {
                if (head != null) head.setText(day + "  (" + count + ")");
                day = dn; count = 0;
                head = text(dn, 20, true); head.setTextColor(0xFFF2A65A); head.setGravity(Gravity.RIGHT);
                LinearLayout.LayoutParams hl = new LinearLayout.LayoutParams(-1, -2); hl.topMargin = list.getChildCount() == 0 ? 0 : 16;
                list.addView(head, hl);
            }
            count++;
            LinearLayout r = row(c);
            list.addView(r);
            if (first == null) first = r;
        }
        if (head != null) head.setText(day + "  (" + count + ")");
        marks();
        View want = focus != null ? rows.get(focus) : null;
        if (want == null && playing != null) want = rows.get(playing);
        if (want == null) want = first;
        if (want != null && panelShown) want.requestFocus();
    }

    Clip find(String n) { for (Clip c : clips) if (c.name.equals(n)) return c; return null; }

    LinearLayout row(Clip c) {
        LinearLayout r = new LinearLayout(this);
        r.setOrientation(LinearLayout.HORIZONTAL);
        r.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        r.setGravity(Gravity.CENTER_VERTICAL);
        r.setFocusable(true); r.setClickable(true);
        r.setPadding(14, 10, 14, 10);
        r.setBackground(round(0x00000000, 0, 14));
        LinearLayout.LayoutParams rl = new LinearLayout.LayoutParams(-1, -2); rl.topMargin = 6;
        r.setLayoutParams(rl);

        TextView time = text(new SimpleDateFormat("HH:mm", Locale.US).format(new Date(c.t * 1000)), 24, true);
        time.setTextDirection(View.TEXT_DIRECTION_LTR);
        r.addView(time, new LinearLayout.LayoutParams(-2, -2));
        ImageView ic = new ImageView(this);
        ic.setImageResource(getResources().getIdentifier(c.night ? "ic_moon" : "ic_sun", "drawable", getPackageName()));
        LinearLayout.LayoutParams il = new LinearLayout.LayoutParams(30, 30); il.setMarginStart(8); il.setMarginEnd(8);
        r.addView(ic, il);
        String cams = c.cams <= 1 ? "كاميرا" : c.cams == 2 ? "كاميرتين" : c.cams + " كاميرات";
        TextView info = text(String.format(Locale.US, "%d:%02d", c.dur / 60, c.dur % 60) + " · " + cams, 18, false);
        info.setTextColor(0xCCFFFFFF);
        r.addView(info, new LinearLayout.LayoutParams(0, -2, 1f));
        TextView badge = text("", 18, true);
        badge.setGravity(Gravity.CENTER); badge.setPadding(0, 0, 0, 0);
        badge.setVisibility(View.INVISIBLE);
        r.addView(badge, new LinearLayout.LayoutParams(40, 40));

        r.setOnFocusChangeListener((v, f) -> {
            v.setBackground(f ? round(0x33FFFFFF, 0xFFFFFFFF, 14) : round(0x00000000, 0, 14));
            v.animate().scaleX(f ? 1.03f : 1f).scaleY(f ? 1.03f : 1f).setDuration(150).start();
        });
        final String name = c.name;
        r.setOnClickListener(v -> pick(name));
        rows.put(c.name, r); badges.put(c.name, badge);
        return r;
    }

    /** Each picked clip's number in the line; the one on the screen glows. */
    void marks() {
        for (Map.Entry<String, TextView> e : badges.entrySet()) {
            TextView b = e.getValue(); int k = line.indexOf(e.getKey());
            if (k < 0) { b.setVisibility(View.INVISIBLE); continue; }
            boolean on = k == 0 && e.getKey().equals(playing);
            b.setText(String.valueOf(k + 1));
            GradientDrawable g = new GradientDrawable(); g.setShape(GradientDrawable.OVAL);
            g.setColor(on ? 0xFFE8734A : 0xFF3A3A3A);
            if (on) g.setStroke(4, 0xFFFFD2B8);
            b.setBackground(g);
            b.setVisibility(View.VISIBLE);
        }
    }

    void pick(String name) {
        if (name.equals(playing)) {   // the one on the screen: stop it, the next one plays
            Log.i(TAG, "clip stopped: " + name);
            line.remove(name); next();
        } else if (line.contains(name)) { line.remove(name); }   // waiting: out of the line
        else { line.add(name); if (playing == null) next(); }
        marks();
        poke();
    }

    void next() {
        if (line.isEmpty()) { stopPlayer(); playing = null; now.setVisibility(View.GONE); showPanel(); state(); marks(); return; }
        String n = line.get(0); Clip c = find(n);
        tries = 0;
        play(n, nas + "/" + Uri.encode(n), c == null ? 0 : c.t);
        marks();
    }

    // ---------------- the player ----------------

    void play(String name, String url, long t0) {
        stopPlayer();
        playing = name; playStartT = t0;
        p = new MediaPlayer(vlc);
        p.attachViews(video, null, false, false);
        p.setVideoScale(MediaPlayer.ScaleType.SURFACE_BEST_FIT);
        Media m = new Media(vlc, Uri.parse(url));
        m.setHWDecoderEnabled(true, tries < 1);
        if (startAt > 0) { m.addOption(":start-time=" + (startAt / 1000.0)); startAt = 0; }
        p.setMedia(m); m.release();
        final MediaPlayer me = p;
        p.setEventListener(ev -> {
            if (me != p) return;
            switch (ev.type) {
                case MediaPlayer.Event.Playing: TvStats.opened(ClipsActivity.this, true); state(); break;
                case MediaPlayer.Event.Paused: state(); break;
                case MediaPlayer.Event.EndReached: Log.i(TAG, "clip ended: " + name); h.post(() -> ended(name)); break;
                case MediaPlayer.Event.EncounteredError: Log.w(TAG, "clip error: " + name); h.post(() -> failed(name, url, t0)); break;
            }
        });
        p.play();
        Log.i(TAG, "clip playing: " + name);
        state();
        h.removeCallbacks(tick); h.post(tick);
        if (!viewMode) poke();
    }

    void ended(String name) {
        if (!name.equals(playing)) return;
        if (mainPos >= 0) { if (!waiting) { waiting = true; say("ثواني، الجزء اللي بعده…", 30000); ask("on", mainPos); } return; }   // (a «more» chapter's end: the next one, or the line again)
        if (viewMode) { stopPlayer(); playing = null; state(); finish(); return; }
        line.remove(name); next();
    }

    void failed(String name, String url, long t0) {
        if (!name.equals(playing)) return;
        if (++tries <= 1) { final int k = tries; h.postDelayed(() -> { if (name.equals(playing)) { tries = k; play(name, url, t0); } }, 1500); return; }
        if (mainPos >= 0) { long at = mainPos; backToLine(); ask("back", at); return; }
        if (viewMode) { stopPlayer(); playing = null; state(); finish(); return; }
        line.remove(name); next();
    }

    void stopNow() {
        if (viewMode) { stopPlayer(); playing = null; state(); finish(); return; }
        line.clear(); next();
    }

    void stopPlayer() {
        h.removeCallbacks(tick);
        if (p != null) { MediaPlayer o = p; p = null; o.setEventListener(null); o.stop(); o.detachViews(); o.release(); }
    }

    /** What the NAS reads with `tv playing` / `tv pos`: the session's state and position. */
    void state() {
        if (session == null) return;
        int st = p == null ? PlaybackState.STATE_STOPPED : p.isPlaying() ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED;
        long pos = p == null ? 0 : Math.max(0, p.getTime());
        session.setPlaybackState(new PlaybackState.Builder()
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP)
                .setState(st, pos, st == PlaybackState.STATE_PLAYING ? 1f : 0f).build());
    }

    final SimpleDateFormat hms = new SimpleDateFormat("HH:mm:ss", Locale.US);
    final Runnable tick = new Runnable() { @Override public void run() {
        state();
        if (p != null && playStartT > 0 && panelShown && !viewMode) {
            long at = playStartT * 1000 + Math.max(0, p.getTime());
            int k = line.indexOf(playing);
            now.setText(hms.format(new Date(at)) + (line.size() > 1 ? "  ·  " + (k + 1) + "/" + line.size() : ""));
            now.setVisibility(View.VISIBLE);
        } else now.setVisibility(View.GONE);
        if (p != null) h.postDelayed(this, 500);
    } };

    // ---------------- the panel over the video ----------------

    final Runnable hide = () -> { if (playing != null && !viewMode) hidePanel(); };

    void poke() { h.removeCallbacks(hide); if (playing != null) h.postDelayed(hide, HIDE_MS); }

    void showPanel() {
        if (viewMode) return;
        panelShown = true;
        if (nas != null) panel.setVisibility(View.VISIBLE);
        View f = getCurrentFocus();
        if (f == null || !rows.containsValue(f)) {
            View want = playing != null ? rows.get(playing) : null;
            if (want == null && list.getChildCount() > 1) want = rows.isEmpty() ? null : rows.get(clips.get(0).name);
            if (want != null) want.requestFocus();
        }
        poke();
    }

    void hidePanel() { panelShown = false; panel.setVisibility(View.GONE); now.setVisibility(View.GONE); }

    boolean volumeKey(int code) {
        AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
        if (am == null) return false;
        int dir = code == KeyEvent.KEYCODE_VOLUME_UP ? AudioManager.ADJUST_RAISE
                : code == KeyEvent.KEYCODE_VOLUME_DOWN ? AudioManager.ADJUST_LOWER : AudioManager.ADJUST_TOGGLE_MUTE;
        am.adjustStreamVolume(AudioManager.STREAM_MUSIC, dir, AudioManager.FLAG_SHOW_UI);
        return true;
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int code = e.getKeyCode(); if (upd.key(e)) return true;
        if (code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN || code == KeyEvent.KEYCODE_VOLUME_MUTE || code == KeyEvent.KEYCODE_MUTE) {
            if (e.getAction() == KeyEvent.ACTION_DOWN) volumeKey(code);
            return true;
        }
        switch (code) {
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: case KeyEvent.KEYCODE_MEDIA_PLAY: case KeyEvent.KEYCODE_MEDIA_PAUSE:
                if (e.getAction() == KeyEvent.ACTION_DOWN && p != null) {
                    if (code == KeyEvent.KEYCODE_MEDIA_PAUSE || (code == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE && p.isPlaying())) p.pause(); else p.play();
                    state();
                }
                return true;
            case KeyEvent.KEYCODE_MEDIA_STOP:
                if (e.getAction() == KeyEvent.ACTION_DOWN) stopNow();
                return true;
        }
        if (viewMode && newsKey != null) {
            String a = newsAction(code);
            if (a != null) { if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) newsKey(a); return true; }
        }
        if (viewMode) return super.dispatchKeyEvent(e);
        boolean nav = code == KeyEvent.KEYCODE_DPAD_UP || code == KeyEvent.KEYCODE_DPAD_DOWN || code == KeyEvent.KEYCODE_DPAD_LEFT
                || code == KeyEvent.KEYCODE_DPAD_RIGHT || code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_ENTER
                || code == KeyEvent.KEYCODE_NUMPAD_ENTER || code == KeyEvent.KEYCODE_BACK;
        if (nav && !panelShown) {   // the list was hidden over the video: this key only brings it back
            if (e.getAction() == KeyEvent.ACTION_UP) showPanel();
            return true;
        }
        if (nav) poke();
        return super.dispatchKeyEvent(e);
    }

    // ---------------- his bulletin: the remote ----------------

    static String newsAction(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_DPAD_RIGHT: return "prev";   // (his words: the right arrow = the story before)
            case KeyEvent.KEYCODE_DPAD_LEFT: return "next";
            case KeyEvent.KEYCODE_DPAD_UP: return "up";
            case KeyEvent.KEYCODE_DPAD_DOWN: return "down";
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER: case KeyEvent.KEYCODE_NUMPAD_ENTER: return "ok";
        }
        return null;
    }

    void newsKey(String a) {
        // (Dec 31 he pressed OK and the details never came: the line went on while the house gathered them, so he pressed
        // again and each press asked for another story. Now OK pauses the line at once and waits with words on the screen;
        // OK while it waits only says it is coming; OK in a chapter = back to the line.)
        if (a.equals("ok") && waiting) { say("لسه بجهّز التفاصيل… السهم يمين أو شمال يرجّعك للنشرة", 60000); return; }
        if (a.equals("ok") && mainPos >= 0) { long at = mainPos; say("نكمّل النشرة"); backToLine(); ask("back", at); return; }
        if (a.equals("ok")) {
            mainPos = p == null ? 0 : Math.max(0, p.getTime()); waiting = true;
            if (p != null) p.pause();
            say("ثواني، بجيبلك تفاصيل أكتر…", 60000); ask("ok", mainPos); return;
        }
        if (mainPos >= 0 && (a.equals("prev") || a.equals("next"))) { long at = mainPos; backToLine(); ask(a, at); return; }   // (out of «more», then the story before / after)
        long pos = p == null ? 0 : Math.max(0, p.getTime());
        ask(a, mainPos >= 0 ? mainPos : pos);
    }

    /** GET <nas>/newstv/<key>/<action>?pos=<ms>&more=<0|1> → {seek, play, say} */
    void ask(String a, long pos) {
        final String key = newsKey, u = nas + "/newstv/" + key + "/" + a + "?pos=" + pos + "&more=" + (mainPos >= 0 ? 1 : 0);
        new Thread(() -> {
            JSONObject r = null;
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
                c.setConnectTimeout(4000); c.setReadTimeout(a.equals("ok") || a.equals("on") ? 60000 : 8000);
                int code = c.getResponseCode();
                if (code == 404) r = new JSONObject();   // (a house that doesn't know the key yet: quiet)
                if (code == 200) {
                    InputStream in = c.getInputStream(); ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[4096]; int n;
                    while ((n = in.read(b)) > 0) o.write(b, 0, n);
                    r = new JSONObject(o.toString("UTF-8"));
                }
                c.disconnect();
            } catch (Exception ex) { Log.w(TAG, "bulletin key " + a + ": " + ex); }
            final JSONObject j = r;
            h.post(() -> answered(key, a, j));
        }, "news-key").start();
    }

    void answered(String key, String a, JSONObject j) {
        if (!key.equals(newsKey) || isFinishing()) return;
        boolean more = a.equals("ok") || a.equals("on");
        if (a.equals("on") && mainPos < 0) return;   // (he went back to the line meanwhile)
        if (a.equals("ok") && mainPos >= 0 && !waiting) return;
        if (j == null) {
            if (more) { long at = mainPos; backToLine(); ask("back", at); say("البيت مردّش، كمّلنا النشرة"); }
            else if (!a.equals("back")) say("البيت مردّش، جرّب تاني");
            return;
        }
        String t = j.optString("say", "");
        int again = j.optInt("again", 0);
        if (more && again > 0) {   // not ready yet: the line stays paused where it was, her words stay up, ask again
            if (mainPos < 0) { mainPos = p == null ? 0 : Math.max(0, p.getTime()); if (p != null) p.pause(); }
            waiting = true; if (!t.isEmpty()) say(t, again * 1000L + 4000);
            h.removeCallbacks(askOn); h.postDelayed(askOn, again * 1000L);
            return;
        }
        if (!t.isEmpty()) say(t); else if (more) noteOff.run();
        if (more && j.has("play")) {   // a chapter of «more»: the line waits where it was
            if (mainPos < 0) mainPos = p == null ? 0 : Math.max(0, p.getTime());
            waiting = false; h.removeCallbacks(askOn);
            tries = 0; play("more", j.optString("play"), 0);
        } else if (more) {   // nothing (more): the line again
            long at = mainPos; backToLine(); ask("back", at);
        } else if (j.has("seek") && mainPos < 0 && p != null) {
            long to = Math.max(0, j.optLong("seek"));
            if (reseek) { reseek = false; startAt = to; play(mainName, mainUrl, 0); } else p.setTime(to);
        }
    }

    void backToLine() {
        long at = mainPos; boolean paused = waiting && p != null && "more".equals(playing) == false;
        mainPos = -1; waiting = false; h.removeCallbacks(askOn);
        if (mainUrl == null) { finish(); return; }
        if (paused) { p.play(); noteOff.run(); return; }   // (still the line itself, only paused: it goes on)
        tries = 0; startAt = at; reseek = true; play(mainName, mainUrl, 0);
        h.postDelayed(() -> reseek = false, 3000);
    }

    final Runnable noteOff = () -> { if (note != null) note.setVisibility(View.GONE); };
    void say(String t) { say(t, 3500); }
    void say(String t, long ms) {
        if (note == null) {
            note = text("", 26, true);
            note.setBackground(round(0xB3000000, 0, 14));
            note.setPadding(36, 18, 36, 18);
            FrameLayout.LayoutParams l = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.CENTER_HORIZONTAL);
            l.topMargin = 48; root.addView(note, l);
        }
        note.setText(t); note.setVisibility(View.VISIBLE);
        h.removeCallbacks(noteOff); h.postDelayed(noteOff, ms);
    }

    @Override public void onBackPressed() {
        if (viewMode) { stopPlayer(); playing = null; state(); super.onBackPressed(); return; }
        if (playing != null && panelShown) { hidePanel(); return; }
        Log.i(TAG, "clips closed with back");
        super.onBackPressed();
    }

    @Override protected void onResume() { super.onResume(); hideBars(); upd.resume(); }
    @Override protected void onPause() { super.onPause(); upd.pause(); }

    @Override protected void onStop() {   // off the screen = nothing streams
        super.onStop();
        TvStats.opened(this, false);   // (gone before it played)
        stopPlayer();
        if (!isFinishing()) { Log.i(TAG, "clips left the screen"); finish(); }
    }

    @Override protected void onDestroy() {
        h.removeCallbacksAndMessages(null);
        stopPlayer();
        if (session != null) { session.setActive(false); session.release(); session = null; }
        super.onDestroy();
        if (vlc != null) { vlc.release(); vlc = null; }
    }

    TextView text(String s, int sp, boolean bold) {
        TextView v = new TextView(this);
        v.setText(s); v.setTextColor(Color.WHITE); v.setTextSize(sp);
        if (bold) v.setTypeface(Typeface.DEFAULT_BOLD);
        v.setPadding(10, 4, 10, 4);
        v.setShadowLayer(4, 0, 1, Color.BLACK);
        return v;
    }

    static GradientDrawable round(int fill, int stroke, int radius) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(fill); g.setCornerRadius(radius);
        if (stroke != 0) g.setStroke(3, stroke);
        return g;
    }
}
