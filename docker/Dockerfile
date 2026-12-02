FROM thyrlian/android-sdk:latest

RUN yes | sdkmanager --licenses >/dev/null 2>&1 && \
    sdkmanager "platform-tools" "platforms;android-35" "build-tools;35.0.0" >/dev/null

RUN groupadd -g 1000 android 2>/dev/null || true; \
    useradd -u 1000 -g 1000 -m -s /bin/bash android 2>/dev/null || true; \
    mkdir -p /gradle-cache && chown -R 1000:1000 /gradle-cache; \
    mkdir -p /home/android/.android && chown -R 1000:1000 /home/android/.android; \
    mkdir -p /home/ubuntu/.android && chown -R 1000:1000 /home/ubuntu/.android

USER android
ENV HOME=/home/android
ENV GRADLE_USER_HOME=/gradle-cache
ENV ANDROID_HOME=/opt/android-sdk
ENV ANDROID_SDK_ROOT=/opt/android-sdk
WORKDIR /work
