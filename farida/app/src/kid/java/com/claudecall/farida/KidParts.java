package com.claudecall.farida;

import android.app.Activity;
import android.content.Context;
import android.webkit.WebView;
import com.claudecall.farida.kid.Door;
import com.claudecall.farida.kid.Kid;

/** A young one's own phone (-Pkid): her link, her place, her updates and her own Tailscale are the parts her app already had
 *  (layan-phone/kid, the thread «Farida Layan»'s); here is only the door between them and the tablet's Farida. */
final class KidParts {
    static void onCreate(Activity a, WebView w) { Door.oldJob(a); Kid.onCreate(a, w); }
    static void onStart(Activity a) { Kid.onStart(a); }
    static void onStop(Activity a) { Kid.onStop(a); }
    static boolean onPermissions(Activity a, int code, int[] r) { return Kid.onPermissions(a, code, r); }
    static void talking(boolean on) { Kid.talking(on); }
    static String key(Context c) { return Door.key(c); }
    static String tsBase(Context c, String target) { return Door.tsBase(target); }
    static String tsState() { return Door.tsState(); }
    static void tsAnswer(boolean ok) { Door.tsAnswer(ok); }
}
