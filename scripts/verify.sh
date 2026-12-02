#!/usr/bin/env sh
# Полная проверка веб-приложения в Docker: типы, Vitest, сборка, Playwright.
set -eu
cd "$(dirname "$0")/.."
exec docker compose run --rm -T web sh -c '[ -d node_modules ] || npm ci --no-audit --no-fund; npm run verify'
