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
    public static String t(String ar, String en) {
        java.util.Map<String, String[]> m = S;
        String[] o = m == null ? null : m.get(ar);
        if (o != null) { ar = o[0].isEmpty() ? ar : o[0]; en = o[1].isEmpty() ? en : o[1]; }
        return Boolean.TRUE.equals(EN) ? en : ar;
    }
    // Dec 30 (he said «أي ابديت مش محتاج إن احنا نعدل النسخة بالكامل … يتعمل في الواجهة»): the native words and numbers come with the
    // web UI (web/app/native.json, the house's copy first, like every UI file), so changing them needs no APK. The Java text and
    // number are only the fallback. {"s": {"<the Java Arabic>": ["new Arabic", "new English"]}, "n": {"name": number}}
    private static volatile java.util.Map<String, String[]> S;
    private static volatile org.json.JSONObject N = new org.json.JSONObject();
    public static void loadNative(Context c) {
        try {
            java.io.File f = new java.io.File(WebSync.dir(c), "app/native.json");
            if (!f.exists()) { S = null; N = new org.json.JSONObject(); return; }
            org.json.JSONObject j = new org.json.JSONObject(new String(java.nio.file.Files.readAllBytes(f.toPath()), "UTF-8"));
            java.util.Map<String, String[]> m = new java.util.HashMap<>();
            org.json.JSONObject ss = j.optJSONObject("s");
            if (ss != null) for (java.util.Iterator<String> it = ss.keys(); it.hasNext(); ) {
                String k = it.next(); org.json.JSONArray v = ss.optJSONArray(k);
                if (v != null) m.put(k, new String[] { v.optString(0, ""), v.optString(1, "") });
            }
            S = m; org.json.JSONObject n = j.optJSONObject("n"); N = n == null ? new org.json.JSONObject() : n;
        } catch (Exception ignored) { }
    }
    /** a number from native.json, or the Java one; kept inside [lo, hi] so a typo can't break the app */
    public static long n(String k, long def, long lo, long hi) {
        long v = N.optLong(k, def); return v < lo || v > hi ? def : v;
    }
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
