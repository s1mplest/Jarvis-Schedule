@echo off
cd /d "%~dp0"
npm run build
echo.
echo Build complete: dist/
pause
