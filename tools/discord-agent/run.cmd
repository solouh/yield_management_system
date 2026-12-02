@echo off
setlocal
cd /d "%~dp0"

set "ENV_DIR=%LOCALAPPDATA%\YieldTrackBot"
set "ENV_FILE=%ENV_DIR%\.env"

if not exist "%ENV_DIR%" mkdir "%ENV_DIR%"

if not exist "%ENV_FILE%" (
  if exist ".env" (
    move /y ".env" "%ENV_FILE%" >nul
  ) else (
    copy ".env.example" "%ENV_FILE%" >nul
    echo Created %ENV_FILE%
    echo Paste your new bot token after DISCORD_TOKEN=, save, close Notepad, then run run.cmd again.
    notepad "%ENV_FILE%"
    exit /b 1
  )
)

if exist ".env" (
  del ".env" >nul 2>nul
)

node --env-file="%ENV_FILE%" src\index.mjs
