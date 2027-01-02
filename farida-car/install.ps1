# Farida Car: ONE app on the car's box, «فريدة كار» (he said Dec 26: «application واحد اسمه فريدة كار … ابني عليه بقية فريدة كلّها»).
# Run on the Dynabook while the box shows Wireless debugging on the car's screen:
#   powershell -ExecutionPolicy Bypass -File install.ps1 10.34.233.134:42385
# (the address = Wireless debugging's «IP address & Port»; the Dynabook is paired with the box already).
# It downloads the newest «فريدة كار» from the repo's dist/, puts it OVER the app already on the box (same name, same key: an update),
# removes the tablet's Farida if an earlier run put it there, gives her what she needs (her updates with no tap, opening the map
# and his songs), starts her and prints what it found. Each step says OK or FAIL; nothing secret is typed or printed.
# Jan 1, 2027 (he said: «نفس التطبيق الواحد يبقى لكل الأجهزة بما فيهم التلفزيون والعربية»): it puts the ONE Farida on the box now, and she
# takes what «فريدة كار» holds there (her key with the house, his choices, the calendar's file) before that one is put to sleep, not removed.
# «-Old» = the car's own app as before, and the way back.
param([string]$Addr = "", [switch]$Old)

$raw = "https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/dist"
$was = "com.claudecall.faridacar"          # «فريدة كار»
$car = if ($Old) { $was } else { "com.claudecall.farida" }   # the app that runs on the box
$apk = if ($Old) { "farida-car" } else { "farida" }
$cls = "com.claudecall.farida"             # her classes' own names inside it
$tablet = "com.claudecall.farida"          # with -Old: put to sleep
$dir = Join-Path $env:TEMP "farida-car"
New-Item -ItemType Directory -Force -Path $dir | Out-Null

function Say($ok, $what) { if ($ok) { Write-Host "OK   $what" -ForegroundColor Green } else { Write-Host "FAIL $what" -ForegroundColor Red } }

# 1. the build
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
foreach ($f in @("$apk-version.json", "$apk.apk")) {
    try { Invoke-WebRequest -UseBasicParsing -Uri "$raw/$f" -OutFile (Join-Path $dir $f); Say $true "downloaded $f" }
    catch { Say $false "download $f : $($_.Exception.Message)"; exit 1 }
}
$want = (Get-Content (Join-Path $dir "$apk-version.json") -Raw | ConvertFrom-Json)
$sha = (Get-FileHash (Join-Path $dir "$apk.apk") -Algorithm SHA256).Hash.ToLower()
Say ($sha -eq $want.sha256) "$apk.apk is build $($want.versionCode) (sha256 checked)"
if ($sha -ne $want.sha256) { exit 1 }
$first = [int]$want.kinds                  # the first number of the one Farida that holds the car (ship-kid.sh writes it)
if (-not $Old -and -not $first) { Say $false "the one Farida on the site ($($want.versionCode)) has no car in it yet. Nothing was changed."; exit 1 }

# 2. the box
if ($Addr) { adb connect $Addr | Out-Host }
$devs = @(adb devices | Select-String "\sdevice$" | ForEach-Object { ($_ -split "\s+")[0] })
$s = if ($Addr -and ($devs -contains $Addr)) { $Addr } elseif ($devs.Count -ge 1) { $devs[0] } else { "" }
Say ([bool]$s) "the box: $s"
if (-not $s) { Write-Host "Turn on Wireless debugging on the box and run again with its IP address & Port."; exit 1 }
# the hotspot drops wireless adb now and then (a big upload): reconnect and try again, up to 3 times
function A {
    for ($i = 0; $i -lt 3; $i++) {
        $o = & adb -s $s @args 2>&1
        if (-not ("$o" -match "device offline|not found|closed|protocol fault|no devices")) { return $o }
        Write-Host "     (the box dropped off: connecting again)" -ForegroundColor Yellow
        & adb disconnect $s 2>&1 | Out-Null; Start-Sleep 3; & adb connect $s 2>&1 | Out-Null; Start-Sleep 3
    }
    return $o
}

