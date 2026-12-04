package com.claudecall;

import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.List;

public class Question {
    public String id;
    public String title = "Claude";
    public String text;
    public List<String> options = new ArrayList<>();
    public long receivedAt = System.currentTimeMillis();
    /** Who is calling (a program id), what the call is about, and how it looks. */
    public String source = "", topic = "decision", icon = "";
    /** true = the decision was made somewhere else (e.g. on the laptop): stop ringing / close this call. */
    public boolean cancel = false;
    /** The whole envelope, so new fields reach the UI without a new APK. */
    public JSONObject raw = new JSONObject();

    public JSONObject toJson() {
        JSONObject j;
        try { j = new JSONObject(raw.toString()); } catch (Exception e) { j = new JSONObject(); }
        try {
            j.put("id", id); j.put("title", title); j.put("question", text);
            j.put("options", new JSONArray(options)); j.put("receivedAt", receivedAt);
            j.put("source", source); j.put("topic", topic); j.put("icon", icon);
        } catch (Exception ignored) { }
        return j;
    }

    /** "Claude (tarekdesk)" -> "claude:tarekdesk", "Farewell Video" -> "farewell-video". */
    static String slug(String title) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("^\\s*Claude\\s*\\((.+)\\)\\s*$").matcher(title);
        if (m.find()) return "claude:" + m.group(1).trim().toLowerCase();
        String s = title.trim().toLowerCase().replaceAll("[^\\p{L}\\p{N}]+", "-").replaceAll("^-|-$", "");
        return s.isEmpty() ? "unknown" : s;
    }

    /** Parses an ntfy message. Body may be our JSON envelope or plain text. */
    public static Question fromNtfy(JSONObject ev) {
        Question q = new Question();
        q.id = ev.optString("id");
        String body = ev.optString("message", "");
        if (ev.has("title")) q.title = ev.optString("title");
        try {
            JSONObject j = new JSONObject(body);
            q.raw = j;
            q.id = j.optString("id", q.id);
            q.title = j.optString("title", q.title);
            q.text = j.optString("question", body);
            JSONArray o = j.optJSONArray("options");
            if (o != null) for (int i = 0; i < o.length(); i++) q.options.add(o.optString(i));
            q.cancel = j.optBoolean("cancel", false);
            q.source = j.optString("source", "");
            q.icon = j.optString("icon", "");
            String kind = j.optString("kind", "");
            q.topic = j.optString("topic", "report".equals(kind) ? "report" : "decision");
        } catch (Exception e) {
            q.text = body;
        }
        if (q.source.isEmpty()) q.source = slug(q.title);
        return q;
    }
}
