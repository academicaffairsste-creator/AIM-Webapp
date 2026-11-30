@echo off
rem ============================================================
rem  StockWise - bam dup file nay de mo web tren localhost
rem  - Server dang chay  -> chi mo trinh duyet
rem  - Chua chay         -> bat server roi tu mo trinh duyet
rem  Dong cua so den nay = tat server.
rem ============================================================
chcp 65001 >nul
title StockWise - http://localhost:5173
cd /d "%~dp0"

set "URL=http://localhost:5173/"

rem 1) Server da chay chua? (co -> mo trinh duyet roi thoat)
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 '%URL%'; exit [int]($r.StatusCode -ne 200) } catch { exit 1 }"
if %errorlevel%==0 (
  echo StockWise dang chay - mo trinh duyet...
  start "" "%URL%"
  timeout /t 2 >nul
  exit /b 0
)

rem 2) Kiem tra Node.js
where npm >nul 2>nul
if errorlevel 1 (
  echo [LOI] Chua cai Node.js. Tai tai https://nodejs.org roi chay lai file nay.
  pause
  exit /b 1
)

rem 3) Lan dau: cai thu vien
if not exist "node_modules" (
  echo Lan dau chay - dang cai thu vien, vui long doi...
  call npm install
  if errorlevel 1 (
    echo [LOI] Cai thu vien that bai. Xem thong bao phia tren.
    pause
    exit /b 1
  )
)

rem 4) Bat server + tu mo trinh duyet khi san sang
echo.
echo  StockWise dang khoi dong tai %URL%
echo  Trinh duyet se tu mo. DE CUA SO NAY MO trong luc dung web.
echo  Muon tat: dong cua so nay (hoac bam Ctrl+C).
echo.
call npm run dev -- --port 5173 --strictPort --open
pause
