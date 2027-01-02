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
            JSONObject a = new JSONObject(json == null ? "{}" : json);
            if (Car.tablet(c) && "places".equals(a.optString("do"))) return r.put("ok", CarPlace.his(c, a.optJSONObject("places"))).toString();   // build 147: his tablet knows his places too (HisPlaces)
            if (!Car.on(c)) return r.put("ok", false).put("why", "not in the car").toString();
            String d = a.optString("do"), why;
            CarPlace.tick(c);
            switch (d) {
                case "home_here": why = CarPlace.here(c, a.optString("place")); break;
                case "places": return r.put("ok", CarPlace.his(c, a.optJSONObject("places"))).toString();   // (from the house's settings: never in the log)
                case "home": { double[] h = CarPlace.home(c); why = h == null ? CarHands.navigate(c, Double.NaN, 0, "Home") : CarHands.navigate(c, h[0], h[1], null); break; }
                case "work": case "shop": { double[] h = CarPlace.at(c, d); why = h == null ? "place not known yet" : CarHands.navigate(c, h[0], h[1], null); break; }
                case "go": why = CarHands.navigate(c, Double.NaN, 0, a.optString("to")); break;
                case "map": why = CarHands.open(c, CarHands.MAPS); break;
                case "settings": try { c.startActivity(new android.content.Intent(c, CarSettings.class).addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)); why = null; } catch (Exception e) { why = "didn't open"; } break;
                case "spotify": why = CarHands.spotify(c, a.optString("what")); break;
                case "media": why = CarHands.media(c, a.optString("what")); break;
                case "app": why = openApp(a.optString("name")); break;
                case "call": why = CarCall.call(c, a.optString("who")); break;
                case "hangup": why = CarCall.hangUp(c); break;
                case "screen": { CarHands.wake(c); String s = CarHands.screen(); if (s == null) { why = "her hands on the box are off"; break; } Diag.add("car screen read"); return r.put("ok", true).put("top", CarHands.front()).put("screen", s).toString(); }
                case "tap": CarHands.wake(c); why = VIDEO.matcher(CarHands.front()).find() ? "a video app while he drives: never" : CarHands.tap(a.optString("text")); break;
                case "gesture": CarHands.wake(c); why = !CarHands.bound && "home".equals(a.optString("what")) ? CarHands.home(c) : CarHands.gesture(a.optString("what")); break;
                case "hands": why = AutoTap.there(c) ? null : "plain"; break;   // (the one Farida has no hand on the box's screen: her page then offers only what works)
                case "where": {   // how far from home and how long, never where (the house gets only these two numbers)
                    double[] h = CarPlace.home(c); android.location.Location l = CarPlace.now(c);
                    if (h == null) { why = "home not learned yet"; break; }
                    if (l == null || System.currentTimeMillis() - l.getTime() > 10 * 60_000) { why = "no fresh place yet"; break; }
                    float[] dd = new float[1]; android.location.Location.distanceBetween(l.getLatitude(), l.getLongitude(), h[0], h[1], dd);
                    double km = dd[0] * 1.3 / 1000.0, v = l.hasSpeed() && l.getSpeed() > 4 ? Math.min(l.getSpeed() * 3.6, 70) : 35;   // (roads are ~1.3 the straight line; a city's pace when standing)
                    return r.put("ok", true).put("km", Math.round(km * 10) / 10.0).put("min", (int) Math.round(km / v * 60)).toString();
                }
                case "top": return r.put("ok", true).put("top", Front.now(c)).toString();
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
