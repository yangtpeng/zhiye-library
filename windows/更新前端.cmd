@echo off
cd /d "%~dp0library-management-system\frontend"
if not exist node_modules\vite call npm ci
if errorlevel 1 goto failed
call npm run build
if errorlevel 1 goto failed
echo Build completed. Refresh http://127.0.0.1:3000/
:failed
pause
