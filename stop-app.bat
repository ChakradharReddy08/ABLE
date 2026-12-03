@echo off
title AgriConnect - Stop Application
color 0E
echo =======================================================
echo              AgriConnect - Stop Application
echo =======================================================
echo Stopping AgriConnect processes on ports 8000 and 3000...

powershell -NoProfile -ExecutionPolicy Bypass -Command @"
$ports = @(8000, 3000)
foreach ($port in $ports) {
    $processes = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique
    if ($processes) {
        foreach ($pidToKill in $processes) {
            try {
                Stop-Process -Id $pidToKill -Force -ErrorAction SilentlyContinue
                Write-Host "Stopped process on port $port (PID: $pidToKill)"
            } catch {
                Write-Host "Could not stop PID: $pidToKill"
            }
        }
    } else {
        Write-Host "No active process found on port $port."
    }
}
"@

echo.
echo =======================================================
echo AgriConnect has been stopped.
echo =======================================================
echo.
pause
exit /b 0
