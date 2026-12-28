package com.claudecall;

import android.content.Context;
import android.content.SharedPreferences;
import java.security.SecureRandom;

public class Prefs {
    private static volatile Boolean EN;
    private static SharedPreferences sp(Context c) {
        SharedPreferences p = c.getSharedPreferences("cc", Context.MODE_PRIVATE);
        if (EN == null) EN = "en".equals(p.getString("lang", "ar"));
        return p;
    }
    /** The app's language (Dec 16): set from the page (Native.setLang), read by every native text. */
    public static boolean en(Context c) { sp(c); return Boolean.TRUE.equals(EN); }
    public static void setLang(Context c, String l) { String v = "en".equals(l) ? "en" : "ar"; sp(c).edit().putString("lang", v).apply(); EN = "en".equals(v); }
    /** The text in the app's language (the language is known once any Prefs call has run). */
    public static String t(String ar, String en) { return Boolean.TRUE.equals(EN) ? en : ar; }
    public static String server(Context c) {
        return sp(c).getString("server", "https://ntfy.sh").replaceAll("/+$", "");
    }
    public static String channel(Context c) {
        String ch = sp(c).getString("channel", null);
        if (ch == null) {
            String abc = "abcdefghijkmnpqrstuvwxyz23456789";
            SecureRandom r = new SecureRandom();
            StringBuilder b = new StringBuilder("cc-");
            for (int i = 0; i < 20; i++) b.append(abc.charAt(r.nextInt(abc.length())));
            ch = b.toString();
            sp(c).edit().putString("channel", ch).apply();
        }
        return ch;
    }
    public static void save(Context c, String server, String channel) {
        sp(c).edit().putString("server", server.trim()).putString("channel", channel.trim()).apply();
    }
    public static String geminiKey(Context c) { return sp(c).getString("gemini_key", ""); }
    public static void setGeminiKey(Context c, String k) { sp(c).edit().putString("gemini_key", k.trim()).apply(); }
    public static long lastUpdateCheck(Context c) { return sp(c).getLong("upd", 0); }
    public static void setLastUpdateCheck(Context c, long t) { sp(c).edit().putLong("upd", t).apply(); }
    public static String lanBase(Context c) { return sp(c).getString("lan_base", ""); }
    public static void setLanBase(Context c, String u) { sp(c).edit().putString("lan_base", u == null ? "" : u.trim()).apply(); }
    public static String tsBase(Context c) { return sp(c).getString("ts_base", ""); }
    public static void setTsBase(Context c, String u) { sp(c).edit().putString("ts_base", u == null ? "" : u.trim()).apply(); }
    /** Dec 28: the phone tells the house where he is (PlaceWatch); on unless he turned it off */
    public static boolean placeShare(Context c) { return sp(c).getBoolean("place_share", true); }
    public static void setPlaceShare(Context c, boolean v) { sp(c).edit().putBoolean("place_share", v).apply(); }
    public static String homeSecret(Context c) { return sp(c).getString("home_secret", ""); }
    public static void setHomeSecret(Context c, String s) { sp(c).edit().putString("home_secret", s == null ? "" : s.trim()).apply(); }
    public static boolean enabled(Context c) { return sp(c).getBoolean("enabled", false); }
    public static void setEnabled(Context c, boolean v) { sp(c).edit().putBoolean("enabled", v).apply(); }
    public static String since(Context c) { return sp(c).getString("since", "10m"); }
    public static void setSince(Context c, String id) { sp(c).edit().putString("since", id).apply(); }
}
