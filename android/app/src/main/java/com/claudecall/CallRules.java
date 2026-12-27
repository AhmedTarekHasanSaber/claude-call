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
    /**
     * Airplane mode lives in rules["*"]: {on, until (ms, 0 = until turned off), quiet: {on, from: "00:00", to: "08:00"},
     * allow: ["alert"]}. While it is active only the listed topics may ring.
     */
    static boolean airplaneActive(JSONObject a) {
        if (a == null) return false;
        long now = System.currentTimeMillis();
        if (a.optBoolean("on") && (a.optLong("until") == 0 || now < a.optLong("until"))) return true;
        JSONObject qh = a.optJSONObject("quiet");
        if (qh != null && qh.optBoolean("on")) {
            java.util.Calendar cal = java.util.Calendar.getInstance();
            int m = cal.get(java.util.Calendar.HOUR_OF_DAY) * 60 + cal.get(java.util.Calendar.MINUTE);
            int from = mins(qh.optString("from", "00:00")), to = mins(qh.optString("to", "08:00"));
            return from <= to ? (m >= from && m < to) : (m >= from || m < to);
        }
        return false;
    }
    private static int mins(String hhmm) {
        try { String[] p = hhmm.split(":"); return Integer.parseInt(p[0]) * 60 + Integer.parseInt(p[1]); } catch (Exception e) { return 0; }
    }
    /** Blocked calls since the last read; the log keeps them from then on. */
    public static synchronized String takeBlocked(Context c) {
        String s = sp(c).getString("blockedLog", "[]");
        sp(c).edit().remove("blockedLog").apply();
        return s;
    }
    public static synchronized boolean airplane(Context c) { return airplaneActive(read(c, "rules").optJSONObject("*")); }

    public static synchronized boolean allow(Context c, Question q) {
        boolean ok = true, air = false;
        JSONObject star = read(c, "rules").optJSONObject("*");
        if (airplaneActive(star)) {
            ok = false; air = true;
            JSONArray al = star.optJSONArray("allow");
            if (al != null) for (int i = 0; i < al.length(); i++) if (q.topic.equals(al.optString(i))) ok = true;
        }
        JSONObject r = read(c, "rules").optJSONObject(q.source);
        // Dec 27 («المفروض اللي يكلمني فريده فقط»): a chat that isn't one of his Farida threads is OFF until he switches it on
        boolean ask = q.raw.optBoolean("ask_first");
        if (ok && r == null && ask) ok = false;
        if (ok && r != null) {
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
            if (ask) me.put("ask", true);
            if (!q.raw.optString("chat", "").isEmpty()) me.put("chat", q.raw.optString("chat"));
            me.put("last", System.currentTimeMillis());
            me.put("count", me.optInt("count") + 1);
            if (!ok) me.put("blocked", me.optInt("blocked") + 1);
            all.put(q.source, me);
            sp(c).edit().putString("callers", all.toString()).apply();
            if (!ok) {   // keep it for the log: the web UI picks these up with takeBlocked()
                JSONArray log;
                try { log = new JSONArray(sp(c).getString("blockedLog", "[]")); } catch (Exception e) { log = new JSONArray(); }
                JSONObject e = new JSONObject();
                e.put("ts", System.currentTimeMillis()); e.put("id", q.id); e.put("question", q.text);
                e.put("title", q.title); e.put("caller", me.optString("name")); e.put("source", q.source);
                e.put("icon", q.icon); e.put("topic", q.topic); e.put("app", q.raw.optString("app", ""));
                e.put("kind", q.raw.optString("kind", "")); e.put("blocked", air ? "airplane" : ask && r == null ? "ask" : "rule");
                log.put(e);
                while (log.length() > 50) log.remove(0);
                sp(c).edit().putString("blockedLog", log.toString()).apply();
            }
        } catch (Exception ignored) { }
        return ok;
    }
}
