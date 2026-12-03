# AETHEROS MASTER 58369 — Evidence 00: Scope & Baseline

## Baseline read before editing

- `AETHEROS_MASTER_58368_STATUS_INTEGRITY_REPORT.md` (`COMPLETE`): pause/
  resume thread re-entry + mid-loop PAUSED honoring recorded as the next
  cheapest code-level target, pending a deterministic harness.
- `AETHEROS_MASTER_58368_EVIDENCE/00–05`, Fix Ledger tail (58368 entry),
  `AETHEROS_MASTER_58367_EXECUTION_REPORT.md` + evidence.
- Current source: assistant `pause/resume/_execute_plan/_finalize_task`
  (post-58368, with CANCELLED bail) and gateway `pause_task/resume_task/
  _execute_plan/_finalize_task`.
- Existing tests: `test_task_step_scheduling.py` (19), 
  `test_task_status_integrity.py` (30), automation lifecycle/orchestrator,
  renderer `command-gateway.test.ts` (H-1 busy guard).

## Harness verdict (§2): adequate — no redesign needed

Pause/resume is exercisable deterministically below the tool boundary:
uninitialized `PersonalAssistantRuntime({})` / `CommandGateway({...})`
plus a stub engine needs no credentials, gateway, or hardware; worker
threads synchronize via `threading.Event` (timeouts only bound failure).
Full `_run_task_loop`/`_process_task` planning paths are untestable without
init, but pause can only engage in EXECUTING/OBSERVING/VERIFYING — all
inside or after `_execute_plan` — so the harness covers every pausable
state. No new seam beyond the fix itself was required.

## Gaps demonstrated (not assumed)

- **D1 (behavioral, pre-fix output recorded):** with task PAUSED,
  assistant `_execute_plan` ran all remaining steps (`calls == ['a','b']`)
  and clobbered PAUSED → `verifying`. Pause was label-only.
- **D2 (structural):** `resume()` launched a full `_run_task_loop`
  (Phase-3 plan rebuild) with no owner check — a resume while the original
  loop was in-flight started a second concurrent loop doing duplicate work.
- **D3 (found by the new flight test):** per-step OBSERVING/VERIFYING task
  transitions clobber a pause/cancel that lands mid-step; loop-top bail
  alone is insufficient.
- Gateway `resume_task` shared the D2 rebuild defect; gateway
  `pause_task` accepted only EXECUTING (narrower than the assistant).

## Permanently closed items preserved

58367 I-1, H-1, 58368 J-1/J-2/J-3: no files outside pause/resume/loop
ownership touched; scheduler, completion, identity, and guard logic
unchanged (re-verified by re-running their suites).
