# Plays the gallery: starts the local server, opens the game in its own window, stops the server when it closes.
# Started by the shortcut through play.vbs. It runs the files as they are now, so there is nothing to build.
$ErrorActionPreference = 'Stop'
$game = Split-Path $PSScriptRoot -Parent
$port = 5188 # not Vite's usual 5173, which may be serving someone's work in progress
$url = "http://127.0.0.1:$port/"
$data = Join-Path $env:LOCALAPPDATA 'wirescape-gallery'
New-Item -ItemType Directory -Force $data | Out-Null

function Test-Server {
  try { (Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 2).Content -match 'Wirescape Gallery' } catch { $false }
}
$browser = foreach ($exe in 'chrome.exe', 'msedge.exe') {
  foreach ($root in 'HKCU:', 'HKLM:') {
    $key = Get-ItemProperty "$root\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\$exe" -ErrorAction SilentlyContinue
    if ($key -and (Test-Path $key.'(default)')) { $key.'(default)' }
  }
}
$browser = @($browser)[0]
if (-not $browser) { throw 'Chrome or Edge is needed.' }

$server = $null
try {
  if (-not (Test-Server)) {
    if (-not (Test-Path "$game\node_modules\vite")) {
      & npm.cmd ci --ignore-scripts --prefix $game
      if ($LASTEXITCODE) { throw 'npm ci failed.' }
    }
    $server = Start-Process node -PassThru -WindowStyle Hidden -WorkingDirectory $game `
      -ArgumentList 'node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', $port, '--strictPort' `
      -RedirectStandardOutput "$data\server.log" -RedirectStandardError "$data\server-errors.log"
    $until = (Get-Date).AddSeconds(30)
    while (-not (Test-Server)) {
      if ($server.HasExited -or (Get-Date) -gt $until) { throw "The server did not start. See $data\server-errors.log" }
      Start-Sleep -Milliseconds 200
    }
  }
  # Its own browser profile, so the window is a separate process that can be waited for.
  Start-Process $browser -Wait -ArgumentList "--app=$url", "--user-data-dir=`"$data\browser`"", '--start-maximized',
    '--no-first-run', '--no-default-browser-check', '--disable-background-mode'
} finally {
  if ($server -and -not $server.HasExited) { & taskkill.exe /PID $server.Id /T /F | Out-Null }
}
