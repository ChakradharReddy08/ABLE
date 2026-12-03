@echo off
title AgriConnect - Create Desktop Shortcut
color 0B
echo =======================================================
echo          AgriConnect - Create Desktop Shortcut
echo =======================================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $desktop = [Environment]::GetFolderPath('Desktop'); $sc = $ws.CreateShortcut(\"$desktop\AgriConnect.lnk\"); $sc.TargetPath = '%~dp0start-app.bat'; $sc.WorkingDirectory = '%~dp0'; $sc.Description = 'Start AgriConnect Application'; $sc.Save()"

echo.
echo =======================================================
echo AgriConnect shortcut is now on your Windows Desktop.
echo You can double-click the desktop icon anytime to launch!
echo =======================================================
echo.
pause
exit /b 0
