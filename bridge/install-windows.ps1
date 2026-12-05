# Installs the phone-call hook for Claude Code on Windows.
# Run in PowerShell:  & ([scriptblock]::Create((irm https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/bridge/install-windows.ps1))) -Channel <channel>
param([Parameter(Mandatory = $true)][string]$Channel)
$ErrorActionPreference = "Stop"
$dir = Join-Path $env:USERPROFILE ".claude-call"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$hook = Join-Path $dir "claude_code_hook.ps1"
Invoke-WebRequest -UseBasicParsing -Uri "https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/bridge/claude_code_hook.ps1?t=$(Get-Random)" -OutFile $hook
Set-Content -Path (Join-Path $dir "channel.txt") -Value $Channel.Trim() -NoNewline -Encoding ASCII

$settingsDir = Join-Path $env:USERPROFILE ".claude"
New-Item -ItemType Directory -Force -Path $settingsDir | Out-Null
$settingsPath = Join-Path $settingsDir "settings.json"
$settings = if (Test-Path $settingsPath) { Get-Content $settingsPath -Raw -Encoding UTF8 | ConvertFrom-Json } else { [pscustomobject]@{} }
if (-not $settings.PSObject.Properties["hooks"]) { $settings | Add-Member hooks ([pscustomobject]@{}) }
$cmd = "powershell -NoProfile -ExecutionPolicy Bypass -File `"" + ($hook -replace '\\', '/') + "`""
$entry = [pscustomobject]@{ matcher = "*"; hooks = @([pscustomobject]@{ type = "command"; command = $cmd; timeout = 300 }) }
$old = @()
if ($settings.hooks.PSObject.Properties["PermissionRequest"]) {
  $old = @($settings.hooks.PermissionRequest | Where-Object { -not (($_.hooks | ForEach-Object { $_.command }) -match "claude_code_hook") })
  $settings.hooks.PSObject.Properties.Remove("PermissionRequest")
}
$settings.hooks | Add-Member PermissionRequest (@($old) + $entry)
if (Test-Path $settingsPath) { Copy-Item $settingsPath "$settingsPath.bak" -Force }
[IO.File]::WriteAllText($settingsPath, ($settings | ConvertTo-Json -Depth 20), (New-Object Text.UTF8Encoding $false))
Write-Host "تمام: Claude Code على الجهاز ده هيرن على الموبايل لما يحتاج موافقة. افتح جلسة Claude جديدة عشان تاخد التعديل." -ForegroundColor Green
