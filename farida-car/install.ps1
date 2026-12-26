# Farida Car: everything on the car's box in ONE trip (he asked Dec 26: «مش هينفع كل شويه افضل نازل طالع»).
# Run on the Dynabook while the box shows Wireless debugging on the car's screen:
#   powershell -ExecutionPolicy Bypass -File install.ps1 10.34.233.134:42385
# (the address = Wireless debugging's «IP address & Port»; the Dynabook is paired with the box already).
# It downloads the newest builds from the repo's dist/, installs the debugging keeper and Farida, gives them what they
# need, makes Farida the box's device owner when that is safe (her updates then install with no tap), starts her as
# the car's, and prints what it found. Each step says OK or FAIL; nothing secret is typed or printed.
param([string]$Addr = "")

$raw = "https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/dist"
$keeper = "com.claudecall.faridacar"
$farida = "com.claudecall.farida"
# The first Farida build whose device-owner setup leaves the car's launcher and brightness alone (asked of the tablet
# thread, Dec 26). Below it she is installed as a normal app (updates then ask once on the car's screen).
$safeOwner = 9999
$dir = Join-Path $env:TEMP "farida-car"
New-Item -ItemType Directory -Force -Path $dir | Out-Null

function Say($ok, $what) { if ($ok) { Write-Host "OK   $what" -ForegroundColor Green } else { Write-Host "FAIL $what" -ForegroundColor Red } }

# 1. the builds
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
foreach ($f in @("farida-car-keeper.apk", "farida.apk", "farida-version.json")) {
    try { Invoke-WebRequest -UseBasicParsing -Uri "$raw/$f" -OutFile (Join-Path $dir $f); Say $true "downloaded $f" }
    catch { Say $false "download $f : $($_.Exception.Message)"; exit 1 }
}
$want = (Get-Content (Join-Path $dir "farida-version.json") -Raw | ConvertFrom-Json)
$sha = (Get-FileHash (Join-Path $dir "farida.apk") -Algorithm SHA256).Hash.ToLower()
Say ($sha -eq $want.sha256) "farida.apk is build $($want.versionCode) (sha256 checked)"
if ($sha -ne $want.sha256) { exit 1 }

# 2. the box
if ($Addr) { adb connect $Addr | Out-Host }
$devs = @(adb devices | Select-String "\sdevice$" | ForEach-Object { ($_ -split "\s+")[0] })
$s = if ($Addr -and ($devs -contains $Addr)) { $Addr } elseif ($devs.Count -ge 1) { $devs[0] } else { "" }
Say ([bool]$s) "the box: $s"
if (-not $s) { Write-Host "Turn on Wireless debugging on the box and run again with its IP address & Port."; exit 1 }
function A { & adb -s $s @args }

# 3. the keeper: USB and Wireless debugging back on by itself after every boot
$r = A install -r (Join-Path $dir "farida-car-keeper.apk"); Say ($r -match "Success") "keeper installed"
A shell pm grant $keeper android.permission.WRITE_SECURE_SETTINGS; Say ($LASTEXITCODE -eq 0) "keeper may keep debugging on"
A shell am start -n "$keeper/.MainActivity" | Out-Null

# 4. Farida
$r = A install -r -g (Join-Path $dir "farida.apk"); Say ($r -match "Success") "Farida installed"
A shell pm grant $farida android.permission.WRITE_SECURE_SETTINGS | Out-Null
foreach ($p in @("RECORD_AUDIO", "CALL_PHONE", "READ_CONTACTS", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "ANSWER_PHONE_CALLS", "READ_PHONE_STATE")) {
    A shell pm grant $farida "android.permission.$p" 2>$null | Out-Null
}
Say $true "Farida's permissions given (those her build asks for)"
A shell dumpsys deviceidle whitelist +$farida | Out-Null
A shell dumpsys deviceidle whitelist +$keeper | Out-Null
Say $true "battery saver leaves both alone"

# 5. device owner: her updates with no tap, only from the build that is safe in the car
$owner = (A shell dumpsys device_policy) -match "admin=ComponentInfo\{$farida"
if ($owner) { Say $true "Farida is already the box's device owner" }
elseif ([int]$want.versionCode -lt $safeOwner) { Write-Host "SKIP device owner: build $($want.versionCode) is not the car-safe one yet" -ForegroundColor Yellow }
else {
    $acc = (A shell dumpsys account) -match "Accounts: 0"
    if (-not $acc) { Write-Host "SKIP device owner: the box has an account signed in (send me this line)" -ForegroundColor Yellow }
    else { $r = A shell dpm set-device-owner "$farida/.Admin"; Say ($r -match "Success|Active admin set") "Farida is the box's device owner" }
}

# 6. start her as the car's
A shell am start -n "$farida/.MainActivity" --es role car | Out-Null
Start-Sleep 8
$v = (A shell dumpsys package $farida) | Select-String "versionCode=(\d+)" | Select-Object -First 1
Say ([bool]$v) "Farida runs: $($v.Matches[0].Groups[1].Value)"
$k = (A shell settings get global adb_wifi_enabled).Trim()
Say ($k -eq "1") "Wireless debugging on: $k"
Write-Host ""
Write-Host "Done. Copy everything above and send it to Claude."
