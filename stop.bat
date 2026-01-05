@echo off
echo ============================================
echo    Stopping ColdReach...
echo ============================================
echo.

:: Find and kill node processes running on port 5000
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5000 ^| findstr LISTENING') do (
    echo Stopping process ID: %%a
    taskkill /F /PID %%a >nul 2>nul
)

:: Also try to kill any node processes
taskkill /F /IM node.exe >nul 2>nul

echo.
echo [OK] ColdReach has been stopped.
echo.
pause
