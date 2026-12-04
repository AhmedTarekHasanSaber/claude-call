package com.claudecall;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Per-program call rules, edited from the settings screen.
 * callers: {source: {name, icon, last, count, blocked}}  -- every program that ever tried to call
 * rules:   {source: {on: bool, topics: ["decision","alert","report","info"]}}  -- missing = allowed
 */
public class CallRules {
    private static SharedPreferences sp(Context c) { return c.getSharedPreferences("cc", Context.MODE_PRIVATE); }
    private static JSONObject read(Context c, String k) {
        try { return new JSONObject(sp(c).getString(k, "{}")); } catch (Exception e) { return new JSONObject(); }
    }
    public static synchronized String callers(Context c) { return read(c, "callers").toString(); }
    public static synchronized String rules(Context c) { return read(c, "rules").toString(); }
    public static synchronized void setRules(Context c, String json) {
        try { new JSONObject(json); sp(c).edit().putString("rules", json).apply(); } catch (Exception ignored) { }
    }

    /** Records the caller and says whether the phone may ring for this call. */
    public static synchronized boolean allow(Context c, Question q) {
        boolean ok = true;
        JSONObject r = read(c, "rules").optJSONObject(q.source);
        if (r != null) {
            if (!r.optBoolean("on", true)) ok = false;
            JSONArray t = r.optJSONArray("topics");
            if (ok && t != null) {
                ok = false;
                for (int i = 0; i < t.length(); i++) if (q.topic.equals(t.optString(i))) ok = true;
            }
        }
        try {
            JSONObject all = read(c, "callers");
            JSONObject me = all.optJSONObject(q.source);
            if (me == null) me = new JSONObject();
            String caller = q.raw.optString("caller", "");
            me.put("name", !caller.isEmpty() ? caller : q.title.replaceAll("^\\s*Claude\\s*\\((.+)\\)\\s*$", "Claude · $1"));
            if (!q.raw.optString("app", "").isEmpty()) me.put("app", q.raw.optString("app"));
            if (!q.icon.isEmpty()) me.put("icon", q.icon);
            me.put("last", System.currentTimeMillis());
            me.put("count", me.optInt("count") + 1);
            if (!ok) me.put("blocked", me.optInt("blocked") + 1);
            all.put(q.source, me);
            sp(c).edit().putString("callers", all.toString()).apply();
        } catch (Exception ignored) { }
        return ok;
    }
}
