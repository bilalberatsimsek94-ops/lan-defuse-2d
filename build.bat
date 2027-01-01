@echo off
title LAN Defuse 2D - Build
cd /d "%~dp0"

echo === LAN DEFUSE 2D - Uygulama Derleme ===
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi! https://nodejs.org adresinden indirip kurun.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Bagimliliklar yukleniyor...
  call npm install
  if errorlevel 1 (
    echo npm install basarisiz oldu.
    pause
    exit /b 1
  )
  echo.
)

echo Windows kurulum dosyasi olusturuluyor...
echo Bu islem 1-3 dakika surebilir.
echo.
call npm run build:win
if errorlevel 1 (
  echo Derleme basarisiz oldu.
  pause
  exit /b 1
)

echo.
echo ===== BASARILI =====
echo Kurulum dosyasi: dist\LAN Defuse 2D Setup *.exe
echo.
echo bunu itch.io'ya yukleyebilir veya arkadaslarina gonderebilirsin.
echo.
pause