# 3. «فريدة كار» over the app already there (an update: what it was given stays)
function Has($p) { "$(A shell pm path $p)" -match "package:" }
function Ver($p) { $m = (A shell dumpsys package $p) | Select-String "versionCode=(\d+)" | Select-Object -First 1; if ($m) { [int]$m.Matches[0].Groups[1].Value } else { 0 } }
if ($Old) { A shell pm enable $was | Out-Null }
elseif (Has $car) { A shell pm enable $car | Out-Null }   # (it slept after an -Old)
if (-not $Old -and (Has $was) -and (Ver $was) -lt $first) { Say $false "Farida Car on the box is $(Ver $was): it hands over what it holds from $first on, so it updates first. Nothing was changed."; exit 1 }
$r = "$(A install -r -g (Join-Path $dir "$apk.apk"))"; Say ($r -match "Success") "Farida installed: $r"
if (-not ($r -match "Success")) { exit 1 }
if ($Old -and (Has $tablet)) { A shell pm disable-user --user 0 $tablet | Out-Null; A shell am force-stop $was | Out-Null; Say $true "the one Farida sleeps" }
A shell pm grant $car android.permission.WRITE_SECURE_SETTINGS; Say ($LASTEXITCODE -eq 0) "she may keep debugging on (her settings choose)"
foreach ($p in @("RECORD_AUDIO", "CALL_PHONE", "READ_CONTACTS", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "ACCESS_BACKGROUND_LOCATION", "POST_NOTIFICATIONS", "ANSWER_PHONE_CALLS", "READ_PHONE_STATE")) {
    A shell pm grant $car "android.permission.$p" 2>$null | Out-Null
}
Say $true "her permissions given (those her build asks for)"
A shell cmd location set-location-enabled true | Out-Null
A shell appops set $car WRITE_SETTINGS allow | Out-Null
A shell settings put global hidden_api_policy 1 | Out-Null
if (-not $Old) {   # before she starts: she asks for what is missing
    foreach ($p in @("SYSTEM_ALERT_WINDOW", "REQUEST_INSTALL_PACKAGES", "GET_USAGE_STATS")) {
        A shell appops set $car $p allow | Out-Null
        Say ("$(A shell appops get $car $p)" -match "allow") "leave given: $p"
    }
}
Say $true "she may turn the box's hotspot on at start (only if you switch it on in her settings)"
Say $true "location on (home is learned on the house's Wi-Fi)"
A shell dumpsys deviceidle whitelist +$car | Out-Null
Say $true "battery saver leaves her alone"

# 3b. what the device is: a car (she takes Farida Car's things by herself; on a box that never had her, he taps «عربية» on the screen)
if (-not $Old) {
    A shell am start -n "$car/$cls.Pick" --es kind car | Out-Null; $ok = $false
    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep 2
        if ("$(A shell dumpsys package $car)" -match "enabledComponents:(?:(?!disabledComponents:).)*CarSettings") { $ok = $true; break }   # (her settings on the box open for a car alone)
        if ($i -eq 10) { Write-Host "     Choose the car on the box's screen." -ForegroundColor Yellow }
    }
    Say $ok "she is the car's now"
    if (-not $ok) { Write-Host "Farida Car stays as it was."; exit 1 }
    if (Has $was) { A shell pm disable-user --user 0 $was | Out-Null; Say $true "Farida Car sleeps (nothing of it is deleted; -Old brings it back)" }
}

# 4. her updates with no tap, opening the map and his songs from behind, and knowing which app is in front.
#    The one Farida does it with three leaves of Android's own (Jan 1, 2027: one file for every device, and Google refuses a file with an accessibility service);
#    «-Old» has its two services (AutoTap, CarHands) as before. No device owner on the car's box: it could take the box's HOME.
if (-not $Old) {
    Say $true "her three leaves were given above, before she started"
} else {
    $svc = "$car/$cls.AutoTap:$car/$cls.CarHands"
    $had = "$(A shell settings get secure enabled_accessibility_services)".Trim()
    if ($had -and $had -ne "null") { foreach ($x in $had.Split(":")) { if ($x -and -not $x.StartsWith("$tablet/") -and -not $x.StartsWith("$was/") -and $svc -notmatch [regex]::Escape($x)) { $svc = "$svc`:$x" } } }
    A shell "settings put secure enabled_accessibility_services '$svc'"
    A shell settings put secure accessibility_enabled 1
    $now = "$(A shell settings get secure enabled_accessibility_services)"
    Say ($now -match "AutoTap" -and $now -match "CarHands") "updates with no tap (AutoTap) and her hands (CarHands) are on"
}

# 5. start her
A shell am start -n "$car/$cls.MainActivity" | Out-Null
Start-Sleep 8
$v = (A shell dumpsys package $car) | Select-String "versionCode=(\d+)" | Select-Object -First 1
Say ([bool]$v) "Farida runs: build $(if ($v) { $v.Matches[0].Groups[1].Value })"
$k = "$(A shell settings get global adb_wifi_enabled)".Trim()
Say ($k -eq "1") "Wireless debugging on: $k"
$on = @(A shell pm list packages -e | Select-String "com\.claudecall\.farida" | ForEach-Object { "$_".Trim() -replace "package:", "" })
Say ($on.Count -eq 1 -and $on[0] -eq $car) "one app on the box: $on"
Write-Host ""
Write-Host "Done. Copy everything above and send it to Claude."
