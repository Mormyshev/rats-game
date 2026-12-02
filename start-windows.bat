@echo off
chcp 65001 >nul
title Хвостатый маршрут
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo Не найден Node.js. Установите версию 20 или новее с https://nodejs.org и запустите файл ещё раз.
    pause
    exit /b 1
)

if not exist node_modules (
    echo Устанавливаю зависимости, это займёт около минуты...
    call npm ci
    if errorlevel 1 (
        echo Не удалось установить зависимости.
        pause
        exit /b 1
    )
)

echo.
echo Игра откроется в браузере по адресу http://localhost:8080
echo Чтобы остановить игру, закройте это окно.
echo.
call npm run dev -- --open
pause
