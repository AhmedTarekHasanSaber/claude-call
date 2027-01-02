package r;
import android.app.assist.AssistStructure; import android.content.Context; import android.os.Bundle; import android.service.voice.*; import android.util.Log;
public class Ses extends VoiceInteractionSessionService {
    static volatile long at; static volatile boolean say; static String focus;
    @Override public VoiceInteractionSession onNewSession(Bundle b) { return new S(this); }
    static class S extends VoiceInteractionSession {
        S(Context c) { super(c); }
        @Override public void onPrepareShow(Bundle a, int f) { super.onPrepareShow(a, f); setUiEnabled(false); }
        @Override public void onHandleAssist(AssistState s) {
            AssistStructure t = s.getAssistStructure(); focus = ""; StringBuilder o = new StringBuilder(); int n = 0;
            if (t != null) for (int i = 0; i < t.getWindowNodeCount(); i++) n += walk(t.getWindowNodeAt(i).getRootViewNode(), o);
            if (say) Log.i("READ", "got " + (System.currentTimeMillis() - at) + " ms, from " + (t == null ? "nothing" : t.getActivityComponent().flattenToShortString()) + ", views " + n + ": " + (o.length() > 1500 ? o.substring(0, 1500) : o)); say = false; hide(); Ime.at(focus);
        }
        private static int walk(AssistStructure.ViewNode v, StringBuilder o) {
            int n = 1; if (v == null || v.getVisibility() != 0) return 0; int o0 = o.length(); CharSequence x = v.getText() != null && v.getText().length() > 0 ? v.getText() : v.getContentDescription(); if (x != null && x.length() > 0) o.append(x).append(" | ");
            for (int i = 0; i < v.getChildCount(); i++) n += walk(v.getChildAt(i), o); if (v.isFocused() && focus.isEmpty()) focus = o.length() > o0 ? o.substring(o0) : "(" + v.getClassName() + ")"; return n;
        }
    }
}
