# AETHEROS MASTER 58368 — Evidence 01: Root-Cause Analysis

## Defect A — False COMPLETED (assistant)

`_run_task_loop` Phase 8: `if task.state != TaskState.FAILED: COMPLETED`.
Consequences: empty plan (loop no-op, `task.result` = "0/0") → COMPLETED;
leftover `CREATED` steps (e.g. blocked on unknown deps — made *more*
reachable by the 58367 block-instead-of-crash fix) → COMPLETED with
`verified=False`; `_build_result.verified = all(...)` is vacuously `True`
on empty plans. Two compounding causes, not one: the blanket rule plus
the vacuous quantifier.

## Defect B — False COMPLETED (gateway)

`_process_task` Phase 6 ran `_update_task_state(task, COMPLETED)`
unconditionally *after* `_verify_results` — clobbering a FAILED verdict.
Additionally `_execute_plan` recorded step failure (`step.state=FAILED`,
`task.error`) but never marked the *task* FAILED, and the `RECOVERING`
retry path (`continue` without re-queue) strands steps that the old Phase 6
then reported as completed. The `_verify_results` step gate
(`result.verification.get("passed", True)`) is vacuous because
`verification` is a dict-of-dicts.

## Defect C — Lost task IDs (assistant wrappers only)

`execute()` returns `AssistantResult`, which had no `.id`; all four
`submit_*` wrappers read `handle.id if hasattr(...) else ""` → always `""`.
Caller could never correlate submission → `get_task` → result. Gateway
path cleared: `submit()` mints `Task(id=request.id)` once, returns it in
`TaskHandle`, retrievable via `get_task`/`get_task_handle`.

## Defect D — Dead phase-7 guard (assistant)

`if task.state == TaskState.EXECUTING` can never hold on the success path:
`_execute_plan` sets `OBSERVING`/`VERIFYING` per step and never restores
`EXECUTING`. So `_verify_results` (itself a `pass` no-op) never ran on
success — the guard protected nothing. Incorrect placement (condition
written against the pre-execution state, evaluated post-execution) plus an
unimplemented verifier.

## Fix strategy (root causes, not symptoms)

One terminal decision point per runtime (`_finalize_task`), an implemented
`_verify_results` (assistant), task-level FAILED marking on step failure
(gateway), cancellation bail in both execution loops (cancel was clobbered
by subsequent step transitions), `task_id` on the result envelope, and a
non-vacuous `verified` predicate. No new states, no second registry, no
policy bypass.
