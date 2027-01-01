package com.claudecall.farida;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;

/**
 * The leaves the one Farida needs in the car, each a switch only his finger can turn (or the laptop's cable: farida-car/install.ps1 gives them all). Jan 1, 2027, 23:20: the one file has no hand on the screen
 * (Google refuses a file that has one), so what CarHands did by being there is done by these: opening the map and his songs from behind, knowing that the map is in front, her updates with no tap, the hotspot.
 * Asked one at a time, on her own screen, with the reason; «بعدين» = never asked again for that one (the same buttons stay in her settings on the box, CarSettings).
 */
final class CarLeave {
    private CarLeave() { }
    static final String[] ALL = { "over", "usage", "source", "write" };

    static boolean ok(Context c, String k) {
        try {
            switch (k) {
                case "over": return Settings.canDrawOverlays(c);
                case "usage": return CarHands.bound || Front.may(c);
                case "source": return Kid.mayInstall(c);
                default: return Settings.System.canWrite(c);
            }
        } catch (Throwable t) { return true; }   // (an Android without it: nothing to ask)
    }
    static String label(String k) { return "over".equals(k) ? "اسمح لها تفتح الخرايط والأغاني" : "usage".equals(k) ? "اسمح لها تعرف إن الخريطة قدامك" : "source".equals(k) ? "اسمح لها تحدّث نفسها" : "اسمح لها تفتح الهوت سبوت"; }
    private static String why(String k) {
        return "over".equals(k) ? "عشان فريدة تفتح لوحدها مع العربية، وتشغّل الخرايط والأغاني: اسمح لها تظهر فوق البرامج التانية."
            : "usage".equals(k) ? "عشان ترجّعك للخريطة بعد الأغنية، وما تطلعش فوق خريطتك: اختار فريدة وافتح «الوصول إلى بيانات الاستخدام». بتعرف اسم البرنامج بس، مش اللي جواه."
            : "source".equals(k) ? "عشان تحديثاتها تنزل لوحدها من غير ما تلمس الشاشة: اسمح بالتثبيت من فريدة." : "عشان الهوت سبوت يفتح لوحده مع كل تشغيل: اسمح لها تعدّل إعدادات الشاشة.";
    }
    static boolean open(Context c, String k) {
        String a = "over".equals(k) ? Settings.ACTION_MANAGE_OVERLAY_PERMISSION : "usage".equals(k) ? Settings.ACTION_USAGE_ACCESS_SETTINGS : "source".equals(k) ? Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES : Settings.ACTION_MANAGE_WRITE_SETTINGS;
        for (int i = 0; i < 2; i++) try { Intent x = new Intent(a); if (i == 0) x.setData(Uri.parse("package:" + c.getPackageName())); if (!(c instanceof Activity)) x.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); c.startActivity(x); return true; } catch (Throwable ignored) { }   // (some boxes have the page only without her name)
        Diag.add("car: no page for the leave «" + k + "»"); return false;
    }

    /** the next one not given and not put off, asked now; one at a time: the page comes back to her and the one after it follows */
    private static AlertDialog up; private static java.lang.ref.WeakReference<Activity> on = new java.lang.ref.WeakReference<>(null);
    private static final java.util.Set<String> said = new java.util.HashSet<>();   // (once a start each: a box whose page has no such switch isn't asked again and again)
    /** her screen is going (MainActivity.onDestroy): its question goes with it */
    static void gone(Activity a) { if (on.get() == a && up != null) { try { up.dismiss(); } catch (Throwable ignored) { } up = null; } }
    static void ask(Activity a) {
        if (!Kid.every(a) || !Car.on(a) || Kind.carNew(a) || a.isFinishing() || a.isDestroyed() || up != null && on.get() == a && up.isShowing()) return;
        for (final String k : ALL) {
            if (ok(a, k) || Nas.prefs(a).getBoolean("leaveNo_" + k, false) || !said.add(k)) continue;
            try {
                on = new java.lang.ref.WeakReference<>(a); up = new AlertDialog.Builder(a, android.R.style.Theme_Material_Dialog_Alert).setTitle(label(k)).setMessage(why(k))
                    .setPositiveButton("افتح الإعداد", (d, w) -> { if (!open(a, k)) Nas.prefs(a).edit().putBoolean("leaveNo_" + k, true).apply(); })
                    .setNegativeButton("بعدين", (d, w) -> { Nas.prefs(a).edit().putBoolean("leaveNo_" + k, true).apply(); a.getWindow().getDecorView().postDelayed(() -> { if (MainActivity.inFront) ask(a); }, 600); }).show();
            } catch (Throwable e) { Diag.add("car: a leave wasn't asked: " + e.getClass().getSimpleName()); }
            return;
        }
    }
    /** for the house: which are given (1/0, in ALL's order) */
    static String word(Context c) { StringBuilder b = new StringBuilder(); for (String k : ALL) b.append(ok(c, k) ? '1' : '0'); return b.toString(); }
}
