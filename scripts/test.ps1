Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $Root
$Py = Join-Path $Root 'backend\.venv\Scripts\python.exe'

if (-not (Test-Path -LiteralPath $Py)) {
    throw 'Run .\scripts\setup.ps1 first; backend\.venv was not found.'
}

function Assert-LastExitCode {
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host 'Backend tests…'
& $Py -m pytest
Assert-LastExitCode

Push-Location -LiteralPath (Join-Path $Root 'web')
try {
    Write-Host 'Web typecheck…'
    npm run typecheck
    Assert-LastExitCode

    Write-Host 'Web production build…'
    npm run build
    Assert-LastExitCode
} finally {
    Pop-Location
}

Write-Host 'All checks passed.'
