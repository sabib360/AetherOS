# AETHEROS MASTER 58369 — Evidence 01: Re-entry Root Cause

## Root causes (one per defect class)

1. **Loop ignored PAUSED.** Both `_execute_plan` loops gated only on
   `can_execute_next()` (+58368 CANCELLED bail). `pause()` flipped a state
   flag nothing read — work continued and step transitions overwrote PAUSED.
2. **Resume restarted instead of continuing.** Assistant `resume()` and
   gateway `resume_task()` launched the full pipeline entry
   (`_run_task_loop` / `_process_task`), whose planning phase rebuilds
   `task.plan` from scratch — wiping completed-step history and repeating
   finished work.
3. **No single-execution owner.** Neither runtime tracked live loop threads,
   so a resume issued while the original loop was still inside a tool call
   started a second concurrent loop for the same task (duplicate work,
   conflicting writes, clobbered states).
4. **Mid-step transitions clobber stops (assistant only).** The per-step
   `task.state = OBSERVING/VERIFYING` markers overwrote a PAUSED/CANCELLED
   set during the blocking engine call; the loop-top bail then never saw
   the request. (Gateway loop sets no per-step task states, so it was
   immune — verified by inspection, no change needed there.)

## Invariant mapping

Single owner → `_loop_threads` + `_launch_loop` refusal + rollback;
identity → same task object continued, never recreated; continuity →
`_continue_task_loop` reuses preserved step states (COMPLETED steps
unschedulable by the 58367 ID-map logic); no skipped work → CREATED steps
still schedule; idempotent controls → bool returns, second pause/resume
refused; cancellation precedence → CANCELLED bail + mid-step restore +
cancel-during-pause tested; terminal protection → resume/pause refused on
COMPLETED/FAILED/CANCELLED; awaited transition → refusal (not silent
queuing) while owner alive, rollback restores PAUSED; failure transparency
→ FAILED step keeps FAILED over a concurrent stop so the error stays
visible; backward compat → no signature, state, dataclass, or persistence
changes (all additions are new methods/fields with defaults).
