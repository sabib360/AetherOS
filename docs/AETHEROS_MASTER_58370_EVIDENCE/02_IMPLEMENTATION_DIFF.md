# AETHEROS MASTER 58370 — Evidence 02: Implementation Diff

## `apps/desktop/src/app/tasks/index.tsx`

1. `busyTaskId: string | null` → `busyTaskIds: ReadonlySet<string>` with
   `markTaskBusy`/`clearTaskBusy` (own-key set/delete); three `disabled`
   checks → `.has(task.id)`; handlers mark/clear own id.
2. `getTaskRowActions`: optional `paused` param; live cron rows return
   `[pauseResumeAction(paused === true), 'trigger', 'view', 'delete']`
   (was always `'pause'`). Old callers (no `paused`) resolve identically.

## `apps/desktop/src/app/cron/index.tsx`

1. `busyJobId: null | string` → `busyJobIds: ReadonlySet<string>` with
   `markJobBusy`/`clearJobBusy`; handlers + detail `busy` prop use
   own-key semantics. No handler logic, bridge, or store changes.

## Tests

- New `app/tasks/tasks-ack-ordering.test.tsx` (3 render tests, jsdom +
  testing-library, mocked `@/aetheros`, seeded `$cronJobs`): cross-row
  busy isolation + out-of-order ack application; rejection preserves;
  late ack after external removal cannot resurrect.
- `app/tasks/tasks-partition.test.ts`: +2 unit pins (paused → resume
  slot; unpaused → pause slot). Existing assertions untouched.

## Untouched

Python runtimes, tui_gateway, preload/IPC, backend cron, stores, H-1
guard, scheduler/completion/identity logic, unrelated UI.
