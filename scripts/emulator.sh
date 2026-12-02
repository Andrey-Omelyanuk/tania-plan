#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."

command="${1:-up}"
if [ "$#" -gt 0 ]; then
    shift
fi

case "$command" in
    build)
        docker compose build android
        docker compose build emulator
        ;;
    up)
        if ! docker image inspect tania-plan-emulator:latest >/dev/null 2>&1; then
            echo "Образ эмулятора ещё не собран. Сначала: ./scripts/emulator.sh build" >&2
            exit 1
        fi
        docker compose up -d emulator
        echo "noVNC: http://localhost:6080/vnc.html?autoconnect=true&resize=scale"
        echo "VNC:   localhost:5900"
        ;;
    down)
        docker compose exec -T emulator /opt/android-sdk/platform-tools/adb emu kill >/dev/null 2>&1 || true
        docker compose rm -sf emulator
        ;;
    logs)
        docker compose logs -f emulator
        ;;
    adb)
        docker compose exec -T emulator /opt/android-sdk/platform-tools/adb "$@"
        ;;
    install)
        if [ ! -f app/build/outputs/apk/debug/app-debug.apk ]; then
            echo "Нет APK. Сначала: ./scripts/gradle.sh :app:assembleDebug" >&2
            exit 1
        fi
        docker compose exec -T emulator /opt/android-sdk/platform-tools/adb \
            install -r /work/app/build/outputs/apk/debug/app-debug.apk
        docker compose exec -T emulator /opt/android-sdk/platform-tools/adb \
            shell am start -W -n com.taniaplan.app/.MainActivity
        ;;
    wait)
        echo "Жду загрузки эмулятора. С KVM обычно меньше минуты."
        attempts=0
        while :; do
            booted="$(docker compose exec -T emulator /opt/android-sdk/platform-tools/adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)"
            package_service="$(docker compose exec -T emulator /opt/android-sdk/platform-tools/adb shell service check package 2>/dev/null | tr -d '\r' || true)"
            if [ "$booted" = "1" ] && echo "$package_service" | grep -q "found"; then
                echo "Эмулятор загружен. Отключаю лишние сервисы, чтобы не мешали."
                docker compose exec -T emulator /opt/android-sdk/platform-tools/adb shell \
                    settings put global hide_error_dialogs 1 >/dev/null 2>&1 || true
                for setting in window_animation_scale transition_animation_scale animator_duration_scale; do
                    docker compose exec -T emulator /opt/android-sdk/platform-tools/adb shell \
                        settings put global "$setting" 0 >/dev/null 2>&1 || true
                done
                docker compose exec -T emulator /opt/android-sdk/platform-tools/adb shell \
                    svc wifi disable >/dev/null 2>&1 || true
                docker compose exec -T emulator /opt/android-sdk/platform-tools/adb shell \
                    svc bluetooth disable >/dev/null 2>&1 || true
                # 720x1280 при 440 dpi — это всего 262 dp по ширине; на телефонах 360–393 dp.
                docker compose exec -T emulator /opt/android-sdk/platform-tools/adb shell \
                    wm density 320 >/dev/null 2>&1 || true
                docker compose exec -T emulator /opt/android-sdk/platform-tools/adb shell \
                    pm disable-user --user 0 com.android.phone >/dev/null 2>&1 || true
                docker compose exec -T emulator /opt/android-sdk/platform-tools/adb shell \
                    am force-stop com.android.systemui >/dev/null 2>&1 || true
                echo "Эмулятор готов."
                break
            fi
            attempts=$((attempts + 1))
            if [ "$attempts" -ge 180 ]; then
                echo "Эмулятор не загрузился за 15 минут. Смотри ./scripts/emulator.sh logs" >&2
                exit 1
            fi
            sleep 5
        done
        ;;
    screenshot)
        docker compose exec -T emulator sh -c 'import -display :1 -window root /tmp/emulator.png'
        container="$(docker compose ps -q emulator)"
        docker cp "$container":/tmp/emulator.png ./emulator.png
        echo "Скриншот: emulator.png"
        ;;
    reset)
        "$0" down
        docker volume rm tania-plan_emulator-home >/dev/null 2>&1 || true
        echo "Данные эмулятора удалены."
        ;;
    *)
        echo "usage: $0 {build|up|down|logs|wait|install|adb|screenshot|reset} [args...]" >&2
        exit 1
        ;;
esac
