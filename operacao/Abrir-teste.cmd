@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js 20 ou superior para rodar o teste local.
  pause
  exit /b 1
)
echo Abra http://127.0.0.1:4173 http://127.0.0.1:4173/pdv e http://127.0.0.1:4173/painel no navegador.
node server.mjs
pause
