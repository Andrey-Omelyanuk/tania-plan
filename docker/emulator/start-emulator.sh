#!/bin/sh
set -eu

export HOME=/root
export ANDROID_AVD_HOME=/root/.android/avd
export DISPLAY=:1

Xvfb :1 -screen 0 1280x1400x24 -dpi 320 -nolisten tcp &
XVFB_PID=$!

sleep 1

x11vnc -display :1 -forever -shared -nopw -listen 0.0.0.0 -rfbport 5900 -quiet &
VNC_PID=$!

websockify --web=/usr/share/novnc 6080 localhost:5900 >/tmp/novnc.log 2>&1 &
NOVNC_PID=$!

cleanup() {
    kill "$NOVNC_PID" "$VNC_PID" "$XVFB_PID" 2>/dev/null || true
}
trap cleanup INT TERM

/opt/android-sdk/platform-tools/adb start-server

echo "VNC:   vnc://localhost:5900"
echo "noVNC: http://localhost:6080/vnc.html?autoconnect=true&resize=scale"

exec /opt/android-sdk/emulator/emulator \
    -avd tania \
    -no-audio \
    -no-boot-anim \
    -gpu swiftshader_indirect \
    -accel off \
    -no-snapshot \
    -no-metrics \
    -memory 3072 \
    -cores 3 \
    -skin 720x1280 \
    -fixed-scale \
    -verbose
