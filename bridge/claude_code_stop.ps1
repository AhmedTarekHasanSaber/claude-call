# Claude Code Stop hook for Windows: when Claude ends its turn with a question to you, your phone rings with it,
# and your answer goes straight back to Claude, which carries on. No answer = it waits in the chat as usual.
$ErrorActionPreference = "Stop"
[Console]::InputEncoding = [Text.Encoding]::UTF8
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$server = if ($env:CLAUDE_CALL_SERVER) { $env:CLAUDE_CALL_SERVER.TrimEnd("/") } else { "https://ntfy.sh" }
$ch = if ($env:CLAUDE_CALL_CHANNEL) { $env:CLAUDE_CALL_CHANNEL } elseif ($env:PHONE_CALL_CHANNEL) { $env:PHONE_CALL_CHANNEL } `
      elseif (Test-Path "$here\channel.txt") { (Get-Content "$here\channel.txt" -Raw).Trim() } else { "" }
if (-not $ch) { [Console]::Error.WriteLine("claude-call: no channel"); exit 0 }
$timeout = if ($env:CLAUDE_CALL_TIMEOUT) { [int]$env:CLAUDE_CALL_TIMEOUT } else { 240 }

function Post($obj) {
  $body = [Text.Encoding]::UTF8.GetBytes(($obj | ConvertTo-Json -Compress -Depth 6))
  Invoke-RestMethod -Uri "$server/$ch-q" -Method Post -Body $body -ContentType "application/json; charset=utf-8" -TimeoutSec 20 | Out-Null
}

try {
  $data = [Console]::In.ReadToEnd() | ConvertFrom-Json
  $said = [string]$data.last_assistant_message
  if (-not $said -and $data.transcript_path -and (Test-Path $data.transcript_path)) {
    $lines = @(Get-Content $data.transcript_path -Encoding UTF8 | Select-Object -Last 400)
    for ($i = $lines.Count - 1; $i -ge 0; $i--) {
      try { $j = $lines[$i] | ConvertFrom-Json } catch { continue }
      if ($j.type -eq "user" -and $j.message.content -is [string]) { break }
      if ($j.type -ne "assistant") { continue }
      $t = (@($j.message.content | Where-Object { $_.type -eq "text" } | ForEach-Object { $_.text }) -join " ")
      if ($t.Trim()) { $said = $t; break }
    }
  }
  $said = ($said -replace '\s+', ' ').Trim()
  if (-not ($said.TrimEnd(' ', '*', '_', '`', ')', '»', '"', "'") -match '[?؟]$')) { exit 0 }
  if ($said.Length -gt 700) { $said = "…" + $said.Substring($said.Length - 700) }

  $cwd = if ($data.cwd) { [string]$data.cwd } else { (Get-Location).Path }
  $project = ""
  try { $top = (& git -C $cwd rev-parse --show-toplevel 2>$null); if ($top) { $project = Split-Path -Leaf $top } } catch {}
  $task = if ($env:CLAUDE_CALL_NAME) { $env:CLAUDE_CALL_NAME } elseif ($project) { $project } else { "Claude Code" }
  $qid = [guid]::NewGuid().ToString("N")
  $since = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() - 1
  Post @{ id = $qid; title = $task; question = $said; topic = "decision"; app = "claude"; kind = "ask"; noAlways = $true
          source = "claude:" + $(if ($project) { $project.ToLower() } else { "code" })
          caller = "Claude Code" + $(if ($project) { " · $project" } else { "" }); options = @() }

  $reply = $null; $deadline = (Get-Date).AddSeconds($timeout)
  while (-not $reply -and (Get-Date) -lt $deadline) {
    try {
      $resp = Invoke-WebRequest -Uri "$server/$ch-a/json?poll=1&since=$since" -UseBasicParsing -TimeoutSec 20
      $raw = [Text.Encoding]::UTF8.GetString($resp.RawContentStream.ToArray())
      foreach ($line in ($raw -split "`n")) {
        if (-not $line.Trim()) { continue }
        $ev = $line | ConvertFrom-Json
        if ($ev.event -ne "message") { continue }
        $m = $ev.message | ConvertFrom-Json
        if ($m.id -eq $qid) { $reply = $m; break }
      }
    } catch {}
    if (-not $reply) { Start-Sleep -Seconds 2 }
  }
  if (-not $reply) { exit 0 }
  $ans = [string]$reply.answer
  if (-not $ans -or $ans -in @("__declined__", "__blocked__", "__elsewhere__")) { exit 0 }
  [Console]::Out.Write((@{ decision = "block"; reason = "المستخدم رد على سؤالك بالتليفون: «$ans». اعتبر ده رده وكمّل على أساسه." } | ConvertTo-Json -Compress))
} catch {
  [Console]::Error.WriteLine("claude-call: $_")
  exit 0
}
