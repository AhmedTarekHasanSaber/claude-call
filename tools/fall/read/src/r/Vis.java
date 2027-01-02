package r;
import android.content.*; import android.os.Bundle; import android.service.voice.*; import android.util.Log;
/** asked by a word of hers (here: a broadcast), it opens a session with no window of its own that is handed what is written on the screen */
public class Vis extends VoiceInteractionService {
    @Override public void onReady() {
        super.onReady(); Log.i("READ", "ready");
        me = this; IntentFilter f = new IntentFilter("r.GO"); for (String x : new String[]{"r.TAP", "r.KEY"}) f.addAction(x);
        registerReceiver(new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) {
            if ("r.TAP".equals(i.getAction())) Ime.tap(i.getStringExtra("w")); else if ("r.KEY".equals(i.getAction())) Log.i("READ", "key " + i.getIntExtra("k", 0) + " " + Ime.key(i.getIntExtra("k", 0))); else { Ses.say = true; look(); } } }, f, Context.RECEIVER_EXPORTED);
    }
    static Vis me; static void look() { Ses.at = System.currentTimeMillis(); me.showSession(new Bundle(), VoiceInteractionSession.SHOW_WITH_ASSIST);
    }
}
