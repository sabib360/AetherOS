# AETHEROS MASTER 58369 — Evidence 02: Implementation Diff

## `aetheros_assistant/__init__.py`

1. `__init__`: new `self._loop_threads: Dict[str, threading.Thread]`.
2. New `_launch_loop(task, entry) -> Optional[Thread]`: registers + starts
   a daemon `_guarded_loop`, or returns None when a loop is alive.
3. New `_guarded_loop(task, entry)`: runs entry, always releases ownership
   (identity-checked delete).
4. New `_continue_task_loop(task)`: EXECUTING → `_execute_plan` (existing
   plan, no rebuild) → `_finalize_task`; exception → FAILED; finally
   records + emits (mirrors `_run_task_loop` tail).
5. `resume()`: PAUSED-gated; on refused launch rolls state back to PAUSED
   and returns False (documented).
6. `_start_task_async()` routes through `_launch_loop` (same behavior +
   tracked; return ignored by existing callers).
7. `_execute_plan`: loop bails on PAUSED (added to 58368 CANCELLED bail);
   new mid-step `stop_state` save/restore so OBSERVING/VERIFYING markers
   cannot clobber an external stop (FAILED keeps precedence for error
   visibility).

## `aetheros_capability/command_gateway.py`

1. `__init__`: new `self._loop_threads`.
2. New `_launch_loop` / `_guarded_loop` (same semantics; handle-synced
   states untouched).
3. New `_continue_task_loop`: EXECUTING → `_execute_plan` → VERIFYING →
   `_verify_results` → `_finalize_task` (same phase shape as
   `_process_task`, minus planning); exception → FAILED; finally
   timestamps + persists.
4. `resume_task()`: continuation launch with PAUSED rollback on refusal
   (was: full `_process_task` re-run).
5. `pause_task()`: accepts EXECUTING/OBSERVING/VERIFYING (was EXECUTING
   only — matches assistant).
6. `_execute_plan`: PAUSED bail added; FAILED marking from 58368 kept.

## `tests/capability/test_pause_resume.py` (new, 25 tests)

See 03_REGRESSION_TESTS.md. Stdlib + pytest + threading only.

## Untouched

Schedulers, completion predicates, identity envelope, planner, engine,
permissions, delegation, memory, renderer/Electron/IPC, config, deps.
