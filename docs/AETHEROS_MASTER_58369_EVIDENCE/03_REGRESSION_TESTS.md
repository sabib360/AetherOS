# AETHEROS MASTER 58369 — Evidence 03: Regression Tests

New: `tests/capability/test_pause_resume.py` — 25 tests.

| Matrix item | Test(s) | Evidence level |
|---|---|---|
| Pause-while-running → resume once | `test_pause_flight_refuse_bail_resume_continuity` | **production-loop** (worker thread + events) |
| Repeated resume, same paused task | `test_double_resume_launches_single_loop` (+ gateway mirror) | state-machine unit (stubbed launcher) |
| Repeated pause | `test_pause_acknowledged_and_idempotent` (+ gateway) | unit |
| Pause → cancel | `test_cancel_during_pause_then_resume_refused` (+ gateway) | unit + direct `_execute_plan`/`_finalize_task` drive |
| Cancel just before resume | same as above (CANCELLED at resume time → False) | unit |
| Resume vs terminal | `test_resume_refused_unless_paused`, `test_terminal_states_reject_pause`, `test_failed_task_cannot_pause_or_resume` (+ gateway param) | unit |
| ID + history preserved | assertions in double-resume + flight test (`get_task is task`, `calls == ["a","b"]`) | unit + production-loop |
| Resume after step failure | `test_failed_task_cannot_pause_or_resume` (FAILED unpausable by contract) | unit |
| Competing resumes | refused-resume branch of flight test (owner alive → False) + `test_launch_loop_refuses_second_live_loop` | **production-loop** |
| Multi-step ID deps across resume | flight test plan B-depends-on-A; `test_continue_task_loop_preserves_and_completes` | production-loop + direct drive |
| H-1 | renderer suite re-run (below), no Python dup | vitest, real |
| 58368 cancel/terminal | re-ran `test_task_status_integrity.py` unchanged 30/30 | real |
| 58367 deps (items 11–13) | re-ran `test_task_step_scheduling.py` unchanged 19/19 | real |
| H-1 (item 14) | `command-gateway.test.ts` 14/14 incl. 4 busy-guard tests | vitest, real |

Pre-fix red evidence: D1 behavioral output (`calls == ['a','b']`, state
`verifying` on a PAUSED task) recorded in 00; refusal/rollback/continuation
tests target methods and branches that did not exist pre-fix.
