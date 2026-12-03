@echo off
title AgriConnect - Disable Windows Auto-Start
color 0C
echo =======================================================
echo         AgriConnect - Remove Windows Auto-Start
echo =======================================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ShortcutPath = [System.IO.Path]::Combine($env:APPDATA, 'Microsoft\Windows\Start Menu\Programs\Startup', 'AgriConnect.lnk'); if (Test-Path $ShortcutPath) { Remove-Item $ShortcutPath -Force; Write-Host 'AgriConnect auto-start shortcut removed successfully.' } else { Write-Host 'No AgriConnect auto-start shortcut was found.' }"

echo.
echo =======================================================
echo AgriConnect will no longer start automatically on login.
echo You can re-enable it anytime by running enable-autostart.bat.
echo =======================================================
echo.
pause
exit /b 0
