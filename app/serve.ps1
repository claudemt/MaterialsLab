$ErrorActionPreference = 'Stop'
$ProjectDir = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $ProjectDir
$RuntimeDir = Join-Path $ProjectDir 'runtime'
$Stamp = Join-Path $RuntimeDir '.installed'
$Port = 8000
$ServerArgs = @($args)

for ($i = 0; $i -lt $ServerArgs.Count; $i++) {
    if ($ServerArgs[$i] -eq '--port' -and ($i + 1) -lt $ServerArgs.Count) {
        try { $Port = [int]$ServerArgs[$i + 1] } catch { }
    }
}
$HasPortArg = [bool]($ServerArgs | Where-Object { $_ -eq '--port' })
if (-not $HasPortArg) {
    $ConfigPath = Join-Path $ProjectDir 'config\server.json'
    if (Test-Path -LiteralPath $ConfigPath -PathType Leaf) {
        try {
            $Config = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
            if ($Config.port) { $Port = [int]$Config.port }
        } catch {
        }
    }
}
$CheckOnly = [bool]($ServerArgs | Where-Object { $_ -eq '--check' })

function Write-Banner([string]$Subtitle) {
    $Line = '=' * 48
    Write-Host ''
    Write-Host $Line -ForegroundColor Cyan
    Write-Host ('  MaterialsLab  |  ' + $Subtitle) -ForegroundColor Cyan
    Write-Host $Line -ForegroundColor Cyan
    Write-Host ''
}
function Write-Step([string]$Text) { Write-Host ('  - ' + $Text) -ForegroundColor Gray }
function Write-Ok([string]$Text) { Write-Host ('  ' + $Text) -ForegroundColor Green }
function Write-Err([string]$Text) { Write-Host ('  ' + $Text) -ForegroundColor Red }
function Stop-PortListener([int]$Port) {
    $listeners = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    foreach ($listener in $listeners) {
        $procId = $listener.OwningProcess
        $proc = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $procId)
        $cmdLine = [string]$proc.CommandLine
        $normalizedCmd = ($cmdLine -replace '/', '\').ToLowerInvariant()
        $normalizedRoot = $ProjectDir.TrimEnd('\').ToLowerInvariant()
        if (-not ($normalizedCmd.Contains($normalizedRoot + '\') -or $normalizedCmd.Contains($normalizedRoot + '"'))) {
            Write-Err ('Port ' + $Port + ' is occupied by another process. Close it and retry.')
            exit 1
        }
        Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
    }
    for ($i = 0; $i -lt 40; $i++) {
        Start-Sleep -Milliseconds 250
        if (-not (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)) { return }
    }
    if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
        Write-Err ('Port ' + $Port + ' is still in use.')
        exit 1
    }
}

Write-Banner 'Local server'

if (-not (Test-Path -LiteralPath $Stamp -PathType Leaf)) {
    Write-Err 'Dependencies are not installed. Run install.bat first.'
    exit 1
}

if (-not $CheckOnly) {
    Stop-PortListener $Port
    Write-Host '  - Local:  ' -ForegroundColor Gray -NoNewline
    Write-Host ('http://127.0.0.1:' + $Port + '/') -ForegroundColor White
    Write-Host '  - Stop:   Ctrl+C or close this window' -ForegroundColor Gray
}

& (Join-Path $PSScriptRoot 'scripts\windows.ps1') Start @ServerArgs
exit $LASTEXITCODE
