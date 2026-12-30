package com.claudecall.tv;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * The local photo screensaver (he asked Dec 18: «التلفزيون يشغل screen saver من الصور اللي ف البوم الصور ع ال NAS
 * عشوائي و مفيش صوره تتكرر غير لما الصور كلها تكون اتعرضت … كله local», no Google Photos). The pictures come from the
 * NAS over the home Wi-Fi (GET /photos/list.json then /photos/img/&lt;id&gt;, already downscaled on the NAS), so nothing
 * leaves the house and the TV decodes small files. Random order with NO repeat until every photo has shown: the shuffled
 * queue and position are kept in SharedPreferences, so even when the TV wakes and idles again the cycle carries on
 * instead of restarting. A soft cross-fade between pictures, and (if asked) a small clock + date in the corner, like the
 * screensaver he had. Used by both {@link PhotoDream} (the real Android screensaver) and {@link PhotoActivity} (the
 * fallback the NAS launches if the TV refuses a third-party screensaver).
 */
public class PhotoShow extends FrameLayout {
    static final String TAG = "ClaudeTV";
    static final int FADE_MS = 1200;
    static final long LIST_REFRESH_MS = 30 * 60 * 1000;   // re-read the album list every half hour (new photos, settings)
    static final long RETRY_MS = 20000;   // while the NAS doesn't answer: try the list (and the saved address) again this often
    static final int FAIL_STOP = 3;       // this many photos in a row that don't load = the NAS isn't reachable, not a bad photo

    final Handler h = new Handler(Looper.getMainLooper());
    final SharedPreferences sp;
    String nas;
    final ImageView a, b;
    boolean showingA;
    final LinearLayout clockBox, wBox;
    final TextView clockT, dateT, capT, tempT, msgT;
    TextView verT;   // rule 11 (Dec 30): only «الإصدار N», small, at the top right (his words: nothing beside it; top right, Dec 30)
    final WeatherIcon wIcon;

    final List<String> queue = new ArrayList<>();   // shuffled ids, played in order
    final Map<String, String> folderOf = new HashMap<>();   // id -> the folder caption to show under that photo (he asked Dec 18)
    int idx;
    String listVer = "";
    int intervalMs = 60000;   // slideshow speed (the NAS sends it; default 1 min, like his old screensaver)
    boolean clock = true;
    String lastShown;
    Bitmap curBmp;
    boolean running, listTried, loading, listOk;
    final int appVer;   // sent with the list read so the NAS sees which build is asking
    int tries, failRun;   // failRun: photos in a row that didn't load (Dec 20: it went silent for good when the NAS didn't answer)

    public PhotoShow(Context ctx) {
        super(ctx);
        sp = ctx.getSharedPreferences("tv", Context.MODE_PRIVATE);
        nas = base();
        int v = 0;
        try { v = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0).versionCode; } catch (Exception ignored) {}
        appVer = v;
        setBackgroundColor(0xFF0B0E14);   // a deep slate, easy on the eye in a dark room (his look was a dark panel)

        a = frame(); b = frame();
        addView(a); addView(b);
        b.setAlpha(0f);

