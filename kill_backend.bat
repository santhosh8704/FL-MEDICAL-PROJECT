@echo off
echo ===================================
echo   Cleaning up orphaned backend...
echo ===================================
echo.

taskkill /F /IM python.exe /T
echo.
echo If python processes were running, they have been terminated.
echo You can now safely run start.bat again.
echo.
pause
