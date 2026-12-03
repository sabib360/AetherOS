# AETHEROS MASTER 58370 — Evidence 01: Event Flow & Contract

## Canonical emitter → renderer map (discovered, not invented)

| Emitter | Transport | Renderer consumer |
|---|---|---|
| `PersonalAssistantRuntime._emit_event` (`task.completed`, `verification.started`, `tool.started/completed`, `approval.required`, …) | none (in-process Python listeners) | none — by architecture |
| `cron/jobs.py` `pause/resume/trigger_job` via `web_server.py` `/api/cron/jobs/*` | `window.aetherosDesktop.api` (narrow validated bridge, no raw IPC) | Tasks view handlers, Cron overlay handlers, sidebar trigger; all apply the **returned job** to `$cronJobs` by id |
| `tui_gateway` session/stream events | WS JSON-RPC | chat/session surfaces (out of scope: no task pause/resume methods exist there) |

## Ack contract (backend, verified in `cron/jobs.py`)

`pause/resume/trigger_job` are unconditional state writes returning the
updated job (repeat-safe: re-pausing rewrites paused state; resume
recomputes next run). Every response carries authoritative state; errors
leave state untouched. The client defect class is therefore ack
**ordering**, not backend semantics.

## Gap L-1: single-slot busy marker (both surfaces)

`busyTaskId/busyJobId: string | null` with unconditional `finally { set…(null) }`:
row A in flight → row B action overwrites the slot → A's controls
re-enable mid-flight → same-row duplicate requests overlap → responses can
reorder → **stale ack wins**, showing the opposite of server truth for up
to 30s (controller poll interval). Fix: per-row `ReadonlySet` locks; a row
clears only its own key, so same-row requests serialize and out-of-order
acks become impossible within a surface. Cross-surface racing remains
inherent to the shared store (documented residual).

## Gap L-2: paused rows lost their resume control (Tasks view)

`getTaskRowActions` returned the literal `'pause'` slot while the render
gated on `actions.includes(pauseResumeAction(task.paused))` → for paused
rows it tested `'resume'`, a member the matrix never returns → **no
pause/resume button rendered: paused jobs could not be resumed from Tasks**
(overlay detail always renders its toggle — unaffected). Existing matrix
tests pinned each half separately, never the composition. Fix: the matrix
returns the resolved toggle (`pause`/`resume` via existing
`pauseResumeAction`, optional `paused` param — old callers unchanged);
render untouched.

## No-gap findings (evidence, no diff)

No optimistic updates; errors toast + preserve; delete uses filter (late
ack no-op, test-pinned); no event subscriptions in these flows (nothing to
leak); bridge unchanged (no new IPC); toasts derive from the requested
action on success only.
