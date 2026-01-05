@echo off
echo ============================================
echo    ColdReach - First Time Setup
echo ============================================
echo.

:: Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed!
    echo Please download and install Node.js from: https://nodejs.org
    echo Get the LTS version, then run this script again.
    pause
    exit /b 1
)

echo [OK] Node.js found: 
node --version
echo.

:: Check if npm is available
where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo ERROR: npm is not available!
    echo Please reinstall Node.js from: https://nodejs.org
    pause
    exit /b 1
)

echo [OK] npm found:
npm --version
echo.

:: Check for .env file
if not exist ".env" (
    echo Creating .env file...
    echo DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/coldreach> .env
    echo SESSION_SECRET=coldreach-secret-key-change-this-in-production>> .env
    echo NODE_ENV=production>> .env
    echo PORT=5000>> .env
    echo.
    echo [!] IMPORTANT: Edit the .env file and update YOUR_PASSWORD with your PostgreSQL password
    echo.
)

echo ============================================
echo    Installing Dependencies...
echo ============================================
echo.
call npm install
if %errorlevel% neq 0 (
    echo ERROR: Failed to install dependencies!
    pause
    exit /b 1
)
echo.
echo [OK] Dependencies installed successfully!
echo.

echo ============================================
echo    Setting Up Database...
echo ============================================
echo.
echo Make sure PostgreSQL is running and you have created a database called 'coldreach'
echo.
set /p confirm="Have you set up PostgreSQL and updated .env with your password? (y/n): "
if /i not "%confirm%"=="y" (
    echo Please set up PostgreSQL first, then run this script again.
    pause
    exit /b 1
)

call npm run db:push
if %errorlevel% neq 0 (
    echo ERROR: Failed to set up database!
    echo Make sure PostgreSQL is running and the connection details in .env are correct.
    pause
    exit /b 1
)
echo.
echo [OK] Database set up successfully!
echo.

echo ============================================
echo    Building Application...
echo ============================================
echo.
call npm run build
if %errorlevel% neq 0 (
    echo ERROR: Failed to build application!
    pause
    exit /b 1
)
echo.
echo [OK] Application built successfully!
echo.

echo ============================================
echo    Setup Complete!
echo ============================================
echo.
echo To start the application, double-click: start.bat
echo To stop the application, double-click: stop.bat
echo.
echo The app will be available at: http://localhost:5000
echo.
pause
