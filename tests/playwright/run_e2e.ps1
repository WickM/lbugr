# E2E runner: start the fixture app (seeded in-memory LadybugDB + graph
# viewer on port 3987), wait for the port, run the Playwright suite, stop
# the app. Run from anywhere; paths resolve relative to this file.
$ErrorActionPreference = "Stop"

$playwrightDir = $PSScriptRoot
$repoRoot = Split-Path -Parent (Split-Path -Parent $playwrightDir)
Set-Location $repoRoot

$port = 3987
$base = "http://127.0.0.1:$port"
$null = New-Item -ItemType Directory -Force -Path (Join-Path $repoRoot "tmp")

# 1) npm deps (idempotent: skip when node_modules exists)
Push-Location $playwrightDir
if (-not (Test-Path (Join-Path $playwrightDir "node_modules"))) {
  npm install
  if ($LASTEXITCODE -ne 0) { Pop-Location; Write-Error "npm install failed"; exit 1 }
}
Pop-Location

# 2) start the fixture app
$rproc = Start-Process -FilePath "Rscript" `
  -ArgumentList (Join-Path $playwrightDir "seed_e2e_db.R") `
  -RedirectStandardOutput (Join-Path $repoRoot "tmp\e2e_app.log") `
  -RedirectStandardError  (Join-Path $repoRoot "tmp\e2e_app.err") `
  -NoNewWindow -PassThru

# 3) wait for the port (up to 120 s: reticulate import + Ladybug init + app)
$up = $false
for ($i = 0; $i -lt 120; $i++) {
  Start-Sleep -Seconds 1
  try {
    $r = Invoke-WebRequest -UseBasicParsing -Uri $base -TimeoutSec 2
    if ($r.StatusCode -eq 200) { $up = $true; break }
  } catch { }
}
if (-not $up) {
  Stop-Process -Id $rproc.Id -Force -ErrorAction SilentlyContinue
  Write-Error "fixture app did not come up on $base (see tmp\e2e_app.log)"
  exit 1
}

# 4) run the Playwright suite
$env:SHINY_URL = $base
Push-Location $playwrightDir
npm test
$code = $LASTEXITCODE
Pop-Location

# 5) stop the fixture app
Stop-Process -Id $rproc.Id -Force -ErrorAction SilentlyContinue
exit $code
