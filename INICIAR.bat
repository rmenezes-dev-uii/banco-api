@echo off
chcp 65001 >nul
title Banco API
cd /d "%~dp0"
echo ==========================================
echo   BANCO API - Sistema Bancario
echo ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado.
  echo Instale a versao LTS em https://nodejs.org e execute este arquivo novamente.
  pause
  exit /b 1
)

echo [1/6] Verificando dependencias...
if not exist node_modules\drizzle-orm (
  echo Instalando banco de dados - pode levar alguns minutos...
  call npm install drizzle-orm better-sqlite3
  if errorlevel 1 goto erro
)
if not exist node_modules\fastify (
  echo Instalando servidor da API...
  call npm install fastify @fastify/jwt @fastify/swagger @fastify/swagger-ui
  if errorlevel 1 goto erro
)
if not exist node_modules\tsx (
  echo Instalando ferramentas de desenvolvimento...
  call npm install -D drizzle-kit tsx typescript @types/node @types/better-sqlite3
  if errorlevel 1 goto erro
)

if not exist drizzle (
  echo [2/6] Gerando migrations a partir do schema...
  call npm run db:generate
  if errorlevel 1 goto erro
) else (
  echo [2/6] Migrations ja geradas.
)

set NOVO=0
if not exist banco.db set NOVO=1

echo [3/6] Criando/atualizando o banco de dados...
call npm run db:migrate
if errorlevel 1 goto erro

if "%NOVO%"=="1" (
  echo [4/6] Carregando dados de demonstracao...
  call npm run db:seed
  if errorlevel 1 goto erro
) else (
  echo [4/6] Banco ja existe - dados mantidos. Para recomecar, use RESETAR.bat
)

echo [5/6] Garantindo o usuario administrador...
call npm run db:admin
if errorlevel 1 goto erro

echo.
echo [6/6] Iniciando a API...
call npm start

echo.
echo A API foi encerrada.
pause
exit /b 0

:erro
echo.
echo [ERRO] Algo deu errado. Copie a mensagem acima e envie ao Claude.
pause
exit /b 1
