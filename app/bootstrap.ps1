param([switch]$Install)

$launcher = Join-Path $PSScriptRoot 'scripts\windows.ps1'
if ($Install) {
    & $launcher Install
} else {
    & $launcher Start --check
}
exit $LASTEXITCODE
