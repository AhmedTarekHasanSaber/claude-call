// Package tsn puts Tailscale inside the app (he asked Dec 15: the Tailscale app on the phone kept closing): the app
// is its own device on his tailnet ("farida-phone"), with no VPN and no other app. Android's ban on reading the network
// interfaces is handled by tailscale's androidbin feature. Logs stay on the phone (no upload).
//
// Java (gomobile bind): Tsn.start(dir, name), Tsn.state() (JSON), Tsn.forward("100.x.y.z:8973") = a port on
// 127.0.0.1 that reaches that address on the tailnet, Tsn.logout().
package tsn

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime/debug"
	"strconv"
	"strings"
	"sync"
	"time"

	_ "tailscale.com/feature/androidbin"
	"tailscale.com/tsnet"
)

var (
	mu       sync.Mutex
	srv      *tsnet.Server
	fwd      = map[string]int{}
	lastErr  string
	loginAt  time.Time
	logLines []string
)

func logf(format string, a ...any) {
	mu.Lock()
	defer mu.Unlock()
	logLines = append(logLines, time.Now().Format("15:04:05 ")+fmt.Sprintf(format, a...))
	if len(logLines) > 60 {
		logLines = logLines[len(logLines)-60:]
	}
}

// Start brings the node up (once); its keys live in dir, so it stays logged in across restarts.
func Start(dir, hostname string) error {
	mu.Lock()
	if srv != nil {
		mu.Unlock()
		return nil
	}
	os.Setenv("TS_NO_LOGS_NO_SUPPORT", "true") // no log upload to Tailscale
	// An Android app has no HOME, no /tmp and no /var/lib: tailscale looked for a log folder there and panicked
	// («no safe place found to store log state», APK 41 on his phone). Give it folders inside the app's own files.
	for k, sub := range map[string]string{"TS_LOGS_DIR": "logs", "HOME": "home", "TMPDIR": "tmp", "XDG_CACHE_HOME": "cache", "XDG_CONFIG_HOME": "config"} {
		p := filepath.Join(dir, sub)
		os.MkdirAll(p, 0o700)
		if k == "TS_LOGS_DIR" || os.Getenv(k) == "" || !writable(os.Getenv(k)) {
			os.Setenv(k, p)
		}
	}
	os.Chdir(dir)
	s := &tsnet.Server{Dir: dir, Hostname: hostname, Logf: func(string, ...any) {}, UserLogf: logf}
	srv = s
	mu.Unlock()
	if err := s.Start(); err != nil {
		mu.Lock()
		srv, lastErr = nil, err.Error()
		mu.Unlock()
		return err
	}
	return nil
}

type stateJSON struct {
	State string   `json:"state"`
	URL   string   `json:"url,omitempty"`
	IPs   []string `json:"ips,omitempty"`
	Name  string   `json:"name,omitempty"`
	Err   string   `json:"err,omitempty"`
	Log   []string `json:"log,omitempty"`
}

// State: {"state": "Running" | "NeedsLogin" | "Starting" | "Stopped" | ..., "url": the login page when it needs one, "ips": ...}
func State() string {
	mu.Lock()
	s, e := srv, lastErr
	lg := append([]string(nil), logLines...)
	mu.Unlock()
	out := stateJSON{State: "Stopped", Err: e}
	if len(lg) > 8 {
		lg = lg[len(lg)-8:]
	}
	out.Log = lg
	if s != nil {
		if lc, err := s.LocalClient(); err == nil {
			ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
			defer cancel()
			if st, err := lc.StatusWithoutPeers(ctx); err == nil {
				out.State, out.URL = st.BackendState, st.AuthURL
				for _, ip := range st.TailscaleIPs {
					out.IPs = append(out.IPs, ip.String())
				}
				if st.Self != nil {
					out.Name = strings.TrimSuffix(st.Self.DNSName, ".")
				}
				// it needs a login and has no page for it yet: ask for one (at most every 20 s)
				if st.BackendState == "NeedsLogin" && st.AuthURL == "" && time.Since(loginAt) > 20*time.Second {
					loginAt = time.Now()
					go lc.StartLoginInteractive(context.Background())
				}
			} else {
				out.State, out.Err = "Starting", err.Error()
			}
		}
	}
	b, _ := json.Marshal(out)
	return string(b)
}

// Forward returns a port on 127.0.0.1 whose connections are passed to target ("100.x.y.z:port") over the tailnet.
func Forward(target string) (int, error) {
	mu.Lock()
	s := srv
	if p, ok := fwd[target]; ok {
		mu.Unlock()
		return p, nil
	}
	mu.Unlock()
	if s == nil {
		return 0, fmt.Errorf("not started")
	}
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return 0, err
	}
	port := ln.Addr().(*net.TCPAddr).Port
	mu.Lock()
	fwd[target] = port
	mu.Unlock()
	go func() {
		for {
			c, err := ln.Accept()
			if err != nil {
				return
			}
			go func(c net.Conn) {
				defer c.Close()
				ctx, cancel := context.WithTimeout(context.Background(), 12*time.Second)
				u, err := s.Dial(ctx, "tcp", target)
				cancel()
				if err != nil {
					logf("dial %s: %v", target, err)
					return
				}
				defer u.Close()
				done := make(chan struct{}, 2)
				go func() { io.Copy(u, c); done <- struct{}{} }()
				go func() { io.Copy(c, u); done <- struct{}{} }()
				<-done
			}(c)
		}
	}()
	return port, nil
}

// Logout forgets this device (the next Start needs a login again).
func Logout() {
	mu.Lock()
	s := srv
	mu.Unlock()
	if s == nil {
		return
	}
	if lc, err := s.LocalClient(); err == nil {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		lc.Logout(ctx)
	}
}

// Serve runs in the app's own ":ts" process (APK 41: a crash here must not close the app): it records any fatal Go
// error in dir/crash.txt, starts the node and answers on 127.0.0.1:ctl — /state, /forward?t=100.x.y.z:port ({"port":N}),
// /login (asks for a login page now), /logout.
func Serve(dir, hostname string, ctl int) error {
	os.MkdirAll(dir, 0o700)
	if f, err := os.OpenFile(filepath.Join(dir, "crash.txt"), os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o600); err == nil {
		debug.SetCrashOutput(f, debug.CrashOptions{})
	}
	ln, err := net.Listen("tcp", "127.0.0.1:"+strconv.Itoa(ctl))
	if err != nil {
		return err
	}
	mux := http.NewServeMux()
	mux.HandleFunc("/state", func(w http.ResponseWriter, r *http.Request) { io.WriteString(w, State()) })
	mux.HandleFunc("/forward", func(w http.ResponseWriter, r *http.Request) {
		p, err := Forward(r.URL.Query().Get("t"))
		if err != nil {
			http.Error(w, err.Error(), 503)
			return
		}
		fmt.Fprintf(w, `{"port":%d}`, p)
	})
	mux.HandleFunc("/login", func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		loginAt = time.Time{}
		mu.Unlock()
		io.WriteString(w, State())
	})
	mux.HandleFunc("/logout", func(w http.ResponseWriter, r *http.Request) { Logout(); io.WriteString(w, "{}") })
	go http.Serve(ln, mux)
	go func() {
		if err := Start(dir, hostname); err != nil {
			logf("start: %v", err)
		}
	}()
	return nil
}

func writable(d string) bool {
	f, err := os.CreateTemp(d, ".w")
	if err != nil {
		return false
	}
	f.Close()
	os.Remove(f.Name())
	return true
}
