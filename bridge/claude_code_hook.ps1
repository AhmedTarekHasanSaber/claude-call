# Claude Code PermissionRequest hook for Windows (no Python needed): rings your phone when Claude needs approval.
# Same behaviour as claude_code_hook.py:
#   «أيوه» -> allow once, «أيوه، ومتسألنيش تاني» -> allow + remember, «لأ» -> deny, other words -> sent to Claude as instructions.
#   Declined / no answer -> the normal prompt on the computer decides. Answer on the computer -> the phone hangs up.
# Settings: CLAUDE_CALL_CHANNEL (or PHONE_CALL_CHANNEL, or the file channel.txt next to this script).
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
  $tool = [string]$data.tool_name; $inp = $data.tool_input
  if ($tool -eq "Bash" -or $tool -eq "PowerShell") {
    $what = "عايز يشغّل الأمر: " + $inp.command
    if ($inp.description) { $what += ". والغرض: " + $inp.description }
  } elseif ($tool -in @("Write", "Edit", "MultiEdit", "NotebookEdit")) {
    $f = if ($inp.file_path) { $inp.file_path } else { $inp.notebook_path }
    $what = "عايز يعدّل الملف " + [IO.Path]::GetFileName([string]$f)
  } elseif ($tool -eq "WebFetch") { $what = "عايز يفتح الرابط " + $inp.url }
  else { $j = ($inp | ConvertTo-Json -Compress -Depth 4); $what = "عايز يستخدم الأداة ${tool}: " + $j.Substring(0, [Math]::Min(200, $j.Length)) }
  if ($what.Length -gt 400) { $what = $what.Substring(0, 400) + "…" }
  $question = $what + ". توافق؟"

  # chat name: custom title, else the auto title, from the transcript
  $title = ""
  if ($data.transcript_path -and (Test-Path $data.transcript_path)) {
    $txt = Get-Content $data.transcript_path -Raw -Encoding UTF8
    foreach ($k in @("customTitle", "aiTitle")) {
      $m = [regex]::Matches($txt, '"' + $k + '":"((?:[^"\\]|\\.){1,120})"')
      if ($m.Count) { $title = ('"' + $m[$m.Count - 1].Groups[1].Value + '"' | ConvertFrom-Json); break }
    }
  }
  $cwd = if ($data.cwd) { [string]$data.cwd } else { (Get-Location).Path }
  $project = ""
  try { $top = (& git -C $cwd rev-parse --show-toplevel 2>$null); if ($top) { $project = Split-Path -Leaf $top } } catch {}
  if (-not $project -and $cwd -and ($cwd.TrimEnd("\") -ne $env:USERPROFILE)) { $project = Split-Path -Leaf $cwd.TrimEnd("\") }
  $task = if ($env:CLAUDE_CALL_NAME) { $env:CLAUDE_CALL_NAME } elseif ($title) { $title } elseif ($project) { $project } else { "Claude Code" }

  # "don't ask again": what Claude offers, else the command's program / edit mode / the tool
  $sugg = @($data.permission_suggestions | Where-Object { $_ })
  if (-not $sugg.Count) {
    if ($tool -eq "Bash" -or $tool -eq "PowerShell") {
      $w = ([string]$inp.command).Trim().Split(" ")[0]
      if ($w) { $sugg = @(@{ type = "addRules"; rules = @(@{ toolName = $tool; ruleContent = ([IO.Path]::GetFileName($w) + ":*") }); behavior = "allow"; destination = "localSettings" }) }
    } elseif ($tool -in @("Write", "Edit", "MultiEdit", "NotebookEdit")) {
      $sugg = @(@{ type = "setMode"; mode = "acceptEdits"; destination = "session" })
    } else { $sugg = @(@{ type = "addRules"; rules = @(@{ toolName = $tool }); behavior = "allow"; destination = "localSettings" }) }
  }
  $names = @()
  foreach ($s in $sugg) {
    if ($s.type -eq "setMode") { $names += $(if ($s.mode -eq "acceptEdits") { "تعديل الملفات في الجلسة دي" } else { $s.mode }) }
    foreach ($r in @($s.rules | Where-Object { $_ })) { $names += $(if ($r.ruleContent) { ($r.ruleContent -split "[: ]")[0] } else { $r.toolName }) }
    foreach ($d in @($s.directories | Where-Object { $_ })) { $names += "الفولدر " + (Split-Path -Leaf $d) }
  }
  $label = (($names | Where-Object { $_ } | Select-Object -Unique) -join "، ")
  if ($label.Length -gt 60) { $label = $label.Substring(0, 60) }

  $qid = [guid]::NewGuid().ToString("N")
  $since = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() - 1
  $src = "claude:" + $(if ($project) { $project.ToLower() } else { "code" })
  Post @{ id = $qid; title = $task; question = $question; topic = "decision"; source = $src; app = "claude"
          caller = "Claude Code" + $(if ($project) { " · $project" } else { "" })
          options = @("أيوه", ("أيوه، ومتسألنيش تاني" + $(if ($label) { " على $label" } else { "" })), "لأ")
          decisions = @("approve", "approve_always", "deny") }

  # if Claude Code stops us (you answered on the computer), a small watcher hangs the phone up
  $done = Join-Path $env:TEMP "claude-call-$qid.done"
  $cancel = "Wait-Process -Id $PID -ErrorAction SilentlyContinue; if (-not (Test-Path '$done')) { try { Invoke-RestMethod -Uri '$server/$ch-q' -Method Post -Body '{""id"":""$qid"",""cancel"":true}' -TimeoutSec 10 | Out-Null } catch {} }; Remove-Item '$done' -ErrorAction SilentlyContinue"
  Start-Process powershell -WindowStyle Hidden -ArgumentList "-NoProfile", "-Command", $cancel | Out-Null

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
  if (-not $reply) { exit 0 }                     # watcher hangs up the phone
  New-Item -ItemType File -Path $done -Force | Out-Null
  $ans = [string]$reply.answer
  if (-not $ans -or $ans -in @("__declined__", "__blocked__", "__elsewhere__")) { exit 0 }
  switch ([string]$reply.decision) {
    "approve_always" { $decision = @{ behavior = "allow"; updatedPermissions = $sugg } }
    "approve"        { $decision = @{ behavior = "allow" } }
    "deny"           { $decision = @{ behavior = "deny"; message = "المستخدم رفض بالتليفون وقال: $ans" } }
    default {
      if ($ans -match '^\s*(أيوه|ايوه|اه|آه|تمام|ماشي|موافق|اعمل|yes|ok)') { $decision = @{ behavior = "allow" } }
      elseif ($ans -match '^\s*(لأ|لا|بلاش|no)\b') { $decision = @{ behavior = "deny"; message = "المستخدم رفض بالتليفون وقال: $ans" } }
      else { $decision = @{ behavior = "deny"; message = "المستخدم رد بالتليفون بالتعليمات دي بدل الموافقة، نفذها: $ans" } }
    }
  }
  [Console]::Out.Write((@{ hookSpecificOutput = @{ hookEventName = "PermissionRequest"; decision = $decision } } | ConvertTo-Json -Compress -Depth 8))
} catch {
  [Console]::Error.WriteLine("claude-call: $_")
  exit 0
}
