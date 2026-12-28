@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Library.ps1" -NoBrowser
if errorlevel 1 goto failed
cd /d "%~dp0library-management-system\frontend"
if not exist node_modules\vite call npm ci
if errorlevel 1 goto failed
set "LIBRARY_BACKEND_URL=http://127.0.0.1:3000"
call npm run dev -- --host 127.0.0.1 --port 5173 --strictPort --open
exit /b
:failed
pause
