@echo off
chcp 65001 >nul
title %NOME_LOJA% - Servidor
cd /d "%~dp0"
"sistema\node\node.exe" "sistema\scripts\iniciar.mjs"
echo.
pause
