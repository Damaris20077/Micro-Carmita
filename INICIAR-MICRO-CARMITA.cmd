@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\iniciar-demo.ps1"
set "resultado=%errorlevel%"
if not "%resultado%"=="0" (
  echo.
  echo La aplicacion no pudo iniciarse. Revise los mensajes anteriores.
  pause
)
endlocal & exit /b %resultado%
