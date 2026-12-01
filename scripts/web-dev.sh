#!/usr/bin/env sh
# Dev-сервер веб-приложения с мгновенной перезагрузкой: http://localhost:5173
# С телефона в той же сети: http://<IP компьютера>:5173 (без установки и офлайна — для них нужен HTTPS).
set -eu
cd "$(dirname "$0")/.."
exec docker compose run --rm --service-ports web npm run dev
