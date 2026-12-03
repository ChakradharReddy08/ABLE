@echo off
title AgriConnect - Enable Windows Auto-Start
color 0A
echo =======================================================
echo          AgriConnect - Windows Auto-Start Setup
echo =======================================================
echo.
echo This tool configures AgriConnect to automatically start
echo every time you log into Windows, so you never have to
echo manually find and double-click start-app.bat again!
echo.
echo Choose startup mode:
echo   [1] Silent Background Mode (Recommended - starts quietly, no popups)
echo   [2] Standard Mode (opens AgriConnect console window)
echo   [3] Cancel
echo.
set /p choice="Enter your choice (1, 2, or 3): "

if "%choice%"=="1" goto silent
if "%choice%"=="2" goto standard
if "%choice%"=="3" goto cancel
echo Invalid choice. Defaulting to Silent Mode...
goto silent

:silent
echo.
echo Configuring Silent Background Auto-Start...
set "TARGET_PATH=%~dp0start-app-silent.vbs"
set "WORKING_DIR=%~dp0"
goto create_shortcut

:standard
echo.
echo Configuring Standard Auto-Start...
set "TARGET_PATH=%~dp0start-app.bat"
set "WORKING_DIR=%~dp0"
goto create_shortcut

:create_shortcut
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $startup = [Environment]::GetFolderPath('Startup'); $sc = $ws.CreateShortcut(\"$startup\AgriConnect.lnk\"); $sc.TargetPath = '%TARGET_PATH%'; $sc.WorkingDirectory = '%WORKING_DIR%'; $sc.Description = 'Auto-start AgriConnect on Windows login'; $sc.Save()"

if %errorlevel% equ 0 (
    echo.
    echo =======================================================
    echo [SUCCESS] Auto-Start enabled successfully!
    echo  will now start automatically whenever you
    echo turn on or log into your computer.
    echo =======================================================
    echo.
    echo If you ever want to disable it, simply run:
    echo disable-autostart.bat
) else (
    echo.
    echo [ERROR] Failed to create startup shortcut.
)

echo.
pause
exit /b 0

:cancel
echo.
echo Setup cancelled.
pause
exit /b 0
