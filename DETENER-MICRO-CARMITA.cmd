@echo off
setlocal
cd /d "%~dp0"
if not exist .env.demo (
  echo No existe una instalacion de demostracion.
  pause
  exit /b 1
)
docker compose --project-name micro-carmita-v2-demo --env-file .env.demo -f compose.yaml down
set "resultado=%errorlevel%"
if not "%resultado%"=="0" (
  echo No se pudo detener. Compruebe que Docker Desktop este funcionando.
  pause
)
endlocal & exit /b %resultado%
