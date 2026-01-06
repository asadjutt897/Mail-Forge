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

:: Create .env file for local SQLite mode
if not exist ".env" (
    echo Creating .env file...
    echo USE_SQLITE=true> .env
    echo SESSION_SECRET=coldreach-local-secret-key>> .env
    echo NODE_ENV=production>> .env
    echo PORT=5000>> .env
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
echo    Setting Up Local Database...
echo ============================================
echo.
echo Creating local SQLite database (no password needed)...
call npx drizzle-kit push --config=drizzle-sqlite.config.ts
if %errorlevel% neq 0 (
    echo ERROR: Failed to set up database!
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
if %errorlevel% neq 0 (
    echo ERROR: Failed to build application!
    echo.
    echo Trying alternative build method...
    call npx vite build
    if %errorlevel% neq 0 (
        echo ERROR: Frontend build failed!
        pause
        exit /b 1
    )
    call npx esbuild server/index.ts --bundle --platform=node --format=cjs --outfile=dist/index.cjs --external:better-sqlite3 --external:@replit/* --external:@jridgewell/* --minify
    if %errorlevel% neq 0 (
        echo ERROR: Backend build failed!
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
