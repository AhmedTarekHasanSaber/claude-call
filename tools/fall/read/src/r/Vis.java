package r;
import android.content.*; import android.os.Bundle; import android.service.voice.*; import android.util.Log;
/** asked by a word of hers (here: a broadcast), it opens a session with no window of its own that is handed what is written on the screen */
public class Vis extends VoiceInteractionService {
    @Override public void onReady() {
        super.onReady(); Log.i("READ", "ready");
        me = this; IntentFilter f = new IntentFilter("r.GO"); for (String x : new String[]{"r.TAP", "r.KEY"}) f.addAction(x);
        registerReceiver(new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) {
            if ("r.TAP".equals(i.getAction())) borrow(() -> Ime.tap(i.getStringExtra("w"))); else if ("r.KEY".equals(i.getAction())) borrow(() -> { Log.i("READ", "key " + i.getIntExtra("k", 0) + " " + Ime.key(i.getIntExtra("k", 0))); give(); }); else { Ses.say = true; look(); } } }, f, Context.RECEIVER_EXPORTED);
    }
    /** the box's keyboard stays what it was: hers is there for the moment of a press alone, then the old one is back */
    static String old; static final String K = "default_input_method";
    static void borrow(Runnable r) {
        final String now = android.provider.Settings.Secure.getString(me.getContentResolver(), K); if (!now.startsWith("r.read/")) old = now; final long t = System.currentTimeMillis(); Ime.ready = false; android.provider.Settings.Secure.putString(me.getContentResolver(), K, "r.read/r.Ime");
        Ime.H.post(new Runnable() { @Override public void run() { if (Ime.me != null && Ime.ready) { Log.i("READ", "keyboard borrowed in " + (System.currentTimeMillis() - t) + " ms"); r.run(); } else if (System.currentTimeMillis() - t > 4000) { Log.i("READ", "no way in: the keyboard didn't come"); give(); } else Ime.H.postDelayed(this, 40); } });
    }
    static void give() { Ime.H.postDelayed(() -> { if (old != null) android.provider.Settings.Secure.putString(me.getContentResolver(), K, old); }, 250); }
    static Vis me; static void look() { Ses.at = System.currentTimeMillis(); me.showSession(new Bundle(), VoiceInteractionSession.SHOW_WITH_ASSIST);
    }
}
