@echo off
setlocal
cd /d "%~dp0"
title Telmo Partilhas - Teste local
where node >nul 2>nul || goto nodeerror
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)" || goto nodeerror
echo A preparar a versao de testes. Aguarda...
call npm.cmd ci --no-fund --no-audit || goto fail
echo A verificar o Worker, o R2 e a D1 em modo de leitura...
node scripts/cloud-check.mjs || goto fail
echo Resumo guardado em estado-cloudflare.txt
call npm.cmd run db:migrate:local || goto fail
echo A abrir o site local. Mantem esta janela aberta.
node scripts/preview.mjs
if errorlevel 1 goto fail
exit /b 0
:nodeerror
echo Instala o Node.js 24 LTS ou mais recente e volta a abrir este ficheiro.
pause
exit /b 1
:fail
echo Nao foi possivel concluir a preparacao. Verifica a mensagem acima.
pause
exit /b 1
