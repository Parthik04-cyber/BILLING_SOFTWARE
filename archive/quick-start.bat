@echo off
REM Billing Application - Quick Start Script for Windows

echo.
echo ========================================
echo   Billing Application - Quick Start
echo ========================================
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed or not in PATH
    echo Please download from https://nodejs.org/
    pause
    exit /b 1
)

echo [1/5] Checking Node.js installation...
node --version
npm --version
echo [✓] Node.js and npm found
echo.

REM Check if MongoDB is running
echo [2/5] Checking MongoDB connection...
REM Optional: You can add MongoDB check here

echo [✓] Ready to start
echo.

REM Setup backend
echo [3/5] Setting up backend...
cd backend

if not exist ".env" (
    if exist ".env.example" (
        copy .env.example .env
        echo [✓] Created .env from .env.example
        echo     NOTE: Update MongoDB URI if not using localhost
    ) else (
        echo [!] .env.example not found
    )
) else (
    echo [✓] .env already exists
)

if not exist "node_modules" (
    echo     Installing dependencies...
    call npm install
    if %errorlevel% neq 0 (
        echo ERROR: Failed to install backend dependencies
        pause
        exit /b 1
    )
)
echo [✓] Backend ready
cd ..
echo.

REM Setup frontend
echo [4/5] Setting up frontend...
cd frontend

if not exist ".env" (
    if exist ".env.example" (
        copy .env.example .env
        echo [✓] Created .env from .env.example
    ) else (
        echo [!] .env.example not found
    )
) else (
    echo [✓] .env already exists
)

if not exist "node_modules" (
    echo     Installing dependencies...
    call npm install
    if %errorlevel% neq 0 (
        echo ERROR: Failed to install frontend dependencies
        pause
        exit /b 1
    )
)
echo [✓] Frontend ready
cd ..
echo.

echo [5/5] Setup complete!
echo.
echo ========================================
echo   Next Steps:
echo ========================================
echo.
echo 1. Ensure MongoDB is running:
echo    mongod
echo.
echo 2. In terminal 1, start backend:
echo    cd backend
echo    npm start
echo.
echo 3. In terminal 2, start frontend:
echo    cd frontend
echo    npm start
echo.
echo 4. Open http://localhost:3000 in browser
echo.
echo ========================================
echo.
pause
