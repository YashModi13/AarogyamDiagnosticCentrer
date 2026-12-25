@echo off
setlocal
title Aarogyam Full Stack Stopper

echo ============================================================
echo   Aarogyam Diagnostic Centre - Stopping All Applications
echo ============================================================
echo.

echo [1/3] Stopping Backend API (port 8081)...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8081 " ^| findstr LISTENING') do taskkill /F /T /PID %%a >nul 2>&1

echo [2/3] Stopping Unified Frontend App (port 4200)...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":4200 " ^| findstr LISTENING') do taskkill /F /T /PID %%a >nul 2>&1

echo [3/3] Closing console windows...
taskkill /F /T /FI "WINDOWTITLE eq Aarogyam Backend*" >nul 2>&1
taskkill /F /T /FI "WINDOWTITLE eq Aarogyam Frontend*" >nul 2>&1
taskkill /F /T /FI "WINDOWTITLE eq Select Aarogyam Backend*" >nul 2>&1
taskkill /F /T /FI "WINDOWTITLE eq Select Aarogyam Frontend*" >nul 2>&1

echo.
echo Done. Backend (8081) and Unified Web App (4200) stopped.
ping -n 2 127.0.0.1 >nul
endlocal
exit /b 0
