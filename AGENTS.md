# Tania Plan

## Overview
Offline day planner, shipped as an installable PWA: tasks on a day timeline, tracking, productivity points, week/month/year tasks, subtask trees, templates, and statistics. All data lives on the device.

## Boundaries
A single client-side application with no backend. It has no accounts, sync, reminders, streaks, or runtime network calls; the only network traffic is the browser fetching the app's own static files. Hosting is any static HTTPS host. The "Сейчас" home-screen widget is not part of the PWA: Android does not support widgets for PWAs, and the user dropped it.

## Tech Stack
- TypeScript 5.9 (strict), React 19, Vite 8
- vite-plugin-pwa 2 (Workbox `generateSW`) for the manifest and the offline service worker
- IndexedDB for storage; no date library (ISO date strings + `Intl` for time zones)
- Vitest 5 for rules and data tests, Playwright 1.65 (Chromium, Pixel 7 profile) for e2e
- Docker image `mcr.microsoft.com/playwright:v1.65.1-noble` as the only toolchain

## Architecture
- `web/src/domain/` — pure rules: task model, progress, points, tracking math, completion, rollover, periods with their calendars and day tiles, timeline lanes, the waking-hours clock, statistics, templates.
- `web/src/data/` — JSON (de)serialization of the stored document and the export file, IndexedDB storage, `PlannerRepository` with all mutations.
- `web/src/ui/` — React screens, sheets, styles; `web/e2e/` — Playwright scenarios.
- `stories/` — intent log; the current story is `stories/2026-11-09-task-planner.md` (its widget points are dropped in the PWA).

## Patterns
- A behavior point from a story becomes a test whose name repeats the point (Russian test names in Vitest/Playwright).
- Domain logic is pure and clock/time-zone injectable; the repository orchestrates persistence.
- UI reads `PlannerData` through `useSyncExternalStore`; every mutation goes through `PlannerRepository`.
- Comments explain "why", not "what".
- "Показать" результат пользователю значит закоммитить все изменения и запушить в `main`: GitHub Actions сам проверит и выложит `web/` на GitHub Pages. Локальный dev-сервер для показа не поднимаем.

## Non-Obvious Rules
- Offline operation and "no requests except own files" are tested product rules (`web/e2e/pwa.spec.ts`).
- Points are `minutes × importance coefficient`: important 2, normal 1, unimportant 0.5.
- Progress defaults to counting completed leaf tasks. The alternative mode uses actual minutes over planned minutes and is capped at 100%.
- A task marked "не выполнена" earns no points and never rolls over.
- Rollover moves unfinished tasks one day at a time through every missed day up to today.
- Tasks may overlap; moving one task changes only its start minute.
- Browser storage is per origin: changing the hosting address starts with empty data. Export/import in Settings is the way to move data.
- Builds run only inside Docker; do not install Node or browsers on the host.

## Verification
- `./scripts/verify.sh` runs typecheck, Vitest, the production build, and Playwright inside Docker. A green run is required before committing.
- `./scripts/web-dev.sh` serves the app with hot reload at http://localhost:5173; http://localhost:5173/?seed replaces its data with test data anchored to the current moment.
- Every story behavior point maps to a test named exactly like the point.

## Dependencies
- Docker Engine with Compose (build and verification only)
- No runtime external services or network dependencies.
