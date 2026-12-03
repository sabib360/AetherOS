# AETHEROS MASTER 58368 — Evidence 03: Regression Tests

New: `tests/capability/test_task_status_integrity.py` — 30 tests, zero
mocks of the behavior under test (stubs only at execution/tool and
pipeline boundaries, documented in-file). Real `Task`/`TaskStep`/runtime/
gateway objects throughout; hermetic (no creds, network, mic, gateway).

| Matrix item | Test(s) |
|---|---|
| 1. Empty plan cannot false-complete | `test_empty_plan_cannot_complete` (assistant), `test_empty_plan_fails_not_completes` (gateway) |
| 2. Unfinished required step ≠ COMPLETED | `test_leftover_unfinished_step_is_partial_not_completed`, `test_leftover_steps_fail_not_complete` |
| 3. Blocked dep not reported completed | `test_blocked_steps_stay_unfinished_then_partial` |
| 4. Failed step not counted as success | `test_failed_step_is_failed_and_not_counted`, `test_failure_stops_plan_and_marks_failed`, `test_failed_verification_check_is_not_success`, `test_failed_task_state_preserved_with_error` |
| 5. Explicit no-op contract | No implicit no-op exists: empty plan fails loudly (tests above); contract documented in report §3 |
| 6. ID survives `submit_*` | parametrized `test_submit_returns_retrievable_task_id` (chat/voice/jarvis), `test_automation_path_propagates_task_id`, `test_submit_preserves_identity_end_to_end` (gateway incl. `submit_chat`) |
| 7. Response ID == retrieval ID | `test_result_task_id_matches_registry`, handle/task/get_task_handle assertions |
| 8. Error/cancel identity | `test_cancel_and_unknown_id_preserve_identity`, `test_cancel_unknown_id_returns_false`, `test_cancelled_task_runs_no_steps`, `test_cancelled_state_preserved` |
| 9. Guard demonstrably reached | `test_finalize_reaches_verification_on_post_execution_states` (spy proves verifier runs for EXECUTING/OBSERVING/VERIFYING), `test_finalize_turns_empty_execution_into_failure` |
| 10. Legitimate execution unblocked | `test_all_completed_with_passing_checks_completes`, `test_full_success_completes` |
| 11. 58367 behavior intact | `test_task_step_scheduling.py` re-run unchanged: 19/19 pass |
| 12. H-1 intact | Renderer untouched; `JarvisBusyError` + `isJarvisExecutingState` choke-point guard grep-verified present (not a unit test per no-change-detector-tests policy) |
