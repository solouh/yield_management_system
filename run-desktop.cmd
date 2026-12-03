@echo off
setlocal
set "ROOT=%~dp0"
set "PATH=%USERPROFILE%\.cargo\bin;%PATH%"

cd /d "%ROOT%desktop"
call npm run tauri dev
