@echo off
setlocal
set "ROOT=%~dp0"
set "DOTNET_ROOT=%LOCALAPPDATA%\Microsoft\dotnet"

if exist "%DOTNET_ROOT%\dotnet.exe" (
    "%DOTNET_ROOT%\dotnet.exe" run --project "%ROOT%src\YieldTrack.Desktop\YieldTrack.Desktop.csproj"
) else (
    dotnet run --project "%ROOT%src\YieldTrack.Desktop\YieldTrack.Desktop.csproj"
)
