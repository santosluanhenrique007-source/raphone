@echo off
chcp 65001 >nul
cd /d "%~dp0"
"sistema\node\node.exe" "sistema\scripts\backup.mjs"
echo.
pause
