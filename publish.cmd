@echo off
setlocal
set "ROOT=%~dp0"
set "DOTNET_ROOT=%LOCALAPPDATA%\Microsoft\dotnet"
set "OUTPUT=%ROOT%dist\YieldTrack"

if exist "%DOTNET_ROOT%\dotnet.exe" (
    "%DOTNET_ROOT%\dotnet.exe" publish "%ROOT%src\YieldTrack.Desktop\YieldTrack.Desktop.csproj" -c Release -r win-x64 --self-contained true -o "%OUTPUT%"
) else (
    dotnet publish "%ROOT%src\YieldTrack.Desktop\YieldTrack.Desktop.csproj" -c Release -r win-x64 --self-contained true -o "%OUTPUT%"
)

if errorlevel 1 (
    echo Publish failed.
    exit /b 1
)

echo.
echo Published to %OUTPUT%\YieldTrack.Desktop.exe
