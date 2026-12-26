package com.claudecall.farida;

import android.content.Context;
import android.webkit.JavascriptInterface;
import org.json.JSONObject;

/**
 * The page's way to her car hands (window.FaridaCarNative, car-tools.js): act({"do": …}) → {"ok": true} or {"ok": false, "why": …}. In the car only.
 */
final class CarBridge {
    private final Context c;
    /** apps made for watching: never opened on the car's screen while he drives */
    private static final java.util.regex.Pattern VIDEO = java.util.regex.Pattern.compile("youtube(?!\\.music)|netflix|shahid|tiktok|primevideo|amazon\\.avod|disney|osn|watchit|plex|vlc|mxtech|instagram|facebook\\.katana");
    CarBridge(Context c) { this.c = c.getApplicationContext(); }

    @JavascriptInterface public String act(String json) {
        JSONObject r = new JSONObject();
        try {
            if (!Car.on(c)) return r.put("ok", false).put("why", "not in the car").toString();
            JSONObject a = new JSONObject(json == null ? "{}" : json);
            String d = a.optString("do"), why;
            CarPlace.tick(c);
            switch (d) {
                case "home": { double[] h = CarPlace.home(c); why = h == null ? "home not learned yet" : CarHands.navigate(c, h[0], h[1], null); break; }
                case "go": why = CarHands.navigate(c, Double.NaN, 0, a.optString("to")); break;
                case "map": why = CarHands.open(c, CarHands.MAPS); break;
                case "settings": try { c.startActivity(new android.content.Intent(c, CarSettings.class).addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)); why = null; } catch (Exception e) { why = "didn't open"; } break;
                case "spotify": why = CarHands.spotify(c, a.optString("what")); break;
                case "media": why = CarHands.media(c, a.optString("what")); break;
                case "app": why = openApp(a.optString("name")); break;
                case "call": why = CarCall.call(c, a.optString("who")); break;
                case "hangup": why = CarCall.hangUp(c); break;
                case "top": return r.put("ok", true).put("top", CarHands.top).toString();
                default: why = "unknown";
            }
            r.put("ok", why == null); if (why != null) r.put("why", why);
            Diag.add("car " + d + (why == null ? " ok" : " no: " + why));   // what was done, never where or to whom
        } catch (Exception e) { try { r.put("ok", false).put("why", "error"); } catch (Exception ignored) { } }
        return r.toString();
    }

    /** an app on the box by the name he said («يوتيوب»، «واتساب»): the first launchable app whose label holds it */
    private String openApp(String name) {
        String n = name == null ? "" : name.trim().toLowerCase();
        if (n.length() < 2) return "no name";
        android.content.pm.PackageManager pm = c.getPackageManager();
        android.content.Intent q = new android.content.Intent(android.content.Intent.ACTION_MAIN).addCategory(android.content.Intent.CATEGORY_LAUNCHER);
        String exact = null, part = null;
        for (android.content.pm.ResolveInfo ri : pm.queryIntentActivities(q, 0)) {
            String label = String.valueOf(ri.loadLabel(pm)).toLowerCase().trim(), pkg = ri.activityInfo.packageName;
            if (pkg.equals(c.getPackageName()) || label.length() < 3) continue;
            if (label.equals(n)) { exact = pkg; break; }
            if (part == null && (label.contains(n) || n.contains(label) || n.length() >= 4 && pkg.contains(n.replace(" ", "")))) part = pkg;
        }
        String pkg = exact != null ? exact : part;
        if (pkg == null) return "no app called that on the box";
        if (VIDEO.matcher(pkg).find()) return "a video app while he drives: never";   // safety first: nothing to watch on the car's screen
        return CarHands.open(c, pkg);
    }
}
