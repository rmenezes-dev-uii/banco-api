@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Abrindo o Drizzle Studio - acesse o endereco que aparecer (normalmente https://local.drizzle.studio)
echo Feche esta janela para encerrar.
call npm run db:studio
pause
