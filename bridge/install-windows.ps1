# Installs Claude Call for Claude Code on Windows: every chat reaches you on the phone.
#  - PermissionRequest hook: approvals and Claude's multiple-choice questions ring the phone.
#  - Stop hook: when Claude ends its reply with a question, the phone rings and your answer goes back to Claude.
#  - ask_phone.ps1 + a rule in %USERPROFILE%\.claude\CLAUDE.md: Claude calls you itself for anything it needs.
# Run in PowerShell:  & ([scriptblock]::Create((irm https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/bridge/install-windows.ps1))) -Channel <channel>
param([Parameter(Mandatory = $true)][string]$Channel)
$ErrorActionPreference = "Stop"
$raw = "https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/bridge"
$dir = Join-Path $env:USERPROFILE ".claude-call"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
foreach ($f in @("claude_code_hook.ps1", "claude_code_stop.ps1", "ask_phone.ps1")) {
  Invoke-WebRequest -UseBasicParsing -Uri "$raw/${f}?t=$(Get-Random)" -OutFile (Join-Path $dir $f)
}
Set-Content -Path (Join-Path $dir "channel.txt") -Value $Channel.Trim() -NoNewline -Encoding ASCII

$settingsDir = Join-Path $env:USERPROFILE ".claude"
New-Item -ItemType Directory -Force -Path $settingsDir | Out-Null
$settingsPath = Join-Path $settingsDir "settings.json"
$settings = if (Test-Path $settingsPath) { Get-Content $settingsPath -Raw -Encoding UTF8 | ConvertFrom-Json } else { [pscustomobject]@{} }
if (-not $settings.PSObject.Properties["hooks"]) { $settings | Add-Member hooks ([pscustomobject]@{}) }
function Set-Hook($event, $file, $timeout) {
  $cmd = "powershell -NoProfile -ExecutionPolicy Bypass -File `"" + ((Join-Path $dir $file) -replace '\\', '/') + "`""
  $entry = [pscustomobject]@{ hooks = @([pscustomobject]@{ type = "command"; command = $cmd; timeout = $timeout }) }
  if ($event -eq "PermissionRequest") { $entry | Add-Member matcher "*" }
  $old = @()
  if ($settings.hooks.PSObject.Properties[$event]) {
    $old = @($settings.hooks.$event | Where-Object { -not (($_.hooks | ForEach-Object { $_.command }) -match "claude_code_(hook|stop)") })
    $settings.hooks.PSObject.Properties.Remove($event)
  }
  $settings.hooks | Add-Member $event (@($old) + $entry)
}
Set-Hook "PermissionRequest" "claude_code_hook.ps1" 300
Set-Hook "Stop" "claude_code_stop.ps1" 300
if (Test-Path $settingsPath) { Copy-Item $settingsPath "$settingsPath.bak" -Force }
[IO.File]::WriteAllText($settingsPath, ($settings | ConvertTo-Json -Depth 20), (New-Object Text.UTF8Encoding $false))

# the rule, in the instructions every Claude Code chat on this computer reads (replaced, never duplicated)
$md = Join-Path $settingsDir "CLAUDE.md"
$rule = [Text.Encoding]::UTF8.GetString((Invoke-WebRequest -UseBasicParsing -Uri "$raw/claude-global-rule.md?t=$(Get-Random)").RawContentStream.ToArray())
$cur = if (Test-Path $md) { [IO.File]::ReadAllText($md) } else { "" }
$cur = [regex]::Replace($cur, '(?s)\r?\n?<!-- claude-call: start -->.*?<!-- claude-call: end -->\r?\n?', "`n")
[IO.File]::WriteAllText($md, ($cur.TrimEnd() + "`n`n" + $rule.Trim() + "`n").TrimStart(), (New-Object Text.UTF8Encoding $false))
Write-Host "تمام: Claude Code على الجهاز ده بقى يكلمك على الموبايل في الموافقات والأسئلة وأي حاجة محتاجها منك. افتح جلسة Claude جديدة." -ForegroundColor Green
