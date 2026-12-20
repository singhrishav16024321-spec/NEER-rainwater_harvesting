$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (!(Test-Path backend/.venv/Scripts/python.exe)) {
  python -m venv backend/.venv
  if ($LASTEXITCODE) { throw "Python environment setup failed" }
}
Set-Location backend
& ./.venv/Scripts/python.exe -m pip install -r requirements.txt
if ($LASTEXITCODE) { throw "Install failed" }
if (!(Test-Path ../frontend/dist/index.html)) {
  Set-Location ../frontend
  npm.cmd ci
  if ($LASTEXITCODE) { throw "npm install failed" }
  npm.cmd run build
  if ($LASTEXITCODE) { throw "Build failed" }
  Set-Location ../backend
}
Write-Host "Open http://127.0.0.1:8011"
& ./.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8011
