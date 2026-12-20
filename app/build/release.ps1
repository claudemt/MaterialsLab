param([string]$OutDir)

$ErrorActionPreference = 'Stop'

$AppDir = $PSScriptRoot
if (-not ((Test-Path -LiteralPath (Join-Path $AppDir 'package.json')) -or (Test-Path -LiteralPath (Join-Path $AppDir '__init__.py')))) {
    $AppDir = Split-Path -Parent $PSScriptRoot
}
$Root = Split-Path -Parent $AppDir
$Project = Split-Path -Leaf $Root

function Get-Version {
    $Package = Join-Path $AppDir 'package.json'
    if (Test-Path -LiteralPath $Package) {
        $Json = Get-Content -LiteralPath $Package -Raw | ConvertFrom-Json
        if (-not $Json.version) { throw 'app/package.json has no version field.' }
        return [string]$Json.version
    }
    $Init = Join-Path $AppDir '__init__.py'
    if (Test-Path -LiteralPath $Init) {
        $Match = Select-String -LiteralPath $Init -Pattern '^__version__\s*=\s*[''"]?([0-9]+\.[0-9]+\.[0-9]+)' | Select-Object -First 1
        if (-not $Match) { throw 'app/__init__.py has no __version__.' }
        return $Match.Matches[0].Groups[1].Value
    }
    throw 'No version source: expected app/package.json or app/__init__.py.'
}

$Version = Get-Version
if (-not $OutDir) { $OutDir = Join-Path $Root 'runtime\release' }
[IO.Directory]::CreateDirectory($OutDir) | Out-Null

$Stage = Join-Path $Root 'runtime\.release-stage'
$Zip = Join-Path $OutDir ($Project + '-' + $Version + '.zip')
if (Test-Path -LiteralPath $Stage) { Remove-Item -LiteralPath $Stage -Recurse -Force }
[IO.Directory]::CreateDirectory($Stage) | Out-Null

$Rc = @($Root, $Stage, '/E', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/XJ')
foreach ($Name in @('runtime', 'content', 'output', '.git', '.shareagent')) { $Rc += '/XD'; $Rc += (Join-Path $Root $Name) }
foreach ($Name in @('node_modules', '__pycache__', '.pytest_cache', '.venv', '.runtime', '.deps-*', 'deps.backup-*')) { $Rc += '/XD'; $Rc += $Name }
$Rc += '/XD'; $Rc += (Join-Path $Root 'app\dist')
$Rc += '/XF'
$Rc += @('*.log', '*.pyc', '*.pyo', '.DS_Store', '*.tmp', '*.bak', '*~', '*.env', '.env', 'local.env')
$Rc += '/XF'; $Rc += (Join-Path $Root 'AGENTS.md')

$Extra = Join-Path $AppDir 'build\release-exclude.txt'
if (Test-Path -LiteralPath $Extra) {
    foreach ($Pattern in (Get-Content -LiteralPath $Extra | ForEach-Object { $_.Trim() } | Where-Object { $_ -and -not $_.StartsWith('#') })) {
        $Rc += $Pattern
    }
}
& robocopy @Rc | Out-Null
if ($LASTEXITCODE -ge 8) { throw ('staging failed, robocopy exit code ' + $LASTEXITCODE) }

if (Test-Path -LiteralPath $Zip) { Remove-Item -LiteralPath $Zip -Force }
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$Stream = [IO.File]::Open($Zip, [IO.FileMode]::Create)
$Archive = New-Object IO.Compression.ZipArchive($Stream, [IO.Compression.ZipArchiveMode]::Create)
$Base = $Stage.TrimEnd('\') + '\'
foreach ($File in (Get-ChildItem -LiteralPath $Stage -Recurse -File -Force)) {
    $EntryName = $File.FullName.Substring($Base.Length).Replace('\', '/')
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($Archive, $File.FullName, $EntryName, [IO.Compression.CompressionLevel]::Optimal) | Out-Null
}
$Archive.Dispose()
$Stream.Dispose()
Remove-Item -LiteralPath $Stage -Recurse -Force

$Size = [math]::Round((Get-Item -LiteralPath $Zip).Length / 1MB, 2)
Write-Host ''
Write-Host ('  Release: ' + $Zip) -ForegroundColor White
Write-Host ('  Size:    ' + $Size + ' MB') -ForegroundColor Gray
Write-Host ''
