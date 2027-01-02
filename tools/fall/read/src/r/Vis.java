package r;
import android.content.*; import android.os.Bundle; import android.service.voice.*; import android.util.Log;
/** asked by a word of hers (here: a broadcast), it opens a session with no window of its own that is handed what is written on the screen */
public class Vis extends VoiceInteractionService {
    @Override public void onReady() {
        super.onReady(); Log.i("READ", "ready");
        registerReceiver(new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { Ses.at = System.currentTimeMillis(); Log.i("READ", "asked"); showSession(new Bundle(), VoiceInteractionSession.SHOW_WITH_ASSIST); } }, new IntentFilter("r.GO"), Context.RECEIVER_EXPORTED);
    }
}
