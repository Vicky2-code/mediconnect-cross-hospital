Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# Installs a per-user Startup shortcut that keeps the public demo API alive.
# No elevation is required. Remove it by deleting the shortcut from:
#   $env:APPDATA\Microsoft\Windows\Start Menu\Programs\Startup\MediConnect Live API.lnk

$TaskName = 'MediConnect Live API'
$Root = Split-Path -Parent $PSScriptRoot
$Script = Join-Path $Root 'scripts\start-live-api.ps1'
if (-not (Test-Path -LiteralPath $Script)) {
    throw "Missing $Script"
}

$Startup = [Environment]::GetFolderPath('Startup')
$ShortcutPath = Join-Path $Startup "$TaskName.lnk"
$Arguments = '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "{0}" -Watch' -f $Script

$Shell = New-Object -ComObject WScript.Shell
$Shortcut = $Shell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = 'powershell.exe'
$Shortcut.Arguments = $Arguments
$Shortcut.WorkingDirectory = $Root
$Shortcut.Description = 'Keeps the MediConnect demo API and its fixed public tunnel running.'
$Shortcut.Save()

$running = @(Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" |
    Where-Object { $_.CommandLine -like '*start-live-api.ps1*Watch*' })
if ($running.Count -eq 0) {
    Start-Process -FilePath 'powershell.exe' `
        -ArgumentList $Arguments `
        -WorkingDirectory $Root -WindowStyle Hidden
}

Write-Host "Installed $ShortcutPath"
Write-Host 'The API and tunnel will now start at logon and self-heal every five minutes.'
