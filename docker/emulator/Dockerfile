FROM tania-plan-android:latest

USER root
ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
        xvfb \
        x11vnc \
        novnc \
        websockify \
        x11-utils \
        imagemagick \
        procps \
        libpulse0 \
    && rm -rf /var/lib/apt/lists/*

RUN yes | sdkmanager --licenses >/dev/null 2>&1 && \
    sdkmanager "emulator" "system-images;android-30;default;x86_64" >/dev/null

ENV HOME=/root
ENV ANDROID_AVD_HOME=/root/.android/avd

RUN mkdir -p /root/.android/avd && \
    (test -f /root/.android/avd/tania.ini || (echo no | avdmanager create avd -n tania -k "system-images;android-30;default;x86_64" --device pixel_5)) && \
    printf '%s\n' \
        'hw.ramSize=2048' \
        'vm.heapSize=256' \
        'disk.dataPartition.size=2G' \
        'hw.audioInput=no' \
        'hw.audioOutput=no' \
        'hw.keyboard=yes' \
        'fastboot.forceColdBoot=yes' \
        'fastboot.forceFastBoot=no' \
        'hw.gpu.enabled=yes' \
        'hw.gpu.mode=swiftshader_indirect' \
        >> /root/.android/avd/tania.avd/config.ini

COPY start-emulator.sh /usr/local/bin/start-emulator.sh
RUN chmod +x /usr/local/bin/start-emulator.sh

EXPOSE 5900 6080 5554 5037

CMD ["/usr/local/bin/start-emulator.sh"]
