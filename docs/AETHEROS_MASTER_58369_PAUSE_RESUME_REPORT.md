# AETHEROS MASTER 58369 — Pause/Resume Report (2026-10-12)

## 1. Confirmed defects

- **K-1 Pause ignored:** `_execute_plan` never read PAUSED (D1 output:
  `calls == ['a','b']`, state `verifying` on a PAUSED task).
- **K-2 Resume rebuilt + duplicated:** `resume`/`resume_task` launched the
  full pipeline (plan rebuild) with no owner check — second concurrent loop
  on the same task while the original was in-flight.
- **K-3 Mid-step clobber (assistant):** OBSERVING/VERIFYING markers
  overwrote a pause/cancel landing inside a tool call (caught by the new
  flight test, fixed mid-mission).

## 2. Root causes

No PAUSED gate in either loop; resume bound to the planning entry instead
of a continuation; no loop-ownership tracking anywhere; per-step task
transitions placed after the blocking call with no stop preservation.

## 3. Files changed

- `aetheros_assistant/__init__.py`: `_loop_threads`, `_launch_loop`,
  `_guarded_loop`, `_continue_task_loop`, resume-via-continuation with
  PAUSED rollback, tracked `_start_task_async`, PAUSED bail + mid-step
  stop save/restore in `_execute_plan`.
- `aetheros_capability/command_gateway.py`: same ownership trio,
  `_continue_task_loop`, `resume_task`-via-continuation with rollback,
  widened `pause_task`, PAUSED bail.
- `tests/capability/test_pause_resume.py`: 25 tests (2 production-loop
  thread tests, rest deterministic unit).
- Untouched: schedulers, completion, identity, planner, engine,
  permissions, renderer, config, deps.

## 4. Completion/no-op contract

Unchanged from 58368 (re-verified 30/30). Continuation feeds the same
`_finalize_task`; empty-plan and leftover rules apply identically on
resume.

## 5. Task-ID lifecycle

Unchanged; resume continues the same registered task object (pinned by
`get_task is task` + stable-ID assertions). No new registry.

## 6. Guard invariant

At most one live loop per task: `_launch_loop` refuses while the owner is
alive; refusal rolls back to PAUSED with False (never a silent queue);
ownership always released via `_guarded_loop` finally. FAILED keeps
precedence over a concurrent stop so real errors stay visible.

## 7. Verification

25 new pass (exit 0); 174 total with scheduler/integrity/adjacent (exit 0);
14/14 renderer H-1 suite (exit 0); `py_compile` clean; ruff 0 in changed
regions (2 pre-existing untouched-line errors). No live integration.

## 8. Limitations and blockers

Residual thread-timing windows (approve→start vs pause; cancel-vs-failure
precedence choice) need the credentialed live session. Pause during
pre-execution planning phases remains refused by design (no pausable state
there). Full Python suite not re-run (local change, adjacent green).

## 9. Next smallest action

Credentialed live-execution session covering pause-during-tool-call and
competing-resume timing on a real gateway loop; then pause/resume
observability (ack events already emitted; UI surfacing is renderer work).

## Overall status

`AETHEROS_PAUSE_RESUME_COMPLETE`
