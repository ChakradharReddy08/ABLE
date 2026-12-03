@echo off
title AgriConnect Launcher
color 0A

:: Check if silent mode requested
if "%1"=="--silent" goto silent_launch
if "%1"=="--dev" goto dev_launch

echo =======================================================
echo              Starting AgriConnect System
echo =======================================================
echo.

:: Check if published production build exists
if exist "%~dp0frontend\build\index.html" (
    echo Production build detected!
    echo.
    echo Select launch mode:
    echo   [1] Published / Production Mode (Fast, Single Port 8000) [Default]
    echo   [2] Development Mode (React Dev Server port 3000 + Backend port 8000)
    echo.
    choice /c 12 /t 4 /d 1 /m "Select mode (auto-selects [1] in 4s):"
    if errorlevel 2 goto dev_launch
    goto prod_launch
) else (
    goto dev_launch
)

:prod_launch
echo.
echo =======================================================
echo Starting AgriConnect in Production Mode...
echo Serving both Frontend and Backend on port 8000
echo =======================================================
start "AgriConnect Backend" cmd /k "cd /d %~dp0backend & python -m uvicorn server:app --host 0.0.0.0 --port 8000"

echo Waiting 2 seconds for server to start...
timeout /t 2 /nobreak > nul

echo Opening browser...
start http://localhost:8000
echo.
echo =======================================================
echo AgriConnect is running!
echo Address: http://localhost:8000
echo To stop, run stop-app.bat
echo =======================================================
goto end

:dev_launch
echo.
echo =======================================================
echo Starting AgriConnect in Development Mode...
echo =======================================================
echo Starting Backend (FastAPI on port 8000)...
start "AgriConnect Backend" cmd /k "cd /d %~dp0backend & python -m uvicorn server:app --host 0.0.0.0 --port 8000"

echo Waiting 3 seconds...
timeout /t 3 /nobreak > nul

echo Starting Frontend (React on port 3000)...
start "AgriConnect Frontend" cmd /k "cd /d %~dp0frontend & npm start"

echo Waiting 5 seconds...
timeout /t 5 /nobreak > nul

echo Opening browser...
start http://localhost:3000
echo.
echo =======================================================
echo AgriConnect Dev Server running!
echo Frontend: http://localhost:3000
echo Backend:  http://localhost:8000
echo =======================================================
goto end

:silent_launch
:: Launch backend silently for Windows auto-start
cd /d "%~dp0backend"
start "AgriConnect Backend" /min python -m uvicorn server:app --host 0.0.0.0 --port 8000
timeout /t 3 /nobreak > nul
start http://localhost:8000
exit /b 0

:end
