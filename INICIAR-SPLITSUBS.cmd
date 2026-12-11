@echo off
setlocal
cd /d "%~dp0"
if not exist "node_modules\expo\package.json" (
  echo Faltan las dependencias de SplitSubs. Ejecuta npm install en esta carpeta.
  pause
  exit /b 1
)
echo Iniciando SplitSubs. Deja esta ventana abierta y escanea el QR con tu iPhone.
call npm start -- --clear
if errorlevel 1 (
  echo No se pudo iniciar SplitSubs. Copia el mensaje de error para revisarlo.
  pause
)
endlocal
