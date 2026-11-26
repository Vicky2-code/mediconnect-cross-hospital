Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $Root
$Py = Join-Path $Root 'backend\.venv\Scripts\python.exe'

if (-not (Test-Path -LiteralPath $Py)) {
    throw 'Run .\scripts\setup.ps1 first; backend\.venv was not found.'
}

Write-Host 'Seeding demo data (non-destructive; no --reset)…'
& $Py backend\manage.py seed_demo
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
