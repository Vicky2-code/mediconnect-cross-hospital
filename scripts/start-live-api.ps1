param([switch]$Watch)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# A logon shortcut and a scheduled watchdog may both try to start us. Keep one watcher only.
if ($Watch) {
    $existingWatchers = @(Get-CimInstance Win32_Process | Where-Object {
        $_.ProcessId -ne $PID -and $_.CommandLine -like '*start-live-api.ps1*Watch*'
    })
    if ($existingWatchers.Count -gt 0) {
        Write-Host 'MediConnect live API watcher is already running.'
        exit 0
    }
}

# Keeps the public demo API available without manual terminal windows.
# Safe to run repeatedly: it only starts processes that are missing or unhealthy.

$Root = Split-Path -Parent $PSScriptRoot
$Backend = Join-Path $Root 'backend'
$Py = Join-Path $Backend '.venv\Scripts\python.exe'
$ApiOrigin = 'https://mediconnect-api.loca.lt'
$FrontendOrigin = 'https://mediconnect-web-chi.vercel.app'

if (-not (Test-Path -LiteralPath $Py)) {
    throw "Backend virtual environment not found at $Py. Run .\scripts\setup.ps1 first."
}

$env:ALLOWED_HOSTS = 'localhost,127.0.0.1,0.0.0.0,testserver,mediconnect-api.loca.lt'
$env:CORS_ALLOWED_ORIGINS = "$FrontendOrigin,http://localhost:5173,http://127.0.0.1:5173"
$env:CSRF_TRUSTED_ORIGINS = "$FrontendOrigin,http://localhost:5173,http://127.0.0.1:5173"
$env:FRONTEND_URL = $FrontendOrigin

$tunnelHeaders = @{ 'bypass-tunnel-reminder' = 'true' }

function Test-HttpEndpoint {
    param([string]$Uri, [hashtable]$Headers = @{})
    try {
        $response = Invoke-WebRequest -Uri $Uri -Headers $Headers -UseBasicParsing -TimeoutSec 10 -ErrorAction Stop
        return $response.StatusCode -eq 200 -and $response.Content -notlike '*LocalTunnel*'
    } catch {
        return $false
    }
}

function Get-RunServerProcesses {
    @(Get-CimInstance Win32_Process -Filter "Name='python.exe'" |
        Where-Object { $_.CommandLine -like '*manage.py runserver*' })
}

function Get-TunnelProcesses {
    @(Get-CimInstance Win32_Process |
        Where-Object { $_.CommandLine -like '*--subdomain*mediconnect-api*' })
}

function Stop-Processes {
    param([object[]]$Processes)
    foreach ($process in $Processes) {
        Stop-Process -Id $process.ProcessId -Force -ErrorAction SilentlyContinue
    }
}

function Ensure-LiveApi {
    if (-not (Test-HttpEndpoint 'http://127.0.0.1:8000/api/v1/health/')) {
        Stop-Processes -Processes (Get-RunServerProcesses)
        Start-Sleep -Milliseconds 800
        Start-Process -FilePath $Py `
            -ArgumentList @('manage.py', 'runserver', '0.0.0.0:8000', '--noreload') `
            -WorkingDirectory $Backend -WindowStyle Hidden
    }

    if (-not (Test-HttpEndpoint "$ApiOrigin/health/" -Headers $tunnelHeaders) -or
        -not (Test-HttpEndpoint "$ApiOrigin/api/v1/health/" -Headers $tunnelHeaders)) {
        Stop-Processes -Processes (Get-TunnelProcesses)
        Start-Sleep -Milliseconds 800
        $ltCommand = Get-Command lt -ErrorAction SilentlyContinue
        if (-not $ltCommand) {
            throw 'localtunnel CLI not found. Install it with: npm install -g localtunnel'
        }
        $ltScript = Join-Path (Split-Path -Parent $ltCommand.Source) 'node_modules\localtunnel\bin\lt.js'
        $node = (Get-Command node -ErrorAction Stop).Source
        if (-not (Test-Path -LiteralPath $ltScript)) {
            throw "localtunnel entrypoint not found at $ltScript"
        }
        Start-Process -FilePath $node `
            -ArgumentList @($ltScript, '--port', '8000', '--subdomain', 'mediconnect-api') `
            -WorkingDirectory $Root -WindowStyle Hidden
    }

    $ready = $false
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        if ((Test-HttpEndpoint 'http://127.0.0.1:8000/api/v1/health/') -and
            (Test-HttpEndpoint "$ApiOrigin/api/v1/health/" -Headers $tunnelHeaders)) {
            $ready = $true
            break
        }
        Start-Sleep -Seconds 1
    }

    if (-not $ready) {
        throw "The local API or tunnel did not become healthy. Check $ApiOrigin/api/v1/health/."
    }
}

Ensure-LiveApi
Write-Host "MediConnect live API is healthy at $ApiOrigin/api/v1/"

if ($Watch) {
    while ($true) {
        Start-Sleep -Seconds 60
        try {
            Ensure-LiveApi
        } catch {
            Write-Warning $_.Exception.Message
        }
    }
}
