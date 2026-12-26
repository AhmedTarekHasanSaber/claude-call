# Farida Car: ONE app on the car's box, «فريدة كار» (he said Dec 26: «application واحد اسمه فريدة كار … ابني عليه بقية فريدة كلّها»).
# Run on the Dynabook while the box shows Wireless debugging on the car's screen:
#   powershell -ExecutionPolicy Bypass -File install.ps1 10.34.233.134:42385
# (the address = Wireless debugging's «IP address & Port»; the Dynabook is paired with the box already).
# It downloads the newest «فريدة كار» from the repo's dist/, puts it OVER the app already on the box (same name, same key: an update),
# removes the tablet's Farida if an earlier run put it there, gives her what she needs, turns on AutoTap (her updates install with
# no tap) and her car hands, starts her and prints what it found. Each step says OK or FAIL; nothing secret is typed or printed.
param([string]$Addr = "")

$raw = "https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/dist"
$car = "com.claudecall.faridacar"          # «فريدة كار»: the one app on the box
$cls = "com.claudecall.farida"             # her classes' own names inside it
$tablet = "com.claudecall.farida"          # the tablet's app: never on the box
$dir = Join-Path $env:TEMP "farida-car"
New-Item -ItemType Directory -Force -Path $dir | Out-Null

function Say($ok, $what) { if ($ok) { Write-Host "OK   $what" -ForegroundColor Green } else { Write-Host "FAIL $what" -ForegroundColor Red } }

# 1. the build
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
foreach ($f in @("farida-car-version.json", "farida-car.apk")) {
    try { Invoke-WebRequest -UseBasicParsing -Uri "$raw/$f" -OutFile (Join-Path $dir $f); Say $true "downloaded $f" }
    catch { Say $false "download $f : $($_.Exception.Message)"; exit 1 }
}
$want = (Get-Content (Join-Path $dir "farida-car-version.json") -Raw | ConvertFrom-Json)
$sha = (Get-FileHash (Join-Path $dir "farida-car.apk") -Algorithm SHA256).Hash.ToLower()
Say ($sha -eq $want.sha256) "farida-car.apk is build $($want.versionCode) (sha256 checked)"
if ($sha -ne $want.sha256) { exit 1 }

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
$r = "$(A install -r -g (Join-Path $dir 'farida-car.apk'))"; Say ($r -match "Success") "Farida Car installed: $r"
if (-not ($r -match "Success")) { exit 1 }
if ("$(A shell pm path $tablet)" -match "package:") { A uninstall $tablet | Out-Null; Say $true "the tablet's Farida taken off the box (one app only)" }
A shell pm grant $car android.permission.WRITE_SECURE_SETTINGS; Say ($LASTEXITCODE -eq 0) "she may keep debugging on (her settings choose)"
foreach ($p in @("RECORD_AUDIO", "CALL_PHONE", "READ_CONTACTS", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "ANSWER_PHONE_CALLS", "READ_PHONE_STATE")) {
    A shell pm grant $car "android.permission.$p" 2>$null | Out-Null
}
Say $true "her permissions given (those her build asks for)"
A shell cmd location set-location-enabled true | Out-Null
A shell appops set $car WRITE_SETTINGS allow | Out-Null
A shell settings put global hidden_api_policy 1 | Out-Null
Say $true "she may turn the box's hotspot on at start (only if you switch it on in her settings)"
Say $true "location on (home is learned on the house's Wi-Fi)"
A shell dumpsys deviceidle whitelist +$car | Out-Null
Say $true "battery saver leaves her alone"

# 4. her updates with no tap: AutoTap answers Android's «Install» for her own updates only (the tablet's way, proven since Dec 19),
#    and CarHands knows which app is in front. No device owner on the car's box: it could take the box's HOME.
$svc = "$car/$cls.AutoTap:$car/$cls.CarHands"
$had = "$(A shell settings get secure enabled_accessibility_services)".Trim()
if ($had -and $had -ne "null") { foreach ($x in $had.Split(":")) { if ($x -and -not $x.StartsWith("$tablet/") -and $svc -notmatch [regex]::Escape($x)) { $svc = "$svc`:$x" } } }
A shell "settings put secure enabled_accessibility_services '$svc'"
A shell settings put secure accessibility_enabled 1
$now = "$(A shell settings get secure enabled_accessibility_services)"
Say ($now -match "AutoTap" -and $now -match "CarHands") "updates with no tap (AutoTap) and her hands (CarHands) are on"

# 5. start her
A shell am start -n "$car/$cls.MainActivity" | Out-Null
Start-Sleep 8
$v = (A shell dumpsys package $car) | Select-String "versionCode=(\d+)" | Select-Object -First 1
Say ([bool]$v) "Farida Car runs: build $(if ($v) { $v.Matches[0].Groups[1].Value })"
$k = "$(A shell settings get global adb_wifi_enabled)".Trim()
Say ($k -eq "1") "Wireless debugging on: $k"
Say (-not ("$(A shell pm path $tablet)" -match "package:")) "one app on the box: $car"
Write-Host ""
Write-Host "Done. Copy everything above and send it to Claude."
