#!/usr/bin/env sh
# Запускает команду в Docker-окружении веб-приложения: ./scripts/web.sh npm test
set -eu
cd "$(dirname "$0")/.."
exec docker compose run --rm -T web "$@"
