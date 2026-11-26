Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $Root
$Py = Join-Path $Root 'backend\.venv\Scripts\python.exe'

if (-not (Test-Path -LiteralPath $Py)) {
    Write-Host 'Creating backend\.venv with Python 3.12…'
    if (Get-Command py -ErrorAction SilentlyContinue) {
        py -3.12 -m venv backend\.venv
        if ($LASTEXITCODE -ne 0) {
            Write-Host 'py -3.12 failed; trying python from PATH…'
            python -m venv backend\.venv
        }
    } else {
        python -m venv backend\.venv
    }
}

if (-not (Test-Path -LiteralPath $Py)) {
    throw 'Backend virtual environment was not created at backend\.venv.'
}

Write-Host 'Installing backend dev requirements…'
& $Py -m pip install -r backend\requirements-dev.txt
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if (-not (Test-Path -LiteralPath backend\.env)) {
    Copy-Item -LiteralPath backend\.env.example -Destination backend\.env
    Write-Host 'Created backend\.env from backend\.env.example'
}

Write-Host 'Applying migrations…'
& $Py backend\manage.py migrate
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host 'Seeding demo data (non-destructive)…'
& $Py backend\manage.py seed_demo
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host 'Setup complete. Run .\scripts\dev.ps1 next.'
