param([switch]$InstallOnly)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $PSScriptRoot
$Mobile = Join-Path $Root 'mobile'
Set-Location -LiteralPath $Mobile

if (-not (Test-Path -LiteralPath (Join-Path $Mobile 'node_modules'))) {
    Write-Host 'Installing mobile dependencies…'
    npm install
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

if ($InstallOnly) {
    Write-Host 'Mobile dependencies are ready.'
    return
}

Write-Host 'Starting the Expo dev server…'
npm start
exit $LASTEXITCODE
