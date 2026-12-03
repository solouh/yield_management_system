@echo off
setlocal
set "ROOT=%~dp0"
set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
set "NDK_HOME=%ANDROID_HOME%\ndk\27.1.12297006"
set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
set "PATH=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%USERPROFILE%\.cargo\bin;%PATH%"

cd /d "%ROOT%employee"
call npm run tauri android build -- --apk --debug --target aarch64
if errorlevel 1 exit /b 1

echo.
echo APK: %ROOT%employee\src-tauri\gen\android\app\build\outputs\apk\universal\debug
