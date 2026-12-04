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

    public JSONObject toJson() {
        JSONObject j = new JSONObject();
        try {
            j.put("id", id); j.put("title", title); j.put("question", text);
            j.put("options", new JSONArray(options)); j.put("receivedAt", receivedAt);
        } catch (Exception ignored) { }
        return j;
    }

    /** Parses an ntfy message. Body may be our JSON envelope or plain text. */
    public static Question fromNtfy(JSONObject ev) {
        Question q = new Question();
        q.id = ev.optString("id");
        String body = ev.optString("message", "");
        if (ev.has("title")) q.title = ev.optString("title");
        try {
            JSONObject j = new JSONObject(body);
            q.id = j.optString("id", q.id);
            q.title = j.optString("title", q.title);
            q.text = j.optString("question", body);
            JSONArray o = j.optJSONArray("options");
            if (o != null) for (int i = 0; i < o.length(); i++) q.options.add(o.optString(i));
        } catch (Exception e) {
            q.text = body;
        }
        return q;
    }
}
