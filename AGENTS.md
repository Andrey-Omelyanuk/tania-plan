# Tania Plan

## Overview
Offline Android planner: tasks on a day timeline, tracking, productivity points, week/month/year tasks, subtask trees, templates, statistics, and a "Сейчас" widget. All data lives on the phone.

## Boundaries
This project is a single Android application with no backend. It does not have accounts, sync, network calls, reminders, backups, or streak features.

## Tech Stack
- Kotlin 2.0.21, Jetpack Compose Material 3
- Android Gradle Plugin 8.8.2, Gradle 8.10.2, JDK 17
- compileSdk/targetSdk 35, minSdk 26
- kotlinx-datetime, kotlinx-serialization-json
- JUnit 4 for JVM tests
- Docker for the build environment (no host JDK/Android SDK installation)

## Architecture
- `domain/` — pure Kotlin rules: task model, progress, points, tracking math, completion, rollover, periods, statistics, templates, widget state.
- `app/` — Android application: Compose UI, local JSON persistence, settings, widget.
- `docker/` and `docker-compose.yml` — isolated build environment.
- `stories/` — intent log; the current story is `stories/2026-11-09-task-planner.md`.

## Patterns
- A behavior point from a story becomes a JUnit test whose name repeats the point.
- Domain logic is pure and time-zone/clock injectable; the app repository orchestrates persistence.
- UI observes `PlannerData` through a `StateFlow`; mutations go through `PlannerRepository`.
- Comments explain "why", not "what".

## Non-Obvious Rules
- The app has no `INTERNET` permission; offline operation is a tested product rule.
- Points are `minutes × importance coefficient`: important 2, normal 1, unimportant 0.5.
- Progress defaults to counting completed leaf tasks. The alternative mode uses actual minutes over planned minutes and is capped at 100%.
- A task marked "не выполнена" earns no points and never rolls over.
- Rollover moves unfinished tasks one day at a time through every missed day up to today.
- Tasks may overlap; moving one task changes only its start minute.
- Builds run only inside Docker; do not install the Android SDK or JDK on the host.

## Verification
- `./scripts/verify.sh` runs `:domain:test` and `:app:testDebugUnitTest` inside Docker. A green run is required before committing.
- `./scripts/gradle.sh :app:assembleDebug` compiles resources and UI and produces `app/build/outputs/apk/debug/app-debug.apk`.
- Every story behavior point must map to a JUnit test named exactly like the point (Russian backtick names on the JVM).
- The environment has no emulator, so UI is compile-verified; behavior is covered by domain/state/persistence tests.

## Dependencies
- Docker Engine with Compose (build and verification only)
- No runtime external services or network dependencies.
