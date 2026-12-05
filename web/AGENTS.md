# Web

## Overview
The planner as an installable offline PWA: pure rules, persistence, and the React UI.

## Boundaries
It does render screens, keep `PlannerData` in IndexedDB, export/import the data file, apply the theme, and cache itself for offline use.

It never talks to a server: no fetch/XHR, no external fonts, scripts, or analytics. The service worker only precaches the app's own build output.

## Tech Stack
- TypeScript 5.9 strict, React 19, Vite 8, vite-plugin-pwa 2 (Workbox)
- Vitest 5 (`src/**/*.test.ts`), Playwright 1.65 (`e2e/*.spec.ts`)

## Architecture
- `src/domain/` — pure rules; `index.ts` re-exports everything. `dates.ts` holds the date math (ISO strings, `Intl` time zones).
- `src/data/serialization.ts` — reads/writes the planner JSON (storage and export file); unknown keys ignored, missing ones defaulted, so files from other app versions still load.
- `src/data/storage.ts` — `TextStorage` (IndexedDB in the app, memory in tests) and the persistent-storage request.
- `src/data/repository.ts` — `PlannerRepository`: in-memory state, mutations, ordered saves, export/import.
- `src/ui/App.tsx` — tabs, sheets, toasts; `src/ui/screens/*` — day, periods, templates, statistics, settings; `src/ui/dialogs/*` — task detail, editor, small dialogs.
- `src/ui/day/` — the day screen's views, picked by `settings.dayView`: vertical and horizontal `Timeline`, `ClockView` (waking hours as one circle, a list under it), and the long-press drag they share.
- `src/ui/backStack.ts` — maps the Android back gesture to closing the top sheet.
- `src/dev/seed.ts` — sample data built around the current moment; loaded only by the dev server via `/?seed`.
- `e2e/` — user scenarios against the production build; `scripts/` — icon and screenshot generators.

## Patterns
- Engines with several inputs take one args object (`TrackingEngine.stop({ sessions, sessionId, ... })`); enums are upper-case string unions (`'IMPORTANT'`, `'BY_TIME'`) stored as is in JSON.
- Mutations update memory synchronously and queue a save of that snapshot; `flush()` waits for saves.
- Buttons inside forms need `type="button"`; a default submit button saves the form.
- Styles are plain CSS with tokens on `:root`; dark theme via `prefers-color-scheme` or `data-theme` on `<html>`.

## Non-Obvious Rules
- Unreadable stored data is quarantined under a separate IndexedDB key before the app starts empty, so it is never overwritten.
- `newId()` falls back to `crypto.getRandomValues` because `randomUUID` is missing on plain-http LAN dev URLs.
- Dragging a timeline card or a clock arc needs a long press; a non-passive `touchmove` listener stops Chrome from scrolling meanwhile.
- `base: './'` keeps the build working under a sub-path (e.g. GitHub Pages).

## Verification
- `./scripts/verify.sh` (from the repo root) = `npm run verify`: `tsc`, `vitest run`, `vite build`, `playwright test`.
- `http://localhost:5173/?seed` replaces the dev server's data with the sample, the same at any time of day.
- E2E uses a fake clock (`page.clock`) at 2026-11-09 08:00 Europe/Moscow, so time slots are deterministic.
- `./scripts/web.sh node scripts/screenshots.mjs .cache/shots` renders every screen in both themes after a build.

## Dependencies
- `react`, `react-dom` at runtime; everything else is dev-only.