        clockBox = new LinearLayout(ctx);
        clockBox.setOrientation(LinearLayout.VERTICAL);
        clockBox.setGravity(Gravity.END);
        clockT = new TextView(ctx);
        clockT.setTextColor(Color.WHITE); clockT.setTextSize(40); clockT.setTypeface(Typeface.DEFAULT_BOLD);
        clockT.setShadowLayer(8, 0, 2, 0xCC000000); clockT.setGravity(Gravity.END);
        // the weather (icon + temperature) sits above the time (he asked Dec 18); the NAS sends it, hidden when offline
        tempT = new TextView(ctx);
        tempT.setTextColor(Color.WHITE); tempT.setTextSize(24); tempT.setTypeface(Typeface.DEFAULT_BOLD);
        tempT.setShadowLayer(7, 0, 2, 0xCC000000);
        wIcon = new WeatherIcon(ctx);
        wBox = new LinearLayout(ctx);
        wBox.setOrientation(LinearLayout.HORIZONTAL);
        wBox.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams iconLp = new LinearLayout.LayoutParams(44, 44);
        iconLp.setMargins(0, 0, 8, 0);
        wBox.addView(wIcon, iconLp);
        wBox.addView(tempT, new LinearLayout.LayoutParams(-2, -2));
        wBox.setVisibility(View.GONE);
        dateT = new TextView(ctx);
        dateT.setTextColor(0xE6FFFFFF); dateT.setTextSize(18);
        dateT.setShadowLayer(6, 0, 1, 0xCC000000); dateT.setGravity(Gravity.END);
        // he asked Dec 18: a smaller clock, the weather above it (stacked: weather / clock / date, right-aligned)
        LinearLayout.LayoutParams wBoxLp = new LinearLayout.LayoutParams(-2, -2);
        wBoxLp.gravity = Gravity.END; wBoxLp.setMargins(0, 0, 0, 2);
        clockBox.addView(wBox, wBoxLp);
        clockBox.addView(clockT, new LinearLayout.LayoutParams(-2, -2));
        clockBox.addView(dateT, new LinearLayout.LayoutParams(-2, -2));
        verT = new TextView(ctx);
        verT.setTextColor(0x99FFFFFF); verT.setTextSize(12); verT.setShadowLayer(6, 0, 1, 0xCC000000); verT.setGravity(Gravity.END);
        verT.setText("الإصدار " + appVer);
        // he said Dec 30 «خلي رقم الإصدار في فريدة TV يبقى فوق على اليمين»: the top-right corner (absolute, an RTL locale can't flip it)
        FrameLayout.LayoutParams vlp = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.RIGHT);
        vlp.setMargins(0, 30, 54, 0);
        addView(verT, vlp);
        // clock pinned to the bottom-RIGHT (absolute, so an RTL TV locale can't flip it onto the caption)
        FrameLayout.LayoutParams cl = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.RIGHT);
        cl.setMargins(0, 0, 54, 46);
        addView(clockBox, cl);

        // the folder the photo is in, shown under it in the bottom-LEFT, opposite the clock (he asked Dec 18:
        // «تحت كل صوره اكتب اسم ال parent folder اللي الصوره فيه»; the NAS sends it already stripped of the base path and filename)
        capT = new TextView(ctx);
        capT.setTextColor(0xF2FFFFFF); capT.setTextSize(23); capT.setTypeface(Typeface.DEFAULT_BOLD);
        capT.setShadowLayer(7, 0, 2, 0xD0000000); capT.setGravity(Gravity.LEFT); capT.setMaxLines(2);
        FrameLayout.LayoutParams capl = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.LEFT);
        capl.setMargins(54, 0, 54, 50);
        addView(capT, capl);
        capT.setVisibility(View.GONE);

        // a small Arabic line when the NAS can't be reached (Dec 20: it showed only the clock on a flat screen and
        // never said why, and never tried again); it hides itself the moment a photo shows
        msgT = new TextView(ctx);
        msgT.setTextColor(0xCCFFFFFF); msgT.setTextSize(18);
        msgT.setShadowLayer(6, 0, 1, 0xCC000000); msgT.setGravity(Gravity.CENTER);
        FrameLayout.LayoutParams ml = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        ml.setMargins(54, 46, 54, 0);
        addView(msgT, ml);
        msgT.setVisibility(View.GONE);
    }

    ImageView frame() {
        ImageView v = new ImageView(getContext());
        v.setScaleType(ImageView.ScaleType.FIT_CENTER);   // the whole photo, never cropped, on the dark frame
        v.setLayoutParams(new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
        return v;
    }

    public void start() {
        if (running) return;
        running = true;
        nas = base();
        restoreQueue();
        tickClock();
        loadList();
        if (!queue.isEmpty()) showNext(); else h.postDelayed(firstTry, 1500);
    }

    public void stop() {
        running = false;
        h.removeCallbacksAndMessages(null);
        saveQueue();
    }

    // one retry to get going if the list wasn't ready yet
    final Runnable firstTry = () -> { if (running && queue.isEmpty()) loadList(); };

    // the NAS didn't answer: keep trying (re-reading the saved address too: the NAS pushes it again after it restarts)
    // until the list comes back, then pick the slideshow up again. Never gives up while the screensaver is on.
    final Runnable retry = this::retryNow;

    void retryNow() {
        if (!running) return;
        nas = next(nas);
        loadList();
    }

    // ---------------- where the album is (Dec 23: the root cause of «كل يوم تبوظ») ----------------
    // The clips and live screens keep the NAS address they were last opened with in the shared "nas" key; one came with
    // port 8979, and the screensaver, reading the same key, asked a port that has no photos — every time a clip or the
    // live view opened from there. Now: the screensaver's own "photo_nas" (only `tv photoset` writes it), and when that
    // doesn't answer it tries the other addresses it knows, always on the photos port 8973 too; the one that answers
    // is kept as its own.
    static final String PHOTO_PORT = "8973";

    String base() {
        String b = sp.getString("photo_nas", null);
        return b != null ? b : sp.getString("nas", null);
    }

    List<String> candidates() {
        List<String> c = new ArrayList<>();
        for (String k : new String[]{"photo_nas", "nas"}) {
            String b = sp.getString(k, null);
            if (b == null || !b.startsWith("http")) continue;
            if (!c.contains(b)) c.add(b);
            try {
                URL u = new URL(b);
                String p = u.getProtocol() + "://" + u.getHost() + ":" + PHOTO_PORT;
                if (!c.contains(p)) c.add(p);
            } catch (Exception ignored) {}
        }
        return c;
    }

    String next(String cur) {
        List<String> c = candidates();
        if (c.isEmpty()) return null;
        int i = c.indexOf(cur);
        return c.get((i + 1) % c.size());
    }

    void retryLater() {
        h.removeCallbacks(retry);
        h.postDelayed(retry, RETRY_MS);
    }

    // ---------------- the album list ----------------

    void loadList() {
        if (nas == null) {
            if (curBmp == null) showMessage();
            showOffline();
            retryLater();
            return;
        }
        final String base = nas;
        new Thread(() -> {
            String js = fetchText(base + "/photos/list.json?tv=" + appVer + "&fail=" + failRun + (lastWhy.isEmpty() ? "" : "&why=" + enc(lastWhy)) + (viaNet ? "&net=1" : ""));
            final String got = js;
            h.post(() -> onList(got));
        }).start();
        h.removeCallbacks(reloadList);
        h.postDelayed(reloadList, LIST_REFRESH_MS);
    }

    final Runnable reloadList = this::loadList;

    void onList(String js) {
        if (!running) return;
        if (js == null) {
            // the NAS didn't answer (restarting, the TV's Wi-Fi asleep, a wrong address): say so and try again soon,
            // whatever is queued (it used to wait 30 min when a saved queue existed, and the photos never came back)
            listOk = false;
            if (queue.isEmpty()) showMessage();
            if (curBmp == null || failRun >= FAIL_STOP) showOffline();
            retryLater();
            return;
        }
        List<String> ids = new ArrayList<>();
        String ver = "";
        try {
            JSONObject o = new JSONObject(js);
            ver = o.optString("v", "");
            intervalMs = Math.max(5, o.optInt("interval", 60)) * 1000;
            clock = o.optBoolean("clock", true);
            clockBox.setVisibility(clock ? View.VISIBLE : View.GONE);
            JSONObject wj = o.optJSONObject("weather");
            setWeather(wj == null ? "" : wj.optString("t", ""), wj == null ? "" : wj.optString("icon", ""));
            JSONArray arr = o.optJSONArray("photos");
            folderOf.clear();
            for (int i = 0; arr != null && i < arr.length(); i++) {
                JSONObject p = arr.optJSONObject(i);
                String id, f = "";
                if (p != null) { id = p.optString("id", ""); f = p.optString("f", ""); }   // {id, f} — f is the folder caption
                else id = arr.optString(i, "");   // tolerate a plain-string list too
                if (!id.isEmpty()) { ids.add(id); if (!f.isEmpty()) folderOf.put(id, f); }
            }
        } catch (Exception e) { Log.w(TAG, "photos list: bad json"); retryLater(); return; }
        if (ids.isEmpty()) { if (curBmp == null) showMessage(); retryLater(); return; }   // the NAS just started: not scanned yet
        listOk = true;
        if (nas != null && !nas.equals(sp.getString("photo_nas", null))) {   // this address answered: it is the album's
            Log.i(TAG, "photos: the album answers at " + nas);
            sp.edit().putString("photo_nas", nas).apply();
        }
        lastWhy = "";   // the NAS has the reason now (it came with this read)
        h.removeCallbacks(retry);
        Set<String> wait = hideWait();
        if (!wait.isEmpty()) { ids.removeAll(wait); sendHides(); }   // hidden here but the NAS didn't hear it yet: keep them out
        if (ids.isEmpty()) return;
        if (queue.isEmpty()) {
            reshuffle(ids);
        } else if (!ver.equals(listVer)) {
            // the album changed (a photo hidden / dropped / added): keep the cycle he's in (Dec 21: a hide used to
            // reshuffle all 8000 and the no-repeat cycle started over); drop what's gone, mix the new ones into the rest
            merge(ids);
        }
        listVer = ver;
        saveQueue();
        if (curBmp == null && running && !loading) showNext();
        if (failRun >= FAIL_STOP || (curBmp == null && !loading)) { failRun = 0; tries = 0; showNext(); }   // back after a gap
        setCaption(lastShown);   // the folder map is known now: caption the photo already on screen (e.g. after a wake)
    }

    void merge(List<String> ids) {
        Set<String> have = new HashSet<>(ids), inQ = new HashSet<>(queue);
        List<String> q = new ArrayList<>();
        int newIdx = 0;
        for (int i = 0; i < queue.size(); i++) {
            String id = queue.get(i);
            if (!have.contains(id)) continue;
            q.add(id);
            if (i < idx) newIdx++;
        }
        List<String> fresh = new ArrayList<>();
        for (String id : ids) if (!inQ.contains(id)) fresh.add(id);
        java.util.Random r = new java.util.Random();
        for (String id : fresh) q.add(newIdx + r.nextInt(q.size() - newIdx + 1), id);   // only into the not-yet-shown part
        queue.clear(); queue.addAll(q); idx = newIdx;
    }

    // ---------------- hide a photo for good (he asked Dec 21: «لما ادوس علي الصوره ب ok مرتين متظهرش تاني») ----------------

    /** The 0 key on the remote hides the photo on screen for good, in one press, and the screensaver stays (he asked
     *  Dec 21: «بدل زرار Ok خليه رقم 0 … من مره يعمل بلوك … ميوقفش ال screen saver»; OK leaves as before).
     *  True = the key was handled here. */
    public boolean blockKey(android.view.KeyEvent e) {
        int c = e.getKeyCode();
        if (c != android.view.KeyEvent.KEYCODE_0 && c != android.view.KeyEvent.KEYCODE_NUMPAD_0) return false;
        if (e.getAction() == android.view.KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) hideCurrent();
        return true;   // down and up both consumed, so the screensaver never closes on it
    }

    void hideCurrent() {
        final String id = lastShown;
        if (id == null || loading) return;
        int at = queue.indexOf(id);
        if (at >= 0) { queue.remove(at); if (at < idx) idx--; }
        Set<String> wait = hideWait(); wait.add(id);
        sp.edit().putString("ss_hide_wait", new JSONArray(wait).toString()).apply();
        saveQueue();
        note("تمام، الصورة دي مش هتظهر تاني");
        sendHides();
        lastShown = null;
        showNext();
    }

    Set<String> hideWait() {
        Set<String> w = new HashSet<>();
        try { JSONArray a = new JSONArray(sp.getString("ss_hide_wait", "[]")); for (int i = 0; i < a.length(); i++) w.add(a.optString(i)); }
        catch (Exception ignored) {}
        w.remove("");
        return w;
    }

    // tell the NAS (it keeps the hidden list for good and drops them from the album); kept on the TV until it hears
    void sendHides() {
        final String base = nas;
        final Set<String> w = hideWait();
        if (base == null || w.isEmpty()) return;
        new Thread(() -> {
            for (String id : w) {
                String r = fetchText(base + "/photos/hide/" + enc(id));
                if (r != null && r.contains("\"ok\"")) h.post(() -> {
                    Set<String> now = hideWait(); now.remove(id);
                    sp.edit().putString("ss_hide_wait", new JSONArray(now).toString()).apply();
                });
            }
        }).start();
    }

    final Runnable noteOff = () -> { if (failRun < FAIL_STOP) hideOffline(); };

    long noteUntil;

    void note(String t) {
        noteUntil = android.os.SystemClock.uptimeMillis() + 3500;
        msgT.setText(t);
        msgT.setVisibility(View.VISIBLE);
        h.removeCallbacks(noteOff);
        h.postDelayed(noteOff, 3500);
    }

    void reshuffle(List<String> ids) {
        List<String> q = new ArrayList<>(ids);
        Collections.shuffle(q);
        if (lastShown != null && q.size() > 1 && q.get(0).equals(lastShown)) {   // don't repeat the one just shown across a reshuffle
            q.add(q.remove(0));
        }
        queue.clear(); queue.addAll(q); idx = 0;
    }

    // ---------------- the slideshow ----------------

    void showNext() {
        h.removeCallbacks(advance);
        if (!running || queue.isEmpty()) return;
        if (idx >= queue.size()) reshuffle(new ArrayList<>(queue));   // whole album shown → shuffle again
        final String id = queue.get(idx);
        idx++;
        saveQueue();
        final String base = nas;
        loading = true;
        new Thread(() -> {
            final Bitmap bmp = fetchBitmap(base + "/photos/img/" + enc(id));
            h.post(() -> {
                loading = false;
                if (!running) { if (bmp != null) bmp.recycle(); return; }
                if (bmp != null) {
                    lastShown = id;
                    setCaption(id);
                    crossfadeTo(bmp);
                    tries = 0; failRun = 0;
                    if (android.os.SystemClock.uptimeMillis() > noteUntil) hideOffline();   // a «hidden» note stays its 3.5 s
                    if (clock) clockBox.setVisibility(View.VISIBLE);
                    h.postDelayed(advance, intervalMs);
                } else if (++failRun >= FAIL_STOP) {
                    // several in a row: it's the NAS, not the photo. Don't burn through the album (it took hours of
                    // 5 s timeouts before); hold this photo, say so, and retry the list until the NAS answers
                    idx = Math.max(0, idx - 1);
                    saveQueue();
                    showOffline();
                    retryLater();
                } else {
                    // a bad / missing photo: skip to the next one quickly (but don't spin forever)
                    if (++tries > queue.size() + 2) { showMessage(); retryLater(); }
                    else h.postDelayed(advance, 400);
                }
            });
        }).start();
    }

    final Runnable advance = this::showNext;

    // manual browsing from the remote (he asked Dec 18: ➡ / ⬅ step forward / back through the photos instead of
    // leaving the screensaver). Same shuffled no-repeat order as the auto-advance: forward past the end reshuffles,
    // back stops at the first of the current shuffle. Ignored while a photo is still loading so quick presses can't race.
    public void next() {
        if (!running || queue.isEmpty() || loading) return;
        showNext();   // shows queue[idx] and re-arms the auto-advance timer
    }

    public void prev() {
        if (!running || queue.isEmpty() || loading) return;
        idx -= 2;              // step back past the photo on screen to the one before it
        if (idx < 0) idx = 0;  // clamp at the start of the current shuffle
        showNext();
    }

    void crossfadeTo(Bitmap bmp) {
        ImageView in = showingA ? b : a, out = showingA ? a : b;
        in.setImageBitmap(bmp);
        in.animate().alpha(1f).setDuration(FADE_MS).start();
        out.animate().alpha(0f).setDuration(FADE_MS).withEndAction(() -> {
            if (curBmp != null && curBmp != bmp) curBmp.recycle();
            curBmp = bmp;
            out.setImageDrawable(null);
        }).start();
        showingA = !showingA;
    }

    void showMessage() {
        clockBox.setVisibility(View.GONE);
        capT.setVisibility(View.GONE);
        // nothing to show yet: stay on the dark frame (quieter than an error splash on a screensaver)
    }

    // Dec 26 23:18 the line came up on a blank screen while the NAS was only restarting (two restarts in 6 min, each
    // ~1 min without an album): a short gap is not «I can't reach it». The line shows only after 90 s of failing in a
    // row; until then the photo stays (or the clock alone) and it keeps retrying every 20 s as before.
    static final long QUIET_FAIL_MS = 90000;
    long failSince = 0;

    void showOffline() {
        long now = android.os.SystemClock.uptimeMillis();
        if (failSince == 0) failSince = now;
        if (now - failSince < QUIET_FAIL_MS) return;
        msgT.setText(nas == null ? "مستني عنوان الـ NAS… هحاول تاني لوحدي" : "مش قادر أوصل للـ NAS… هحاول تاني لوحدي");
        msgT.setVisibility(View.VISIBLE);
    }

    void hideOffline() { failSince = 0; msgT.setVisibility(View.GONE); }

    // the folder caption under the current photo (empty / unknown folder -> hidden)
    void setCaption(String id) {
        String f = id == null ? null : folderOf.get(id);
        if (f == null || f.isEmpty()) { capT.setText(""); capT.setVisibility(View.GONE); }
        else { capT.setText(f); capT.setVisibility(View.VISIBLE); }
    }

    // the weather beside the clock (he asked Dec 18): the icon + the temperature, hidden when the NAS has no weather
    void setWeather(String temp, String icon) {
        if (temp == null || temp.isEmpty()) { wBox.setVisibility(View.GONE); return; }
        tempT.setText(temp);
        wIcon.set(icon);
        wBox.setVisibility(View.VISIBLE);
    }

    // ---------------- the clock ----------------

    final SimpleDateFormat hm = new SimpleDateFormat("h:mm a", Locale.US);         // 12-hour clock (he asked Dec 18)
    final SimpleDateFormat dmy = new SimpleDateFormat("EEEE, d MMMM", Locale.US);   // the date in English (he asked Dec 18)
    final Runnable clockTick = this::tickClock;

    void tickClock() {
        if (!running) return;
        Date now = new Date();
        clockT.setText(hm.format(now));
        dateT.setText(dmy.format(now));
        h.removeCallbacks(clockTick);
        h.postDelayed(clockTick, 20000);
    }

    // ---------------- net ----------------

    static String enc(String s) { try { return URLEncoder.encode(s, "UTF-8"); } catch (Exception e) { return s; } }

    // Dec 23: it said «مش قادر أوصل للـ NAS» day after day while the TV itself pinged the NAS and VLC on the same TV
    // played the NAS's clips: only this app's connections failed. Two answers here: (1) every failure keeps its real
    // reason (EPERM = Android blocks the app, ETIMEDOUT = packets lost, ECONNREFUSED = the NAS port) and the NAS gets it
    // with the next list read (why=…); (2) after 2 failures in a row the app opens its connections on the Wi-Fi network
    // object itself (Network.openConnection), not the process default route, and keeps that while it works.
    volatile String lastWhy = "";
    volatile int failStreak;
    volatile boolean viaNet;

    HttpURLConnection open(String url) throws Exception {
        if (viaNet || failStreak >= 2) {
            try {
                android.net.ConnectivityManager cm = (android.net.ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
                android.net.Network n = cm == null ? null : cm.getActiveNetwork();
                if (n == null && cm != null) for (android.net.Network x : cm.getAllNetworks()) { n = x; break; }
                if (n != null) {
                    if (!viaNet) Log.i(TAG, "photos: trying the network object itself after " + failStreak + " failures");
                    viaNet = true;
                    return (HttpURLConnection) n.openConnection(new URL(url));
                }
            } catch (Throwable t) { Log.w(TAG, "photos: network object: " + t); }
        }
        return (HttpURLConnection) new URL(url).openConnection();
    }

    void ok() {
        if (failStreak > 0 && viaNet) Log.i(TAG, "photos: back through the network object");
        failStreak = 0;
    }

    void failed(String url, Throwable e) {
        failStreak++;
        if (failStreak > 6 && viaNet) viaNet = false;   // that path doesn't help either: go back to the default and keep trying
        String why = String.valueOf(e);
        lastWhy = why.length() > 160 ? why.substring(0, 160) : why;
        Log.w(TAG, "photos fetch " + url.substring(url.lastIndexOf('/') + 1) + " (" + failStreak + (viaNet ? ", net" : "") + "): " + lastWhy);
    }

    String fetchText(String url) {
        HttpURLConnection c = null;
        try {
            c = open(url);
            c.setConnectTimeout(5000); c.setReadTimeout(8000);
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                byte[] buf = new byte[8192]; int k;
                while ((k = in.read(buf)) > 0) o.write(buf, 0, k);
                ok();
                return o.toString("UTF-8");
            }
        } catch (Exception e) { failed(url, e); return null; }
        finally { if (c != null) c.disconnect(); }
    }

    Bitmap fetchBitmap(String url) {
        HttpURLConnection c = null;
        try {
            c = open(url);
            c.setConnectTimeout(5000); c.setReadTimeout(12000);
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                byte[] buf = new byte[16384]; int k;
                while ((k = in.read(buf)) > 0) o.write(buf, 0, k);
                byte[] bytes = o.toByteArray();
                ok();
                // downsample to the screen so a big photo never blows up memory (the NAS already sends it small)
                BitmapFactory.Options op = new BitmapFactory.Options();
                op.inJustDecodeBounds = true;
                BitmapFactory.decodeByteArray(bytes, 0, bytes.length, op);
                int vw = getWidth() > 0 ? getWidth() : 1920, vh = getHeight() > 0 ? getHeight() : 1080;
                op.inSampleSize = sample(op.outWidth, op.outHeight, vw, vh);
                op.inJustDecodeBounds = false;
                return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, op);
            }
        } catch (Throwable e) { failed(url, e); return null; }
        finally { if (c != null) c.disconnect(); }
    }

    static int sample(int w, int hgt, int rw, int rh) {
        int s = 1;
        while (w / s > rw * 2 || hgt / s > rh * 2) s *= 2;
        return s;
    }

    // ---------------- the no-repeat cycle, kept across restarts ----------------

    void saveQueue() {
        try {
            JSONArray arr = new JSONArray();
            for (String q : queue) arr.put(q);
            sp.edit().putString("ss_queue", arr.toString()).putInt("ss_idx", idx)
                    .putString("ss_ver", listVer).putString("ss_last", lastShown == null ? "" : lastShown).apply();
        } catch (Exception ignored) {}
    }

    void restoreQueue() {
        try {
            String s = sp.getString("ss_queue", null);
            if (s == null) return;
            JSONArray arr = new JSONArray(s);
            queue.clear();
            for (int i = 0; i < arr.length(); i++) queue.add(arr.optString(i));
            idx = Math.max(0, Math.min(sp.getInt("ss_idx", 0), queue.size()));
            listVer = sp.getString("ss_ver", "");
            String l = sp.getString("ss_last", ""); lastShown = l.isEmpty() ? null : l;
        } catch (Exception ignored) {}
    }

    // a small, clean weather glyph drawn to match the dark frame (filled shapes, no bundled assets). The NAS sends the
    // kind (clear / clearnight / partly / partlynight / cloudy / fog / rain / snow / storm) already resolved day/night.
    static class WeatherIcon extends View {
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        String kind = "";
        WeatherIcon(Context c) { super(c); }
        void set(String k) { k = k == null ? "" : k; if (!k.equals(kind)) { kind = k; invalidate(); } }
        @Override protected void onDraw(Canvas cv) {
            if (kind.isEmpty()) return;
            float w = getWidth(), h = getHeight(), s = Math.min(w, h), cx = w / 2f, cy = h / 2f;
            p.setStyle(Paint.Style.FILL);
            p.setShadowLayer(7, 0, 3, 0x99000000);   // keep the glyph readable over a bright photo
            boolean night = kind.endsWith("night"), sunny = kind.startsWith("clear"), partly = kind.startsWith("partly");
            if (sunny || partly) {
                float r = s * (partly ? 0.17f : 0.26f);
                float lx = partly ? cx - s * 0.16f : cx, ly = partly ? cy - s * 0.16f : cy;
                if (night) moon(cv, lx, ly, r); else sun(cv, lx, ly, r);
            }
            if (!sunny) { p.setColor(kind.equals("fog") ? 0xFFBFC9D6 : 0xFFEAF0F7); cloud(cv, cx, cy + s * 0.06f, s * 0.46f); }
            if (kind.equals("rain")) { p.setColor(0xFF93BBFF); dots(cv, cx, cy + s * 0.34f, s, 0.045f); }
            else if (kind.equals("snow")) { p.setColor(0xFFFFFFFF); dots(cv, cx, cy + s * 0.34f, s, 0.05f); }
            else if (kind.equals("storm")) { p.setColor(0xFFFFD166); bolt(cv, cx, cy + s * 0.28f, s); }
            else if (kind.equals("fog")) { p.setColor(0xFFBFC9D6); fog(cv, cx, cy + s * 0.30f, s); }
        }
        void sun(Canvas cv, float x, float y, float r) {
            p.setColor(0xFFFFD166);
            for (int i = 0; i < 8; i++) { double a = Math.PI * i / 4.0; cv.drawCircle((float) (x + Math.cos(a) * r * 1.7), (float) (y + Math.sin(a) * r * 1.7), r * 0.17f, p); }
            cv.drawCircle(x, y, r, p);
        }
        void moon(Canvas cv, float x, float y, float r) {
            p.setColor(0xFFFFE9A8);
            Path full = new Path(); full.addCircle(x, y, r, Path.Direction.CW);
            Path cut = new Path(); cut.addCircle(x + r * 0.55f, y - r * 0.30f, r * 0.95f, Path.Direction.CW);
            try { full.op(cut, Path.Op.DIFFERENCE); } catch (Throwable ignore) {}
            cv.drawPath(full, p);
        }
        void cloud(Canvas cv, float x, float y, float cw) {
            float r = cw * 0.30f;
            cv.drawCircle(x - r * 0.95f, y, r, p);
            cv.drawCircle(x + r * 0.95f, y, r * 0.85f, p);
            cv.drawCircle(x, y - r * 0.65f, r * 1.1f, p);
            cv.drawRoundRect(x - cw / 2f, y - r * 0.15f, x + cw / 2f, y + r, r * 0.6f, r * 0.6f, p);
        }
        void dots(Canvas cv, float x, float y, float s, float rf) {
            for (int i = 0; i < 3; i++) cv.drawCircle(x + (i - 1) * s * 0.17f, y + (i % 2) * s * 0.05f, s * rf, p);
        }
        void bolt(Canvas cv, float x, float y, float s) {
            Path b = new Path();
            b.moveTo(x + s * 0.06f, y - s * 0.12f); b.lineTo(x - s * 0.10f, y + s * 0.08f); b.lineTo(x + s * 0.01f, y + s * 0.08f);
            b.lineTo(x - s * 0.05f, y + s * 0.26f); b.lineTo(x + s * 0.14f, y - s * 0.02f); b.lineTo(x + s * 0.03f, y - s * 0.02f); b.close();
            cv.drawPath(b, p);
        }
        void fog(Canvas cv, float x, float y, float s) {
            p.setStrokeWidth(s * 0.06f); p.setStrokeCap(Paint.Cap.ROUND); p.setStyle(Paint.Style.STROKE);
            for (int i = 0; i < 3; i++) cv.drawLine(x - s * 0.22f, y + i * s * 0.12f, x + s * 0.22f, y + i * s * 0.12f, p);
            p.setStyle(Paint.Style.FILL);
        }
    }
}
