# App

## Overview
Android shell for the planner: Compose UI, local JSON storage, theme settings, and the "Сейчас" home-screen widget.

## Boundaries
It does render screens, collect UI state, persist `PlannerData` to a local file, wire widget actions, and apply the selected theme.

It does not implement planning rules (those live in `:domain`) and never talks to a server or the network.

## Tech Stack
- Kotlin 2.0.21, Jetpack Compose Material 3
- Android SDK 35, minSdk 26
- kotlinx-serialization-json for local persistence
- kotlinx-datetime for dates and times
- Android `RemoteViews` widget

## Architecture
- `data/PlannerData.kt` — in-memory application state.
- `data/Dto.kt` — serializable DTOs and mappers.
- `data/PlannerStore.kt` — atomic JSON file load/save.
- `data/PlannerRepository.kt` — `PlannerRepository` contract and file-backed implementation.
- `ui/PlannerApp.kt` — navigation, dialogs, and screen wiring.
- `ui/*Screen.kt` — day timeline, periods, templates, statistics, settings.
- `ui/TaskDetailDialog.kt`, `ui/TaskEditorDialog.kt`, `ui/*Dialog.kt` — task flows.
- `ui/Theme.kt` — light/dark/system Material theme.
- `widget/` — widget provider, action receiver, action handler.
- `MainActivity.kt` — Compose host and widget deep-link handling.

## Patterns
- Mutations go through `PlannerRepository`; screens receive callbacks, not the repository.
- The repository persists synchronously after each mutation so a killed process does not lose changes.
- IDs are UUID strings; timestamps come from the repository clock.
- Widget actions are explicit broadcasts handled by `WidgetActionReceiver`.
- UI text is Russian; the app is a personal planner.

## Non-Obvious Rules
- The manifest intentionally has no `INTERNET` permission. `OfflineTest` enforces this.
- `PlannerStore` writes to a temporary file and renames it; this avoids a half-written JSON file.
- Active tracking sessions are persisted, so elapsed time continues after the app is closed.
- The widget rebuilds its rows from `WidgetStateBuilder`; it never computes times itself.
- Theme and progress mode live in `PlannerSettings` and therefore persist with the same JSON file.
- Tapping a widget row starts `MainActivity` with `EXTRA_OPEN_TASK_ID`; `onNewIntent` updates the state.

## Verification
- `./scripts/gradle.sh :app:testDebugUnitTest` runs JVM tests for the store, offline manifest, and widget actions.
- Persistence tests reload a new `PlannerStore` from the same file to simulate a restart.
- `./scripts/gradle.sh :app:assembleDebug` must compile the Compose UI and package resources.
- There is no emulator in this environment; UI behavior is compile-verified and domain/state tested.

## Dependencies
- `:domain`
- AndroidX Compose BOM, Material 3, activity-compose, lifecycle-viewmodel-compose
- kotlinx-serialization-json, kotlinx-datetime, kotlinx-coroutines-android
- Android SDK 35 and Docker build image
