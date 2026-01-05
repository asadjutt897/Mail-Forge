@echo off
echo ============================================
echo    Starting ColdReach...
echo ============================================
echo.

:: Check if built
if not exist "dist\index.cjs" (
    echo Application not built yet. Running build...
    call npm run build
    if %errorlevel% neq 0 (
        echo ERROR: Failed to build application!
        pause
        exit /b 1
    )
)

echo Starting server...
echo.
echo Application is running at: http://localhost:5000
echo.
echo Press Ctrl+C to stop the server, or run stop.bat
echo.
start "" http://localhost:5000
npm start
