@echo off
setlocal

set "HERE=%~dp0"
echo Starting Blockfield at http://127.0.0.1:5173/
echo Leave this window open while you play.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%HERE%serve.ps1"
