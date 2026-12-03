# AETHEROS MASTER 58368 — Evidence 02: Implementation Diff

## `aetheros_assistant/__init__.py`

1. `AssistantResult.task_id: str = ""` appended (positional construction
   compatible) — canonical ID travels in the result envelope.
2. `execute()` background path and `_build_result()` populate
   `task_id=task.id`; `_build_result.verified` gains `bool(task.plan)`
   guard against vacuous truth.
3. `_run_task_loop` Phases 7+8 replaced by `self._finalize_task(task)`
   (removes the dead `== EXECUTING` guard and blanket-COMPLETED rule).
4. New `_finalize_task()`: preserves FAILED/CANCELLED/WAITING_FOR_APPROVAL/
   PAUSED/COMPLETED; otherwise enters VERIFYING, runs `_verify_results`,
   and fails loudly if verification does not resolve. Contract in docstring.
5. `_verify_results()` implemented: empty plan → FAILED ("no executable
   steps"); FAILED step → FAILED (first error kept); failed check on a
   COMPLETED step → FAILED; leftover unfinished steps → PARTIAL; else
   COMPLETED.
6. `_execute_plan` loop bails on `task.state == CANCELLED` (cancellation no
   longer clobbered by step transitions).
7. `submit_chat/voice/jarvis/automation` return `handle.task_id` with
   "Returns the canonical task ID" docstrings.

## `aetheros_capability/command_gateway.py`

1. `_process_task` Phase 6 replaced by `self._finalize_task(task)`
   (removes unconditional-COMPLETED clobber of FAILED).
2. New `_finalize_task()`: preserves FAILED/CANCELLED/WAITING_FOR_APPROVAL/
   PAUSED; COMPLETED only for non-empty, fully-COMPLETED, cleanly-verified
   plans; otherwise FAILED with honest error (`models.TaskState` has no
   PARTIAL — documented choice, no new states). Uses `_update_task_state`
   so handles stay in sync.
3. `_execute_plan`: marks task FAILED on unrecovered step failure; loop
   bails on CANCELLED.
4. `_verify_results` (collector role) unchanged; terminal authority now
   single-sourced in `_finalize_task`.

## `tests/capability/test_task_status_integrity.py` (new, 30 tests)

Contract, identity, finalize-guard, execute-plan, and gateway suites —
see 03_REGRESSION_TESTS.md.

## Deliberately untouched

Planner, execution engine, permission model, delegation, memory, renderer/
Electron/IPC, packaging, config, dependencies, 58367 scheduler logic.
