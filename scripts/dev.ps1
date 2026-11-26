param(
    [ValidateSet('backend', 'web', 'mobile', 'all')]
    [string]$Service = 'all'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $Root
$Py = Join-Path $Root 'backend\.venv\Scripts\python.exe'

function Start-ServiceWindow {
    param([string]$Command)
    $script = "Set-Location -LiteralPath '$Root'; $Command"
    $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($script))
    Start-Process -FilePath powershell -ArgumentList @('-NoExit', '-EncodedCommand', $encoded)
}

switch ($Service) {
    'backend' {
        if (-not (Test-Path -LiteralPath $Py)) { throw 'Run .\scripts\setup.ps1 first.' }
        & $Py backend\manage.py runserver 0.0.0.0:8000
        exit $LASTEXITCODE
    }
    'web' {
        Set-Location -LiteralPath (Join-Path $Root 'web')
        npm run dev
        exit $LASTEXITCODE
    }
    'mobile' {
        Set-Location -LiteralPath (Join-Path $Root 'mobile')
        npm start
        exit $LASTEXITCODE
    }
    'all' {
        if (-not (Test-Path -LiteralPath $Py)) { throw 'Run .\scripts\setup.ps1 first.' }
        Start-ServiceWindow -Command "& '$Py' backend\manage.py runserver 0.0.0.0:8000"
        Start-ServiceWindow -Command "Set-Location -LiteralPath '$Root\web'; npm run dev"
        Write-Host 'Started the API (:8000) and web app (:5173) in separate windows.'
        Write-Host 'Use .\scripts\dev.ps1 -Service mobile for the Expo client.'
    }
}
