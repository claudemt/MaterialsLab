@echo off
setlocal EnableExtensions
set "PSModulePath="
cd /d "%~dp0"
title MaterialsLab
chcp 65001 >nul
echo [MaterialsLab] Starting...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\serve.ps1" %*
set "CODE=%ERRORLEVEL%"
if not "%CODE%"=="0" echo [MaterialsLab] Exit code %CODE%.
if not "%~1"=="" exit /b %CODE%
echo [MaterialsLab] Press any key to close.
pause >nul
exit /b %CODE%
