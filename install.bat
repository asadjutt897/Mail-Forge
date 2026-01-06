@echo off
setlocal enabledelayedexpansion

echo ============================================
echo    ColdReach - First Time Setup
echo ============================================
echo.
echo Current directory: %CD%
echo.

:: Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed!
    echo Please download and install Node.js from: https://nodejs.org
    echo Get the LTS version, then run this script again.
    echo.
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
    echo.
    pause
    exit /b 1
)

echo [OK] npm found:
npm --version
echo.

:: Create .env file for local SQLite mode
if not exist ".env" (
    echo Creating .env file...
    echo USE_SQLITE=true> .env
    echo SESSION_SECRET=coldreach-local-secret-key>> .env
    echo NODE_ENV=production>> .env
    echo PORT=5000>> .env
    echo [OK] .env file created
    echo.
)

echo ============================================
echo    Installing Dependencies...
echo ============================================
echo.
echo Running: npm install
echo This may take several minutes, please wait...
echo.

call npm install
set INSTALL_ERROR=!errorlevel!

if !INSTALL_ERROR! neq 0 (
    echo.
    echo ============================================
    echo ERROR: Failed to install dependencies!
    echo Error code: !INSTALL_ERROR!
    echo ============================================
    echo.
    echo Please check:
    echo 1. You have an internet connection
    echo 2. You are running this from the ColdReach project folder
    echo 3. Node.js and npm are properly installed
    echo.
    pause
    exit /b 1
)

echo.
echo [OK] Dependencies installed successfully!
echo.

echo ============================================
echo    Setting Up Local Database...
echo ============================================
echo.
echo Creating local SQLite database...

call npx drizzle-kit push --config=drizzle-sqlite.config.ts
set DB_ERROR=!errorlevel!

if !DB_ERROR! neq 0 (
    echo.
    echo ERROR: Failed to set up database!
    echo Error code: !DB_ERROR!
    echo.
    pause
    exit /b 1
)

echo.
echo [OK] Local database created: coldreach.db
echo.

echo ============================================
echo    Building Application...
echo ============================================
echo.

call npx tsx script/build.ts
set BUILD_ERROR=!errorlevel!

if !BUILD_ERROR! neq 0 (
    echo.
    echo Primary build failed, trying alternative method...
    echo.
    
    echo Building frontend...
    call npx vite build
    set VITE_ERROR=!errorlevel!
    
    if !VITE_ERROR! neq 0 (
        echo ERROR: Frontend build failed!
        echo.
        pause
        exit /b 1
    )
    
    echo Building backend...
    call npx esbuild server/index.ts --bundle --platform=node --format=cjs --outfile=dist/index.cjs --external:better-sqlite3 --external:@replit/* --external:@jridgewell/* --minify
    set ESB_ERROR=!errorlevel!
    
    if !ESB_ERROR! neq 0 (
        echo ERROR: Backend build failed!
        echo.
        pause
        exit /b 1
    )
)

echo.
echo [OK] Application built successfully!
echo.

echo ============================================
echo    Setup Complete!
echo ============================================
echo.
echo Your data is stored locally in: coldreach.db
echo No passwords or external database needed!
echo.
echo To start the application, double-click: start.bat
echo To stop the application, double-click: stop.bat
echo.
echo The app will be available at: http://localhost:5000
echo.
pause
