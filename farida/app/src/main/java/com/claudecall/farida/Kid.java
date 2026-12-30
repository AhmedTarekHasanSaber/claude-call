package com.claudecall.farida;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONObject;

/** Dec 30, a young one's own phone: Layan's (`-Playan`) and Koky's (`-Pkoky`: the same, with no stars board at all: kid.js). Layan's (he asked: «نفس الإمكانيات اللي موجودة على التابلت … متشال منها بس … الطقس والأخبار والكاميرا … لوحة النجوم
 *  تتفرج عليه»; «من غير كاميرا»): this very app built `-Playan` as com.claudecall.layan, over her app 163. The house knows it by the key of
 *  her row in «أماكني» (KidNas, the prefs "board" of 163: her link, her place's yes and her Tailscale stay) and answers it as «kid»
 *  (farida_kidapp.py). Her eyes are the front camera, as the tablet's (he said so the same day); the house's cameras are never hers. */
final class Kid {
    private Kid() { }
    static final String PKG = "com.claudecall.";
    /** "layan" | "koky", "" = not a young one's phone: her dist file, her Tailscale node, her X-Board-App */
    static String who(Context c) { String p = c.getPackageName(); return p.equals(PKG + "layan") ? "layan" : p.equals(PKG + "koky") ? "koky" : ""; }
    static final int ASK_LOC = 41, ASK_BG = 42;

    static boolean build(Context c) { return !who(c).isEmpty(); }

    static Intent open(Context c) { return new Intent(c, MainActivity.class).setPackage(c.getPackageName()); }

    /** linked to her row (163's «paired»): her key is known to the house */
    static boolean paired(Context c) { return KidNas.prefs(c).getBoolean("paired", false); }

    /** her «أماكني» code → the house (home Wi-Fi only); "" = linked, else the house's own words */
    static String pair(Context c, String code) {
        try {
            JSONObject o = new JSONObject().put("code", String.valueOf(code).replaceAll("[^0-9]", "")).put("key", KidNas.key(c)).put("kid", 1);
            KidNas.Res r = KidNas.call(c, "POST", "/board/pair", o.toString());
            if (r.code == 200 && "place".equals(new JSONObject(r.text).optString("only"))) { KidNas.prefs(c).edit().putBoolean("paired", true).apply(); return ""; }
            if (r.code == 200) { KidNas.prefs(c).edit().remove("key").apply(); return "ده مش كود «أماكني»"; }   // (never let in to the board)
            if (r.code <= 0) return "مش لاقية البيت: لازم تكوني على واي فاي البيت";
            String e = new JSONObject(r.text.isEmpty() ? "{}" : r.text).optString("error", "");
            return e.isEmpty() ? "الكود مش صح، اطلبي من بابا كود جديد" : e;
        } catch (Exception e) { return "حصلت مشكلة، جربي تاني"; }
    }

    /** her place: "ask" | "perm" | "paused" | "fg" | "on" (163's words) */
    static String place(Context c) { String w = KidPlace.word(c); int i = w.indexOf(' '); return i > 0 ? w.substring(0, i) : w; }

    /** her ONE yes (163): the house knows her places and she is on her father's map */
    static void agree(Activity a) {
        KidNas.prefs(a).edit().putBoolean("placeOk", true).apply(); KidPlace.mapTo(a, true);
        if (!KidPlace.allowed(a)) {
            a.requestPermissions(Build.VERSION.SDK_INT >= 33
                ? new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.POST_NOTIFICATIONS }
                : new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, ASK_LOC);
            return;
        }
        if (!KidPlace.always(a)) a.requestPermissions(new String[] { Manifest.permission.ACCESS_BACKGROUND_LOCATION }, ASK_BG);
        KidPlace.sync(a, true);
    }

    /** the place's permission answers: true = it was ours */
    static boolean onPermissions(Activity a, int code) {
        if (code != ASK_LOC && code != ASK_BG) return false;
        if (code == ASK_LOC && KidPlace.agreed(a) && KidPlace.allowed(a) && !KidPlace.always(a))
            a.requestPermissions(new String[] { Manifest.permission.ACCESS_BACKGROUND_LOCATION }, ASK_BG);
        KidPlace.sync(a, true);
        return true;
    }

    /** her ten minutes' bell (KeepReceiver): the house's word on her places once an hour (163's UpJob did it) */
    private static long lookAt;
    static void look(Context c) {
        if (!build(c) || System.currentTimeMillis() - lookAt < 55 * 60_000) return;
        lookAt = System.currentTimeMillis(); start(c);
    }

    /** at start: the house's word on her places, then her place goes on if she said yes */
    static void start(final Context c) {
        if (!build(c)) return;
        final Context app = c.getApplicationContext();
        new Thread(() -> { try { KidPlace.ask(app, false); KidPlace.sync(app, false); } catch (Throwable ignored) { } }, "kid-place").start();
    }
}
