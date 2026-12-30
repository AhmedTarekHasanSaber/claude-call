package com.claudecall.farida.kid;

import android.content.Context;

/** What the tablet's Farida asks of this package's own link and Tailscale (KidParts). */
public final class Door {
    public static String key(Context c) { return Nas.key(c); }
    public static String tsBase(String target) { return Ts.base(target); }
    public static String tsState() { return Ts.state(); }
    public static void tsAnswer(boolean ok) { if (ok) Ts.reached(); else Ts.missed(); }
}
