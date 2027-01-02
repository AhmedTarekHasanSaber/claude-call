package com.claudecall.tv;

import android.content.Context;
import android.content.SharedPreferences;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** What the TV's screens ask the house for, on the home Wi-Fi alone. The house knows its TV by its address; a TV his code let in («اربط التلفزيون», Jan 2, 2027) says its key too, so it is known
 *  whatever address the router gives it. Never a key in a log. */
final class House {
    private House() { }
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("tv", Context.MODE_PRIVATE); }

    /** code: 0 = nobody answered */
    static final class Res { int code; String text = ""; }

    static Res get(Context c, String path, int connect, int read) {
        Res r = new Res(); SharedPreferences p = prefs(c); String nas = p.getString("nas", null), key = p.getString("key", "");
        if (nas == null || !nas.startsWith("http")) return r;
        HttpURLConnection h = null;
        try {
            h = (HttpURLConnection) new URL(nas + path).openConnection(); h.setConnectTimeout(connect); h.setReadTimeout(read); h.setUseCaches(false);
            if (!key.isEmpty()) h.setRequestProperty("X-Farida-Key", key);
            int code = h.getResponseCode(); InputStream in = code >= 400 ? h.getErrorStream() : h.getInputStream();
            if (in != null) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); in.close(); r.text = o.toString("UTF-8"); }
            r.code = code;
        } catch (Exception e) { r.code = 0; }
        finally { if (h != null) h.disconnect(); }
        return r;
    }

    /** the house refused: "cams" = he shut the cameras on the TV from his phone, "gone" = its link was undone there, "" = anything else */
    static String no(Res r) {
        if (r.code != 403) return "";
        try { org.json.JSONObject j = new org.json.JSONObject(r.text); return j.optInt("gone") == 1 ? "gone" : j.optString("shut", ""); } catch (Exception e) { return ""; }
    }

    /** its link is over: what the house gave goes, and her icon asks for a code again (Pick) */
    static void gone(Context c) { prefs(c).edit().remove("key").remove("cams").commit(); Mark.put(c, "tvin", ""); }
}
