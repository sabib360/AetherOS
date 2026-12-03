# AETHEROS MASTER 58367 — Evidence 07: Remaining Blockers & Next Actions

## Evidenced next-highest-value candidate (priority #2: truthful status)

During this investigation the following were read-verified but
deliberately left unfixed to keep the change minimal:

1. `PersonalAssistantRuntime._build_result` on an empty plan reports
   `completed` + `verified=True` ("Completed 0/0 steps"). Smallest action:
   return `failed`/`blocked` with `verified=False` when a task finishes
   with zero completed steps. Currently near-unreachable (planner always
   emits ≥1 step) — verify reachability before fixing.
2. Leftover `CREATED` steps (e.g. permanently blocked on unknown deps) still
   complete the task as `COMPLETED`. Smallest action: mark `PARTIAL` when
   steps remain uncompleted (assistant `TaskState.PARTIAL` exists but is
   never set).
3. Legacy `submit_chat`/`submit_voice`/`submit_jarvis`/`submit_automation`
   return `""` (`execute()` yields `AssistantResult`, which has no `.id`),
   breaking the request→task-ID evidence chain. Smallest action: attach the
   task ID to `AssistantResult`.
4. Assistant `_run_task_loop` phase-7 guard (`if task.state == EXECUTING`)
   is dead on the success path (`_execute_plan` leaves state `VERIFYING`)
   and `_verify_results` is a no-op. Smallest action: widen the guard +
   implement final verification, with tests.

## Tech debt noted

- `aetheros_assistant.Task` duplicates `aetheros_capability.models.Task`
  (superset states). Unifying them is a refactor, not a fix; not attempted.

## Unchanged external blockers (owner side, recorded once)

Live gateway + provider credentials, interactive mic + STT/TTS session,
git-checkout provenance for packaged rebuild.
