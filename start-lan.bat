@echo off
title LAN Defuse 2D
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. Lutfen https://nodejs.org adresinden kurun.
  pause
  exit /b 1
)
echo.
echo === LAN DEFUSE 2D ===
echo.
echo Sunucu baslatiliyor...
echo Ayagindaki oyuncular http://192.168.x.x:3000 adresinden baglanabilir.
echo IP adresin konsolda gorunecek.
echo.
node server.js
pause
