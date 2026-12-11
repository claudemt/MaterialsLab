@echo off
setlocal EnableExtensions
set "PSModulePath="
cd /d "%~dp0"
title MaterialsLab Setup
chcp 65001 >nul
echo [MaterialsLab] Installing dependencies...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\bootstrap.ps1" -Install
set "CODE=%ERRORLEVEL%"
if not "%CODE%"=="0" (
  echo [MaterialsLab] Exit code %CODE%.
  echo [MaterialsLab] Press any key to close.
  pause >nul
  exit /b %CODE%
)
echo [MaterialsLab] Ready. Run start.bat.
timeout /t 4 >nul 2>&1
exit /b 0
