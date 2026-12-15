# tsn: Tailscale inside the app

The phone joins the tailnet itself (tsnet, userspace, no VPN) as «farida-phone».

Java: `tsn.Tsn.start(dir, hostname)`, `state()` (JSON: state, url, ips, err, log),
`forward("host:port")` (a 127.0.0.1 port piped through the tailnet), `logout()`.
Used by `Ts.java`, `Lan.fetch`, `ListenService`, `JsBridge.tsState/tsLogin/tsLogout`.

Rebuild `android/app/libs/tsn.aar` (arm64 only):

    go install golang.org/x/mobile/cmd/gomobile@latest
    cd android/tsn
    ANDROID_HOME=/opt/android ANDROID_NDK_HOME=/opt/android/ndk/27.2.12479018 \
      gomobile bind -target=android/arm64 -androidapi 26 -ldflags="-s -w" -o ../app/libs/tsn.aar .

Login check from a machine: `TSN_TRY=1 go test -run TestLoginPage -v .` (prints a login URL).
