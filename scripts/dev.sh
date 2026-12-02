#!/usr/bin/env sh
# Пересобирает APK при изменении исходников и сразу переустанавливает его в эмулятор.
# Запускать при поднятом эмуляторе: ./scripts/emulator.sh up && ./scripts/emulator.sh wait
set -eu
cd "$(dirname "$0")/.."

if [ -z "$(docker compose ps -q --status running emulator)" ]; then
    echo "Эмулятор не запущен. Сначала: ./scripts/emulator.sh up && ./scripts/emulator.sh wait" >&2
    exit 1
fi

stamp="${TMPDIR:-/tmp}/tania-plan-dev.stamp"
touch "$stamp"

echo "Слежу за изменениями в app/src и domain/src. Ctrl-C — выход."
while :; do
    sleep 2
    changed="$(find app/src domain/src -type f -newer "$stamp" -print -quit)"
    [ -n "$changed" ] || continue
    touch "$stamp"

    echo ">> Изменилось: $changed"
    if docker compose run --rm -T android ./gradlew -q :app:assembleDebug; then
        ./scripts/emulator.sh install
    else
        # Ошибку компиляции показываем один раз и ждём следующего сохранения.
        echo "!! Сборка упала. Правьте код, я попробую снова." >&2
    fi
done
