package com.claudecall.farida;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URL;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What Ts decides, in plain Java (farida/tests/ts_way_test.js runs it as it is). Jan 1, 2027, his car («لسه مش بتسمع او تتكلم»): her node there was on his tailnet and
 * answered the house's ping, and not one request of hers went through it: she asked her Tailscale only when its own word was «Running», and one that
 * didn't read «Running» for a minute and a half was ended by her own guard (Ts.stuck). Now a word that can't be read is not a word: the house is tried, and only a try that failed ends the node.
 */
final class TsWay {
    private TsWay() { }
    static final class Said extends java.io.IOException { }

    /** this machine's own ports and the house: never through a proxy the box may have set for the world */
    static HttpURLConnection open(String url) throws java.io.IOException {
        String h = new URL(url).getHost();
        boolean near = h.matches("127\\..*|10\\..*|192\\.168\\..*|172\\.(1[6-9]|2\\d|3[01])\\..*|100\\..*");
        return (HttpURLConnection) (near ? new URL(url).openConnection(Proxy.NO_PROXY) : new URL(url).openConnection());
    }

    static String get(String url, int connect, int read) throws Exception {
        HttpURLConnection h = open(url);
        h.setConnectTimeout(connect); h.setReadTimeout(read); h.setUseCaches(false);
        if (h.getResponseCode() >= 400) { h.disconnect(); throw new Said(); }   // (an answer all the same)
        try (InputStream in = h.getInputStream()) {
            ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] buf = new byte[4096]; int r;
            while ((r = in.read(buf)) > 0) b.write(buf, 0, r);
            return b.toString("UTF-8");
        } finally { h.disconnect(); }
    }

    /** the state's word, "" when there is none */
    static String word(String json) { Matcher m = Pattern.compile("\"state\"\\s*:\\s*\"([A-Za-z]+)\"").matcher(json == null ? "" : json); return m.find() ? m.group(1) : ""; }
    static int port(String json) { Matcher m = Pattern.compile("\"port\"\\s*:\\s*(\\d+)").matcher(json == null ? "" : json); return m.find() ? Integer.parseInt(m.group(1)) : 0; }

    interface Try { boolean ok(String target, int n); }
    /** the first of these addresses that answers as the house (an empty one is skipped); -1 = none */
    static int first(String[] at, Try t) { for (int i = 0; i < at.length; i++) if (at[i] != null && !at[i].isEmpty() && t.ok(at[i], i)) return i; return -1; }

    /** the last thing her node wrote about a call it couldn't make, in one word (no address) */
    static String dial(String json) {
        String s = json == null ? "" : json; int i = s.lastIndexOf("dial "); if (i < 0) return "";
        s = s.substring(i); int q = s.indexOf('"'); if (q > 0) s = s.substring(0, q);
        Matcher m = Pattern.compile("in state ([A-Za-z]+)").matcher(s); if (m.find()) return "state" + m.group(1);
        return s.contains("deadline") || s.contains("timed out") || s.contains("timeout") ? "late" : s.contains("refused") ? "refused" : s.contains("no route") || s.contains("unreachable") ? "noroute" : "other";
    }

    /** is the way through her node worth a try? Not while it needs him (a login) or is off; «Running» or a word nobody could read: yes; still starting: in his car only (elsewhere the Wi-Fi is looked for meanwhile) */
    static boolean may(String word, boolean unread, boolean car) { return unread || "Running".equals(word) || (car && !word.matches("NeedsLogin|NeedsMachineAuth|Stopped|Broken")); }

    /** ended and started again? Only one that isn't «Running» for long (longer when its word can't be read at all: that may be a slow box), that brought no answer of the house lately, and after a real try failed */
    static boolean look(String word, boolean unread, long notFor, long reachedAgo) {
        if (!unread && word.matches("|Running|NeedsLogin|NeedsMachineAuth|Broken")) return false;
        return notFor >= (unread ? 180_000 : 90_000) && reachedAgo > 180_000;
    }

    /** the reason in a node's name: letters, digits and dashes, short */
    static String tag(String... p) {
        StringBuilder b = new StringBuilder();
        for (String s : p) { s = (s == null ? "" : s).toLowerCase(java.util.Locale.US).replaceAll("exception", "").replaceAll("[^a-z0-9]+", ""); if (s.length() > 14) s = s.substring(0, 14); if (!s.isEmpty()) b.append(b.length() > 0 ? "-" : "").append(s); }
        return b.length() > 44 ? b.substring(0, 44).replaceAll("-$", "") : b.toString();
    }
}
