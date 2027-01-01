@echo off
title LAN Defuse 2D App
cd /d "%~dp0"

echo === LAN DEFUSE 2D ===
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi!
  echo https://nodejs.org adresinden indirip kurun.
  pause
  exit /b 1
)

REM Bagimliliklari kontrol et
if not exist "node_modules" (
  echo Ilk calistirma: bagimliliklar yukleniyor...
  call npm install
  if errorlevel 1 (
    echo npm install basarisiz oldu.
    pause
    exit /b 1
  )
  echo.
  echo Bagimliliklar yuklendi.
  echo.
)

echo Uygulama baslatiliyor...
echo.

npx electron .
if errorlevel 1 (
  echo uygulama acilamadi. npm install calistirip tekrar deneyin.
  pause
)
