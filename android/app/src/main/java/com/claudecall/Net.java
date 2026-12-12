package com.claudecall;

import android.content.Context;
import org.json.JSONObject;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

public class Net {
    /** Sends the answer back on <channel>-a. Runs on a background thread. */
    public static void sendAnswer(Context c, String id, String answer, String decision, String via) {
        final String server = Prefs.server(c), ch = Prefs.channel(c);
        new Thread(() -> {
            if (Lan.answer(c, id, answer, decision, via)) return;   // on the home Wi-Fi: straight to the NAS, nothing goes out
            for (int attempt = 0; attempt < 5; attempt++) {
                try {
                    JSONObject j = new JSONObject();
                    j.put("id", id);
                    j.put("answer", answer);
                    j.put("via", via);
                    if (decision != null && !decision.isEmpty()) j.put("decision", decision);
                    HttpURLConnection h = (HttpURLConnection) new URL(server + "/" + ch + "-a").openConnection();
                    h.setRequestMethod("POST");
                    h.setDoOutput(true);
                    h.setConnectTimeout(15000);
                    h.setReadTimeout(15000);
                    try (OutputStream os = h.getOutputStream()) {
                        os.write(j.toString().getBytes(StandardCharsets.UTF_8));
                    }
                    int code = h.getResponseCode();
                    h.disconnect();
                    if (code < 300) return;
                } catch (Exception ignored) { }
                try { Thread.sleep(2000L * (attempt + 1)); } catch (InterruptedException e) { return; }
            }
        }).start();
    }
}
