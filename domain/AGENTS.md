# Domain

## Overview
Pure Kotlin implementation of the planner rules. This module knows nothing about Android, files, or UI.

## Boundaries
It does schedule tasks, compute progress and points, track elapsed/overtime minutes, complete and mark tasks, roll tasks over, filter periods, calculate statistics, apply templates, and build widget state.

It does not access the network, files, database, Android APIs, or Compose.

## Tech Stack
- Kotlin/JVM 17
- kotlinx-datetime
- JUnit 4

## Architecture
- `Model.kt` — task, importance, horizon, time entries, scheduling helpers.
- `TaskTree.kt` — parent/child traversal of arbitrary depth.
- `Progress.kt` — completion and time-based percentages.
- `Points.kt` — point formula and actual minutes.
- `Tracking.kt` — start/stop, elapsed and overtime calculations.
- `Completion.kt` — manual-time completion flow and "not done" state.
- `Rollover.kt` — moving unfinished tasks to later days.
- `Periods.kt` — day/week/month/year ranges and horizon filters.
- `DayTimeline.kt` — visible awake range, overlap lanes, moving a task.
- `Statistics.kt` — points, planned and actual time per period.
- `Templates.kt` — saving a task tree and applying it to a date.
- `Settings.kt` — global wake/sleep and per-day overrides.
- `WidgetState.kt` — current tasks and active trackings for the widget.

## Patterns
- Prefer pure functions and stateless objects.
- Pass clock values and time zones explicitly when behavior depends on "now".
- Tests are grouped by behavior area and have Russian backtick names copied from the story.
- Keep time arithmetic in this module; the app only passes epoch millis and a time zone.

## Non-Obvious Rules
- Progress for a parent is computed from its leaf descendants, never from the parent's own checkbox.
- In `BY_COMPLETION` mode a leaf is 0 or 100; a parent is the rounded share of completed leaves.
- In `BY_TIME` mode actual minutes include tracked and manually entered time; the result is capped at 100.
- A completed task always reports 100%, even in time mode.
- A task marked `notDone` contributes zero points and is excluded from statistics and rollover.
- Overlapping scheduled tasks are allowed; `DayTimeline` assigns lanes but does not shift other tasks.
- `rollOverTo` iterates day by day so a task missed for several days ends on today and stays marked `rolledOver`.

## Verification
- `./scripts/gradle.sh :domain:test` must pass.
- Tests live in `src/test/kotlin/com/taniaplan/domain/`.
- A new behavior point gets a new test named exactly like the point; existing tests are changed only when the story changes the behavior.
- No Android or file-system APIs are allowed in this module.

## Dependencies
- kotlinx-datetime
- Kotlin standard library
- JUnit 4 for tests
