@echo off
setlocal
title Aarogyam Full Stack Launcher
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"

set "LOCAL_DB_USER=aarogyam_user"
set "LOCAL_DB_PASSWORD=Aarogyam@123"
set "LOCAL_CORS_ORIGIN=http://localhost:4200"

echo ============================================================
echo   Aarogyam Diagnostic Centre - Starting All Applications
echo ============================================================
echo.

echo [1/3] Clearing any old processes on ports 8081 and 4200...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8081 " ^| findstr LISTENING') do taskkill /F /T /PID %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":4200 " ^| findstr LISTENING') do taskkill /F /T /PID %%a >nul 2>&1

echo [2/3] Starting Backend API + Liquibase (port 8081)...
start "Aarogyam Backend" /D "%ROOT%\backend" cmd /k mvn spring-boot:run

echo       Waiting for Backend (port 8081) to be ready...
powershell -NoProfile -Command "for ($i=0; $i -lt 45; $i++) { try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 'http://localhost:8081/api/site/bootstrap'; if ($r.StatusCode -eq 200) { Write-Host '      Backend is ready on port 8081!'; exit 0 } } catch {}; Start-Sleep -Seconds 1 }; Write-Host '      Continuing (backend still starting)...'"

echo [3/3] Starting Unified Angular App (Public Site + /staff Portal on port 4200)...
if not exist "%ROOT%\frontend\node_modules" (
  echo       Installing frontend npm packages first...
  start "Aarogyam Frontend" /D "%ROOT%\frontend" cmd /k "npm install && npm start"
) else (
  start "Aarogyam Frontend" /D "%ROOT%\frontend" cmd /k npm start
)

echo.
echo ============================================================
echo   Applications launched:
echo   - Backend API      : http://localhost:8081/api/site/bootstrap
echo   - Public Website   : http://localhost:4200
echo   - Staff / Admin UI : http://localhost:4200/staff/
echo     Admin Login      : admin@aarogyamdiagnostics.in / Admin@123
echo   Run stop.bat anytime to stop all applications.
echo ============================================================
ping -n 3 127.0.0.1 >nul
endlocal
exit /b 0
