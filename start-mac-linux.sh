#!/usr/bin/env sh
# Запуск игры на macOS и Linux:  sh start-mac-linux.sh
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
    echo "Не найден Node.js. Установите версию 20 или новее с https://nodejs.org и запустите скрипт ещё раз."
    exit 1
fi

if [ ! -d node_modules ]; then
    echo "Устанавливаю зависимости, это займёт около минуты..."
    npm ci || exit 1
fi

echo "Игра откроется в браузере по адресу http://localhost:8080 (остановить: Ctrl+C)"
npm run dev -- --open
