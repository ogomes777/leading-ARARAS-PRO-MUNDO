@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js 24 para rodar o teste local.
  pause
  exit /b 1
)
set "ARARAS_LOCAL_SITE=1"
echo Abra http://127.0.0.1:4173/#cardapio e http://127.0.0.1:4173/painel no navegador.
node server.mjs
pause
