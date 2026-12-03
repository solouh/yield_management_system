@echo off
setlocal
set "ROOT=%~dp0"
set "PATH=%USERPROFILE%\.cargo\bin;%PATH%"

cd /d "%ROOT%employee"
call npm run tauri dev
