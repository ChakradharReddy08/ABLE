@echo off
title AgriConnect - Publish Production Build
color 0B
echo =======================================================
echo          AgriConnect - Publish Production Build
echo =======================================================
echo.
echo This script compiles the optimized React production bundle
echo for publishing to Vercel, cloud servers, or high-speed local use.
echo.

cd /d "%~dp0Farm-connect-main\frontend"
if not exist "package.json" (
    echo [ERROR] Frontend package.json not found!
    pause
    exit /b 1
)

echo [1/2] Installing frontend dependencies (if needed)...
call npm install --no-audit --prefer-offline

echo.
echo [2/2] Building optimized production React app...
call npm run build

if exist "build\index.html" (
    echo.
    echo =======================================================
    echo [SUCCESS] AgriConnect Production Build Published!
    echo =======================================================
    echo.
    echo - Production files generated in:
    echo   %~dp0Farm-connect-main\frontend\build
    echo.
    echo Next Steps:
    echo   1. Local Testing:
    echo      Double-click start-app.bat to run in fast single-port
    echo      production mode (http://localhost:8000).
    echo.
    echo   2. Deploy to Vercel / Cloud:
    echo      Check VERCEL_DEPLOYMENT.md for simple instructions
    echo      to host your app live on the internet!
    echo =======================================================
) else (
    echo.
    echo [ERROR] Production build failed. Please inspect the output above.
)

echo.
pause
exit /b 0
