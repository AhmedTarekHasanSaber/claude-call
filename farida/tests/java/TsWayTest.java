package com.claudecall.farida;
import com.sun.net.httpserver.HttpServer;
import java.net.*;
import java.util.concurrent.Executors;
/** run by ts_way_test.js: a box whose Tailscale is up but whose /state can't be read in time; the house must be reached and the node left alone */
public class TsWayTest {
    static int n, bad; static void ok(boolean c, String w) { n++; if (!c) { bad++; System.out.println("  " + w); } }
    static HttpServer server() throws Exception { HttpServer s = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0); s.setExecutor(Executors.newCachedThreadPool(r -> { Thread t = new Thread(r); t.setDaemon(true); return t; })); return s; }
    static void say(HttpServer s, String path, long wait, String body) { s.createContext(path, x -> { try { Thread.sleep(wait); } catch (InterruptedException e) { } try { byte[] b = body.getBytes("UTF-8"); x.sendResponseHeaders(200, b.length); x.getResponseBody().write(b); x.close(); } catch (Exception e) { } }); }
    public static void main(String[] a) throws Exception {
        HttpServer house = server(); say(house, "/cc/ping", 0, "{\"ok\":1,\"agent\":1}"); house.start();
        HttpServer ctl = server(); say(ctl, "/state", 1500, "{\"state\":\"Running\"}"); say(ctl, "/forward", 0, "{\"port\":" + house.getAddress().getPort() + "}"); ctl.start();
        String c = "http://127.0.0.1:" + ctl.getAddress().getPort(); String word = "Starting", unread = "";
        try { word = TsWay.word(TsWay.get(c + "/state", 300, 300)); } catch (Exception e) { unread = e.getClass().getSimpleName(); }
        ok(unread.equals("SocketTimeoutException"), "a slow /state is «unread», not a word: " + unread + " " + word);
        ok(TsWay.may(word, true, true) && TsWay.may(word, true, false), "…and the house is tried all the same");
        int p = TsWay.port(TsWay.get(c + "/forward?t=x", 300, 1000)); ok(p == house.getAddress().getPort(), "the way's port");
        ok(TsWay.get("http://127.0.0.1:" + p + "/cc/ping", 300, 1000).contains("agent"), "the house is reached through it");
        ok(!TsWay.look(word, true, 600_000, 20_000), "…and a node that brought its answer is never ended");
        ok(TsWay.word(TsWay.get(c + "/state", 300, 5000)).equals("Running"), "with the car's patience its word is read");
        ProxySelector was = ProxySelector.getDefault();
        ProxySelector.setDefault(new ProxySelector() { public java.util.List<Proxy> select(URI u) { return java.util.Arrays.asList(new Proxy(Proxy.Type.HTTP, new InetSocketAddress("127.0.0.1", 1))); } public void connectFailed(URI u, SocketAddress s, java.io.IOException e) { } });
        boolean plain; try { new URL(c + "/forward").openConnection().getInputStream().close(); plain = true; } catch (Exception e) { plain = false; }
        ok(!plain, "(the test's proxy does break a plain request)");
        try { TsWay.get(c + "/forward", 300, 1000); ok(true, ""); } catch (Exception e) { ok(false, "a proxy set on the box never stands before her own ports: " + e); }
        ProxySelector.setDefault(was);
        ok(!TsWay.may("NeedsLogin", false, true) && !TsWay.may("Stopped", false, true) && !TsWay.may("NeedsMachineAuth", false, true), "a node that waits for him isn't tried");
        ok(TsWay.may("Starting", false, true) && !TsWay.may("Starting", false, false) && TsWay.may("Running", false, false), "starting: tried in the car, elsewhere as before");
        ok(!TsWay.look("Starting", false, 89_000, 1e9 > 0 ? 1_000_000 : 0) && TsWay.look("Starting", false, 91_000, 1_000_000) && TsWay.look("NoState", false, 91_000, 1_000_000), "a word that isn't Running: a minute and a half");
        ok(!TsWay.look("Starting", true, 91_000, 1_000_000) && TsWay.look("Starting", true, 181_000, 1_000_000), "an unread one: three minutes");
        ok(!TsWay.look("Running", false, 900_000, 1_000_000) && !TsWay.look("NeedsLogin", false, 900_000, 1_000_000), "running, or waiting for him: never");
        ok(TsWay.tag("stuck", "unread", "SocketTimeoutException", "fwdConnectException").equals("stuck-unread-sockettimeout-fwdconnect"), "the tag: " + TsWay.tag("stuck", "unread", "SocketTimeoutException", "fwdConnectException"));
        ok(TsWay.tag("a b.c", "1.2.3.4:55", "x".repeat(99), "y".repeat(99), "z".repeat(99)).matches("[a-z0-9-]{1,44}"), "always a name");
        ok(TsWay.dial("{\"log\":[\"12:00 dial 7.0.0.1:8973: tsnet: backend in state NoState\"]}").equals("stateNoState") && TsWay.dial("{\"log\":[\"dial x: context deadline exceeded\"]}").equals("late") && TsWay.dial("{}").isEmpty(), "why a call broke, in a word");
        String dead = "http://127.0.0.1:1", live = "http://127.0.0.1:" + p; TsWay.Try ask = (u, k) -> { try { return TsWay.get(u + "/cc/ping", 300, 1000).contains("agent"); } catch (Exception e) { return false; } };
        ok(TsWay.first(new String[]{dead, live}, ask) == 1, "the kept address is dead, the APK's own answers: that one");
        ok(TsWay.first(new String[]{live, dead}, ask) == 0 && TsWay.first(new String[]{dead, ""}, ask) == -1, "the kept one first; none = none");
        System.out.println(bad == 0 ? "java ok " + n : "java FAILED"); System.exit(bad == 0 ? 0 : 1);
    }
}
