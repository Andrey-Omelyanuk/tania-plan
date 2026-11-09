#!/usr/bin/env sh
set -eu
exec docker compose run --rm -T android ./gradlew :domain:test :app:testDebugUnitTest
