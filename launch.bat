@echo off
setlocal

cd /d "%~dp0"

:: Find Edge or Chrome
set "BROWSER="
if exist "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" (
    set "BROWSER=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
) else if exist "C:\Program Files\Microsoft\Edge\Application\msedge.exe" (
    set "BROWSER=C:\Program Files\Microsoft\Edge\Application\msedge.exe"
) else if exist "C:\Program Files\Google\Chrome\Application\chrome.exe" (
    set "BROWSER=C:\Program Files\Google\Chrome\Application\chrome.exe"
) else if exist "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" (
    set "BROWSER=C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
)

if "%BROWSER%"=="" (
    echo No suitable browser found. Please install Edge or Chrome.
    pause
    exit /b 1
)

:: Kill existing node on port 5173
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5173"') do (
    taskkill /PID %%a /F >nul 2>&1
)

:: Start dev server in background
start /min cmd /c "npm run dev"

:: Wait for server
echo Starting server...
:wait_loop
timeout /t 1 /nobreak >nul
powershell -Command "try { $r = Invoke-WebRequest -Uri 'http://localhost:5173' -Method HEAD -TimeoutSec 1 -UseBasicParsing; exit 0 } catch { exit 1 }"
if errorlevel 1 goto wait_loop

:: Launch in app mode
start "" "%BROWSER%" --app=http://localhost:5173 --window-size=420,800

echo.
echo Jarvis launched! Close this window to keep running.
pause
