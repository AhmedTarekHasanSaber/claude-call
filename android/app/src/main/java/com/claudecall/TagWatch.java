package com.claudecall;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import org.json.JSONObject;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** Forwards SmartThings (Find) notifications, e.g. «Detected movement by <tag>», to the home agent, which makes the
 *  speaker say the tag and what happened. Tag movement is only known on the phone: SmartThings does not share it. */
public class TagWatch extends NotificationListenerService {
    private static final Map<String, Long> last = new HashMap<>();

    /** Only SmartThings / SmartThings Find. The NAS decides which tag and which action it is (by the tag names). */
    private static boolean fromSmartThings(String pkg) {
        return pkg.equals("com.samsung.android.oneconnect") || pkg.startsWith("com.samsung.android.oneconnect")
                || (pkg.startsWith("com.samsung.") && pkg.contains("find"));
    }

    @Override public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            if (!fromSmartThings(sbn.getPackageName())) return;
            Bundle x = sbn.getNotification().extras;
            CharSequence t = x.getCharSequence(Notification.EXTRA_TITLE);
            CharSequence b = x.getCharSequence(Notification.EXTRA_BIG_TEXT);
            if (b == null) b = x.getCharSequence(Notification.EXTRA_TEXT);
            String text = ((t == null ? "" : t.toString().trim()) + " | " + (b == null ? "" : b.toString().trim())).trim();
            if (text.length() < 5) return;
            if (text.length() > 300) text = text.substring(0, 300);
            long now = System.currentTimeMillis();
            synchronized (last) {
                Long prev = last.get(text);
                if (prev != null && now - prev < 120_000) return;   // the same notice again (updated in place): once per 2 min
                last.put(text, now);
                if (last.size() > 50) last.clear();
            }
            send(text, now);
        } catch (Exception ignored) { }
    }

    private void send(String name, long ts) {
        final String server = Prefs.server(this), ch = Prefs.channel(this), secret = Prefs.homeSecret(this);
        if (secret.isEmpty() || ch.isEmpty()) return;
        new Thread(() -> {
            for (int attempt = 0; attempt < 5; attempt++) {
                try {
                    String id = "tag-" + ts;
                    Mac mac = Mac.getInstance("HmacSHA256");
                    mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
                    StringBuilder sig = new StringBuilder();
                    for (byte b : mac.doFinal((id + "|" + ts + "|" + name).getBytes(StandardCharsets.UTF_8)))
                        sig.append(String.format("%02x", b));
                    JSONObject j = new JSONObject();
                    j.put("id", id); j.put("ts", ts); j.put("kind", "tag"); j.put("command", name); j.put("sig", sig.toString());
                    HttpURLConnection h = (HttpURLConnection) new URL(server + "/" + ch + "-cmd").openConnection();
                    h.setRequestMethod("POST"); h.setDoOutput(true);
                    h.setConnectTimeout(15000); h.setReadTimeout(15000);
                    try (OutputStream os = h.getOutputStream()) { os.write(j.toString().getBytes(StandardCharsets.UTF_8)); }
                    int code = h.getResponseCode(); h.disconnect();
                    if (code < 300) return;
                } catch (Exception ignored) { }
                try { Thread.sleep(3000L * (attempt + 1)); } catch (InterruptedException e) { return; }
            }
        }).start();
    }

    public static boolean allowed(android.content.Context c) {
        String s = android.provider.Settings.Secure.getString(c.getContentResolver(), "enabled_notification_listeners");
        return s != null && s.contains(c.getPackageName() + "/");
    }
}
