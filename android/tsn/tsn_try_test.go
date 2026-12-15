package tsn

import (
	"io"
	"net/http"
	"os"
	"testing"
	"time"
)

func TestLoginPage(t *testing.T) {
	if os.Getenv("TSN_TRY") == "" {
		t.Skip("network")
	}
	d := t.TempDir()
	if err := Start(d, "farida-try"); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 40; i++ {
		s := State()
		t.Log(s)
		if len(s) > 0 && (contains(s, "login.tailscale.com") || contains(s, "\"Running\"")) {
			return
		}
		time.Sleep(time.Second)
	}
	t.Fatal("no login page")
}

func contains(a, b string) bool {
	return len(a) >= len(b) && (func() bool {
		for i := 0; i+len(b) <= len(a); i++ {
			if a[i:i+len(b)] == b {
				return true
			}
		}
		return false
	})()
}

func TestServe(t *testing.T) {
	if os.Getenv("TSN_TRY") == "" {
		t.Skip("network")
	}
	d := os.Getenv("TSN_DIR")
	if d == "" {
		d = t.TempDir()
	}
	if err := Serve(d, "farida-try2", 47219); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 30; i++ {
		r, err := http.Get("http://127.0.0.1:47219/state")
		if err == nil {
			b, _ := io.ReadAll(r.Body)
			r.Body.Close()
			if contains(string(b), "login.tailscale.com") {
				return
			}
		}
		time.Sleep(time.Second)
	}
	t.Fatal("no login page over /state")
}
