package com.claudecall.farida;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Log;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityManager;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Her updates install with NO tap (a basic rule he set Dec 19: «انا عايز التثبيت يبقي اتوماتيكي بالكامل … من غير اي
 * تدخل مني مهما كان نوع التحديث»). Huawei refused her the device owner (HwDevicePolicyManagerService), so Android asks
 * «تثبيت» for each update of hers. This accessibility service answers that one question for him, and nothing else:
 *  - it hears only Android's package installer (and the one «continue» button of Huawei's AppGallery install check):
 *    packageNames in xml/autotap.xml; it reads only the window an installer event came from, never her own window (so
 *    her WebView never builds an accessibility tree for it) and never another app's;
 *  - it taps only while an update of HERS is waiting (Updater: handed to the installer in the last 15 min, newer than
 *    the build running) and only on a dialog that names her («فريدة» / Farida) and says nothing of uninstalling /
 *    removing / deleting;
 *    (Dec 23: or on the dialog of the one app she is installing just then for the tablet, Apps.java);
 *  - only the install / update / continue button (its id AND its words), and only when exactly one such button is there;
 *    never «إلغاء», never anything else.
 * The NAS turns it on over adb with the rest of her set-up (settings secure enabled_accessibility_services, and
 * WRITE_SECURE_SETTINGS so she turns it back on herself if the tablet ever drops it, e.g. after a force-stop: keepOn).
 * One more thing since build 149: Huawei's «Smart recovery» warning about her is closed by its CANCEL (recover()).
 * Nothing is read into a log or sent anywhere: no text of the screen leaves the tablet (when it presses nothing, her report
 * says why with the dialog's view ids and a mark per button, never its words: `shape`). A bound accessibility service
 * also lets her come back to the front by herself after an update or a restart (Android 10's background-start exemption).
 */
public class AutoTap extends AccessibilityService {
    static final String TAG = "Farida";
    static final String SHORT = "com.claudecall.farida/.AutoTap";
    static volatile String tapState = "-";   // for her report (Diag.dev): on (bound) | listed | turned on | off | err
    static volatile boolean connected;       // the system has bound it (onServiceConnected .. onUnbind)
    private static volatile AutoTap me;
    /** a film in a little window over her face (picture in picture)? Only the list of windows is read, never what is in one */
    static boolean small() {
        AutoTap a = me; if (a == null || android.os.Build.VERSION.SDK_INT < 26) return false;
        try { for (AccessibilityWindowInfo w : a.getWindows()) if (w.isInPictureInPictureMode()) return true; } catch (Throwable ignored) { }
        return false;
    }
    /** the positive button of Android's installer dialogs (AOSP 9: ok_button; 10+: the alert's button1) */
    static final Pattern IDS = Pattern.compile("(?i).*:id/(ok_button|button1|install_button|confirm_button|btn_install|continue_button|positive_button)$");
    /** Huawei AppGallery's install check (EMUI 11+, maybe not on 10): ONLY this id there, never words (its page lists other
     *  apps with their own «تثبيت» buttons) */
    static final String GALLERY = "com.huawei.appmarket";
    static final Pattern GALLERY_ID = Pattern.compile("^com\\.huawei\\.appmarket:id/hidden_card_install_button_continue$");
    /** its words (exact, after normalizing): install / update / continue, in Arabic and English */
    static final Pattern WORDS = Pattern.compile("(?i)^(تثبيت|تحديث|تثبيت التحديث|تثبيت علي اي حال|تثبيت علي كل حال|التثبيت علي اي حال|"
            + "متابعه التثبيت|متابعه|استمرار|install|update|install update|install anyway|continue installation|"
            + "continue installing|continue install|continue)$");
    static final Pattern NEVER = Pattern.compile("(?i)(الغاء|cancel|uninstall|حذف|delete|deny|رفض|لا$|no$|block|حظر)");
    /** a window that says any of these is never confirmed, whatever its buttons say */
    static final Pattern VETO = Pattern.compile("(?i)(الغاء التثبيت|ازاله|حذف|مسح البيانات|uninstall|remove|delete|clear data)");

    private final Handler ui = new Handler(Looper.getMainLooper());
    private int tries;
    private long lastTap;
    private String why = "";                 // why the last look pressed nothing (ids and reasons only, never the screen's words)
    private long toldFor;                    // the waiting update (its ask_t) already told to the NAS as not pressed
    private volatile int win = -1;           // the installer window the last event came from

    /** an update of hers is waiting for the installer's question (Updater marks it as it hands the file over) */
    static boolean waiting(Context c) {
        SharedPreferences p = Nas.prefs(c);
        long t = p.getLong("ask_t", 0);
        return t > 0 && System.currentTimeMillis() - t < 15 * 60_000L && p.getInt("ask_v", 0) > Updater.mine(c);
    }
    /** or one of the tablet's other apps (Apps, Dec 23: «انت نزلها … و سطبها عالتاب»): only the one she is installing this minute, whose file and maker she
     *  checked, and only while Android asks about it (it doesn't ask the tablet's owner app) */
    private boolean wanted() { return waiting(this) || Apps.asks(); }
    private boolean about(AccessibilityNodeInfo root) {
        if (waiting(this) && namesHer(root)) return true;
        String l = Apps.asks() ? norm(Apps.label) : ""; if (l.length() < 3) return false;
        List<AccessibilityNodeInfo> x = root.findAccessibilityNodeInfosByText(Apps.label);
        if (x != null) for (AccessibilityNodeInfo n : x) if (norm(n.getText()).contains(l)) return true;
        return false;
    }

    @Override protected void onServiceConnected() {
        connected = true; me = this; tapState = "on";
        try { Keep.woke(this, "Android started her helper"); } catch (Throwable t) { Log.w(TAG, "keep: " + t); }   // build 72
        // switched on (by the NAS, by her keepOn, by hand) while the installer's question is already up: a dialog that
        // just sits there sends no more events, so look once now
        if (wanted()) { tries = 0; ui.removeCallbacks(look); ui.postDelayed(look, 500); }
        covered();
    }

    @Override public boolean onUnbind(Intent i) {
        connected = false; me = null; tapState = "unbound"; ui.removeCallbacks(look); ui.removeCallbacks(rec);
        return super.onUnbind(i);
    }

    @Override public void onAccessibilityEvent(AccessibilityEvent e) {
        if (e == null || e.getPackageName() == null || !ours(e.getPackageName().toString())) return;
        if (!wanted()) return;
        win = e.getWindowId();
        tries = 0;
        ui.removeCallbacks(look);
        ui.postDelayed(look, 350);
    }

    // ---- Huawei's «Smart recovery … caused by فريدة … UNINSTALL» (build 149; he said Dec 28 «المسج دي بتطلع كتير … مش عايزها تطلع تاني»): EMUI's own window about whatever home app isn't Huawei's. She closes it
    // by its own CANCEL, never anything else, and writes down what could have brought it up. Looked for only while something that isn't hers holds the screen's focus over her face, and for a minute after her helper
    // starts; read only for these words with her name in them. The installer's windows are never touched by it.
    static final Pattern REC = Pattern.compile("(?i)(smart recovery|serious error|الاسترداد الذكي|الاستعاده الذكيه|خطا (خطير|فادح|جسيم))"), CANCEL = Pattern.compile("(?i)^(cancel|الغاء)$");
    private int recN; private long recSaid;
    static void covered() { final AutoTap a = me; if (a != null && !Kid.build(a)) a.ui.post(() -> { a.recN = 0; a.ui.removeCallbacks(a.rec); a.ui.postDelayed(a.rec, 350); }); }
    private final Runnable rec = new Runnable() { @Override public void run() {
        try { recover(); } catch (Throwable t) { Log.w(TAG, "recovery: " + t); }
        if (MainActivity.covered || recN < 12) ui.postDelayed(this, ++recN < 12 ? 1500 + recN * 600 : 20_000);
    } };
    private boolean recover() {
        List<AccessibilityWindowInfo> ws = getWindows(); if (ws == null) return false;
        for (AccessibilityWindowInfo w : ws) {
            AccessibilityNodeInfo root = w.getRoot(); if (root == null || root.getPackageName() == null) continue;
            String pkg = root.getPackageName().toString(); if (pkg.equals(getPackageName()) || ours(pkg) || !namesHer(root)) continue;
            List<AccessibilityNodeInfo> no = new ArrayList<>(); boolean it = false; ArrayDeque<AccessibilityNodeInfo> q = new ArrayDeque<>(); q.add(root); int seen = 0;
            while (!q.isEmpty() && seen++ < 200) {
                AccessibilityNodeInfo n = q.poll(); if (n == null) continue; String t = norm(n.getText());
                if (REC.matcher(t).find()) it = true;
                if (CANCEL.matcher(t).matches() && n.isClickable() && n.isEnabled()) no.add(n);
                for (int i = 0; i < n.getChildCount(); i++) { AccessibilityNodeInfo c = n.getChild(i); if (c != null) q.add(c); }
            }
            if (!it) continue;
            boolean ok = no.size() == 1 && no.get(0).performAction(AccessibilityNodeInfo.ACTION_CLICK);
            if (System.currentTimeMillis() - recSaid > 60_000) { recSaid = System.currentTimeMillis(); Diag.add("smart recovery: " + (ok ? "closed by herself" : "NOT closed") + "; " + shape(root)); BlackBox.blamed(); }
            return ok;
        }
        return false;
    }

    /** look at the installer's dialog; the button may still be disabled (Android enables it a moment after it shows) */
    private final Runnable look = new Runnable() {
        @Override public void run() {
            if (!wanted()) return;
            long since = System.currentTimeMillis() - lastTap;
            // just tapped: a second screen (Huawei: «متابعة» then the real «تثبيت») or a tap the dialog ignored is
            // looked at again once the guard against a double tap is over, never dropped
            if (since < 2500) { ui.removeCallbacks(this); ui.postDelayed(this, 2600 - since); return; }
            boolean done = false;
            try { done = tapOnce(); } catch (Throwable t) { Log.w(TAG, "autotap: " + t); }
            if (done) { tries = 0; ui.postDelayed(this, 2600); return; }
            if (++tries < 24) { ui.postDelayed(this, 600); return; }
            // gave up on this dialog: say why once per update, so the NAS (and cloud Claude) can fix the match from afar
            long t = Nas.prefs(AutoTap.this).getLong("ask_t", 0);
            if (t != toldFor) { toldFor = t; Diag.add("update " + Nas.prefs(AutoTap.this).getInt("ask_v", 0) + ": AutoTap pressed nothing (" + why + ")"); }
        }
    };

    private boolean tapOnce() {
        AccessibilityNodeInfo root = installerRoot();
        if (root == null) { why = "no installer window"; return false; }
        String pkg = root.getPackageName() == null ? "" : root.getPackageName().toString();
        if (!ours(pkg)) { why = "not the installer: " + pkg; return false; }
        if (!about(root)) { why = "doesn't name her; " + shape(root); return false; }
        if (vetoed(root)) { why = "vetoed; " + shape(root); return false; }
        AccessibilityNodeInfo b = button(root, GALLERY.equals(pkg));
        if (b == null) { why = "no single button; " + shape(root); return false; }
        if (!b.isEnabled()) { why = "button disabled; " + shape(root); return false; }
        boolean ok = b.isClickable() && b.performAction(AccessibilityNodeInfo.ACTION_CLICK);
        AccessibilityNodeInfo up = b.getParent();
        if (!ok && up != null && up.isClickable() && up.isEnabled()) ok = up.performAction(AccessibilityNodeInfo.ACTION_CLICK);
        if (!ok) { why = "click refused; " + shape(root); return false; }
        lastTap = System.currentTimeMillis();
        if (!waiting(this)) { Diag.add("an app she is installing: confirmed by herself (AutoTap)"); return true; }
        int v = Nas.prefs(this).getInt("ask_v", 0);
        // kept synchronously: the install replaces her process in a moment; her next build says it at start (MainActivity)
        Nas.prefs(this).edit().putLong("tap_at", lastTap).putInt("tap_v", v).commit();
        Diag.add("update " + v + ": confirmed by herself (AutoTap)");
        return true;
    }

    /** the window the installer's event came from (by its id: never a walk through every window, which would read hers);
     *  without an event (just connected), the active window only while her own activity isn't in front */
    private AccessibilityNodeInfo installerRoot() {
        try {
            List<AccessibilityWindowInfo> ws = getWindows();
            if (ws != null && win >= 0) for (AccessibilityWindowInfo w : ws) if (w.getId() == win) return w.getRoot();
        } catch (Throwable ignored) { }
        if (!MainActivity.inFront) {
            AccessibilityNodeInfo r = getRootInActiveWindow();
            if (r != null && r.getPackageName() != null && ours(r.getPackageName().toString())) return r;
        }
        return null;
    }

    static boolean ours(String p) {
        return p != null && (p.contains("packageinstaller") || p.equals(GALLERY));
    }

    /** the dialog is about her (her label in it): never a question about any other app */
    static boolean namesHer(AccessibilityNodeInfo root) {
        for (String w : new String[]{"فريدة", "فريده", "Farida"}) {
            List<AccessibilityNodeInfo> l = root.findAccessibilityNodeInfosByText(w);
            if (l != null && !l.isEmpty()) return true;
        }
        return false;
    }

    /** the window speaks of uninstalling / removing / deleting: never confirmed */
    static boolean vetoed(AccessibilityNodeInfo root) {
        ArrayDeque<AccessibilityNodeInfo> q = new ArrayDeque<>();
        q.add(root);
        int seen = 0;
        while (!q.isEmpty() && seen++ < 400) {
            AccessibilityNodeInfo n = q.poll();
            if (n == null) continue;
            if (VETO.matcher(norm(n.getText())).find() || VETO.matcher(norm(n.getContentDescription())).find()) return true;
            for (int i = 0; i < n.getChildCount(); i++) { AccessibilityNodeInfo c = n.getChild(i); if (c != null) q.add(c); }
        }
        return false;
    }

    static String norm(CharSequence s) {
        if (s == null) return "";
        return s.toString()
                .replaceAll("[\\u064B-\\u0652\\u0640\\u061C\\u200B-\\u200F\\u202A-\\u202E\\u2066-\\u2069\\uFEFF]", "")   // harakat, tatweel, bidi / zero-width marks
                .replace('\u00A0', ' ')
                .replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ى', 'ي').replace('ة', 'ه')
                .replaceAll("\\s+", " ").trim();
    }

    /** a node's own words, else its children's (a button drawn as a box holding a label) */
    static String wordsOf(AccessibilityNodeInfo n) {
        String w = norm(n.getText() != null ? n.getText() : n.getContentDescription());
        if (!w.isEmpty()) return w;
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < n.getChildCount() && i < 4; i++) {
            AccessibilityNodeInfo c = n.getChild(i);
            if (c == null) continue;
            String cw = norm(c.getText() != null ? c.getText() : c.getContentDescription());
            if (!cw.isEmpty()) b.append(b.length() > 0 ? " " : "").append(cw);
        }
        return b.toString().trim();
    }

    /** the positive button, only when there is exactly one: by its id AND its words (install / update / continue), else
     *  a clickable node whose words are exactly those. In AppGallery's check only its one «continue» id. A breadth-first
     *  walk of at most 400 nodes. */
    static AccessibilityNodeInfo button(AccessibilityNodeInfo root, boolean gallery) {
        List<AccessibilityNodeInfo> byId = new ArrayList<>(), byWords = new ArrayList<>();
        ArrayDeque<AccessibilityNodeInfo> q = new ArrayDeque<>();
        q.add(root);
        int seen = 0;
        while (!q.isEmpty() && seen++ < 400) {
            AccessibilityNodeInfo n = q.poll();
            if (n == null) continue;
            String words = wordsOf(n);
            boolean no = !words.isEmpty() && NEVER.matcher(words).find();
            String id = n.getViewIdResourceName();
            boolean took = false;
            if (gallery) {
                if (!no && id != null && GALLERY_ID.matcher(id).matches() && (words.isEmpty() || WORDS.matcher(words).matches())) took = byId.add(n);
            } else {
                boolean yes = !no && !words.isEmpty() && WORDS.matcher(words).matches();
                if (yes && id != null && IDS.matcher(id).matches()) took = byId.add(n);
                else if (yes && n.getText() != null && (n.isClickable() || (n.getParent() != null && n.getParent().isClickable()))) took = byWords.add(n);
            }
            if (took) continue;   // a button's own insides (its label) are not a second button
            for (int i = 0; i < n.getChildCount(); i++) { AccessibilityNodeInfo c = n.getChild(i); if (c != null) q.add(c); }
        }
        if (byId.size() == 1) return byId.get(0);
        if (byId.isEmpty() && byWords.size() == 1) return byWords.get(0);
        return null;   // none, or more than one: never a guess
    }

    /** the dialog's shape for her report: the package, then each clickable / id'd node as its id's name with + (install /
     *  update / continue words), ! (cancel-like words), ? (other words), «·» (no words); never the words themselves */
    static String shape(AccessibilityNodeInfo root) {
        StringBuilder b = new StringBuilder(String.valueOf(root.getPackageName()));
        ArrayDeque<AccessibilityNodeInfo> q = new ArrayDeque<>();
        q.add(root);
        int seen = 0, n = 0;
        while (!q.isEmpty() && seen++ < 400 && n < 14) {
            AccessibilityNodeInfo x = q.poll();
            if (x == null) continue;
            String id = x.getViewIdResourceName();
            if (x.isClickable() || (id != null && id.contains(":id/") && x.getText() != null)) {
                String w = wordsOf(x);
                String mark = w.isEmpty() ? "·" : WORDS.matcher(w).matches() ? "+" : NEVER.matcher(w).find() ? "!" : "?";
                int k = id == null ? -1 : id.indexOf(":id/");
                b.append(' ').append(id == null ? "(no id)" : k < 0 ? id : id.substring(k + 4)).append(mark)
                        .append(x.isClickable() ? "" : "(label)").append(x.isEnabled() ? "" : "(off)");
                n++;
            }
            for (int i = 0; i < x.getChildCount(); i++) { AccessibilityNodeInfo c = x.getChild(i); if (c != null) q.add(c); }
        }
        return b.toString();
    }

    @Override public void onInterrupt() { }

    /** this build declares her two services (the builds of before: -Pcar, -Pback). The one Farida has neither (Google's Play Protect refuses such a file from a browser): Front, CarLeave, the tablet's owner and the house's adb do their work */
    private static int has = -1;
    static boolean there(Context c) {
        if (has < 0) try { c.getPackageManager().getServiceInfo(new android.content.ComponentName(c, AutoTap.class), PackageManager.MATCH_DISABLED_COMPONENTS); has = 1; } catch (PackageManager.NameNotFoundException e) { has = 0; } catch (Throwable t) { return true; }
        return has == 1;
    }

    // ---- kept on (the NAS turns it on over adb; with WRITE_SECURE_SETTINGS she puts it back herself)

    static boolean listed(Context c, String cur) {
        if (cur == null) return false;
        for (String x : cur.split(":")) if (mine(c, x)) return true;
        return false;
    }
    /** Dec 31, a person's phone (Xiaomi, he asked to try it with a cable): the same class under that build's own name */
    static String name(Context c) { return c.getPackageName() + "/com.claudecall.farida.AutoTap"; }
    static boolean mine(Context c, String x) { return x.equalsIgnoreCase(name(c)) || (c.getPackageName().equals("com.claudecall.farida") && x.equalsIgnoreCase(SHORT)); }

    /** the system has it bound now (what «on» means in her report; the setting alone isn't enough) */
    static boolean bound(Context c) {
        if (connected) return true;
        try {
            AccessibilityManager am = (AccessibilityManager) c.getSystemService(Context.ACCESSIBILITY_SERVICE);
            if (am == null) return false;
            for (AccessibilityServiceInfo i : am.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK))
                if (i.getId() != null && listed(c, i.getId())) return true;
        } catch (Throwable ignored) { }
        return false;
    }

    /** → on (bound) | listed (in the setting, not bound yet) | turned on | off (not allowed to turn it on: the NAS does it
     *  over adb) | err. Android drops it from the list when the app is force-stopped (house farida restart, am start -S),
     *  so this runs at every start. */
    static String keepOn(Context c) {
        if (!there(c)) return "none";   // (not in this file)
        try {
            ContentResolver r = c.getContentResolver();
            String cur = Settings.Secure.getString(r, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
            boolean in = listed(c, cur), on = Settings.Secure.getInt(r, Settings.Secure.ACCESSIBILITY_ENABLED, 0) == 1;
            if (in && on) return bound(c) ? "on" : "listed";
            if (c.checkSelfPermission("android.permission.WRITE_SECURE_SETTINGS") != PackageManager.PERMISSION_GRANTED) return in ? "listed" : "off";
            if (!in) Settings.Secure.putString(r, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES,
                    cur == null || cur.isEmpty() || "null".equals(cur) ? name(c) : cur + ":" + name(c));
            Settings.Secure.putInt(r, Settings.Secure.ACCESSIBILITY_ENABLED, 1);
            return "turned on";
        } catch (Throwable t) { Log.w(TAG, "autotap keepOn: " + t); return "err"; }
    }
}
