@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Isso APAGA o banco de dados atual (banco.db).
set /p CONF=Digite S para confirmar:
if /i not "%CONF%"=="S" (
  echo Cancelado.
  pause
  exit /b 0
)
del /q banco.db banco.db-shm banco.db-wal 2>nul
call INICIAR.bat
