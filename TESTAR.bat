@echo off
chcp 65001 >nul
title Banco API - Testes
cd /d "%~dp0"
echo ==========================================
echo   BANCO API - Testes automatizados
echo ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado. Instale a versao LTS em https://nodejs.org
  pause
  exit /b 1
)

if not exist node_modules\drizzle-orm (
  echo [ERRO] Dependencias nao instaladas. Execute INICIAR.bat uma vez primeiro.
  pause
  exit /b 1
)

if not exist node_modules\vitest (
  echo Instalando o Vitest...
  call npm install -D vitest
  if errorlevel 1 goto erro
)

if not exist drizzle (
  echo Gerando migrations...
  call npm run db:generate
  if errorlevel 1 goto erro
)

echo Rodando os testes - o banco usado e em memoria, seu banco.db nao e tocado.
echo.
call npm test
echo.
pause
exit /b 0

:erro
echo.
echo [ERRO] Algo deu errado. Copie a mensagem acima e envie ao Claude.
pause
exit /b 1
