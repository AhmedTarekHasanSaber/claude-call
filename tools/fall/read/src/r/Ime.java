package r;
import android.inputmethodservice.InputMethodService; import android.os.*; import android.util.Log; import android.view.*; import android.view.inputmethod.*;
/** a keyboard with no keys on the screen: it only presses the keys a real keyboard has (Tab, Enter, back, page down) in the app in front */
public class Ime extends InputMethodService {
    static volatile Ime me; static volatile boolean field, ready; static String want; static int n; static final Handler H = new Handler(Looper.getMainLooper());
    @Override public void onCreate() { super.onCreate(); me = this; Log.i("READ", "keyboard on"); }
    @Override public void onDestroy() { me = null; super.onDestroy(); }
    @Override public boolean onEvaluateInputViewShown() { super.onEvaluateInputViewShown(); return false; }
    @Override public void onStartInput(EditorInfo e, boolean r) { super.onStartInput(e, r); ready = true; field = e != null && e.inputType != 0; Log.i("READ", "start in " + (e == null ? "?" : e.packageName + " type " + e.inputType)); }
    static boolean key(int k) {
        Ime m = me; InputConnection c = m == null ? null : m.getCurrentInputConnection(); if (c == null) { Log.i("READ", "no way in: " + (m == null ? "not on" : "no connection")); return false; }
        long t = SystemClock.uptimeMillis(); boolean a = c.sendKeyEvent(new KeyEvent(t, t, KeyEvent.ACTION_DOWN, k, 0, 0, KeyCharacterMap.VIRTUAL_KEYBOARD, 0, KeyEvent.FLAG_SOFT_KEYBOARD)), b = c.sendKeyEvent(new KeyEvent(t, t + 20, KeyEvent.ACTION_UP, k, 0, 0, KeyCharacterMap.VIRTUAL_KEYBOARD, 0, KeyEvent.FLAG_SOFT_KEYBOARD)); return a && b;
    }
    /** Tab by Tab till what has the focus says the word, then Enter */
    static void tap(String w) { want = w; n = 0; go(); }
    static void go() { if (n++ >= 40) { Log.i("READ", "NOT FOUND " + want); want = null; Vis.give(); return; } if (!key(KeyEvent.KEYCODE_TAB)) { want = null; Vis.give(); return; } H.postDelayed(() -> Vis.look(), 180); }
    static void at(String focus) {
        if (want == null) return; if (n < 4 || n % 10 == 0) Log.i("READ", "  on " + n + ": " + (focus.length() > 70 ? focus.substring(0, 70) : focus));
        if (focus.length() < 90 && focus.toLowerCase().contains(want.toLowerCase())) { Log.i("READ", "PRESSED «" + focus + "» after " + n + " steps, " + key(KeyEvent.KEYCODE_ENTER)); want = null; Vis.give(); } else H.postDelayed(Ime::go, 60);
    }
}
