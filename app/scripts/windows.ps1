param([ValidateSet('Install', 'Start')][string]$Mode = 'Start')
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$AppRoot = Split-Path -Parent $PSScriptRoot
$Root = Split-Path -Parent $AppRoot
Set-Location -LiteralPath $AppRoot
$MinimumNode = [Version]'24.22.3'
$NodeVersion = '24.22.3'
$Runtime = Join-Path $Root 'runtime'
$Portable = Join-Path $Runtime 'node'
$Node = $null

function Test-Node([string]$Candidate) {
    if (-not (Test-Path -LiteralPath $Candidate -PathType Leaf)) { return $false }
    try {
        $Version = & $Candidate -p 'process.versions.node' 2>$null
        return $LASTEXITCODE -eq 0 -and ([Version]$Version -ge $MinimumNode)
    } catch { return $false }
}

try {
    $Candidates = @((Join-Path $Portable 'node.exe'),
                    (Join-Path $AppRoot '.runtime\node\node.exe'),
                    (Join-Path $Root '.runtime\node\node.exe'))
    $Candidates += @(Get-Command node.exe -All -ErrorAction SilentlyContinue | ForEach-Object Source)
    foreach ($Candidate in $Candidates) {
        if (-not (Test-Node $Candidate)) { continue }
        $Executable = & $Candidate -p 'process.execPath'
        $Npm = Join-Path (Split-Path -Parent $Executable) 'node_modules\npm\bin\npm-cli.js'
        if ($Mode -eq 'Start' -or (Test-Path -LiteralPath $Npm -PathType Leaf)) {
            $Node = $Executable
            break
        }
    }
    if (-not $Node -and $Mode -eq 'Start') {
        throw 'Node.js is not ready. Run install.bat once while connected to the internet.'
    }
    if (-not $Node) {
        $Architecture = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture
        if ($Architecture -eq 'ARM64') {
            $Arch = 'arm64'
            $ExpectedHash = 'b3cc74a295b39d4f273271e96f58c06dd2b35757ca12abec64c7d0598b434f14'
        } elseif ($Architecture -eq 'x64') {
            $Arch = 'x64'
            $ExpectedHash = 'e612af99f626ab415ea225af6bce5c971feb448cb5cae250bb1c3fa50c5f7d9f'
        } else { throw 'Windows x64 or ARM64 is required.' }
        New-Item -ItemType Directory -Path $Runtime -Force | Out-Null
        $Stage = Join-Path $Runtime ('install-' + [Guid]::NewGuid().ToString('N'))
        New-Item -ItemType Directory -Path $Stage | Out-Null
        try {
            $ArchiveName = "node-v$NodeVersion-win-$Arch.zip"
            $Archive = Join-Path $Stage $ArchiveName
            Write-Host "[MaterialsLab] Downloading Node.js $NodeVersion from nodejs.org..."
            [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
            Invoke-WebRequest -UseBasicParsing -Uri "https://nodejs.org/dist/v$NodeVersion/$ArchiveName" -OutFile $Archive
            $ActualHash = (Get-FileHash -LiteralPath $Archive -Algorithm SHA256).Hash.ToLowerInvariant()
            if ($ActualHash -ne $ExpectedHash) { throw 'Node.js checksum mismatch; the download was not installed.' }
            Expand-Archive -LiteralPath $Archive -DestinationPath $Stage
            $Extracted = Join-Path $Stage "node-v$NodeVersion-win-$Arch"
            if (-not (Test-Node (Join-Path $Extracted 'node.exe'))) { throw 'Downloaded Node.js could not run.' }
            if (Test-Path -LiteralPath $Portable) { Remove-Item -LiteralPath $Portable -Recurse -Force }
            Move-Item -LiteralPath $Extracted -Destination $Portable
            $Node = Join-Path $Portable 'node.exe'
        } finally {
            if (Test-Path -LiteralPath $Stage) { Remove-Item -LiteralPath $Stage -Recurse -Force }
        }
    }
    $NodeDirectory = Split-Path -Parent $Node
    $env:PATH = $NodeDirectory + ';' + $env:PATH
    if ($Mode -eq 'Install') {
        $NpmCli = Join-Path $NodeDirectory 'node_modules\npm\bin\npm-cli.js'
        if (-not (Test-Path -LiteralPath $NpmCli)) { throw 'npm is missing from this Node.js installation. Install the official Node.js LTS package.' }
        & $Node $NpmCli ci --ignore-scripts --include=dev --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed. Check the connection to registry.npmjs.org and run install.bat again.' }
        & $Node (Join-Path $PSScriptRoot 'setup.mjs')
        if ($LASTEXITCODE -ne 0) { throw 'Preparing offline resources failed.' }
        & $Node (Join-Path $PSScriptRoot 'check.mjs')
        if ($LASTEXITCODE -ne 0) { throw 'Source validation failed. See the file and line above.' }
        New-Item -ItemType Directory -Path $Runtime -Force | Out-Null
        Set-Content -LiteralPath (Join-Path $Runtime '.installed') -Value ('node=' + (& $Node -p 'process.versions.node')) -Encoding UTF8
    } else {
        & $Node (Join-Path $PSScriptRoot 'server.mjs') @args
        exit $LASTEXITCODE
    }
    exit 0
} catch {
    Write-Host ('[MaterialsLab] ' + $_.Exception.Message) -ForegroundColor Red
    exit 1
}
